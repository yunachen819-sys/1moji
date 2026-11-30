/* 1moji · home / gallery page */
(function () {
  const DATA = window.MOJI;
  const M = window.Moji;
  const { $, $$, escapeHtml, timeAgo, formatBytes } = M;

  if (!DATA || !M) return;

  const state = {
    tab: "works",
    filter: "all",
    query: "",
    activeWork: null,
  };

  const els = {
    grid: $("#worksGrid"),
    empty: $("#libraryEmpty"),
    emptyTitle: $("#emptyTitle"),
    emptyText: $("#emptyText"),
    emptyAction: $("#emptyAction"),
    count: $("#libraryCount"),
    savedTabCount: $("#savedTabCount"),
    worksTools: $("#worksTools"),
    recordTools: $("#recordTools"),
    recordHint: $("#recordHint"),
    clearRecord: $("#clearRecord"),
    cta: $("#libraryCta"),
    modal: $("#workModal"),
    modalCover: $("#modalCover"),
    modalArt: $("#modalArt"),
    modalArtText: $("#modalArtText"),
    modalKicker: $("#modalKicker"),
    modalTitle: $("#modalTitle"),
    modalSub: $("#modalSub"),
    modalDesc: $("#modalDesc"),
    modalTags: $("#modalTags"),
    modalStickers: $("#modalStickers"),
    modalGenerate: $("#modalGenerate"),
    modalShuffle: $("#modalShuffle"),
    modalStickerCount: $("#modalStickerCount"),
  };

  /* ---------------- work cards ---------------- */

  function workCard(work, options = {}) {
    const fromHistory = Boolean(options.historyAt);
    const detailLine = fromHistory
      ? `上次浏览 · ${timeAgo(options.historyAt)}`
      : `${work.count} 枚 · 原创 IP`;
    return `
      <a class="work-card${fromHistory ? " work-card--history" : ""}"
         href="studio.html?character=${work.id}"
         data-work="${work.id}"
         aria-label="查看《${escapeHtml(work.title)}》的 ${work.count} 枚表情">
        <div class="work-cover">
          <span class="tape work-tape" aria-hidden="true"></span>
          <img src="${work.cover}" alt="${escapeHtml(work.name)}表情包封面" loading="lazy">
          <span class="work-no">NO.${work.no}</span>
          <span class="work-count">${work.count} 枚</span>
          ${work.isNew ? '<span class="work-new" aria-label="新作品">NEW</span>' : ""}
        </div>
        <div class="work-body">
          <div class="work-title-row">
            <h3 class="work-title">${escapeHtml(work.name)} · ${escapeHtml(work.subtitle)}<small>${escapeHtml(work.latin)} / ORIGINAL IP</small></h3>
            <span class="work-index" aria-hidden="true">${work.no}</span>
          </div>
          <p class="work-tagline">${escapeHtml(work.tagline)}</p>
          <div class="work-tags">${work.tags.map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join("")}</div>
          <div class="work-foot">
            <span>${detailLine}</span>
            <span class="work-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M4 12h16M14 6l6 6-6 6"/></svg>
            </span>
          </div>
        </div>
      </a>`;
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
            <button class="mini-btn" type="button" data-download-saved="${record.id}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>
              下载
            </button>
            <button class="mini-btn mini-btn--danger" type="button" data-delete-saved="${record.id}">删除</button>
          </div>
        </div>
      </article>`;
  }

  /* ---------------- rendering ---------------- */

  function setEmpty(config) {
    els.empty.hidden = false;
    els.emptyTitle.textContent = config.title;
    els.emptyText.textContent = config.text;
    els.emptyAction.textContent = config.actionLabel;
    els.emptyAction.href = config.actionHref || "#library";
    els.emptyAction.dataset.action = config.action || "";
    els.emptyAction.className = config.action === "reset" ? "btn btn--paper" : "btn btn--yellow";
    els.grid.innerHTML = "";
    els.cta.hidden = true;
  }

  function clearEmpty() {
    els.empty.hidden = true;
    els.cta.hidden = state.tab !== "works";
  }

  function renderWorks() {
    const works = DATA.order
      .map((id) => DATA.characters[id])
      .filter((work) => state.filter === "all" || work.id === state.filter)
      .filter((work) => {
        const needle = state.query.trim().toLowerCase();
        if (!needle) return true;
        const haystack = [
          work.name,
          work.title,
          work.subtitle,
          work.tagline,
          work.description,
          ...work.tags,
          ...work.stickers.map((s) => s.label),
          ...work.stickers.flatMap((s) => s.moods),
        ].join(" ").toLowerCase();
        return haystack.includes(needle);
      });

    if (!works.length) {
      setEmpty({
        title: "没有找到这一枚",
        text: "换个关键词，或者清空筛选再看看。三只小家伙都还在这里。",
        action: "reset",
        actionLabel: "清空筛选",
      });
      return;
    }

    clearEmpty();
    els.grid.innerHTML = works.map((work) => workCard(work)).join("");
  }

  function renderHistory() {
    const history = M.getHistory()
      .map((entry) => ({ entry, work: DATA.characters[entry.id] }))
      .filter((item) => item.work);

    if (!history.length) {
      setEmpty({
        title: "还没有逛过的作品",
        text: "点开任意一套作品，它就会自动出现在这里。浏览记录只保存在你的浏览器里。",
        action: "worksTab",
        actionLabel: "去逛逛作品",
      });
      return;
    }

    clearEmpty();
    els.cta.hidden = true;
    els.grid.innerHTML = history
      .map(({ entry, work }) => workCard(work, { historyAt: entry.viewedAt }))
      .join("");
  }

  function renderSaved() {
    const saved = M.getSaved();
    if (!saved.length) {
      setEmpty({
        title: "还没有保存过表情",
        text: "在生成工作台捏好一枚，点“存进作品集”，它就会乖乖躺在这里。",
        action: "studio",
        actionLabel: "去生成一枚",
        actionHref: "studio.html",
      });
      return;
    }

    clearEmpty();
    els.cta.hidden = true;
    els.grid.innerHTML = saved.map(savedCard).join("");
  }

  function updateCounts() {
    const history = M.getHistory().filter((entry) => DATA.characters[entry.id]);
    const saved = M.getSaved();
    if (state.tab === "works") {
      els.count.textContent = `0${DATA.order.length} 套 · ${DATA.totalStickers} 枚`;
      els.worksTools.hidden = false;
      els.recordTools.hidden = true;
    } else if (state.tab === "history") {
      els.count.textContent = `${history.length} 条浏览记录`;
      els.worksTools.hidden = true;
      els.recordTools.hidden = false;
      els.recordHint.textContent = history.length ? `最近看过 ${history.length} 套作品` : "还没有浏览记录";
      els.clearRecord.textContent = "清空浏览历史";
    } else {
      els.count.textContent = `${saved.length} 枚生成保存`;
      els.worksTools.hidden = true;
      els.recordTools.hidden = false;
      els.recordHint.textContent = saved.length ? "这些是你亲手捏出来的" : "还没有保存过生成内容";
      els.clearRecord.textContent = "清空生成保存";
    }

    if (saved.length) {
      els.savedTabCount.hidden = false;
      els.savedTabCount.textContent = String(saved.length);
    } else {
      els.savedTabCount.hidden = true;
    }
  }

  function render() {
    updateCounts();
    if (state.tab === "works") renderWorks();
    else if (state.tab === "history") renderHistory();
    else renderSaved();
    $$(".tab").forEach((tab) => {
      const active = tab.dataset.tab === state.tab;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });
    $$(".subnav button").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.tab === state.tab);
    });
  }

  function setTab(tab, options = {}) {
    if (!["works", "history", "saved"].includes(tab)) return;
    state.tab = tab;
    render();
    if (options.scroll !== false) {
      document.getElementById("library").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  /* ---------------- work modal ---------------- */

  function openWork(id, options = {}) {
    const work = DATA.characters[id];
    if (!work) return;
    state.activeWork = id;

    els.modalCover.src = work.cover;
    els.modalCover.alt = `${work.name}表情包封面`;
    els.modalArt.style.background = work.theme;
    els.modalArtText.textContent = `${work.count} 枚表情 · 原创 IP`;
    els.modalKicker.textContent = `PACK ${work.no} / 03 · ${work.latin}`;
    els.modalTitle.textContent = work.title;
    els.modalSub.textContent = `${work.note} · ${work.count} 枚表情`;
    els.modalDesc.textContent = work.description;
    els.modalTags.innerHTML = work.tags.map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join("");
    els.modalStickers.innerHTML = work.stickers
      .map(
        (sticker) => `
        <div class="sticker-tile">
          <img src="${sticker.src}" alt="${escapeHtml(sticker.label)}" loading="lazy">
          <span>${escapeHtml(sticker.label)}</span>
        </div>`
      )
      .join("");
    els.modalStickerCount.textContent = `共 ${work.stickers.length} 枚`;
    els.modalGenerate.href = `studio.html?character=${work.id}`;

    if (options.record !== false) {
      M.addHistory(id);
      if (state.tab === "history") render();
      updateCounts();
    }

    if (typeof els.modal.showModal === "function") {
      if (!els.modal.open) els.modal.showModal();
    } else {
      els.modal.setAttribute("open", "");
    }
  }

  function closeModal() {
    if (els.modal.open && typeof els.modal.close === "function") els.modal.close();
    else els.modal.removeAttribute("open");
  }

  function shuffleWork() {
    const ids = DATA.order.filter((id) => id !== state.activeWork);
    const next = ids[Math.floor(Math.random() * ids.length)];
    if (next) openWork(next);
  }

  /* ---------------- hero reel ---------------- */

  const reel = {
    index: 0,
    playing: true,
    video: $("#reelVideo"),
    dots: $("#reelDots"),
    title: $("#reelTitle"),
    tag: $("#reelTag"),
    counter: $("#reelIndex"),
    toggle: $("#reelToggle"),
    icon: $("#reelToggleIcon"),
    sound: $("#reelSound"),
    sticker: $("#heroSticker"),
  };

  function setReelIcon(playing) {
    if (!reel.icon) return;
    reel.icon.innerHTML = playing
      ? '<path d="M8 5v14M16 5v14"/>'
      : '<path d="M8 5l11 7-11 7V5Z"/>';
    reel.toggle.setAttribute("aria-label", playing ? "暂停短片" : "播放短片");
    reel.sticker.setAttribute("aria-label", playing ? "暂停短片" : "播放短片");
  }

  function updateReelUI(index) {
    const clip = DATA.clips[index];
    if (!clip) return;
    reel.title.textContent = clip.title;
    reel.tag.textContent = clip.tag;
    reel.counter.textContent = `REEL ${String(index + 1).padStart(2, "0")} / 08`;
    reel.dots.querySelectorAll("button").forEach((dot, dotIndex) => {
      dot.classList.toggle("is-active", dotIndex === index);
      dot.setAttribute("aria-selected", dotIndex === index ? "true" : "false");
    });
  }

  function loadClip(index, autoplay = true) {
    const clip = DATA.clips[index];
    if (!clip || !reel.video) return;
    reel.index = index;
    const sticker = DATA.characters.maodan.stickers.find((s) => s.id === clip.sticker);
    if (sticker) reel.video.poster = sticker.src;
    reel.video.src = `assets/video/${String(index + 1).padStart(2, "0")}.mp4`;
    reel.video.load();
    updateReelUI(index);
    if (autoplay) {
      reel.video.play().then(() => {
        reel.playing = true;
        setReelIcon(true);
      }).catch(() => {
        reel.playing = false;
        setReelIcon(false);
      });
    }
  }

  function nextClip() {
    loadClip((reel.index + 1) % DATA.clips.length, true);
  }

  function toggleReel() {
    if (!reel.video || !reel.video.src) return;
    if (reel.video.paused) {
      reel.video.play().then(() => {
        reel.playing = true;
        setReelIcon(true);
      }).catch(() => {});
    } else {
      reel.video.pause();
      reel.playing = false;
      setReelIcon(false);
    }
  }

  function initReel() {
    if (!reel.video) return;
    DATA.clips.forEach((clip, index) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-label", `播放第 ${index + 1} 段：${clip.title}`);
      if (index === 0) dot.classList.add("is-active");
      dot.addEventListener("click", () => loadClip(index, true));
      reel.dots.appendChild(dot);
    });
    reel.video.addEventListener("ended", nextClip);
    reel.video.addEventListener("play", () => {
      reel.playing = true;
      setReelIcon(true);
    });
    reel.video.addEventListener("pause", () => {
      reel.playing = false;
      setReelIcon(false);
    });
    reel.video.addEventListener("error", () => {
      // Keep the poster visible if a clip cannot be decoded.
      reel.video.controls = false;
    });
    reel.toggle.addEventListener("click", toggleReel);
    reel.sticker.addEventListener("click", toggleReel);
    reel.sound.addEventListener("click", () => {
      reel.video.muted = !reel.video.muted;
      reel.sound.setAttribute("aria-label", reel.video.muted ? "打开声音" : "关闭声音");
      reel.sound.style.background = reel.video.muted ? "" : "var(--yellow)";
      M.toast(reel.video.muted ? "短片已静音" : "短片声音已打开");
    });
    loadClip(0, true);
  }

  /* ---------------- events ---------------- */

  function initEvents() {
    // tabs
    $$("[data-tab]").forEach((tab) => {
      tab.addEventListener("click", () => setTab(tab.dataset.tab));
    });

    // filters
    $$(".chip[data-filter]").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.filter = chip.dataset.filter;
        $$(".chip[data-filter]").forEach((item) => item.classList.toggle("is-active", item === chip));
        renderWorks();
      });
    });

    // search
    const search = $("#searchInput");
    search.addEventListener("input", () => {
      state.query = search.value;
      renderWorks();
    });

    // cards (works + history)
    els.grid.addEventListener("click", (event) => {
      const workLink = event.target.closest("[data-work]");
      if (workLink) {
        event.preventDefault();
        openWork(workLink.dataset.work);
        return;
      }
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
        M.toast("已从作品集移除");
      }
    });

    // empty-state action
    els.emptyAction.addEventListener("click", (event) => {
      if (els.emptyAction.dataset.action === "reset") {
        event.preventDefault();
        state.filter = "all";
        state.query = "";
        search.value = "";
        $$(".chip[data-filter]").forEach((chip) => chip.classList.toggle("is-active", chip.dataset.filter === "all"));
        renderWorks();
        document.getElementById("library").scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (els.emptyAction.dataset.action === "worksTab") {
        event.preventDefault();
        setTab("works");
      }
    });

    // clear records
    els.clearRecord.addEventListener("click", () => {
      if (state.tab === "history") {
        if (!M.getHistory().length) return;
        if (!window.confirm("清空全部浏览历史？")) return;
        M.clearHistory();
        render();
        M.toast("浏览历史已清空");
      } else {
        if (!M.getSaved().length) return;
        if (!window.confirm("清空全部生成保存？此操作不可撤销。")) return;
        M.clearSaved();
        render();
        M.toast("生成保存已清空");
      }
    });

    // modal
    $("#modalClose").addEventListener("click", closeModal);
    els.modal.addEventListener("click", (event) => {
      if (event.target === els.modal) closeModal();
    });
    els.modalShuffle.addEventListener("click", shuffleWork);

    // random
    $("#randomWork").addEventListener("click", () => {
      const id = DATA.order[Math.floor(Math.random() * DATA.order.length)];
      openWork(id);
    });

    // hash shortcuts
    if (window.location.hash === "#saved") {
      setTab("saved", { scroll: false });
      setTimeout(() => document.getElementById("library").scrollIntoView({ behavior: "smooth", block: "start" }), 160);
    }
    if (window.location.hash === "#history") {
      setTab("history", { scroll: false });
      setTimeout(() => document.getElementById("library").scrollIntoView({ behavior: "smooth", block: "start" }), 160);
    }
    if (window.location.hash === "#library") {
      setTimeout(() => document.getElementById("library").scrollIntoView({ behavior: "smooth", block: "start" }), 160);
    }

    // keep tabs in sync across browser tabs
    window.addEventListener("storage", (event) => {
      if (event.key && event.key.indexOf("moji.") === 0) render();
    });

    // returning from the studio may restore this page from bfcache
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) render();
    });
  }

  /* ---------------- boot ---------------- */

  initReel();
  initEvents();
  render();
})();
