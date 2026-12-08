/* 1moji · 登录、用户名 / 邮箱注册与游客模式 */
(function () {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const GUEST_KEY = "moji.auth.guest.v1";
  const NOTICE_KEY = "moji.auth.notice.v1";
  const AUTH_USER_KEY = "moji.auth.user.v1";
  const GUEST_SESSION_KEY = "moji.auth.guest.session.v1";

  function newGuestSession() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }
  const USERNAME_RE = /^[\u4e00-\u9fffA-Za-z0-9_-]{2,20}$/;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const loginForm = $("#loginForm");
  const registerForm = $("#registerForm");
  if (!loginForm || !registerForm) return;

  let mainMode = "login";
  let registerMode = "username";

  function storageSet(storage, key, value) {
    try {
      storage.setItem(key, value);
      return true;
    } catch (error) {
      return false;
    }
  }

  function storageRemove(storage, key) {
    try {
      storage.removeItem(key);
    } catch (error) {
      // 无存储权限时不阻断登录或游客体验。
    }
  }

  function safeNextUrl() {
    const candidate = new URLSearchParams(window.location.search).get("next");
    if (!candidate) return "index.html";
    try {
      const target = new URL(candidate, window.location.href);
      const localProtocol = target.protocol === "http:" || target.protocol === "https:";
      if (target.origin !== window.location.origin || !localProtocol || /\/auth\.html$/.test(target.pathname)) {
        return "index.html";
      }
      return `${target.pathname}${target.search}${target.hash}`;
    } catch (error) {
      return "index.html";
    }
  }

  const nextUrl = safeNextUrl();

  function setMainMode(mode, focusTab = false) {
    mainMode = mode === "register" ? "register" : "login";
    $$("[data-main-mode]").forEach((button) => {
      const active = button.dataset.mainMode === mainMode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
      if (active && focusTab) button.focus();
    });
    $("#loginPanel").hidden = mainMode !== "login";
    $("#registerPanel").hidden = mainMode !== "register";
    document.title = `${mainMode === "login" ? "登录" : "注册"} · 1moji`;

    const url = new URL(window.location.href);
    if (mainMode === "register") url.searchParams.set("mode", "register");
    else url.searchParams.delete("mode");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    hideStatus($("#loginStatus"));
    hideStatus($("#registerStatus"));
  }

  $$("[data-main-mode]").forEach((button) => {
    button.addEventListener("click", () => setMainMode(button.dataset.mainMode));
    button.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      let nextMode = mainMode;
      if (event.key === "Home") nextMode = "login";
      else if (event.key === "End") nextMode = "register";
      else nextMode = mainMode === "login" ? "register" : "login";
      setMainMode(nextMode, true);
    });
  });

  function setRegisterMode(mode) {
    registerMode = mode === "email" ? "email" : "username";
    $$("[data-register-mode]").forEach((button) => {
      const active = button.dataset.registerMode === registerMode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const usernameField = $("#registerUsernameField");
    const emailField = $("#registerEmailField");
    usernameField.hidden = registerMode !== "username";
    emailField.hidden = registerMode !== "email";
    $("#registerUsername").required = registerMode === "username";
    $("#registerEmail").required = registerMode === "email";
    clearError($("#registerUsername"), $("#registerUsernameError"));
    clearError($("#registerEmail"), $("#registerEmailError"));
    hideStatus($("#registerStatus"));
  }

  $$("[data-register-mode]").forEach((button) => {
    button.addEventListener("click", () => setRegisterMode(button.dataset.registerMode));
  });

  $$("[data-password-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.passwordToggle);
      if (!input) return;
      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      button.setAttribute("aria-pressed", String(!showing));
      button.setAttribute("aria-label", showing ? "显示密码" : "隐藏密码");
      $("span", button).textContent = showing ? "显示" : "隐藏";
      input.focus({ preventScroll: true });
      const length = input.value.length;
      input.setSelectionRange(length, length);
    });
  });

  function setError(input, errorElement, message) {
    if (input) input.setAttribute("aria-invalid", "true");
    if (errorElement) errorElement.textContent = message;
  }

  function clearError(input, errorElement) {
    if (input) input.removeAttribute("aria-invalid");
    if (errorElement) errorElement.textContent = "";
  }

  function showStatus(element, message) {
    element.textContent = message;
    element.hidden = false;
  }

  function hideStatus(element) {
    element.textContent = "";
    element.hidden = true;
  }

  function validateIdentifier(input, errorElement) {
    const value = input.value.trim();
    clearError(input, errorElement);
    if (!value) {
      setError(input, errorElement, "请输入用户名或邮箱");
      return false;
    }
    if (value.includes("@") && !EMAIL_RE.test(value)) {
      setError(input, errorElement, "邮箱格式似乎不完整，请检查一下");
      return false;
    }
    return true;
  }

  function validateLoginPassword(input, errorElement) {
    clearError(input, errorElement);
    if (!input.value) {
      setError(input, errorElement, "请输入密码");
      return false;
    }
    return true;
  }

  function validateRegisterUsername() {
    const input = $("#registerUsername");
    const error = $("#registerUsernameError");
    clearError(input, error);
    if (registerMode !== "username") return true;
    if (!USERNAME_RE.test(input.value.trim())) {
      setError(input, error, "请输入 2–20 位中文、字母、数字、下划线或短横线");
      return false;
    }
    return true;
  }

  function validateRegisterEmail() {
    const input = $("#registerEmail");
    const error = $("#registerEmailError");
    clearError(input, error);
    if (registerMode !== "email") return true;
    const value = input.value.trim();
    if (!value || value.length > 254 || !EMAIL_RE.test(value)) {
      setError(input, error, "请输入有效的邮箱地址，例如 name@example.com");
      return false;
    }
    return true;
  }

  function validateRegisterPassword() {
    const input = $("#registerPassword");
    const error = $("#registerPasswordError");
    clearError(input, error);
    const value = input.value;
    if (value.length < 8 || value.length > 64) {
      setError(input, error, "密码需要为 8–64 个字符");
      return false;
    }
    if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
      setError(input, error, "密码需要同时包含字母和数字");
      return false;
    }
    return true;
  }

  function validateConfirmPassword() {
    const input = $("#registerConfirmPassword");
    const error = $("#registerConfirmPasswordError");
    clearError(input, error);
    if (!input.value) {
      setError(input, error, "请再输入一次密码");
      return false;
    }
    if (input.value !== $("#registerPassword").value) {
      setError(input, error, "两次输入的密码不一致");
      return false;
    }
    return true;
  }

  function validateTerms() {
    const input = $("#acceptedTerms");
    const error = $("#acceptedTermsError");
    clearError(input, error);
    if (!input.checked) {
      setError(input, error, "请先阅读并同意服务协议和隐私说明");
      return false;
    }
    return true;
  }

  function focusFirstInvalid(form) {
    const first = $("[aria-invalid='true']", form);
    if (first) first.focus();
  }

  function validateLogin() {
    const checks = [
      validateIdentifier($("#loginIdentifier"), $("#loginIdentifierError")),
      validateLoginPassword($("#loginPassword"), $("#loginPasswordError")),
    ];
    return checks.every(Boolean);
  }

  function validateRegister() {
    const checks = [
      validateRegisterUsername(),
      validateRegisterEmail(),
      validateRegisterPassword(),
      validateConfirmPassword(),
      validateTerms(),
    ];
    return checks.every(Boolean);
  }

  function updatePasswordStrength() {
    const value = $("#registerPassword").value;
    const meter = $("#passwordStrength");
    if (!value) {
      meter.hidden = true;
      meter.removeAttribute("data-level");
      return;
    }
    let score = 0;
    if (value.length >= 8) score += 1;
    if (/[A-Za-z]/.test(value) && /[0-9]/.test(value)) score += 1;
    if (value.length >= 12 && (/[A-Z]/.test(value) && /[a-z]/.test(value) || /[^A-Za-z0-9]/.test(value))) score += 1;
    score = Math.max(1, Math.min(3, score));
    meter.hidden = false;
    meter.dataset.level = String(score);
    $("#passwordStrengthText").textContent = `密码强度：${["", "弱", "中", "强"][score]}`;
  }

  $("#registerPassword").addEventListener("input", updatePasswordStrength);
  $("#loginIdentifier").addEventListener("blur", () => validateIdentifier($("#loginIdentifier"), $("#loginIdentifierError")));
  $("#loginPassword").addEventListener("blur", () => validateLoginPassword($("#loginPassword"), $("#loginPasswordError")));
  $("#registerUsername").addEventListener("blur", validateRegisterUsername);
  $("#registerEmail").addEventListener("blur", validateRegisterEmail);
  $("#registerPassword").addEventListener("blur", validateRegisterPassword);
  $("#registerConfirmPassword").addEventListener("blur", validateConfirmPassword);
  $("#acceptedTerms").addEventListener("change", validateTerms);

  const fieldErrors = {
    loginIdentifier: "loginIdentifierError",
    loginPassword: "loginPasswordError",
    registerUsername: "registerUsernameError",
    registerEmail: "registerEmailError",
    registerPassword: "registerPasswordError",
    registerConfirmPassword: "registerConfirmPasswordError",
    acceptedTerms: "acceptedTermsError",
  };

  Object.keys(fieldErrors).forEach((inputId) => {
    const input = document.getElementById(inputId);
    input.addEventListener("input", () => clearError(input, document.getElementById(fieldErrors[inputId])));
  });

  function setBusy(form, busy, busyText) {
    const submit = $("button[type='submit']", form);
    submit.disabled = busy;
    submit.classList.toggle("is-busy", busy);
    submit.setAttribute("aria-busy", String(busy));
    const label = $("[data-submit-label]", submit);
    if (busy) {
      label.dataset.originalText = label.textContent;
      label.textContent = busyText;
    } else if (label.dataset.originalText) {
      label.textContent = label.dataset.originalText;
    }
  }

  async function request(path, payload) {
    let response;
    try {
      response = await fetch(path, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch (error) {
      throw { code: "network_error", message: "连不上账号服务，请用 start.command 启动网站后再试" };
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data.error || {};
      throw {
        code: detail.code || "request_failed",
        field: detail.field || "",
        message: detail.message || `操作失败（HTTP ${response.status}）`,
      };
    }
    return data;
  }

  function showServiceError(message) {
    $("#authServiceText").textContent = message;
    $("#authService").hidden = false;
  }

  function handleRequestError(form, error) {
    const isLogin = form === loginForm;
    const status = isLogin ? $("#loginStatus") : $("#registerStatus");
    const fieldMap = isLogin ? {
      identifier: $("#loginIdentifier"),
      password: $("#loginPassword"),
    } : {
      username: $("#registerUsername"),
      email: $("#registerEmail"),
      password: $("#registerPassword"),
      confirmPassword: $("#registerConfirmPassword"),
      acceptedTerms: $("#acceptedTerms"),
    };
    const input = fieldMap[error.field];
    if (input) {
      const errorElement = document.getElementById(fieldErrors[input.id]);
      setError(input, errorElement, error.message);
      input.focus();
    } else {
      showStatus(status, error.message || "操作没有完成，请稍后重试");
    }
    if (error.code === "network_error") showServiceError(error.message);
  }

  function completeAuthentication(message, user) {
    storageRemove(window.localStorage, GUEST_KEY);
    if (user && user.id != null) {
      storageSet(window.localStorage, AUTH_USER_KEY, JSON.stringify(user));
    }
    storageSet(window.sessionStorage, NOTICE_KEY, message);
    window.location.assign(nextUrl);
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideStatus($("#loginStatus"));
    if (!validateLogin()) {
      focusFirstInvalid(loginForm);
      return;
    }
    setBusy(loginForm, true, "正在登录…");
    try {
      const data = await request("/api/auth/login", {
        identifier: $("#loginIdentifier").value.trim(),
        password: $("#loginPassword").value,
        remember: $("#rememberLogin").checked,
      });
      completeAuthentication("登录成功，欢迎回来！", data.user);
    } catch (error) {
      handleRequestError(loginForm, error);
      setBusy(loginForm, false);
    }
  });

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideStatus($("#registerStatus"));
    if (!validateRegister()) {
      focusFirstInvalid(registerForm);
      return;
    }
    setBusy(registerForm, true, "正在创建账号…");
    try {
      const data = await request("/api/auth/register", {
        mode: registerMode,
        username: registerMode === "username" ? $("#registerUsername").value.trim() : undefined,
        email: registerMode === "email" ? $("#registerEmail").value.trim() : undefined,
        password: $("#registerPassword").value,
        confirmPassword: $("#registerConfirmPassword").value,
        acceptedTerms: $("#acceptedTerms").checked,
      });
      completeAuthentication(registerMode === "email" ? "邮箱注册成功，已自动登录！" : "注册成功，已自动登录！", data.user);
    } catch (error) {
      handleRequestError(registerForm, error);
      setBusy(registerForm, false);
    }
  });

  $("#guestMode").addEventListener("click", async () => {
    const button = $("#guestMode");
    button.disabled = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1800);
    // 有响应但未成功退出时不能伪装成游客；断网 / 超时不阻断纯游客体验。
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        signal: controller.signal,
      });
      if (!response.ok) {
        showServiceError("暂时无法退出当前账号，请稍后重试。你仍可通过“返回首页”继续浏览，但会保持当前登录状态。");
        button.disabled = false;
        return;
      }
    } catch (error) {
      // 纯静态预览、断网或 1.8 秒超时仍允许进入游客模式。
    } finally {
      clearTimeout(timeout);
    }
    // A fresh guest entry must start with a clean guest creation space.
    try {
      Object.keys(window.localStorage).forEach((key) => {
        if (key === 'moji.saved.v1' || key === 'moji.history.v1'
          || key.startsWith('moji.saved.v1.guest') || key.startsWith('moji.history.v1.guest')) {
          window.localStorage.removeItem(key);
        }
      });
    } catch (error) {
      // Storage can be unavailable; a new guest session still isolates the UI.
    }
    storageSet(window.localStorage, GUEST_KEY, JSON.stringify({ guest: true, since: Date.now() }));
    storageRemove(window.localStorage, AUTH_USER_KEY);
    storageSet(window.localStorage, GUEST_SESSION_KEY, newGuestSession());
    storageSet(window.sessionStorage, NOTICE_KEY, "已进入游客模式，随便逛逛吧！");
    window.location.assign(nextUrl);
  });

  $$('[data-open-dialog]').forEach((button) => {
    button.addEventListener("click", () => {
      const dialog = document.getElementById(button.dataset.openDialog);
      if (dialog && typeof dialog.showModal === "function") dialog.showModal();
    });
  });

  $$('[data-close-dialog]').forEach((button) => {
    button.addEventListener("click", () => {
      const dialog = button.closest("dialog");
      if (dialog) dialog.close();
    });
  });

  $$("dialog.auth-dialog").forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });

  async function checkAccountService() {
    try {
      const [configResponse, meResponse] = await Promise.all([
        fetch("/api/auth/config", { credentials: "same-origin", headers: { "Accept": "application/json" } }),
        fetch("/api/auth/me", { credentials: "same-origin", headers: { "Accept": "application/json" } }),
      ]);
      if (!configResponse.ok || !meResponse.ok) throw new Error("账号服务未连接");
      const me = await meResponse.json();
      $("#authService").hidden = true;
      if (me.authenticated) {
        storageRemove(window.localStorage, GUEST_KEY);
        if (me.user && me.user.id != null) {
          storageSet(window.localStorage, AUTH_USER_KEY, JSON.stringify(me.user));
        }
        window.location.replace(nextUrl);
      }
    } catch (error) {
      showServiceError("账号服务暂未连接。登录和注册请通过 start.command 启动网站；游客模式不受影响。");
    }
  }

  setRegisterMode("username");
  setMainMode(new URLSearchParams(window.location.search).get("mode") === "register" ? "register" : "login");
  checkAccountService();
})();
