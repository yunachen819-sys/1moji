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
    topNote: $(".top-note"),
    handNote: $(".hand-note"),
    filters: $("#filters"),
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
          <img src="${escapeHtml(work.cover)}" alt="${escapeHtml(work.name)}表情包封面" loading="lazy">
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
          <div class="work-tags">${(work.tags || []).map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join("")}</div>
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
          ...(work.tags || []),
          ...(work.stickers || []).map((s) => s.label),
          ...(work.stickers || []).flatMap((s) => s.moods),
        ].join(" ").toLowerCase();
        return haystack.includes(needle);
      });

    if (!works.length) {
      setEmpty({
        title: "没有找到这一枚",
        text: "换个关键词，或者清空筛选再看看。",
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
        text: "在生成工作台捏好一枚，点“存进我的创作”，它就会乖乖躺在这里。",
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

  function renderFilters() {
    if (!els.filters) return;
    els.filters.innerHTML = '<button class="chip is-active" type="button" data-filter="all">全部</button>' + DATA.order.map((id) => {
      const work = DATA.characters[id];
      return `<button class="chip" type="button" data-filter="${escapeHtml(id)}">${escapeHtml(work.name)}</button>`;
    }).join("");
  }

  function updateCounts() {
    const history = M.getHistory().filter((entry) => DATA.characters[entry.id]);
    const saved = M.getSaved();
    if (state.tab === "works") {
      els.count.textContent = `${String(DATA.order.length).padStart(2, "0")} 套 · ${DATA.totalStickers} 枚`;
      if (els.topNote) els.topNote.textContent = `${DATA.order.length} 套原创 IP · ${DATA.totalStickers} 枚表情`;
      if (els.handNote) els.handNote.innerHTML = `${DATA.order.length} 个小家伙，<br>滑着看`;
      els.worksTools.hidden = false;
      if (els.recordTools) els.recordTools.hidden = true;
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

    if (els.savedTabCount) {
      if (saved.length) {
        els.savedTabCount.hidden = false;
        els.savedTabCount.textContent = String(saved.length);
      } else {
        els.savedTabCount.hidden = true;
      }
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
    els.modalKicker.textContent = `PACK ${work.no} / ${String(DATA.order.length).padStart(2, "0")} · ${work.latin}`;
    els.modalTitle.textContent = work.title;
    els.modalSub.textContent = `${work.note} · ${work.count} 枚表情`;
    els.modalDesc.textContent = work.description;
    els.modalTags.innerHTML = (work.tags || []).map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join("");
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
    muted: true,
    cards: [],
    dots: [],
    stack: $("#reelStack"),
    toggle: $("#reelToggle"),
    icon: $("#reelToggleIcon"),
    sound: $("#reelSound"),
    counter: $("#reelIndex"),
    dotsBox: $("#reelDots"),
    suppressClickUntil: 0,
  };

  function setReelIcon(playing) {
    if (!reel.icon || !reel.toggle) return;
    reel.icon.innerHTML = playing
      ? '<path d="M8 5v14M16 5v14"/>'
      : '<path d="M8 5l11 7-11 7V5Z"/>';
    reel.toggle.setAttribute("aria-label", playing ? "暂停循环" : "播放循环");
  }

  function clipsFor(char) {
    if (char.id === "maodan") {
      return DATA.clips.map((clip, index) => {
        const sticker = char.stickers.find((item) => item.id === clip.sticker) || char.stickers[0];
        return {
          label: clip.title.split(" · ").slice(1).join(" · "),
          tag: clip.tag,
          src: `assets/video/${String(index + 1).padStart(2, "0")}.mp4`,
          poster: sticker.src,
        };
      });
    }
    return char.stickers.slice(0, 8).map((sticker, index) => ({
      label: sticker.label,
      tag: `#${sticker.moods[0]}`,
      src: `assets/video/${char.id}/${String(index + 1).padStart(2, "0")}.mp4?v=20261203-1`,
      poster: sticker.src,
    }));
  }

  function createReelCard(char) {
    const clips = clipsFor(char);
    const first = clips[0];
    const card = document.createElement("article");
    card.className = `reel-card reel-card--${char.id}`;
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `把${char.name}转到最前面`);
    card.style.setProperty("--reel-bg", char.theme);
    card.innerHTML = `
      <span class="tape" aria-hidden="true"></span>
      <div class="reel-card-head">
        <span class="reel-card-name">${escapeHtml(char.name)}</span>
        <span class="reel-card-live">● LIVE</span>
      </div>
      <div class="reel-card-frame">
        <video class="reel-card-video" muted playsinline preload="auto" poster="${escapeHtml(first.poster)}" aria-label="${escapeHtml(char.name)}表情短片"></video>
        <video class="reel-card-video" muted playsinline preload="auto" poster="${escapeHtml(first.poster)}" aria-label="${escapeHtml(char.name)}表情短片"></video>
        <span class="reel-card-no">01</span>
      </div>
      <div class="reel-card-caption">
        <span class="reel-card-label">${escapeHtml(first.label)}</span>
        <span class="reel-card-tag">${escapeHtml(first.tag)}</span>
      </div>
      <div class="reel-card-clips" role="tablist" aria-label="选择${escapeHtml(char.name)}短片"></div>
      <div class="reel-card-foot">
        <span>${escapeHtml(char.latin)} · ${escapeHtml(char.no)}</span>
        <span>${char.count} 枚</span>
      </div>`;
    return {
      char,
      el: card,
      clips,
      clipIndex: 0,
      layers: Array.from(card.querySelectorAll(".reel-card-video")),
      video: null,
      visibleIndex: 0,
      loadToken: 0,
      caption: card.querySelector(".reel-card-label"),
      tag: card.querySelector(".reel-card-tag"),
      cardNo: card.querySelector(".reel-card-no"),
      clipDots: [],
      clipsBox: card.querySelector(".reel-card-clips"),
    };
  }

  function updateCardPositions() {
    const total = reel.cards.length;
    if (!total) return;
    reel.cards.forEach((entry, index) => {
      entry.el.style.transform = "";
      entry.el.style.transition = "";
      entry.el.classList.remove("is-active", "is-left", "is-right", "is-dragging");
      if (index === reel.index) entry.el.classList.add("is-active");
      else if (index === (reel.index + total - 1) % total) entry.el.classList.add("is-left");
      else entry.el.classList.add("is-right");
    });
    reel.dots.forEach((dot, index) => {
      dot.classList.toggle("is-active", index === reel.index);
      dot.setAttribute("aria-selected", index === reel.index ? "true" : "false");
    });
    if (reel.counter) {
      const current = reel.cards[reel.index];
      reel.counter.textContent = `NOW SHOWING · 0${reel.index + 1} / 0${total}`;
      if (current) reel.counter.setAttribute("aria-label", `当前：${current.char.name}`);
    }
  }

  function updateClipUI(entry, clip, index) {
    if (entry.caption) entry.caption.textContent = clip.label;
    if (entry.tag) entry.tag.textContent = clip.tag;
    if (entry.cardNo) entry.cardNo.textContent = String(index + 1).padStart(2, "0");
    entry.clipDots.forEach((dot, dotIndex) => {
      dot.classList.toggle("is-active", dotIndex === index);
      dot.setAttribute("aria-selected", dotIndex === index ? "true" : "false");
    });
  }

  function syncAudio() {
    reel.cards.forEach((entry, index) => {
      entry.layers.forEach((layer) => {
        layer.muted = true;
      });
      if (!reel.muted && index === reel.index && entry.video) {
        entry.video.muted = false;
      }
    });
  }

  function showCardLayer(entry, next, current, nextIndex) {
    next.classList.add("is-visible");
    if (current && current !== next) {
      current.classList.remove("is-visible");
      setTimeout(() => {
        if (entry.video !== current) current.pause();
      }, 420);
    }
    entry.video = next;
    entry.visibleIndex = nextIndex;
    syncAudio();
  }

  function loadCardClip(entry, index, autoplay = true) {
    const clip = entry.clips[index];
    if (!clip) return;
    entry.clipIndex = index;
    const current = entry.video;
    const nextIndex = current ? 1 - entry.visibleIndex : 0;
    const next = entry.layers[nextIndex];
    if (!next) return;
    const token = ++entry.loadToken;
    const active = reel.cards[reel.index] === entry;

    next.classList.remove("is-visible");
    next.muted = true;
    next.poster = clip.poster;
    next.src = clip.src;
    next.load();
    updateClipUI(entry, clip, index);

    const reveal = () => {
      if (token !== entry.loadToken) return;
      if (autoplay && reel.playing && active) {
        next.play().then(() => {
          if (token !== entry.loadToken) return;
          showCardLayer(entry, next, current, nextIndex);
        }).catch(() => {
          if (token !== entry.loadToken) return;
          showCardLayer(entry, next, current, nextIndex);
        });
      } else {
        showCardLayer(entry, next, current, nextIndex);
      }
    };

    next.addEventListener("canplay", reveal, { once: true });
  }

  function activateCard(index, { clipIndex = 0, play = true } = {}) {
    const total = reel.cards.length;
    if (!total) return;
    const old = reel.cards[reel.index];
    if (old) {
      old.loadToken += 1;
      old.layers.forEach((layer) => layer.pause());
    }
    reel.index = (index + total) % total;
    updateCardPositions();
    syncAudio();
    const entry = reel.cards[reel.index];
    if (!entry) return;
    loadCardClip(entry, clipIndex, Boolean(play && reel.playing));
  }

  function switchCharacter(delta) {
    const total = reel.cards.length;
    if (!total) return;
    activateCard((reel.index + delta + total) % total, { clipIndex: 0, play: reel.playing });
  }

  function toggleReel() {
    if (!reel.cards.length) return;
    const entry = reel.cards[reel.index];
    if (reel.playing) {
      reel.playing = false;
      setReelIcon(false);
      entry.layers.forEach((layer) => layer.pause());
    } else {
      reel.playing = true;
      setReelIcon(true);
      if (!entry.video) {
        loadCardClip(entry, entry.clipIndex, true);
      } else if (entry.video.ended) {
        loadCardClip(entry, 0, true);
      } else {
        entry.video.play().catch(() => {});
      }
      syncAudio();
    }
  }

  function initReel() {
    if (!reel.stack) return;

    DATA.order.forEach((id) => {
      const char = DATA.characters[id];
      if (!char) return;
      const entry = createReelCard(char);
      const cardIndex = reel.cards.length;
      reel.cards.push(entry);
      reel.stack.appendChild(entry.el);

      entry.layers.forEach((layer) => {
        layer.addEventListener("ended", () => {
          if (layer !== entry.video) return;
          if (reel.cards[reel.index] !== entry || !reel.playing) return;
          if (entry.clipIndex < entry.clips.length - 1) {
            loadCardClip(entry, entry.clipIndex + 1, true);
          } else {
            // 当前角色的 8 段播完后留在本角色，从第一段继续；
            // 三个角色之间只通过用户滑动 / 点击手动切换。
            loadCardClip(entry, 0, true);
          }
        });
      });

      entry.el.addEventListener("click", () => {
        if (Date.now() < reel.suppressClickUntil) return;
        if (cardIndex === reel.index) return;
        activateCard(cardIndex, { clipIndex: 0, play: reel.playing });
      });
      entry.el.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (cardIndex !== reel.index) activateCard(cardIndex, { clipIndex: 0, play: reel.playing });
        }
      });

      entry.clips.forEach((clip, clipIndex) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.setAttribute("role", "tab");
        dot.setAttribute("aria-label", `播放第 ${clipIndex + 1} 段：${entry.char.name} · ${clip.label}`);
        dot.addEventListener("click", (event) => {
          event.stopPropagation();
          activateCard(cardIndex, { clipIndex, play: reel.playing });
        });
        entry.clipsBox.appendChild(dot);
        entry.clipDots.push(dot);
      });

      const dot = document.createElement("button");
      dot.type = "button";
      dot.setAttribute("role", "tab");
      dot.setAttribute("aria-label", `切换到${char.name}`);
      dot.addEventListener("click", () => activateCard(cardIndex, { clipIndex: 0, play: reel.playing }));
      reel.dotsBox.appendChild(dot);
      reel.dots.push(dot);
    });

    reel.toggle.addEventListener("click", toggleReel);
    if (reel.sound) {
      reel.sound.addEventListener("click", () => {
        reel.muted = !reel.muted;
        syncAudio();
        reel.sound.setAttribute("aria-label", reel.muted ? "打开声音" : "关闭声音");
        reel.sound.classList.toggle("is-on", !reel.muted);
        M.toast(reel.muted ? "短片已静音" : "短片声音已打开");
      });
    }

    // Mouse + touch dragging. Mouse events are used deliberately instead of
    // relying only on pointer capture, so a real desktop drag works the same way.
    let drag = null;

    function resetDraggedCard() {
      if (!drag || !drag.entry) return;
      drag.entry.el.style.transition = "";
      drag.entry.el.style.transform = "";
      drag.entry.el.classList.remove("is-dragging");
    }

    function eventPreventDefaultSafe(event) {
      if (event && event.cancelable) event.preventDefault();
    }

    function moveDrag(x, y, event) {
      if (!drag) return;
      const dx = x - drag.x;
      const dy = y - drag.y;
      if (!drag.horizontal && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        drag.horizontal = true;
      }
      if (!drag.horizontal) return;
      eventPreventDefaultSafe(event);
      drag.dx = dx;
      drag.dy = dy;
      drag.entry.el.style.transform = `translate(-50%, -50%) translate(${dx * 0.48}px, -4px)`;
    }

    function endDrag(x, y) {
      if (!drag) return;
      const current = drag;
      const dx = x - current.x;
      const dy = y - current.y;
      resetDraggedCard();
      drag = null;
      if (!current.horizontal) return;
      if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
      reel.suppressClickUntil = Date.now() + 400;
      switchCharacter(dx < 0 ? 1 : -1);
    }

    function cancelDrag() {
      resetDraggedCard();
      drag = null;
    }

    reel.stack.addEventListener("dragstart", (event) => event.preventDefault());
    reel.stack.addEventListener("mousedown", (event) => {
      if (event.button !== 0) return;
      const entry = reel.cards[reel.index];
      if (!entry || event.target.closest("button, a, input, textarea, select")) return;
      drag = { x: event.clientX, y: event.clientY, dx: 0, dy: 0, entry, horizontal: false };
      entry.el.classList.add("is-dragging");
      entry.el.style.transition = "none";
      event.preventDefault();
    });
    window.addEventListener("mousemove", (event) => moveDrag(event.clientX, event.clientY, event));
    window.addEventListener("mouseup", (event) => endDrag(event.clientX, event.clientY));

    reel.stack.addEventListener("touchstart", (event) => {
      const touch = event.changedTouches[0];
      if (!touch) return;
      const entry = reel.cards[reel.index];
      if (!entry || event.target.closest("button, a, input, textarea, select")) return;
      drag = { x: touch.clientX, y: touch.clientY, dx: 0, dy: 0, entry, horizontal: false };
      entry.el.classList.add("is-dragging");
      entry.el.style.transition = "none";
    }, { passive: true });
    window.addEventListener("touchmove", (event) => {
      const touch = event.changedTouches[0];
      if (touch) moveDrag(touch.clientX, touch.clientY, event);
    }, { passive: false });
    window.addEventListener("touchend", (event) => {
      const touch = event.changedTouches[0];
      if (touch) endDrag(touch.clientX, touch.clientY);
    });
    window.addEventListener("touchcancel", cancelDrag);
    window.addEventListener("blur", cancelDrag);

    // Trackpad / precision-wheel horizontal swipes need no mouse button press.
    // Accumulate small deltaX values and switch once per gesture, with an
    // inertial lock so a single trackpad swipe does not skip several cards.
    let wheelTotal = 0;
    let wheelLast = 0;
    let wheelLockUntil = 0;
    reel.stack.addEventListener("wheel", (event) => {
      let dx = event.deltaX;
      let dy = event.deltaY;
      if (event.deltaMode === 1) {
        dx *= 16;
        dy *= 16;
      }
      if (Math.abs(dy) > Math.abs(dx) * 1.2) {
        wheelTotal = 0;
        return;
      }
      const now = Date.now();
      if (now < wheelLockUntil) {
        event.preventDefault();
        return;
      }
      if (now - wheelLast > 240) wheelTotal = 0;
      wheelLast = now;
      wheelTotal += dx;
      if (Math.abs(wheelTotal) >= 55) {
        const direction = wheelTotal > 0 ? 1 : -1;
        wheelTotal = 0;
        wheelLockUntil = now + 650;
        reel.suppressClickUntil = now + 350;
        switchCharacter(direction);
      }
      event.preventDefault();
    }, { passive: false });

    reel.stack.addEventListener("click", (event) => {
      if (Date.now() < reel.suppressClickUntil) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
    window.addEventListener("keydown", (event) => {
      const tag = (event.target && event.target.tagName) || "";
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        switchCharacter(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        switchCharacter(1);
      }
    });

    updateCardPositions();
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reel.playing = !reduceMotion;
    setReelIcon(reel.playing);
    reel.cards.forEach((entry, index) => {
      loadCardClip(entry, 0, index === reel.index && reel.playing);
    });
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
    if (els.clearRecord) els.clearRecord.addEventListener("click", () => {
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

    // old saved/history anchors now live on the dedicated creations page
    if (window.location.hash === "#saved" || window.location.hash === "#history") {
      window.location.replace(`creations.html${window.location.hash}`);
      return;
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

  renderFilters();
  initReel();
  initEvents();
  render();
})();
