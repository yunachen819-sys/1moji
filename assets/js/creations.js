/* 1moji · 我的创作 */
(function () {
  const DATA = window.MOJI;
  const M = window.Moji;
  if (!DATA || !M) return;

  const { $, $$, escapeHtml, timeAgo, formatBytes } = M;
  const state = {
    tab: window.location.hash === "#history" ? "history" : "saved",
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
            <button class="mini-btn" type="button" data-download-saved="${record.id}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>
              下载
            </button>
            <button class="mini-btn mini-btn--danger" type="button" data-delete-saved="${record.id}">删除</button>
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

  function savedRecords() {
    return M.getSaved();
  }

  function historyRecords() {
    return M.getHistory()
      .filter((entry) => DATA.characters[entry.id]);
  }

  function updateTabs() {
    $$("[data-creations-tab]").forEach((button) => {
      const active = button.dataset.creationsTab === state.tab;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    els.savedPanel.hidden = state.tab !== "saved";
    els.historyPanel.hidden = state.tab !== "history";
    els.clear.textContent = state.tab === "saved" ? "清空生成保存" : "清空浏览历史";
  }

  function render() {
    const saved = savedRecords();
    const history = historyRecords();

    els.savedCount.textContent = String(saved.length);
    els.historyCount.textContent = String(history.length);

    if (saved.length) {
      els.savedBadge.hidden = false;
      els.savedBadge.textContent = String(saved.length);
    } else {
      els.savedBadge.hidden = true;
    }
    if (history.length) {
      els.historyBadge.hidden = false;
      els.historyBadge.textContent = String(history.length);
    } else {
      els.historyBadge.hidden = true;
    }

    els.savedGrid.innerHTML = saved.map(savedCard).join("");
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

  els.savedGrid.addEventListener("click", (event) => {
    const download = event.target.closest("[data-download-saved]");
    if (download) {
      const record = M.getSaved().find((item) => item.id === download.dataset.downloadSaved);
      if (record) {
        M.downloadDataUrl(record.dataUrl, `1moji-${record.characterName || "sticker"}-${record.id}.png`);
        M.toast("已开始下载这枚表情");
      }
      return;
    }
    const remove = event.target.closest("[data-delete-saved]");
    if (remove) {
      M.removeSaved(remove.dataset.deleteSaved);
      render();
      M.toast("已从我的创作移除");
    }
  });

  $$("[data-creations-tab]").forEach((button) => {
    button.addEventListener("click", () => setTab(button.dataset.creationsTab, true));
  });

  els.clear.addEventListener("click", () => {
    if (state.tab === "saved") {
      if (!M.getSaved().length) return;
      if (!window.confirm("清空全部生成保存？此操作不可撤销。")) return;
      M.clearSaved();
      render();
      M.toast("生成保存已清空");
    } else {
      if (!M.getHistory().length) return;
      if (!window.confirm("清空全部浏览历史？")) return;
      M.clearHistory();
      render();
      M.toast("浏览历史已清空");
    }
  });

  window.addEventListener("hashchange", () => {
    setTab(window.location.hash === "#history" ? "history" : "saved");
  });

  window.addEventListener("storage", (event) => {
    if (event.key && event.key.indexOf("moji.") === 0) render();
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) render();
  });

  render();
})();
