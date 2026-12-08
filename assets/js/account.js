/* 1moji · 全站顶栏账户入口、游客状态与退出登录 */
(function () {
  const GUEST_KEY = "moji.auth.guest.v1";
  const NOTICE_KEY = "moji.auth.notice.v1";
  const AUTH_USER_KEY = "moji.auth.user.v1";
  const GUEST_SESSION_KEY = "moji.auth.guest.session.v1";

  function cacheUser(user) {
    try {
      if (user && user.id != null) localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
      else localStorage.removeItem(AUTH_USER_KEY);
    } catch (error) {
      // The page can still use the server session if localStorage is blocked.
    }
  }
  let pendingNotice = null;

  function readGuest() {
    try {
      const value = JSON.parse(localStorage.getItem(GUEST_KEY) || "null");
      return Boolean(value && value.guest === true);
    } catch (error) {
      return false;
    }
  }

  function removeGuest() {
    try {
      localStorage.removeItem(GUEST_KEY);
    } catch (error) {
      // 存储不可用时仍可正常退出服务端会话。
    }
  }

  function notify(message) {
    if (!message) return;
    if (window.Moji && typeof window.Moji.toast === "function") {
      window.Moji.toast(message);
      return;
    }
    let element = document.getElementById("toast");
    if (!element) {
      element = document.createElement("div");
      element.id = "toast";
      element.className = "toast";
      element.setAttribute("role", "status");
      document.body.appendChild(element);
    }
    element.textContent = message;
    element.classList.add("is-visible");
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => element.classList.remove("is-visible"), 3200);
  }

  function cancelPendingNotice() {
    if (pendingNotice) clearTimeout(pendingNotice);
    pendingNotice = null;
  }

  function consumeNotice() {
    try {
      const message = sessionStorage.getItem(NOTICE_KEY);
      if (message) {
        sessionStorage.removeItem(NOTICE_KEY);
        pendingNotice = setTimeout(() => {
          pendingNotice = null;
          notify(message);
        }, 180);
      }
    } catch (error) {
      // 无 sessionStorage 权限时不影响账户状态。
    }
  }

  function currentAuthUrl() {
    const filename = window.location.pathname.split("/").pop() || "index.html";
    const next = `${filename}${window.location.search}${window.location.hash}`;
    return `auth.html?next=${encodeURIComponent(next)}`;
  }

  function init() {
    if (document.body.dataset.page === "auth") return;
    const topbar = document.querySelector(".topbar-right");
    if (!topbar || topbar.querySelector(".account-widget")) return;

    const widget = document.createElement("div");
    widget.className = "account-widget";
    widget.dataset.state = "anonymous";
    widget.innerHTML = `
      <a class="account-link" href="auth.html" aria-label="登录或注册">
        <span class="account-avatar" aria-hidden="true">→</span>
        <span class="account-label">登录 / 注册</span>
      </a>
      <a class="account-admin" href="admin.html" title="打开管理后台" aria-label="打开管理后台" hidden>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 7 3v5c0 4.5-2.5 8-7 10-4.5-2-7-5.5-7-10V6l7-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>
        <span>后台</span>
      </a>
      <button class="account-logout" type="button" title="退出登录" aria-label="退出登录" hidden>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5H5v14h5M13 8l4 4-4 4M8 12h9M17 5h2v14h-2"/></svg>
      </button>`;
    topbar.prepend(widget);

    const link = widget.querySelector(".account-link");
    const avatar = widget.querySelector(".account-avatar");
    const label = widget.querySelector(".account-label");
    const adminLink = widget.querySelector(".account-admin");
    const logout = widget.querySelector(".account-logout");

    function renderAnonymous() {
      widget.dataset.state = "anonymous";
      avatar.textContent = "→";
      label.textContent = "登录 / 注册";
      link.href = currentAuthUrl();
      link.title = "登录或注册 1moji";
      link.setAttribute("aria-label", "登录或注册 1moji");
      adminLink.hidden = true;
      logout.hidden = true;
    }

    function renderGuest() {
      widget.dataset.state = "guest";
      avatar.textContent = "游";
      label.textContent = "游客模式";
      link.href = currentAuthUrl();
      link.title = "正在以游客身份体验 · 点击登录或注册";
      link.setAttribute("aria-label", "游客模式，点击登录或注册");
      adminLink.hidden = true;
      logout.hidden = true;
    }

    function renderUser(user) {
      const name = String(user.displayName || user.username || "表情玩家");
      widget.dataset.state = "authenticated";
      avatar.textContent = Array.from(name)[0] || "我";
      label.textContent = name;
      link.href = "creations.html";
      link.title = `${name} · 查看我的创作`;
      link.setAttribute("aria-label", `${name}，查看我的创作`);
      adminLink.hidden = !user.isAdmin;
      logout.hidden = false;
    }

    async function refresh() {
      try {
        const response = await fetch("/api/auth/me", {
          credentials: "same-origin",
          headers: { "Accept": "application/json" },
        });
        if (!response.ok) throw new Error("账号服务未连接");
        const data = await response.json();
        const guestRequested = readGuest();
        if (data.authenticated && data.user && guestRequested) {
          // Guest mode always wins locally until the user explicitly logs in.
          // Keep the server cookie, but use the empty guest creation scope.
          cacheUser(null);
          renderGuest();
          window.dispatchEvent(new CustomEvent("moji:auth-changed", { detail: { user: null } }));
          cancelPendingNotice();
        } else if (data.authenticated && data.user) {
          removeGuest();
          cacheUser(data.user);
          renderUser(data.user);
          window.dispatchEvent(new CustomEvent("moji:auth-changed", { detail: { user: data.user } }));
        } else if (readGuest()) {
          cacheUser(null);
          renderGuest();
          window.dispatchEvent(new CustomEvent("moji:auth-changed", { detail: { user: null } }));
        } else {
          cacheUser(null);
          renderAnonymous();
          window.dispatchEvent(new CustomEvent("moji:auth-changed", { detail: { user: null } }));
        }
      } catch (error) {
        if (readGuest()) renderGuest();
        else {
          renderAnonymous();
          link.title = "账号服务未连接 · 游客可直接体验";
        }
      }
    }

    logout.addEventListener("click", async () => {
      logout.disabled = true;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Accept": "application/json" },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("退出失败");
        removeGuest();
        cacheUser(null);
        try { localStorage.removeItem(GUEST_SESSION_KEY); } catch (error) { /* no-op */ }
        renderAnonymous();
        notify("已退出登录，仍可继续以游客身份体验");
        window.dispatchEvent(new CustomEvent("moji:auth-changed", { detail: { authenticated: false } }));
      } catch (error) {
        notify("退出登录失败，请检查网站服务后再试");
      } finally {
        clearTimeout(timeout);
        logout.disabled = false;
      }
    });

    if (readGuest()) renderGuest();
    else renderAnonymous();
    refresh();
    consumeNotice();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
