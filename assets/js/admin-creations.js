/* 1moji · 管理后台：登录用户生成的作品只读浏览 */
(function () {
  const $ = (selector, root = document) => root.querySelector(selector);
  const state = { loaded: false, loading: false, records: [], stats: {} };

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function adminAsset(url) {
    return String(url || "").replace("/api/creation-objects/", "/api/admin/creation-objects/");
  }

  function kindLabel(kind) {
    return { ip: "IP 形象", pack: "表情包", video: "AI 短片" }[kind] || "作品";
  }

  function firstImage(record) {
    const direct = record.ipImage || record.ipOriginal || record.poster || record.cover || record.dataUrl;
    if (direct) return adminAsset(direct);
    const item = (record.items || []).find((entry) => entry && (entry.dataUrl || entry.thumb || entry.image));
    return item ? adminAsset(item.dataUrl || item.thumb || item.image) : "";
  }

  function videoUrl(record) {
    return adminAsset(record.videoUrl || record.objectUrl || (record.kind === "video" ? record.url : ""));
  }

  function card(item) {
    const record = item.record || {};
    const title = record.title || record.characterName || record.packName || item.title || "未命名作品";
    const owner = item.owner || {};
    const image = firstImage(record);
    const video = videoUrl(record);
    const media = video
      ? `<video class="admin-creation-media" controls preload="metadata" playsinline src="${escapeHtml(video)}"></video>`
      : (image
        ? `<img class="admin-creation-media" loading="lazy" src="${escapeHtml(image)}" alt="${escapeHtml(title)}">`
        : '<div class="admin-creation-media admin-creation-media--empty">无预览图</div>');
    const packs = item.kind === "pack" && Array.isArray(record.items) && record.items.length
      ? `<span class="admin-creation-meta">${record.items.length} 枚表情</span>` : "";
    const canPublish = Boolean(owner.id && item.id);
    const publish = canPublish
      ? `<button class="admin-creation-publish" type="button" data-publish-owner="${escapeHtml(owner.id)}" data-publish-id="${escapeHtml(item.id)}">${item.kind === "video" ? "上传封面到公开作品" : "上传到公开作品"}</button>`
      : "";
    const created = Number(item.updatedAt || item.createdAt || record.createdAt || 0);
    const date = created ? new Date(created).toLocaleString("zh-CN", {
      month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
    }) : "—";
    return `<article class="admin-creation-card" data-kind="${escapeHtml(item.kind)}">
      <div class="admin-creation-art">${media}</div>
      <div class="admin-creation-body">
        <div class="admin-creation-top"><span class="admin-creation-kind">${escapeHtml(kindLabel(item.kind))}</span><time datetime="${escapeHtml(date)}">${escapeHtml(date)}</time></div>
        <h3 title="${escapeHtml(title)}">${escapeHtml(title)}</h3>
        <p class="admin-creation-owner"><span class="admin-user-avatar" aria-hidden="true">${escapeHtml(Array.from(String(owner.displayName || "用户"))[0])}</span><b>${escapeHtml(owner.displayName || "未知用户")}</b><span>${escapeHtml(owner.username || owner.email || "")}</span></p>
        ${packs}
        ${publish}
        <code>${escapeHtml(item.id)}</code>
      </div>
    </article>`;
  }

  function render() {
    const grid = $("#adminCreationsGrid");
    const empty = $("#adminCreationsEmpty");
    if (!grid) return;
    grid.innerHTML = state.records.map(card).join("");
    empty.hidden = state.records.length !== 0;
    grid.hidden = state.records.length === 0;
    const stats = state.stats || {};
    $("#adminCreationsSummary").textContent = `${stats.creations || 0} 条作品 · ${stats.authors || 0} 位作者`;
  }

  async function load() {
    if (!window.MojiAdmin || state.loading) return;
    state.loading = true;
    state.loaded = true;
    const grid = $("#adminCreationsGrid");
    if (grid) grid.innerHTML = '<div class="admin-content-loading">正在读取用户作品…</div>';
    try {
      const query = new URLSearchParams({
        query: ($("#adminCreationsSearch") || {}).value || "",
        kind: ($("#adminCreationsKind") || {}).value || "",
      });
      const data = await window.MojiAdmin.api(`/api/admin/creations?${query.toString()}`);
      state.records = data.records || [];
      state.stats = data.stats || {};
      render();
      window.MojiAdmin.clearError();
    } catch (error) {
      if (!error.handled) window.MojiAdmin.showError(error.message);
      if (grid) grid.innerHTML = '<div class="admin-content-loading">读取用户作品失败，请刷新重试。</div>';
    } finally {
      state.loading = false;
    }
  }

  function bind() {
    const filters = $("#adminCreationsFilters");
    if (filters) filters.addEventListener("submit", (event) => { event.preventDefault(); load(); });
    const kind = $("#adminCreationsKind");
    if (kind) kind.addEventListener("change", load);
    const reset = $("#resetAdminCreations");
    if (reset) reset.addEventListener("click", () => {
      const search = $("#adminCreationsSearch");
      if (search) search.value = "";
      if (kind) kind.value = "";
      load();
    });
    const refresh = $("#refreshAdminCreations");
    if (refresh) refresh.addEventListener("click", load);
    const grid = $("#adminCreationsGrid");
    if (grid) grid.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-publish-id]");
      if (!button || !window.MojiAdmin) return;
      if (!window.confirm("把这条用户作品复制到公开作品管理吗？会创建一套未上架的草稿，原作品不会被修改。")) return;
      button.disabled = true;
      const original = button.textContent;
      button.textContent = "正在上传…";
      try {
        const data = await window.MojiAdmin.api("/api/admin/creations/publish", {
          method: "POST",
          body: {
            ownerUserId: Number(button.dataset.publishOwner),
            id: button.dataset.publishId,
          },
        });
        window.MojiAdmin.notify(data.warning || "已上传到公开作品管理，可在作品管理中编辑并上架");
        window.dispatchEvent(new CustomEvent("moji:admin-content-refresh"));
        button.textContent = "已上传";
      } catch (error) {
        if (!error.handled) window.MojiAdmin.showError(error.message);
        button.disabled = false;
        button.textContent = original;
      }
    });
    document.addEventListener("click", (event) => {
      const nav = event.target.closest('[data-section="creationsSection"]');
      if (nav) load();
    });
  }

  window.addEventListener("moji:admin-ready", () => { if (!state.loaded) load(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
  if (window.MojiAdminReady && !state.loaded) load();
})();
