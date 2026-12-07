#!/usr/bin/env node
/* 1moji 账号页真实 Chrome 回归；无 npm 依赖，账号写入临时数据库。 */

import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PYTHON = process.env.PYTHON || "python3";
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function freePort() {
  return new Promise((resolve, reject) => {
    const listener = net.createServer();
    listener.once("error", reject);
    listener.listen(0, "127.0.0.1", () => {
      const { port } = listener.address();
      listener.close(() => resolve(port));
    });
  });
}

async function waitHttp(url, timeout = 12000) {
  const started = Date.now();
  let lastError;
  while (Date.now() - started < timeout) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch (error) {
      lastError = error;
    }
    await delay(100);
  }
  throw new Error(`服务未就绪：${url} ${lastError || ""}`);
}

class Cdp {
  static async connect(url) {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", reject, { once: true });
    });
    return new Cdp(socket);
  }

  constructor(socket) {
    this.socket = socket;
    this.sequence = 0;
    this.pending = new Map();
    this.waiters = new Map();
    this.exceptions = [];
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        clearTimeout(pending.timer);
        if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
        else pending.resolve(message.result || {});
        return;
      }
      if (message.method === "Runtime.exceptionThrown") {
        this.exceptions.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
      }
      const callbacks = this.waiters.get(message.method);
      if (callbacks && callbacks.length) {
        const callback = callbacks.shift();
        clearTimeout(callback.timer);
        callback.resolve(message.params);
      }
    });
  }

  send(method, params = {}, timeout = 10000) {
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP 超时：${method}`));
      }, timeout);
      this.pending.set(id, { resolve, reject, timer, method });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  waitFor(method, timeout = 10000) {
    return new Promise((resolve, reject) => {
      const callbacks = this.waiters.get(method) || [];
      const callback = { resolve };
      callback.timer = setTimeout(() => {
        const current = this.waiters.get(method) || [];
        this.waiters.set(method, current.filter((item) => item !== callback));
        reject(new Error(`等待事件超时：${method}`));
      }, timeout);
      callbacks.push(callback);
      this.waiters.set(method, callbacks);
    });
  }

  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    }
    return result.result?.value;
  }

  async navigate(url) {
    const loaded = this.waitFor("Page.loadEventFired");
    await this.send("Page.navigate", { url });
    await loaded;
    await this.evaluate("(async () => { await document.fonts.ready; })()");
    await delay(220);
  }

  async waitForFunction(expression, timeout = 8000) {
    const started = Date.now();
    let lastError;
    while (Date.now() - started < timeout) {
      try {
        if (await this.evaluate(`Boolean(${expression})`)) return;
      } catch (error) {
        lastError = error;
      }
      await delay(60);
    }
    throw new Error(`页面条件未满足：${expression} ${lastError || ""}`);
  }

  async screenshot(filename) {
    const { contentSize } = await this.send("Page.getLayoutMetrics");
    const result = await this.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: contentSize.width, height: contentSize.height, scale: 1 },
    });
    const target = path.join(ROOT, "docs", filename);
    await writeFile(target, Buffer.from(result.data, "base64"));
    return target;
  }

  close() {
    this.socket.close();
  }
}

const temp = await mkdtemp(path.join(os.tmpdir(), "1moji-auth-browser-"));
const httpPort = await freePort();
const cdpPort = await freePort();
const origin = `http://127.0.0.1:${httpPort}`;
let serverProcess;
let chromeProcess;
let cdp;

async function fillAndSubmit(mode, value, password) {
  await cdp.evaluate(`(() => {
    const set = (id, value) => {
      const input = document.getElementById(id);
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    set("${mode === "email" ? "registerEmail" : "registerUsername"}", ${JSON.stringify(value)});
    set("registerPassword", ${JSON.stringify(password)});
    set("registerConfirmPassword", ${JSON.stringify(password)});
    const terms = document.getElementById("acceptedTerms");
    terms.checked = true;
    terms.dispatchEvent(new Event("change", { bubbles: true }));
  })()`);
  const loaded = cdp.waitFor("Page.loadEventFired");
  await cdp.evaluate("document.getElementById('registerForm').requestSubmit()");
  await loaded;
}

async function setFileInput(selector, filePath) {
  await cdp.send("DOM.enable");
  const documentNode = await cdp.send("DOM.getDocument", { depth: 0 });
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: documentNode.root.nodeId, selector });
  assert.ok(nodeId, `找不到文件输入框：${selector}`);
  await cdp.send("DOM.setFileInputFiles", { nodeId, files: [filePath] });
}

try {
  const serverCode = [
    "import server",
    `httpd = server.MojiServer(("127.0.0.1", ${httpPort}), server.Handler, video_api=False, auth_db_path=${JSON.stringify(path.join(temp, "browser.db"))}, auth_iterations=1000)`,
    "httpd.serve_forever()",
  ].join("; ");
  serverProcess = spawn(PYTHON, ["-B", "-c", serverCode], {
    cwd: ROOT,
    env: { ...process.env, PYTHONPATH: ROOT, PYTHONDONTWRITEBYTECODE: "1" },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let serverErrors = "";
  serverProcess.stderr.on("data", (chunk) => { serverErrors += chunk.toString(); });
  await waitHttp(`${origin}/api/auth/config`);

  chromeProcess = spawn(CHROME, [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--no-first-run",
    "--no-default-browser-check",
    "--hide-scrollbars",
    `--remote-debugging-port=${cdpPort}`,
    "--remote-allow-origins=*",
    `--user-data-dir=${path.join(temp, "chrome-profile")}`,
    "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let chromeErrors = "";
  chromeProcess.stderr.on("data", (chunk) => { chromeErrors += chunk.toString(); });
  await waitHttp(`http://127.0.0.1:${cdpPort}/json/version`);
  const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
  const page = targets.find((target) => target.type === "page");
  assert.ok(page, "找不到 Chrome 页面目标");
  cdp = await Cdp.connect(page.webSocketDebuggerUrl);
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");

  // 桌面登录页与空表单校验。
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1080, deviceScaleFactor: 1, mobile: false });
  await cdp.navigate(`${origin}/auth.html`);
  await delay(350);
  assert.equal(await cdp.evaluate("document.getElementById('authService').hidden"), true, serverErrors);
  assert.equal(await cdp.evaluate("document.getElementById('loginPanel').hidden"), false);
  assert.notEqual(await cdp.evaluate("getComputedStyle(document.getElementById('loginIdentifierError')).display"), "none");
  assert.equal(await cdp.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), true);
  console.log("✓ 桌面登录页加载，账号服务已连接");
  await cdp.screenshot("preview-auth-desktop.png");

  await cdp.evaluate("document.getElementById('registerTab').click()");
  await cdp.evaluate("document.getElementById('registerForm').requestSubmit()");
  assert.equal(await cdp.evaluate("document.getElementById('registerUsernameError').textContent.length > 0"), true);
  assert.equal(await cdp.evaluate("document.getElementById('acceptedTermsError').textContent.length > 0"), true);
  await cdp.evaluate("document.getElementById('emailMethod').click()");
  assert.equal(await cdp.evaluate("document.getElementById('registerEmailField').hidden"), false);
  await cdp.evaluate("document.querySelector('[data-open-dialog=\"termsDialog\"]').click()");
  assert.equal(await cdp.evaluate("document.getElementById('termsDialog').open"), true);
  await cdp.evaluate("document.querySelector('#termsDialog [data-close-dialog]').click()");
  await cdp.evaluate(`(() => {
    document.querySelectorAll('#registerForm [aria-invalid]').forEach((input) => input.removeAttribute('aria-invalid'));
    document.querySelectorAll('#registerForm .auth-field-error, #acceptedTermsError').forEach((error) => { error.textContent = ''; });
  })()`);
  await delay(260);
  await cdp.screenshot("preview-auth-register.png");
  console.log("✓ 注册方式切换、必填校验和协议弹窗");

  // 邮箱注册并自动登录。
  const email = `browser_${Date.now()}@example.com`;
  const password = "BrowserPass2026";
  await fillAndSubmit("email", email, password);
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'authenticated'");
  assert.equal(await cdp.evaluate("document.querySelector('.account-label').textContent"), email.split("@")[0].slice(0, 20));
  await cdp.evaluate("document.querySelector('.account-logout').click()");
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'anonymous'");
  console.log("✓ 邮箱注册、自动登录、顶栏状态和退出");

  // 用户名注册并自动登录。
  await cdp.navigate(`${origin}/auth.html?mode=register`);
  const username = `浏览器_${Date.now().toString().slice(-7)}`;
  await fillAndSubmit("username", username, password);
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'authenticated'");
  assert.equal(await cdp.evaluate("document.querySelector('.account-label').textContent"), username);
  await cdp.evaluate("document.querySelector('.account-logout').click()");
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'anonymous'");
  console.log("✓ 用户名注册、自动登录和退出");

  // 已有账号通过登录表单成功登录。
  await cdp.navigate(`${origin}/auth.html`);
  const loginLoaded = cdp.waitFor("Page.loadEventFired");
  await cdp.evaluate(`(() => {
    document.getElementById('loginIdentifier').value = ${JSON.stringify(username)};
    document.getElementById('loginPassword').value = ${JSON.stringify(password)};
    document.getElementById('loginForm').requestSubmit();
  })()`);
  await loginLoaded;
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'authenticated'");

  // 有效会话 + 退出超时 + 快速 /me：最终必须显示“仍登录”，不能被游客成功提示覆盖。
  const restoreSessionScript = await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `(() => {
      if (!location.pathname.endsWith('/auth.html')) return;
      const nativeFetch = window.fetch.bind(window);
      window.fetch = (input, init = {}) => {
        const url = String(input);
        if (url.includes('/api/auth/me')) {
          return Promise.resolve(new Response(JSON.stringify({ ok: true, authenticated: false, user: null }), {
            status: 200, headers: { 'Content-Type': 'application/json' },
          }));
        }
        if (url.includes('/api/auth/logout')) {
          return new Promise((resolve, reject) => {
            const abort = () => reject(new DOMException('Test timeout', 'AbortError'));
            if (init.signal?.aborted) abort();
            else init.signal?.addEventListener('abort', abort, { once: true });
          });
        }
        return nativeFetch(input, init);
      };
    })();`,
  });
  await cdp.navigate(`${origin}/auth.html`);
  const restoredSessionLoaded = cdp.waitFor("Page.loadEventFired");
  await cdp.evaluate("document.getElementById('guestMode').click()");
  await restoredSessionLoaded;
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'authenticated'");
  await cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier: restoreSessionScript.identifier });
  await delay(350);
  const restoredNotice = await cdp.evaluate("document.getElementById('toast')?.textContent || ''");
  assert.match(restoredNotice, /未能切换到游客模式/);
  assert.doesNotMatch(restoredNotice, /已进入游客模式/);
  assert.equal(await cdp.evaluate("localStorage.getItem('moji.auth.guest.v1')"), null);

  await cdp.evaluate("document.querySelector('.account-logout').click()");
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'anonymous'");
  console.log("✓ 成功登录，以及有效会话恢复时提示不被游客通知覆盖");

  // 错误登录提示。
  await cdp.navigate(`${origin}/auth.html`);
  await cdp.evaluate(`(() => {
    document.getElementById('loginIdentifier').value = ${JSON.stringify(username)};
    document.getElementById('loginPassword').value = 'WrongPass123';
    document.getElementById('loginForm').requestSubmit();
  })()`);
  await cdp.waitForFunction("!document.getElementById('loginStatus').hidden");
  assert.match(await cdp.evaluate("document.getElementById('loginStatus').textContent"), /不正确/);

  // 退出接口明确返回 503：停留原页、恢复按钮，不能写入游客标记。
  await cdp.evaluate(`(() => {
    localStorage.removeItem('moji.auth.guest.v1');
    window.__originalAuthFetch = window.fetch;
    window.fetch = (input, init) => String(input).includes('/api/auth/logout')
      ? Promise.resolve(new Response(JSON.stringify({ ok: false }), { status: 503, headers: { 'Content-Type': 'application/json' } }))
      : window.__originalAuthFetch(input, init);
  })()`);
  await cdp.evaluate("document.getElementById('guestMode').click()");
  await cdp.waitForFunction("!document.getElementById('guestMode').disabled && !document.getElementById('authService').hidden");
  assert.match(await cdp.evaluate("document.getElementById('authServiceText').textContent"), /无法退出当前账号/);
  assert.equal(await cdp.evaluate("localStorage.getItem('moji.auth.guest.v1')"), null);
  assert.match(await cdp.evaluate("location.pathname"), /auth\.html$/);
  await cdp.evaluate("window.fetch = window.__originalAuthFetch; delete window.__originalAuthFetch");

  // 正常退出后进入游客模式。
  const guestLoaded = cdp.waitFor("Page.loadEventFired");
  await cdp.evaluate("document.getElementById('guestMode').click()");
  await guestLoaded;
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'guest'");
  assert.equal(await cdp.evaluate("JSON.parse(localStorage.getItem('moji.auth.guest.v1')).guest"), true);

  // 退出请求超时也应在 1.8 秒后兜底进入，不让按钮永久等待。
  await cdp.navigate(`${origin}/auth.html`);
  await cdp.evaluate(`(() => {
    window.__originalAuthFetch = window.fetch;
    window.fetch = (input, init = {}) => {
      if (!String(input).includes('/api/auth/logout')) return window.__originalAuthFetch(input, init);
      return new Promise((resolve, reject) => {
        const abort = () => reject(new DOMException('Test timeout', 'AbortError'));
        if (init.signal?.aborted) abort();
        else init.signal?.addEventListener('abort', abort, { once: true });
      });
    };
  })()`);
  const timeoutGuestLoaded = cdp.waitFor("Page.loadEventFired");
  await cdp.evaluate("document.getElementById('guestMode').click()");
  await timeoutGuestLoaded;
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'guest'");

  // 外部 next 不得造成开放重定向，应回退到本站首页。
  await cdp.navigate(`${origin}/auth.html?next=${encodeURIComponent("https://example.com/not-local")}`);
  const safeNextLoaded = cdp.waitFor("Page.loadEventFired");
  await cdp.evaluate("document.getElementById('guestMode').click()");
  await safeNextLoaded;
  assert.equal(await cdp.evaluate("location.origin"), origin);
  assert.match(await cdp.evaluate("location.pathname"), /index\.html$/);
  console.log("✓ 错误密码、退出 503 / 超时兜底、游客模式和安全 next 回退");

  // 手机布局与横向溢出检查。
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  await cdp.navigate(`${origin}/index.html`);
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'guest'");
  assert.equal(await cdp.evaluate("document.querySelector('.account-widget').getBoundingClientRect().right <= window.innerWidth"), true);
  await cdp.navigate(`${origin}/auth.html`);
  assert.equal(await cdp.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), true);
  assert.equal(await cdp.evaluate("getComputedStyle(document.querySelector('.auth-topbar .brand')).display"), "flex");
  const cardWidth = await cdp.evaluate("document.getElementById('authCard').getBoundingClientRect().width");
  assert.ok(cardWidth <= 390 && cardWidth > 300);
  await cdp.screenshot("preview-auth-mobile.png");
  console.log("✓ 390px 手机布局无横向溢出");

  // 注册账号后，通过本机命令授予管理员，再完成真实后台操作。
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1050, deviceScaleFactor: 1, mobile: false });
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await cdp.navigate(`${origin}/auth.html?mode=register`);
  const adminUsername = `管理员_${Date.now().toString().slice(-7)}`;
  await fillAndSubmit("username", adminUsername, password);
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'authenticated'");
  const cliOutput = execFileSync(PYTHON, [
    "-B", "admin.py", "--db", path.join(temp, "browser.db"), "set-admin", adminUsername,
  ], {
    cwd: ROOT,
    env: { ...process.env, PYTHONPATH: ROOT, PYTHONDONTWRITEBYTECODE: "1" },
    encoding: "utf8",
  });
  assert.match(cliOutput, /已设置管理员/);

  await cdp.navigate(`${origin}/admin.html`);
  await cdp.waitForFunction("!document.getElementById('adminApp').hidden");
  await cdp.waitForFunction("document.querySelectorAll('#usersTableBody tr[data-user-id]').length >= 3");
  assert.equal(await cdp.evaluate("document.getElementById('adminName').textContent"), adminUsername);
  assert.ok(Number(await cdp.evaluate("document.getElementById('totalUsers').textContent")) >= 3);
  assert.equal(await cdp.evaluate("document.querySelectorAll('#registrationChart .admin-chart-column').length"), 7);
  assert.equal(await cdp.evaluate("getComputedStyle(document.querySelector('.admin-sidebar')).backgroundColor"), "rgb(255, 252, 243)");
  assert.equal(await cdp.evaluate("getComputedStyle(document.querySelector('.admin-sidebar')).color"), "rgb(30, 27, 22)");
  assert.equal(await cdp.evaluate("getComputedStyle(document.querySelector('.admin-sidebar')).width"), "268px");
  await cdp.screenshot("preview-admin-desktop.png");
  console.log("✓ 本机命令授权、管理员权限校验和后台数据概览");

  // 公开作品 / IP：编辑名称、首页验证、下架恢复、封面上传、表情增删改。
  await cdp.evaluate("document.querySelector('.admin-nav-item[data-section=\"contentSection\"]').click()");
  await cdp.waitForFunction("document.querySelectorAll('.admin-ip-editor').length === 3");
  await cdp.evaluate(`(() => {
    const form = document.querySelector('[data-work-form="maodan"]');
    form.elements.name.value = '小毛蛋新版';
    form.elements.subtitle.value = '后台编辑日常';
    form.requestSubmit();
  })()`);
  await cdp.waitForFunction("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] .admin-ip-summary-copy h3').textContent === '小毛蛋新版'");

  // 作品与表情排序，并移回原位。
  await cdp.evaluate("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] [data-content-action=\"work-order\"][data-direction=\"1\"]').click()");
  await cdp.waitForFunction("document.querySelector('.admin-work-editor-list .admin-ip-editor').dataset.workId === 'mamie'");
  await cdp.evaluate("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] [data-content-action=\"work-order\"][data-direction=\"-1\"]').click()");
  await cdp.waitForFunction("document.querySelector('.admin-work-editor-list .admin-ip-editor').dataset.workId === 'maodan'");
  await cdp.evaluate("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] .admin-sticker-card [data-content-action=\"sticker-order\"][data-direction=\"1\"]').click()");
  await cdp.waitForFunction("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] .admin-sticker-card').dataset.stickerKey === 'cry'");
  await cdp.evaluate("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] .admin-sticker-card[data-sticker-key=\"smug\"] [data-content-action=\"sticker-order\"][data-direction=\"-1\"]').click()");
  await cdp.waitForFunction("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] .admin-sticker-card').dataset.stickerKey === 'smug'");

  await cdp.navigate(`${origin}/index.html`);
  await cdp.waitForFunction("document.querySelector('[data-work=\"maodan\"]').textContent.includes('小毛蛋新版')");
  await cdp.navigate(`${origin}/admin.html`);
  await cdp.waitForFunction("!document.getElementById('adminApp').hidden && document.querySelectorAll('.admin-ip-editor').length === 3");

  // 存储型 XSS 载荷只能作为文字显示，不能在首页执行。
  await cdp.evaluate(`(() => {
    const form = document.querySelector('[data-work-form="maodan"]');
    form.elements.name.value = '<svg onload=window.__xss=1>';
    form.requestSubmit();
  })()`);
  await cdp.waitForFunction("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] .admin-ip-summary-copy h3').textContent.includes('<svg')");
  await cdp.navigate(`${origin}/index.html`);
  await cdp.waitForFunction("document.querySelector('[data-work=\"maodan\"]').textContent.includes('<svg')");
  assert.equal(await cdp.evaluate("document.querySelector('[data-work=\"maodan\"] svg[onload]')"), null);
  assert.equal(await cdp.evaluate("typeof window.__xss === 'undefined'"), true);
  await cdp.navigate(`${origin}/admin.html`);
  await cdp.waitForFunction("!document.getElementById('adminApp').hidden && document.querySelectorAll('.admin-ip-editor').length === 3");
  await cdp.evaluate(`(() => {
    const form = document.querySelector('[data-work-form="maodan"]');
    form.elements.name.value = '小毛蛋新版';
    form.requestSubmit();
  })()`);
  await cdp.waitForFunction("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] .admin-ip-summary-copy h3').textContent === '小毛蛋新版'");

  await cdp.evaluate("document.querySelector('.admin-ip-editor[data-work-id=\"mamie\"] [data-content-action=\"toggle-status\"]').click()");
  await cdp.waitForFunction("document.getElementById('contentConfirmDialog').open");
  await cdp.evaluate("document.getElementById('confirmContentAction').click()");
  await cdp.waitForFunction("document.querySelector('.admin-ip-editor[data-work-id=\"mamie\"] .admin-ip-status--unpublished')");
  await cdp.navigate(`${origin}/index.html`);
  await cdp.waitForFunction("window.MOJI && MOJI.order.length === 2 && !document.querySelector('[data-work=\"mamie\"]')");
  assert.equal(await cdp.evaluate("document.querySelector('.top-note').textContent.includes('2 套原创 IP')"), true);
  assert.equal(await cdp.evaluate("document.querySelectorAll('#filters .chip').length"), 3);
  assert.equal(await cdp.evaluate("document.querySelector('#filters [data-filter=\"mamie\"]')"), null);
  await cdp.navigate(`${origin}/admin.html`);
  await cdp.waitForFunction("!document.getElementById('adminApp').hidden && document.querySelector('.admin-ip-editor[data-work-id=\"mamie\"] .admin-ip-status--unpublished')");
  await cdp.evaluate("document.querySelector('.admin-ip-editor[data-work-id=\"mamie\"] [data-content-action=\"toggle-status\"]').click()");
  await cdp.waitForFunction("document.getElementById('contentConfirmDialog').open");
  await cdp.evaluate("document.getElementById('confirmContentAction').click()");
  await cdp.waitForFunction("document.querySelector('.admin-ip-editor[data-work-id=\"mamie\"] .admin-ip-status--published')");
  console.log("✓ 作品名称编辑、首页动态数据、下架隐藏与重新上架");

  // 上传真实 PNG 封面。
  await cdp.evaluate("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] [data-content-action=\"cover\"]').click()");
  await setFileInput("#coverFileInput", path.join(ROOT, "assets", "img", "favicon.png"));
  await cdp.waitForFunction("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] .admin-cover-editor img').src.includes('/api/content/assets/')");

  // 新增一枚表情。
  await cdp.evaluate("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] [data-content-action=\"add-sticker\"]').click()");
  await cdp.waitForFunction("document.getElementById('stickerDialog').open");
  await cdp.evaluate(`(() => {
    document.getElementById('stickerLabel').value = '浏览器新表情';
    document.querySelector('input[name="stickerMood"][value="开心"]').checked = true;
  })()`);
  // 人为延迟 FileReader，读取完成前提交必须被阻止且不能关闭弹窗。
  await cdp.evaluate(`(() => {
    window.__NativeFileReader = window.FileReader;
    window.FileReader = class extends window.__NativeFileReader {
      readAsDataURL(file) {
        const handler = this.onload;
        this.onload = (event) => setTimeout(() => handler(event), 600);
        super.readAsDataURL(file);
      }
    };
  })()`);
  await setFileInput("#stickerImageInput", path.join(ROOT, "assets", "img", "favicon.png"));
  await cdp.evaluate("document.getElementById('stickerForm').requestSubmit()");
  assert.equal(await cdp.evaluate("document.getElementById('stickerDialog').open"), true);
  assert.match(await cdp.evaluate("document.getElementById('stickerFormError').textContent"), /仍在读取/);
  assert.equal(await cdp.evaluate("document.getElementById('saveSticker').disabled"), true);
  await cdp.waitForFunction("!document.getElementById('stickerPreview').hidden && !document.getElementById('saveSticker').disabled");
  await cdp.evaluate("window.FileReader = window.__NativeFileReader; delete window.__NativeFileReader; document.getElementById('stickerForm').requestSubmit()");
  await cdp.waitForFunction("!document.getElementById('stickerDialog').open && Array.from(document.querySelectorAll('.admin-ip-editor[data-work-id=\"maodan\"] .admin-sticker-card-copy b')).some((item) => item.textContent === '浏览器新表情')");

  // 不重新上传图片，只修改文案。
  await cdp.evaluate(`Array.from(document.querySelectorAll('.admin-ip-editor[data-work-id="maodan"] .admin-sticker-card')).find((card) => card.textContent.includes('浏览器新表情')).querySelector('[data-content-action="edit-sticker"]').click()`);
  await cdp.waitForFunction("document.getElementById('stickerDialog').open");
  await cdp.evaluate("document.getElementById('stickerLabel').value = '浏览器改文案'; document.getElementById('stickerForm').requestSubmit()");
  await cdp.waitForFunction("!document.getElementById('stickerDialog').open && Array.from(document.querySelectorAll('.admin-ip-editor[data-work-id=\"maodan\"] .admin-sticker-card-copy b')).some((item) => item.textContent === '浏览器改文案')");

  // 删除新增表情，确认数量恢复。
  await cdp.evaluate(`Array.from(document.querySelectorAll('.admin-ip-editor[data-work-id="maodan"] .admin-sticker-card')).find((card) => card.textContent.includes('浏览器改文案')).querySelector('[data-content-action="delete-sticker"]').click()`);
  await cdp.waitForFunction("document.getElementById('contentConfirmDialog').open");
  await cdp.evaluate("document.getElementById('confirmContentAction').click()");
  await cdp.waitForFunction("!document.getElementById('contentConfirmDialog').open && !document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"]').textContent.includes('浏览器改文案')");
  await cdp.waitForFunction("document.getElementById('logsList').textContent.includes('删除表情素材') && document.getElementById('logsList').textContent.includes('更新作品封面') && document.getElementById('logsList').textContent.includes('更新作品信息')");

  // 提交成功但 payload 读取失败：旧列表保留，refreshRequired 警告必须持续可见。
  await cdp.evaluate(`(() => {
    window.__nativeContentFetch = window.fetch.bind(window);
    window.fetch = (input, init = {}) => {
      if (String(input) === '/api/admin/content/work' && init.method === 'POST') {
        return Promise.resolve(new Response(JSON.stringify({
          ok: true, saved: true, works: null, refreshRequired: true,
          warning: '操作已保存，但最新内容暂时无法读取，请刷新后再确认',
        }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      }
      return window.__nativeContentFetch(input, init);
    };
    document.querySelector('[data-work-form="maodan"]').requestSubmit();
  })()`);
  await delay(400);
  assert.equal(await cdp.evaluate("document.getElementById('adminError').hidden"), false);
  assert.match(await cdp.evaluate("document.getElementById('adminError').textContent"), /已保存/);
  assert.equal(await cdp.evaluate("document.querySelectorAll('.admin-ip-editor').length"), 3);
  await cdp.evaluate("window.fetch = window.__nativeContentFetch; delete window.__nativeContentFetch; document.getElementById('refreshContent').click()");
  await cdp.waitForFunction("document.getElementById('adminError').hidden && document.getElementById('contentBusy').hidden");
  await cdp.screenshot("preview-admin-content.png");
  console.log("✓ 封面上传、表情新增 / 编辑 / 删除与内容日志");

  // 搜索既有普通用户，禁用、恢复、授权再取消授权。
  await cdp.evaluate(`(() => {
    document.getElementById('userSearch').value = ${JSON.stringify(username)};
    document.getElementById('userFilters').requestSubmit();
  })()`);
  await cdp.waitForFunction(`document.querySelectorAll('#usersTableBody tr[data-user-id]').length === 1 && document.querySelector('#usersTableBody tr')?.dataset.identifier === ${JSON.stringify(username)}`);

  async function confirmUserAction(action, expectedClass, verifyLock = false) {
    await cdp.evaluate(`document.querySelector('#usersTableBody button[data-admin-action="${action}"]').click()`);
    await cdp.waitForFunction("document.getElementById('actionDialog').open");
    await cdp.evaluate("document.getElementById('confirmAction').click()");
    if (verifyLock) {
      await cdp.evaluate("document.getElementById('cancelAction').click()");
      await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
      await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
      assert.equal(await cdp.evaluate("document.getElementById('actionDialog').open"), true);
      assert.equal(await cdp.evaluate("document.getElementById('cancelAction').disabled"), true);
    }
    await cdp.waitForFunction(`!document.getElementById('actionDialog').open && document.querySelector('#usersTableBody tr ${expectedClass}')`);
  }

  // 第一次保存延迟 1.2 秒，验证保存中取消按钮和 Esc 都不能关闭弹窗。
  await cdp.evaluate(`(() => {
    const nativeFetch = window.fetch.bind(window);
    let delayed = false;
    window.fetch = async (input, init) => {
      if (String(input).includes('/api/admin/users/status') && !delayed) {
        delayed = true;
        await new Promise((resolve) => setTimeout(resolve, 1200));
      }
      return nativeFetch(input, init);
    };
  })()`);
  await confirmUserAction("status", ".admin-badge--disabled", true);
  assert.match(await cdp.evaluate("document.querySelector('#usersTableBody tr').textContent"), /已禁用/);
  await confirmUserAction("status", ".admin-badge--active");
  await confirmUserAction("role", ".admin-badge--admin");
  await cdp.waitForFunction("document.querySelector('#usersTableBody button[data-admin-action=\"role\"]').dataset.value === 'user'");
  await confirmUserAction("role", ".admin-badge--active");
  await cdp.waitForFunction("document.querySelector('#usersTableBody button[data-admin-action=\"role\"]').dataset.value === 'admin'");
  await cdp.waitForFunction("document.querySelector('#logsList').textContent.includes('禁用账号') && document.querySelector('#logsList').textContent.includes('恢复账号')");
  console.log("✓ 后台搜索、禁用 / 恢复、角色变更和操作日志");

  // 操作中权限失效：必须关闭顶层确认框，再显示 403，不能遮挡无权限页面。
  await cdp.evaluate(`(() => {
    const nativeFetch = window.fetch.bind(window);
    window.fetch = (input, init) => String(input).includes('/api/admin/users/status')
      ? Promise.resolve(new Response(JSON.stringify({ ok: false, error: { code: 'admin_forbidden', message: '权限已失效' } }), {
          status: 403, headers: { 'Content-Type': 'application/json' },
        }))
      : nativeFetch(input, init);
  })()`);
  await cdp.evaluate("document.querySelector('#usersTableBody button[data-admin-action=\"status\"]').click()");
  await cdp.waitForFunction("document.getElementById('actionDialog').open");
  await cdp.evaluate("document.getElementById('confirmAction').click()");
  await cdp.waitForFunction("!document.getElementById('adminDenied').hidden");
  assert.equal(await cdp.evaluate("document.getElementById('actionDialog').open"), false);
  console.log("✓ 保存中弹窗锁定，以及权限失效时自动关闭弹窗");

  // 管理后台手机布局。
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  await cdp.navigate(`${origin}/admin.html`);
  await cdp.waitForFunction("!document.getElementById('adminApp').hidden && document.querySelectorAll('#usersTableBody tr[data-user-id]').length >= 3");
  assert.equal(await cdp.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), true);
  assert.equal(await cdp.evaluate("getComputedStyle(document.querySelector('.admin-table')).display"), "block");
  assert.equal(await cdp.evaluate("getComputedStyle(document.querySelector('.admin-sidebar')).backgroundColor"), "rgb(255, 252, 243)");
  await cdp.evaluate("document.querySelector('.admin-ip-editor[data-work-id=\"maodan\"] [data-content-action=\"expand\"]').click()");
  await cdp.screenshot("preview-admin-mobile.png");

  // 管理员可见后台入口；普通用户直接访问只能看到 403 页面。
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await cdp.navigate(`${origin}/index.html`);
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'authenticated' && !document.querySelector('.account-admin').hidden");
  await cdp.evaluate("document.querySelector('.account-logout').click()");
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'anonymous'");
  await cdp.navigate(`${origin}/auth.html`);
  const regularLoginLoaded = cdp.waitFor("Page.loadEventFired");
  await cdp.evaluate(`(() => {
    document.getElementById('loginIdentifier').value = ${JSON.stringify(username)};
    document.getElementById('loginPassword').value = ${JSON.stringify(password)};
    document.getElementById('loginForm').requestSubmit();
  })()`);
  await regularLoginLoaded;
  await cdp.waitForFunction("document.querySelector('.account-widget')?.dataset.state === 'authenticated' && document.querySelector('.account-admin').hidden");
  await cdp.navigate(`${origin}/admin.html`);
  await cdp.waitForFunction("!document.getElementById('adminDenied').hidden");
  assert.equal(await cdp.evaluate("document.getElementById('adminApp').hidden"), true);
  assert.match(await cdp.evaluate("document.getElementById('deniedTitle').textContent"), /管理员权限/);
  console.log("✓ 后台手机布局、管理员入口和普通用户 403 状态");

  assert.deepEqual(cdp.exceptions, [], `浏览器脚本异常：${cdp.exceptions.join("\n")}`);
  console.log("\n全部浏览器回归通过。预览图已保存到 docs/preview-auth-*.png 与 docs/preview-admin-*.png");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  if (cdp) cdp.close();
  if (chromeProcess && !chromeProcess.killed) chromeProcess.kill("SIGTERM");
  if (serverProcess && !serverProcess.killed) serverProcess.kill("SIGTERM");
  await delay(150);
  const resolvedTemp = path.resolve(temp);
  assert.ok(resolvedTemp.startsWith(path.resolve(os.tmpdir()) + path.sep));
  await rm(resolvedTemp, { recursive: true, force: true });
}
