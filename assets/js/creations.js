/* 1moji · 我的创作 */
(function () {
  const DATA = window.MOJI;
  const M = window.Moji;
  if (!DATA || !M) return;

  const { $, $$, escapeHtml, timeAgo, formatBytes } = M;
  const state = {
    tab: window.location.hash === "#history" ? "history" : "saved",
    videos: [],
    objectUrls: [],
    renderToken: 0,
    videoErrorShown: false,
  };

  const els = {
    savedGrid: $("#savedGrid"),
    savedEmpty: $("#savedEmpty"),
    historyList: $("#historyList"),
    historyEmpty: $("#historyEmpty"),
    savedPanel: $("#savedPanel"),
    historyPanel: $("#historyPanel"),
    savedCount: $("#savedCount"),
    historyCount: $("#historyCount"),
    savedBadge: $("#savedBadge"),
    historyBadge: $("#historyBadge"),
    clear: $("#clearCreations"),
  };

  function safeName(value) {
    return String(value || "1moji").replace(/[\\/:*?"<>|]+/g, "-").slice(0, 70);
  }

  function savedCard(record) {
    const title = record.caption || record.title || "我的表情";
    const when = record.createdAt ? timeAgo(record.createdAt) : "";
    const size = record.size ? ` · ${formatBytes(record.size)}` : "";
    return `
      <article class="saved-card">
        <div class="saved-preview">
          <span class="tape saved-tape" aria-hidden="true"></span>
          <img src="${escapeHtml(record.dataUrl)}" alt="${escapeHtml(title)}，由${escapeHtml(record.characterName || "自己")}生成" loading="lazy">
        </div>
        <div class="saved-body">
          <h3 class="saved-title">${escapeHtml(title)}</h3>
          <div class="saved-meta">
            <span class="tag">${escapeHtml(record.characterName || "原创 IP")}</span>
            <span>${escapeHtml(when)}${size}</span>
          </div>
          <div class="saved-actions">
            <button class="mini-btn" type="button" data-download-saved="${escapeHtml(record.id)}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>
              下载
            </button>
            <button class="mini-btn mini-btn--danger" type="button" data-delete-saved="${escapeHtml(record.id)}">删除</button>
          </div>
        </div>
      </article>`;
  }

  function videoCard(record) {
    const title = record.title || "我的 AI 短片";
    const url = URL.createObjectURL(record.blob);
    state.objectUrls.push(url);
    const duration = record.duration ? `${record.duration} 秒` : "AI 短片";
    const resolution = record.resolution ? ` · ${record.resolution}` : "";
    return `
      <article class="saved-card saved-card--video">
        <div class="saved-preview saved-preview--video">
          <video src="${escapeHtml(url)}" controls playsinline preload="metadata" aria-label="${escapeHtml(title)}，完整原版视频"></video>
          <span class="saved-original-badge">完整原版</span>
        </div>
        <div class="saved-body">
          <h3 class="saved-title">${escapeHtml(title)}</h3>
          <div class="saved-meta">
            <span class="tag">${escapeHtml(record.characterName || "原创 IP")}</span>
            <span>${escapeHtml(duration)}${escapeHtml(resolution)} · ${formatBytes(record.size || record.blob.size)}</span>
          </div>
          <div class="saved-meta">
            <span>自动保存 · ${escapeHtml(timeAgo(record.createdAt))}</span>
          </div>
          <div class="saved-actions">
            <button class="mini-btn" type="button" data-download-video="${escapeHtml(record.id)}">压缩下载</button>
            <button class="mini-btn" type="button" data-download-video-original="${escapeHtml(record.id)}">原版下载</button>
            <button class="mini-btn mini-btn--danger" type="button" data-delete-video="${escapeHtml(record.id)}">删除</button>
          </div>
        </div>
      </article>`;
  }

  function historyCard(entry) {
    const work = DATA.characters[entry.id];
    if (!work) return "";
    return `
      <a class="history-card" href="studio.html?character=${work.id}" aria-label="用${escapeHtml(work.name)}再做一套表情">
        <div class="history-thumb">
          <img src="${work.cover}" alt="${escapeHtml(work.name)}封面" loading="lazy">
        </div>
        <div class="history-body">
          <span class="history-kicker">上次浏览 · ${escapeHtml(timeAgo(entry.viewedAt))}</span>
          <h3>${escapeHtml(work.name)} · ${escapeHtml(work.subtitle)}</h3>
          <p>${escapeHtml(work.tagline)}</p>
        </div>
        <span class="history-arrow" aria-hidden="true">→</span>
      </a>`;
  }

  function historyRecords() {
    return M.getHistory().filter((entry) => DATA.characters[entry.id]);
  }

  function updateTabs() {
    $$('[data-creations-tab]').forEach((button) => {
      const active = button.dataset.creationsTab === state.tab;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    els.savedPanel.hidden = state.tab !== "saved";
    els.historyPanel.hidden = state.tab !== "history";
    els.clear.textContent = state.tab === "saved" ? "清空生成保存" : "清空浏览历史";
  }

  function revokeVideoUrls() {
    state.objectUrls.forEach((url) => URL.revokeObjectURL(url));
    state.objectUrls = [];
  }

  async function render() {
    const token = ++state.renderToken;
    let videos = [];
    try {
      videos = await M.getVideoCreations();
    } catch (error) {
      if (!state.videoErrorShown) {
        state.videoErrorShown = true;
        M.toast(`AI 短片读取失败：${error.message || error}`);
      }
    }
    if (token !== state.renderToken) return;
    state.videos = videos;
    revokeVideoUrls();

    const images = M.getSaved().map((record) => ({ ...record, kind: "image" }));
    const saved = [...images, ...videos].sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    const history = historyRecords();

    els.savedCount.textContent = String(saved.length);
    els.historyCount.textContent = String(history.length);
    els.savedBadge.hidden = saved.length === 0;
    els.savedBadge.textContent = String(saved.length);
    els.historyBadge.hidden = history.length === 0;
    els.historyBadge.textContent = String(history.length);

    els.savedGrid.innerHTML = saved
      .map((record) => (record.kind === "video" ? videoCard(record) : savedCard(record)))
      .join("");
    els.savedEmpty.hidden = saved.length > 0;
    els.savedGrid.hidden = saved.length === 0;

    els.historyList.innerHTML = history.map(historyCard).join("");
    els.historyEmpty.hidden = history.length > 0;
    els.historyList.hidden = history.length === 0;

    els.clear.disabled = state.tab === "saved" ? saved.length === 0 : history.length === 0;
    updateTabs();
  }

  function setTab(tab, withHash) {
    if (!["saved", "history"].includes(tab)) return;
    state.tab = tab;
    if (withHash) {
      try {
        history.replaceState(null, "", `#${tab}`);
      } catch (error) {
        // no-op
      }
    }
    updateTabs();
  }

  async function compressAndDownload(record, button) {
    const oldText = button.textContent;
    button.disabled = true;
    button.textContent = "正在压缩…";
    try {
      const filename = `1moji-${safeName(record.characterName)}-${safeName(record.id)}-压缩.mp4`;
      const result = await M.compressVideo(record.blob, filename);
      M.downloadBlob(result.blob, filename);
      M.toast(`下载前压缩完成：${formatBytes(result.originalSize)} → ${formatBytes(result.compressedSize)}，原版仍保留`);
    } catch (error) {
      M.toast(`压缩失败：${error.message || error}；可改用“原版下载”`);
    } finally {
      button.disabled = false;
      button.textContent = oldText;
    }
  }

  els.savedGrid.addEventListener("click", async (event) => {
    const download = event.target.closest("[data-download-saved]");
    if (download) {
      const record = M.getSaved().find((item) => item.id === download.dataset.downloadSaved);
      if (record) {
        M.downloadDataUrl(record.dataUrl, `1moji-${record.characterName || "sticker"}-${record.id}.png`);
        M.toast("已开始下载这枚表情");
      }
      return;
    }

    const videoDownload = event.target.closest("[data-download-video]");
    if (videoDownload) {
      const record = state.videos.find((item) => item.id === videoDownload.dataset.downloadVideo);
      if (record) await compressAndDownload(record, videoDownload);
      return;
    }

    const original = event.target.closest("[data-download-video-original]");
    if (original) {
      const record = state.videos.find((item) => item.id === original.dataset.downloadVideoOriginal);
      if (record) {
        M.downloadBlob(record.blob, `1moji-${safeName(record.characterName)}-${safeName(record.id)}-原版.mp4`);
        M.toast("已开始下载完整原版，未经过压缩");
      }
      return;
    }

    const removeVideo = event.target.closest("[data-delete-video]");
    if (removeVideo) {
      try {
        await M.removeVideoCreation(removeVideo.dataset.deleteVideo);
        await render();
        M.toast("已从我的创作移除这段短片");
      } catch (error) {
        M.toast(`删除失败：${error.message || error}`);
      }
      return;
    }

    const remove = event.target.closest("[data-delete-saved]");
    if (remove) {
      M.removeSaved(remove.dataset.deleteSaved);
      await render();
      M.toast("已从我的创作移除");
    }
  });

  $$('[data-creations-tab]').forEach((button) => {
    button.addEventListener("click", () => setTab(button.dataset.creationsTab, true));
  });

  els.clear.addEventListener("click", async () => {
    if (state.tab === "saved") {
      if (!M.getSaved().length && !state.videos.length) return;
      if (!window.confirm("清空全部图片和 AI 短片？此操作不可撤销。")) return;
      try {
        M.clearSaved();
        await M.clearVideoCreations();
        await render();
        M.toast("生成保存已清空");
      } catch (error) {
        M.toast(`清空失败：${error.message || error}`);
      }
    } else {
      if (!M.getHistory().length) return;
      if (!window.confirm("清空全部浏览历史？")) return;
      M.clearHistory();
      await render();
      M.toast("浏览历史已清空");
    }
  });

  window.addEventListener("hashchange", () => {
    setTab(window.location.hash === "#history" ? "history" : "saved");
  });

  window.addEventListener("storage", (event) => {
    if (event.key && event.key.indexOf("moji.") === 0) render();
  });
  window.addEventListener("moji:videos-changed", render);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) render();
  });
  window.addEventListener("pagehide", revokeVideoUrls);

  render();
})();
