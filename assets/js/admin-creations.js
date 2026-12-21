/* 1moji · 管理后台：用户生成作品（按 IP 聚合，点开查看表情包/短片） */
(function () {
  const $ = (selector, root = document) => root.querySelector(selector);
  const state = { loaded: false, loading: false, records: [], groups: [], stats: {} };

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

  function buildGroups(records) {
    const groups = [];
    const byId = new Map();
    records.filter((item) => item.kind === "ip").forEach((item) => {
      const record = item.record || {};
      const group = {
        key: item.id,
        ip: {
          ...record,
          id: item.id,
          title: item.title || record.title || record.characterName || "用户 IP",
          characterName: record.characterName || item.title || "用户 IP",
          owner: item.owner || {},
        },
        children: [],
        virtual: false,
        owner: item.owner || {},
      };
      groups.push(group);
      byId.set(item.id, group);
    });
    records.filter((item) => item.kind !== "ip").forEach((item) => {
      const ipId = item.record && item.record.ipId;
      let group = ipId ? byId.get(ipId) : null;
      if (!group) {
        const key = ipId || "__orphan__";
        group = { key, ip: {
          id: key,
          kind: "ip",
          characterName: (item.record && item.record.characterName) || (ipId ? "未找到 IP" : "未归入 IP 的作品"),
          title: (item.record && item.record.characterName) || (ipId ? "未找到 IP" : "未归入 IP 的作品"),
          ipImage: firstImage(item.record || {}),
          createdAt: item.createdAt,
        }, children: [], virtual: true, owner: item.owner || {} };
        groups.push(group);
        byId.set(key, group);
      }
      group.children.push(item);
    });
    return groups;
  }

  function groupMatches(group, query, kind) {
    if (kind) {
      if (kind === "ip") return true;
      if (!group.children.some((child) => child.kind === kind)) return false;
    }
    if (!query) return true;
    const values = [group.ip.characterName, group.ip.title, group.ip.id, group.owner && group.owner.displayName, group.owner && group.owner.username];
    group.children.forEach((child) => {
      values.push(child.id, child.title, child.record && child.record.characterName);
      (child.record && child.record.items || []).forEach((entry) => values.push(entry.label));
    });
    return values.filter(Boolean).join(" ").toLowerCase().includes(query);
  }

  function card(group) {
    const ip = group.ip;
    const owner = group.owner || ip.owner || {};
    const image = firstImage(ip);
    const packs = group.children.filter((child) => child.kind === "pack").length;
    const videos = group.children.filter((child) => child.kind === "video").length;
    const title = ip.characterName || ip.title || "未命名 IP";
    const canUpload = !group.virtual && owner.id && group.key;
    return `<article class="admin-creation-card admin-creation-card--ip">
      <button class="admin-creation-art admin-creation-art--button" type="button" data-open-creation="${escapeHtml(group.key)}" aria-label="查看 ${escapeHtml(title)} 的表情包和短片">
        ${image ? `<img class="admin-creation-media" loading="lazy" src="${escapeHtml(image)}" alt="${escapeHtml(title)}">` : '<div class="admin-creation-media admin-creation-media--empty">无预览图</div>'}
        <span class="admin-creation-open-hint">点击查看 IP 作品</span>
      </button>
      <div class="admin-creation-body">
        <div class="admin-creation-top"><span class="admin-creation-kind">IP 形象</span><time>${escapeHtml(group.children.length ? `${packs} 套表情包 · ${videos} 个短片` : "暂无表情包")}</time></div>
        <h3 title="${escapeHtml(title)}">${escapeHtml(title)}</h3>
        <p class="admin-creation-owner"><span class="admin-user-avatar" aria-hidden="true">${escapeHtml(Array.from(String(owner.displayName || owner.username || "用户"))[0])}</span><b>${escapeHtml(owner.displayName || "未知用户")}</b><span>${escapeHtml(owner.username || owner.email || "")}</span></p>
        ${canUpload ? `<button class="admin-creation-publish" type="button" data-publish-owner="${escapeHtml(owner.id)}" data-publish-id="${escapeHtml(group.key)}" data-include-children="1">上传 IP 和表情包到公开作品</button>` : ""}
        <code>${escapeHtml(group.key)}</code>
      </div>
    </article>`;
  }

  function itemCard(item, index) {
    const label = item.label || `表情 ${index + 1}`;
    const image = adminAsset(item.dataUrl || item.thumb || item.image || "");
    const video = adminAsset(item.videoObjectUrl || item.videoUrl || "");
    const media = video
      ? `<video class="admin-creation-item-media" controls preload="metadata" playsinline src="${escapeHtml(video)}"></video>`
      : image
        ? `<img class="admin-creation-item-media" loading="lazy" src="${escapeHtml(image)}" alt="${escapeHtml(label)}">`
        : '<div class="admin-creation-item-media admin-creation-media--empty">无预览</div>';
    return `<article class="admin-creation-item"><div class="admin-creation-item-art">${media}</div><b>${escapeHtml(label)}</b></article>`;
  }

  function detailHtml(group) {
    const packs = group.children.filter((child) => child.kind === "pack");
    const videos = group.children.filter((child) => child.kind === "video");
    const ip = group.ip;
    let html = `<div class="admin-creation-detail-ip">${firstImage(ip) ? `<img src="${escapeHtml(firstImage(ip))}" alt="${escapeHtml(ip.characterName || "IP")}">` : ""}<div><b>${escapeHtml(ip.characterName || ip.title || "IP 形象")}</b><span>IP ID：${escapeHtml(group.key)}</span></div></div>`;
    if (!packs.length && !videos.length) {
      html += '<div class="admin-creation-detail-empty">这个 IP 还没有生成表情包或 AI 短片。</div>';
      return html;
    }
    packs.forEach((child, packIndex) => {
      const record = child.record || {};
      const items = record.items || [];
      html += `<section class="admin-creation-detail-section"><header><div><p class="section-kicker">STICKER PACK ${packIndex + 1}</p><h3>${escapeHtml(record.packName || record.title || record.characterName || `表情包 ${packIndex + 1}`)}</h3></div><span class="admin-soft-badge">${items.length} 枚</span></header><div class="admin-creation-item-grid">${items.map(itemCard).join("") || '<div class="admin-creation-detail-empty">没有逐枚表情记录</div>'}</div></section>`;
    });
    videos.forEach((child, videoIndex) => {
      const record = child.record || {};
      const src = videoUrl(record);
      html += `<section class="admin-creation-detail-section"><header><div><p class="section-kicker">AI CLIP ${videoIndex + 1}</p><h3>${escapeHtml(record.title || `AI 短片 ${videoIndex + 1}`)}</h3></div></header><video class="admin-creation-detail-video" controls preload="metadata" playsinline src="${escapeHtml(src)}"></video></section>`;
    });
    return html;
  }

  function render() {
    const grid = $("#adminCreationsGrid");
    const empty = $("#adminCreationsEmpty");
    if (!grid) return;
    const query = String(($("#adminCreationsSearch") || {}).value || "").trim().toLowerCase();
    const kind = ($("#adminCreationsKind") || {}).value || "";
    const groups = state.groups.filter((group) => groupMatches(group, query, kind));
    grid.innerHTML = groups.map(card).join("");
    empty.hidden = groups.length !== 0;
    grid.hidden = groups.length === 0;
    const stats = state.stats || {};
    $("#adminCreationsSummary").textContent = `${state.groups.length} 个 IP · ${stats.creations || 0} 条记录`;
  }

  async function load() {
    if (!window.MojiAdmin || state.loading) return;
    state.loading = true;
    state.loaded = true;
    const grid = $("#adminCreationsGrid");
    if (grid) grid.innerHTML = '<div class="admin-content-loading">正在读取用户作品…</div>';
    try {
      const data = await window.MojiAdmin.api("/api/admin/creations");
      state.records = data.records || [];
      state.groups = buildGroups(state.records);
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

  function openGroup(key) {
    const group = state.groups.find((item) => item.key === key);
    const dialog = $("#adminCreationDialog");
    if (!group || !dialog) return;
    $("#adminCreationDialogTitle").textContent = group.ip.characterName || group.ip.title || "IP 形象";
    const owner = group.owner || group.ip.owner || {};
    $("#adminCreationDialogMeta").textContent = `${owner.displayName || "未知用户"} · ${group.children.length} 条作品记录`;
    $("#adminCreationDialogContent").innerHTML = detailHtml(group);
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.hidden = false;
  }

  function bind() {
    const filters = $("#adminCreationsFilters");
    if (filters) filters.addEventListener("submit", (event) => { event.preventDefault(); render(); });
    const search = $("#adminCreationsSearch");
    if (search) search.addEventListener("input", render);
    const kind = $("#adminCreationsKind");
    if (kind) kind.addEventListener("change", render);
    const reset = $("#resetAdminCreations");
    if (reset) reset.addEventListener("click", () => {
      if (search) search.value = "";
      if (kind) kind.value = "";
      render();
    });
    const refresh = $("#refreshAdminCreations");
    if (refresh) refresh.addEventListener("click", load);
    const grid = $("#adminCreationsGrid");
    if (grid) grid.addEventListener("click", async (event) => {
      const opener = event.target.closest("[data-open-creation]");
      if (opener) { openGroup(opener.dataset.openCreation); return; }
      const button = event.target.closest("[data-publish-id]");
      if (!button || !window.MojiAdmin) return;
      if (!window.confirm("把这条用户 IP 和表情包复制到公开作品管理吗？会创建一套未上架的草稿，原作品不会被修改。")) return;
      button.disabled = true;
      const original = button.textContent;
      button.textContent = "正在上传…";
      try {
        const data = await window.MojiAdmin.api("/api/admin/creations/publish", {
          method: "POST",
          body: {
            ownerUserId: Number(button.dataset.publishOwner),
            id: button.dataset.publishId,
            includeChildren: button.dataset.includeChildren === "1",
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
    const dialog = $("#adminCreationDialog");
    if (dialog) {
      $("#closeAdminCreationDialog").addEventListener("click", () => dialog.close());
      dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    }
  }

  window.addEventListener("moji:admin-ready", () => { if (!state.loaded) load(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
  if (window.MojiAdminReady && !state.loaded) load();
})();
