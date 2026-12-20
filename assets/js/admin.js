/* 1moji · 管理后台：概览、用户、角色、状态与日志 */
(function () {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const state = {
    me: null,
    users: [],
    page: 1,
    pageSize: 10,
    totalPages: 1,
    total: 0,
    usersLoading: false,
    overviewLoading: false,
    usersSequence: 0,
    overviewSequence: 0,
    pendingAction: null,
    actionSaving: false,
    accessHandled: false,
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[character]));
  }

  function notify(message) {
    if (window.Moji && typeof window.Moji.toast === "function") window.Moji.toast(message);
  }

  function redirectToLogin() {
    if (state.accessHandled) return;
    state.accessHandled = true;
    closeAction(true);
    window.location.replace("auth.html?next=" + encodeURIComponent("admin.html"));
  }

  function showDenied(title, description, canSwitch = true) {
    state.accessHandled = true;
    closeAction(true);
    $("#adminLoading").hidden = true;
    $("#adminApp").hidden = true;
    $("#adminDenied").hidden = false;
    $("#deniedTitle").textContent = title || "这里需要管理员权限";
    $("#deniedDescription").textContent = description || "当前账号没有管理后台权限。";
    $("#deniedSwitch").hidden = !canSwitch;
    document.title = "无后台权限 · 1moji";
  }

  function showError(message) {
    const element = $("#adminError");
    element.textContent = message;
    element.hidden = false;
  }

  function clearError() {
    $("#adminError").hidden = true;
    $("#adminError").textContent = "";
  }

  async function api(path, options = {}) {
    let response;
    try {
      response = await fetch(path, {
        method: options.method || "GET",
        credentials: "same-origin",
        headers: {
          "Accept": "application/json",
          ...(options.body ? { "Content-Type": "application/json" } : {}),
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
    } catch (error) {
      throw new Error("连不上后台服务，请确认网站已通过 start.command 启动");
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data.error || {};
      if (response.status === 401) redirectToLogin();
      else if (response.status === 403 && detail.code === "admin_forbidden") {
        showDenied("这里需要管理员权限", "当前账号可以正常使用网站，但不能进入管理后台。请联系管理员为你开通权限。");
      }
      const error = new Error(detail.message || `操作失败（HTTP ${response.status}）`);
      error.handled = response.status === 401 || (response.status === 403 && detail.code === "admin_forbidden");
      throw error;
    }
    return data;
  }

  function formatDate(timestamp) {
    if (!timestamp) return "—";
    return new Date(Number(timestamp) * 1000).toLocaleDateString("zh-CN", {
      year: "numeric", month: "2-digit", day: "2-digit",
    });
  }

  function formatDateTime(timestamp) {
    if (!timestamp) return "—";
    return new Date(Number(timestamp) * 1000).toLocaleString("zh-CN", {
      month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
    });
  }

  function timeAgo(timestamp) {
    const seconds = Math.max(0, Date.now() / 1000 - Number(timestamp || 0));
    if (seconds < 60) return "刚刚";
    if (seconds < 3600) return `${Math.floor(seconds / 60)} 分钟前`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} 小时前`;
    if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)} 天前`;
    return formatDate(timestamp);
  }

  function avatarText(user) {
    return Array.from(String(user.displayName || "表情玩家"))[0] || "表";
  }

  function secondaryIdentifier(user) {
    return user.email || `@${user.username || "user"}`;
  }

  function renderOverview(data) {
    const counts = data.counts || {};
    ["totalUsers", "activeUsers", "newUsers7Days", "activeSessions", "administrators"].forEach((key) => {
      const element = document.getElementById(key);
      if (element) element.textContent = Number(counts[key] || 0).toLocaleString("zh-CN");
    });
    $("#methodBreakdown").textContent = `用户名 ${counts.usernameRegistrations || 0} · 邮箱 ${counts.emailRegistrations || 0}`;
    renderChart(data.trend || []);
    renderRecentUsers(data.recentUsers || []);
    renderLogs(data.recentLogs || []);
  }

  function renderChart(trend) {
    const maximum = Math.max(1, ...trend.map((day) => Number(day.count || 0)));
    const chart = $("#registrationChart");
    chart.setAttribute("aria-label", trend.map((day) => `${day.date} 注册 ${day.count} 人`).join("；"));
    chart.innerHTML = trend.map((day) => {
      const count = Number(day.count || 0);
      const height = count ? Math.max(8, Math.round(count / maximum * 100)) : 3;
      return `<div class="admin-chart-column" title="${escapeHtml(day.date)}：${count} 人">
        <span class="admin-chart-value">${count}</span>
        <div class="admin-chart-bar-wrap"><span class="admin-chart-bar" style="height:${height}%"></span></div>
        <span class="admin-chart-label">${escapeHtml(day.label)}</span>
      </div>`;
    }).join("");
  }

  function renderRecentUsers(users) {
    const container = $("#recentUsers");
    if (!users.length) {
      container.innerHTML = '<div class="admin-log-empty">还没有注册用户</div>';
      return;
    }
    container.innerHTML = users.map((user) => `
      <div class="admin-recent-user">
        <span class="admin-user-avatar" aria-hidden="true">${escapeHtml(avatarText(user))}</span>
        <span><b>${escapeHtml(user.displayName)}</b><small>${escapeHtml(secondaryIdentifier(user))}</small></span>
        <time datetime="${new Date(user.createdAt * 1000).toISOString()}">${escapeHtml(timeAgo(user.createdAt))}</time>
      </div>`).join("");
  }

  function logDescription(log) {
    const from = log.detail && log.detail.from;
    const to = log.detail && log.detail.to;
    if (log.action === "role.update") {
      return to === "admin" ? "设为管理员" : "取消管理员权限";
    }
    if (log.action === "status.update") {
      if (to === "disabled") return "禁用账号";
      if (to === "active" && from === "disabled") return "恢复账号";
    }
    const contentActions = {
      "content.work.update": "更新作品信息",
      "content.work.cover": "更新作品封面",
      "content.work.status": to === "published" ? "上架作品" : "下架作品",
      "content.work.order": "调整作品排序",
      "content.sticker.add": "新增表情素材",
      "content.sticker.update": "更新表情素材",
      "content.sticker.delete": "删除表情素材",
      "content.sticker.order": "调整表情排序",
    };
    return contentActions[log.action] || (log.action.startsWith("content.") ? "更新公开作品" : "更新账号");
  }

  function renderLogs(logs) {
    const container = $("#logsList");
    if (!logs.length) {
      container.innerHTML = '<div class="admin-log-empty">还没有后台操作记录。角色或账号状态变更后，会显示在这里。</div>';
      return;
    }
    container.innerHTML = logs.map((log) => `
      <article class="admin-log-item" data-action="${escapeHtml(log.action)}">
        <span class="admin-log-icon" aria-hidden="true">${log.action.startsWith("content.") ? "作" : (log.action === "role.update" ? "权" : "状")}</span>
        <div class="admin-log-copy">
          <p><b>${escapeHtml(log.adminName)}</b> ${escapeHtml(logDescription(log))} · <b>${escapeHtml(log.targetName)}</b></p>
          <small>${log.action.startsWith("content.") ? "CONTENT" : (log.action === "role.update" ? "ROLE" : "STATUS")} · ${escapeHtml(String(log.detail.from || "—"))} → ${escapeHtml(String(log.detail.to || "—"))}</small>
        </div>
        <time datetime="${new Date(log.createdAt * 1000).toISOString()}">${escapeHtml(formatDateTime(log.createdAt))}</time>
      </article>`).join("");
  }

  async function loadOverview() {
    const sequence = ++state.overviewSequence;
    state.overviewLoading = true;
    $("#refreshOverview").disabled = true;
    try {
      const data = await api("/api/admin/overview");
      if (sequence !== state.overviewSequence) return;
      renderOverview(data);
      clearError();
    } catch (error) {
      if (!error.handled) showError(error.message);
    } finally {
      if (sequence === state.overviewSequence) {
        state.overviewLoading = false;
        $("#refreshOverview").disabled = false;
      }
    }
  }

  function userRow(user) {
    const isSelf = Number(user.id) === Number(state.me.id);
    const roleAction = user.isAdmin ? "user" : "admin";
    const statusAction = user.status === "active" ? "disabled" : "active";
    const actions = isSelf ? '<span class="admin-self">当前登录账号</span>' : `
      <div class="admin-row-actions">
        <button class="admin-action" type="button" data-admin-action="role" data-user-id="${user.id}" data-value="${roleAction}">${user.isAdmin ? "取消管理员" : "设为管理员"}</button>
        <button class="admin-action ${statusAction === "disabled" ? "admin-action--danger" : ""}" type="button" data-admin-action="status" data-user-id="${user.id}" data-value="${statusAction}">${statusAction === "disabled" ? "禁用" : "启用"}</button>
      </div>`;
    return `<tr data-user-id="${user.id}" data-identifier="${escapeHtml(user.username || user.email || "")}">
      <td data-label="用户"><div class="admin-table-user"><span class="admin-user-avatar" aria-hidden="true">${escapeHtml(avatarText(user))}</span><span><b>${escapeHtml(user.displayName)}</b><small>${escapeHtml(secondaryIdentifier(user))} · ID ${user.id}</small></span></div></td>
      <td data-label="注册方式"><span class="admin-badge">${user.registrationMethod === "email" ? "邮箱" : "用户名"}</span></td>
      <td data-label="角色"><span class="admin-badge ${user.isAdmin ? "admin-badge--admin" : ""}">${user.isAdmin ? "管理员" : "普通用户"}</span></td>
      <td data-label="状态"><span class="admin-badge ${user.status === "active" ? "admin-badge--active" : "admin-badge--disabled"}">${user.status === "active" ? "有效" : "已禁用"}</span></td>
      <td data-label="注册时间"><time datetime="${new Date(user.createdAt * 1000).toISOString()}">${escapeHtml(formatDate(user.createdAt))}</time></td>
      <td data-label="会话"><span class="admin-session-count">${Number(user.sessionCount || 0)}</span></td>
      <td data-label="操作">${actions}</td>
    </tr>`;
  }

  function renderUsers() {
    const body = $("#usersTableBody");
    body.innerHTML = state.users.map(userRow).join("");
    $("#usersEmpty").hidden = state.users.length !== 0;
    $("#userTotal").textContent = `${state.total} 个账号`;
    $("#pageInfo").textContent = `第 ${state.page} / ${state.totalPages} 页 · 共 ${state.total} 个`;
    $("#prevPage").disabled = state.usersLoading || state.page <= 1;
    $("#nextPage").disabled = state.usersLoading || state.page >= state.totalPages;
  }

  async function loadUsers(silent = false) {
    const sequence = ++state.usersSequence;
    state.usersLoading = true;
    if (!silent) {
      $("#usersTableBody").innerHTML = '<tr class="admin-table-loading"><td colspan="7">正在读取用户…</td></tr>';
      $("#usersEmpty").hidden = true;
    }
    const parameters = new URLSearchParams({
      query: $("#userSearch").value.trim(),
      status: $("#statusFilter").value,
      role: $("#roleFilter").value,
      page: String(state.page),
      pageSize: String(state.pageSize),
    });
    try {
      const data = await api(`/api/admin/users?${parameters.toString()}`);
      if (sequence !== state.usersSequence) return;
      if (state.page > data.totalPages) {
        state.page = data.totalPages;
        state.usersLoading = false;
        return loadUsers(silent);
      }
      state.users = data.items || [];
      state.total = Number(data.total || 0);
      state.totalPages = Number(data.totalPages || 1);
      state.page = Number(data.page || state.page);
      state.usersLoading = false;
      renderUsers();
      clearError();
    } catch (error) {
      if (sequence !== state.usersSequence) return;
      state.usersLoading = false;
      if (!error.handled) {
        showError(error.message);
        if (!silent) {
          $("#usersTableBody").innerHTML = `<tr class="admin-table-error"><td colspan="7">${escapeHtml(error.message)}</td></tr>`;
          $("#usersEmpty").hidden = true;
          $("#pageInfo").textContent = "读取失败";
          $("#prevPage").disabled = true;
          $("#nextPage").disabled = true;
        }
      }
      if (silent) renderUsers();
    }
  }

  function openAction(button) {
    const user = state.users.find((item) => Number(item.id) === Number(button.dataset.userId));
    if (!user) return;
    const action = button.dataset.adminAction;
    const value = button.dataset.value;
    state.pendingAction = { user, action, value };
    setActionSaving(false);
    const dialog = $("#actionDialog");
    const title = $("#actionTitle");
    const description = $("#actionDescription");
    const confirm = $("#confirmAction");
    confirm.classList.remove("is-danger");
    $("#actionDialogNote").textContent = "操作会立即写入数据库，并记录到后台日志。";

    if (action === "status" && value === "disabled") {
      title.textContent = "禁用这个账号？";
      description.textContent = `${user.displayName} 将立即退出所有会话，并无法继续登录。账号和历史数据会保留，之后可以随时恢复。`;
      confirm.textContent = "确认禁用";
      confirm.classList.add("is-danger");
      $("#actionDialogIcon").textContent = "停";
    } else if (action === "status") {
      title.textContent = "恢复这个账号？";
      description.textContent = `${user.displayName} 将可以重新登录。之前被撤销的旧会话不会恢复，需要重新登录。`;
      confirm.textContent = "确认启用";
      $("#actionDialogIcon").textContent = "启";
    } else if (value === "admin") {
      title.textContent = "设为管理员？";
      description.textContent = `${user.displayName} 将可以查看账号数据、管理用户和修改其他管理员。请只把权限授予可信账号。`;
      confirm.textContent = "设为管理员";
      $("#actionDialogIcon").textContent = "权";
    } else {
      title.textContent = "取消管理员权限？";
      description.textContent = `${user.displayName} 将不能再进入管理后台，但普通网站账号和浏览器里的创作不受影响。`;
      confirm.textContent = "取消管理员";
      $("#actionDialogIcon").textContent = "权";
    }
    dialog.showModal();
  }

  function setActionSaving(saving) {
    state.actionSaving = saving;
    $("#confirmAction").disabled = saving;
    $("#cancelAction").disabled = saving;
    $("#closeActionDialog").disabled = saving;
    $("#actionDialog").dataset.saving = String(saving);
  }

  function closeAction(force = false) {
    if (state.actionSaving && !force) return;
    setActionSaving(false);
    const dialog = $("#actionDialog");
    if (dialog.open) dialog.close();
    state.pendingAction = null;
  }

  async function confirmAction() {
    const pending = state.pendingAction;
    if (!pending || state.actionSaving) return;
    const button = $("#confirmAction");
    const original = button.textContent;
    setActionSaving(true);
    button.textContent = "正在保存…";
    try {
      await api(`/api/admin/users/${pending.action}`, {
        method: "POST",
        body: {
          userId: pending.user.id,
          [pending.action === "role" ? "role" : "status"]: pending.value,
        },
      });
      setActionSaving(false);
      closeAction();
      notify("操作已保存，并写入后台日志");
      await Promise.all([loadUsers(true), loadOverview()]);
    } catch (error) {
      if (!error.handled) $("#actionDialogNote").textContent = error.message;
    } finally {
      setActionSaving(false);
      button.textContent = original;
    }
  }

  async function logout(destination) {
    const buttons = [$("#adminLogout"), $("#deniedSwitch")];
    buttons.forEach((button) => { if (button) button.disabled = true; });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST", credentials: "same-origin", signal: controller.signal,
      });
      if (!response.ok) throw new Error("退出失败");
      window.location.href = destination;
    } catch (error) {
      notify("退出登录失败，请检查网站服务后再试");
      buttons.forEach((button) => { if (button) button.disabled = false; });
    } finally {
      clearTimeout(timeout);
    }
  }

  function bindEvents() {
    $("#refreshOverview").addEventListener("click", loadOverview);
    $("#userFilters").addEventListener("submit", (event) => {
      event.preventDefault();
      state.page = 1;
      loadUsers();
    });
    $("#resetFilters").addEventListener("click", () => {
      $("#userSearch").value = "";
      $("#statusFilter").value = "";
      $("#roleFilter").value = "";
      state.page = 1;
      loadUsers();
    });
    $("#prevPage").addEventListener("click", () => {
      if (state.page > 1) {
        state.page -= 1;
        loadUsers();
      }
    });
    $("#nextPage").addEventListener("click", () => {
      if (state.page < state.totalPages) {
        state.page += 1;
        loadUsers();
      }
    });
    $("#usersTableBody").addEventListener("click", (event) => {
      const button = event.target.closest("button[data-admin-action]");
      if (button) openAction(button);
    });
    $("#confirmAction").addEventListener("click", confirmAction);
    $("#cancelAction").addEventListener("click", closeAction);
    $("#closeActionDialog").addEventListener("click", closeAction);
    $("#actionDialog").addEventListener("click", (event) => {
      if (event.target === $("#actionDialog")) closeAction();
    });
    $("#actionDialog").addEventListener("cancel", (event) => {
      if (state.actionSaving) event.preventDefault();
      else state.pendingAction = null;
    });
    $("#adminLogout").addEventListener("click", () => logout("index.html"));
    $("#deniedSwitch").addEventListener("click", () => logout("auth.html?next=" + encodeURIComponent("admin.html")));
    $$('[data-section]').forEach((button) => {
      button.addEventListener("click", () => {
        const section = document.getElementById(button.dataset.section);
        if (!section) return;
        $$(".admin-nav-item").forEach((item) => item.classList.toggle("is-active", item.dataset.section === button.dataset.section));
        section.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  async function init() {
    bindEvents();
    try {
      const data = await api("/api/auth/me");
      if (!data.authenticated || !data.user) {
        redirectToLogin();
        return;
      }
      if (!data.user.isAdmin) {
        showDenied("这里需要管理员权限", "当前账号可以正常使用网站，但不能进入管理后台。请联系管理员为你开通权限。");
        return;
      }
      state.me = data.user;
      $("#adminName").textContent = state.me.displayName;
      $("#adminAvatar").textContent = avatarText(state.me);
      $("#adminLoading").hidden = true;
      $("#adminApp").hidden = false;
      document.title = "数据概览 · 1moji 管理后台";
      window.MojiAdminReady = true;
      window.dispatchEvent(new CustomEvent("moji:admin-ready", { detail: { user: state.me } }));
      await Promise.all([loadOverview(), loadUsers()]);
    } catch (error) {
      if (!error.handled) {
        showDenied("管理后台暂时不可用", error.message || "后台服务连接失败，请稍后刷新重试。", false);
      }
    }
  }

  window.MojiAdmin = { api, notify, showError, clearError, loadOverview };
  init();
})();
