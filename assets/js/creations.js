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
    groups: [],
    allVideos: [],
    quickUrls: [],
    quickProject: null,
    inlineGroups: [],
    inlineUrls: [],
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
    storageStatus: $("#creationStorageStatus"),
    historyCount: $("#historyCount"),
    savedBadge: $("#savedBadge"),
    historyBadge: $("#historyBadge"),
    clear: $("#clearCreations"),
    quickDialog: $("#ipQuickDialog"),
    quickClose: $("#ipQuickClose"),
    quickCover: $("#ipQuickCover"),
    quickTitle: $("#ipQuickTitle"),
    quickDesc: $("#ipQuickDesc"),
    quickMeta: $("#ipQuickMeta"),
    quickPacks: $("#ipQuickPacks"),
    quickRecreate: $("#ipQuickRecreate"),
  };

  function updateStorageStatus() {
    if (!els.storageStatus || !M.databaseStatus) return;
    const status = M.databaseStatus();
    const english = window.MojiI18n && window.MojiI18n.language === 'en';
    if (!status.account) {
      els.storageStatus.textContent = english ? 'Guest mode · current session only' : '游客模式 · 仅保留在当前会话';
    } else if (status.online) {
      els.storageStatus.textContent = english ? 'Account database · synced' : '账号数据库 · 已同步';
    } else {
      els.storageStatus.textContent = english ? 'Offline copy · waiting to sync' : '本机暂存 · 等待同步到账号数据库';
    }
  }

  function safeName(value) {
    return String(value || "1moji").replace(/[\\/:*?"<>|]+/g, "-").slice(0, 70);
  }

  function coverFor(record) {
    if (record.ipImage) return record.ipImage;
    if (record.poster) return record.poster;
    if (record.cover) return record.cover;
    if (record.dataUrl) return record.dataUrl;
    const byName = Object.values(DATA.characters).find((item) => item.name === record.characterName);
    return (byName && (byName.avatar || byName.cover)) || DATA.characters.maodan.avatar;
  }

  function packMatchesProject(pack, project) {
    if (pack.ipId) return pack.ipId === project.id;
    // Saves made before IP projects existed have no ipId. Their stored IP
    // artwork is still an exact match, so attach them instead of showing a
    // second standalone cover.
    return Boolean(
      (pack.ipImage && project.ipImage && pack.ipImage === project.ipImage) ||
      (pack.ipOriginal && project.ipOriginal && pack.ipOriginal === project.ipOriginal)
    );
  }

  function projectFromPack(pack) {
    return {
      id: pack.ipId || pack.id,
      kind: 'ip',
      characterId: pack.characterId,
      characterName: pack.characterName,
      title: pack.characterName || pack.title || '我的 IP',
      caption: pack.characterName || pack.caption || '我的 IP',
      ipImage: pack.ipImage || '',
      ipOriginal: pack.ipOriginal || '',
      dataUrl: pack.ipImage || pack.dataUrl || '',
      createdAt: pack.createdAt || Date.now(),
    };
  }

  function groupSaved(records) {
    const projects = records.filter((record) => record.kind === 'ip');
    const packs = records.filter((record) => record.kind !== 'ip' && record.kind !== 'video');
    const groups = projects.map((project) => ({ project, packs: [] }));
    const byId = new Map(groups.map((group) => [group.project.id, group]));
    const legacy = new Map();

    packs.forEach((pack) => {
      if (pack.ipId) {
        let group = byId.get(pack.ipId);
        if (!group) {
          group = { project: projectFromPack(pack), packs: [] };
          groups.push(group);
          byId.set(pack.ipId, group);
        }
        group.packs.push(pack);
        return;
      }
      // Old saves had no ipId. First try to attach them to a saved IP with the
      // exact same artwork; only un-matched packs become their own cover.
      let matchingProject = groups.find((group) => packMatchesProject(pack, group.project));
      if (!matchingProject && pack.characterName) {
        // Very old packs may have neither ipId nor IP artwork. Only use the
        // name when it points to a single saved IP to avoid mixing two IPs.
        const named = groups.filter((group) => group.project.characterName === pack.characterName);
        if (named.length === 1) matchingProject = named[0];
      }
      if (!matchingProject && groups.length === 1) {
        // If there is only one saved IP, every old unlinked pack necessarily
        // belongs to it. This recovers packs saved before ipId existed.
        matchingProject = groups[0];
      }
      if (matchingProject) {
        matchingProject.packs.push(pack);
        return;
      }
      const key = pack.ipImage ? `image:${pack.ipImage}` : `solo:${pack.id}`;
      let group = legacy.get(key);
      if (!group) {
        group = { project: projectFromPack(pack), packs: [] };
        legacy.set(key, group);
        groups.push(group);
      }
      group.packs.push(pack);
    });

    groups.forEach((group) => {
      group.packs.sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0));
      group.updatedAt = Math.max(
        Number(group.project.createdAt || 0),
        ...group.packs.map((pack) => Number(pack.createdAt || 0))
      );
    });
    return groups.sort((a, b) => b.updatedAt - a.updatedAt);
  }

  function enrichInlineGroup(group) {
    const project = group.project;
    const packs = group.packs.map((pack) => ({
      ...pack,
      items: (pack.items || []).map((item) => ({ ...item })),
    }));
    const packed = new Set(packs.flatMap((pack) => (pack.items || []).map((item) => item.videoId)).filter(Boolean));
    const extraVideos = state.allVideos.filter((video) => video.ipId === project.id && !packed.has(video.id));
    if (extraVideos.length) {
      let dynamic = packs.find((pack) => pack.mode === 'dynamic');
      if (!dynamic) {
        dynamic = { title: `${project.characterName || '我的'} · 动态表情包`, mode: 'dynamic', items: [] };
        packs.push(dynamic);
      }
      extraVideos.forEach((video) => {
        const url = video.blob ? URL.createObjectURL(video.blob) : (video.videoUrl || video.objectUrl || '');
        if (url) state.inlineUrls.push(url);
        const combo = video.combo || {};
        dynamic.items.push({
          label: video.title || [combo.emotion, combo.action, combo.caption].filter(Boolean).join(' + ') || 'AI 动态表情',
          dataUrl: video.poster || '',
          videoObjectUrl: url,
        });
      });
    }
    return { ...group, packs };
  }

  function inlineItem(item, mode) {
    const source = item.videoObjectUrl || (mode === 'dynamic' ? item.videoDataUrl : '');
    if (source) {
      return `<video src="${escapeHtml(source)}"${item.dataUrl ? ` poster="${escapeHtml(item.dataUrl)}"` : ''} controls loop muted playsinline preload="metadata"></video>`;
    }
    return `<img src="${escapeHtml(item.dataUrl || item.thumb || '')}" alt="${escapeHtml(item.label || '表情')}" loading="lazy">`;
  }

  function englishMode() {
    return Boolean(window.MojiI18n && window.MojiI18n.language === 'en');
  }

  function contentText(value, fallback) {
    const text = String(value || '').trim();
    if (!text) return fallback;
    if (englishMode() && /[\u4e00-\u9fff]/.test(text)) return fallback;
    return text;
  }

  function ipCard(group) {
    const project = group.project;
    const packs = group.packs;
    const title = project.characterName || project.title || (englishMode() ? 'My 3D IP' : '我的 3D IP');
    const description = contentText(
      project.tagline || project.custom,
      englishMode() ? 'A 3D IP created from a voice conversation.' : '这个 IP 的全部表情都收在这里。'
    );
    const total = packs.reduce((sum, pack) => sum + (pack.items ? pack.items.length : 0), 0);
    const packBody = packs.length ? packs.map((pack, packIndex) => {
      const items = Array.isArray(pack.items) ? pack.items : [];
      return `
        <section class="saved-ip-pack">
          <div class="saved-ip-pack-head">
            <div><h3 class="notranslate">${escapeHtml(pack.title || `表情包 ${packIndex + 1}`)}</h3><span>${items.length} 枚 · ${pack.mode === 'dynamic' ? '动态' : '静态'}</span></div>
            <button class="mini-btn" type="button" data-inline-pack="${escapeHtml(project.id)}:${packIndex}">下载这套</button>
          </div>
          <div class="saved-ip-items">
            ${items.map((item, itemIndex) => `
              <article class="saved-ip-item">
                <div class="saved-ip-item-art">${inlineItem(item, pack.mode)}</div>
                <div class="saved-ip-item-label">
                  <span class="notranslate">${escapeHtml(item.label || `表情 ${itemIndex + 1}`)}</span>
                  <button class="mini-btn" type="button" data-inline-item="${escapeHtml(project.id)}:${packIndex}:${itemIndex}">下载</button>
                </div>
              </article>`).join('')}
          </div>
        </section>`;
    }).join('') : '<p class="saved-ip-no-pack">这个 IP 还没有生成表情包。</p>';

    return `
      <article class="saved-ip-project" data-project-id="${escapeHtml(project.id)}">
        <div class="saved-ip-head">
          <div class="saved-ip-cover">
            <span class="tape" aria-hidden="true"></span>
            <img src="${escapeHtml(coverFor(project))}" alt="${escapeHtml(title)}的 IP 形象" loading="lazy">
          </div>
          <div class="saved-ip-copy">
            <p class="section-kicker">MY IP · 我的 IP</p>
            <h2 class="notranslate">${escapeHtml(title)}</h2>
            <p class="saved-ip-desc">${escapeHtml(description)}</p>
            <p class="saved-ip-meta">${packs.length} 套表情 · ${total} 枚 · ${escapeHtml(timeAgo(project.createdAt))}</p>
          </div>
          <div class="saved-ip-side">
            <button class="btn btn--ink saved-ip-recreate" type="button" data-inline-recreate="${escapeHtml(project.id)}">二次创作</button>
            <button class="mini-btn" type="button" data-inline-cover="${escapeHtml(project.id)}">下载 IP 封面</button>
            <button class="mini-btn mini-btn--danger" type="button" data-inline-delete="${escapeHtml(project.id)}">删除这个 IP</button>
          </div>
        </div>
        <div class="saved-ip-packs">${packBody}</div>
      </article>`;
  }

  function videoCard(record) {
    const title = contentText(record.title, englishMode() ? 'AI Clip' : '我的 AI 短片');
    return `
      <a class="saved-card saved-card--ip" href="creation.html?id=${encodeURIComponent(record.id)}&kind=video&v=20261206-1" aria-label="查看${escapeHtml(title)}">
        <div class="saved-preview saved-preview--ip">
          <span class="tape saved-tape" aria-hidden="true"></span>
          <img src="${escapeHtml(coverFor(record))}" alt="${escapeHtml(record.characterName || title)}的 IP 形象" loading="lazy">
          <span class="saved-original-badge">AI 短片</span>
        </div>
        <div class="saved-ip-caption">
          <b class="notranslate">${escapeHtml(title)}</b>
          <span>${record.duration ? `${escapeHtml(String(record.duration))} 秒 · ` : ""}点击查看</span>
        </div>
      </a>`;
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
    if (els.quickClose) els.quickClose.addEventListener("click", closeQuickIp);
  if (els.quickRecreate) els.quickRecreate.addEventListener("click", () => startRecreate(state.quickProject));
  if (els.quickDialog) {
    els.quickDialog.addEventListener("click", (event) => {
      if (event.target === els.quickDialog) closeQuickIp();
    });
    els.quickDialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      closeQuickIp();
    });
  }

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

  async function videoCoverFromBlob(record) {
    if (!record || !record.blob) return '';
    const url = URL.createObjectURL(record.blob);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = url;
    try {
      await Promise.race([
        new Promise((resolve, reject) => {
          video.addEventListener('loadeddata', resolve, { once: true });
          video.addEventListener('error', () => reject(new Error('视频首帧读取失败')), { once: true });
          video.load();
        }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('视频首帧读取超时')), 2200)),
      ]);
      const canvas = document.createElement('canvas');
      canvas.width = 768;
      canvas.height = 768;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#fbf8ef';
      ctx.fillRect(0, 0, 768, 768);
      const scale = Math.min(700 / (video.videoWidth || 480), 700 / (video.videoHeight || 480));
      const width = (video.videoWidth || 480) * scale;
      const height = (video.videoHeight || 480) * scale;
      ctx.drawImage(video, (768 - width) / 2, (768 - height) / 2, width, height);
      return canvas.toDataURL('image/png');
    } catch (error) {
      return '';
    } finally {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    }
  }

  function quickMedia(item, mode) {
    const videoSource = item.videoObjectUrl || (mode === 'dynamic' ? item.videoDataUrl : '');
    if (videoSource) return `<video src="${escapeHtml(videoSource)}"${item.dataUrl ? ` poster="${escapeHtml(item.dataUrl)}"` : ''} controls loop muted playsinline preload="metadata"></video>`;
    return `<img src="${escapeHtml(item.dataUrl || item.thumb || '')}" alt="${escapeHtml(item.label || '表情')}" loading="lazy">`;
  }

  function startRecreate(project) {
    if (!project) return;
    const handoff = {
      id: project.id,
      characterId: project.characterId || '',
      characterName: project.characterName || project.title || '我的 IP',
      ipImage: project.ipImage || '',
      ipOriginal: project.ipOriginal || project.ipImage || '',
      tags: project.tags || [],
      tagline: project.tagline || '',
      createdAt: project.createdAt || Date.now(),
    };
    try {
      sessionStorage.setItem('moji.recreate.ip.v1', JSON.stringify(handoff));
      window.location.href = 'studio.html?recreate=1';
    } catch (error) {
      M.toast('IP 形象读取失败，请重新打开这个 IP 再试');
    }
  }

  function inlineGroup(id) {
    return state.inlineGroups.find((group) => group.project.id === id);
  }

  async function downloadInlineItem(item, project, index = 0) {
    if (!item) return;
    const base = `1moji-${safeName(project.characterName)}-${String(index + 1).padStart(2, '0')}-${safeName(item.label || '表情')}`;
    const videoSource = item.videoObjectUrl || item.videoDataUrl;
    if (videoSource) {
      try {
        const blob = await (await fetch(videoSource)).blob();
        M.downloadBlob(blob, `${base}.mp4`);
      } catch (error) {
        M.toast('这段动效下载失败，请稍后再试');
      }
      return;
    }
    const source = item.dataUrl || item.thumb;
    if (source) {
      const ext = String(source).startsWith('data:image/webp') ? 'webp' : 'png';
      M.downloadDataUrl(source, `${base}.${ext}`);
    }
  }

  async function downloadInlinePack(group, packIndex) {
    const pack = group && group.packs[packIndex];
    if (!pack) return;
    const items = pack.items || [];
    items.forEach((item, index) => {
      setTimeout(() => downloadInlineItem(item, group.project, index), index * 160);
    });
    if (items.length) M.toast(`${pack.title || '这套表情'}已开始下载`);
  }

  async function deleteInlineProject(group) {
    if (!group || !window.confirm('删除这个 IP 和它名下的全部表情？此操作不可撤销。')) return;
    if (M.removeCreationGroup) M.removeCreationGroup(group.project.id);
    else M.removeSaved(group.project.id);
    try {
      const videos = await M.getVideoCreations();
      for (const video of videos.filter((item) => item.ipId === group.project.id)) {
        await M.removeVideoCreation(video.id);
      }
    } catch (error) {
      // The image records are already removed.
    }
    await render();
    M.toast('这个 IP 已从我的创作移除');
  }

  function closeQuickIp() {
    if (!els.quickDialog) return;
    if (typeof els.quickDialog.close === 'function') els.quickDialog.close();
    else els.quickDialog.hidden = true;
    state.quickUrls.forEach((url) => URL.revokeObjectURL(url));
    state.quickUrls = [];
  }

  function openQuickIp(id) {
    const group = state.groups.find((entry) => entry.project.id === id);
    if (!group || !els.quickDialog) return false;
    const project = group.project;
    const packs = group.packs.map((pack) => ({
      ...pack,
      items: (pack.items || []).map((item) => ({ ...item })),
    }));
    const packed = new Set(packs.flatMap((pack) => (pack.items || []).map((item) => item.videoId)).filter(Boolean));
    const extraVideos = state.allVideos.filter((video) => video.ipId === project.id && !packed.has(video.id));
    if (extraVideos.length) {
      let dynamic = packs.find((pack) => pack.mode === 'dynamic');
      if (!dynamic) {
        dynamic = { title: `${project.characterName || '我的'} · 动态表情包`, mode: 'dynamic', items: [] };
        packs.push(dynamic);
      }
      extraVideos.forEach((video) => {
        const url = video.blob ? URL.createObjectURL(video.blob) : (video.videoUrl || video.objectUrl || '');
        if (url) state.quickUrls.push(url);
        const combo = video.combo || {};
        dynamic.items.push({
          label: video.title || [combo.emotion, combo.action, combo.caption].filter(Boolean).join(' + ') || 'AI 动态表情',
          dataUrl: video.poster || '',
          videoObjectUrl: url,
        });
      });
    }

    state.quickProject = project;
    els.quickCover.src = coverFor(project);
    els.quickCover.alt = `${project.characterName || '我的'}的 IP 形象`;
    els.quickTitle.textContent = project.characterName || project.title || '我的 IP';
    els.quickDesc.textContent = project.tagline || project.custom || '这个 IP 的全部表情都收在这里，可以随时回来继续做新的。';
    const total = packs.reduce((sum, pack) => sum + pack.items.length, 0);
    els.quickMeta.textContent = `${packs.length} 套表情 · ${total} 枚 · 全部来自同一个 IP`;
    els.quickPacks.innerHTML = packs.length ? packs.map((pack) => `
      <section class="ip-quick-pack">
        <div class="ip-quick-pack-head"><b>${escapeHtml(pack.title || '表情包')}</b><span>${pack.items.length} 枚 · ${pack.mode === 'dynamic' ? '动态' : '静态'}</span></div>
        <div class="ip-quick-items">
          ${pack.items.map((item) => `<article class="ip-quick-item"><div class="ip-quick-item-art">${quickMedia(item, pack.mode)}</div><p>${escapeHtml(item.label || '表情')}</p></article>`).join('')}
        </div>
      </section>`).join('') : '<p class="ip-quick-empty">这个 IP 还没有生成表情包。</p>';
    if (typeof els.quickDialog.showModal === 'function') els.quickDialog.showModal();
    else els.quickDialog.hidden = false;
    return true;
  }

  async function render() {
    const token = ++state.renderToken;
    let videos = [];
    let allVideos = [];
    const savedRecords = M.getSaved();
    try {
      allVideos = await M.getVideoCreations();
      // Linked videos are shown inside their IP detail, never as separate covers.
      videos = allVideos.filter((record) => !record.ipId);
    } catch (error) {
      if (!state.videoErrorShown) {
        state.videoErrorShown = true;
        M.toast(`AI 短片读取失败：${error.message || error}`);
      }
    }
    if (token !== state.renderToken) return;
    state.videos = videos;
    revokeVideoUrls();

    state.inlineUrls.forEach((url) => URL.revokeObjectURL(url));
    state.inlineUrls = [];
    const groups = groupSaved(savedRecords);
    // Older chat versions saved one IP record per publish. Keep only the most
    // recent record for each voice-chat IP name.
    const seenVoice = new Set();
    const deduped = groups.filter((group) => {
      const project = group.project;
      const isVoice = project.origin === 'voice-chat' || project.tagline === '来自语音对话的 3D 全息 IP';
      if (!isVoice) return true;
      const key = String(project.characterName || project.title || '').trim();
      if (!key) return true;
      if (seenVoice.has(key)) {
        try {
          if (M.removeCreationGroup) M.removeCreationGroup(project.id);
          else if (M.removeSaved) M.removeSaved(project.id);
        } catch (error) { /* hide at least */ }
        return false;
      }
      seenVoice.add(key);
      return true;
    });
    state.groups = deduped;
    state.allVideos = allVideos;
    groups.forEach((group) => {
      const packed = new Set((group.packs || []).flatMap((pack) => (pack.items || []).map((item) => item.videoId)).filter(Boolean));
      group.extraVideoCount = allVideos.filter((video) => video.ipId === group.project.id && !packed.has(video.id)).length;
    });
    await Promise.all(videos.map(async (record) => {
      if (!record.ipImage && !record.poster && !record.cover && !record.dataUrl) {
        record.ipImage = await videoCoverFromBlob(record);
      }
    }));
    if (token !== state.renderToken) return;
    const inlineGroups = deduped.map(enrichInlineGroup);
    state.inlineGroups = inlineGroups;
    const cards = [
      ...inlineGroups.map((group) => ({ type: 'ip', data: group, createdAt: group.updatedAt })),
      ...videos.map((record) => ({ type: 'video', data: record, createdAt: Number(record.createdAt || 0) })),
    ].sort((a, b) => b.createdAt - a.createdAt);
    const total = cards.length;
    const history = historyRecords();

    els.savedCount.textContent = String(total);
    els.historyCount.textContent = String(history.length);
    els.savedBadge.hidden = total === 0;
    els.savedBadge.textContent = String(total);
    els.historyBadge.hidden = history.length === 0;
    els.historyBadge.textContent = String(history.length);

    els.savedGrid.innerHTML = cards
      .map((card) => (card.type === 'video' ? videoCard(card.data) : ipCard(card.data)))
      .join("");
    els.savedEmpty.hidden = total > 0;
    els.savedGrid.hidden = total === 0;

    els.historyList.innerHTML = history.map(historyCard).join("");
    els.historyEmpty.hidden = history.length > 0;
    els.historyList.hidden = history.length === 0;

    els.clear.disabled = state.tab === "saved" ? total === 0 : history.length === 0;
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
      const result = await M.compressVideo(await M.videoBlob(record), filename);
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
    const recreate = event.target.closest("[data-inline-recreate]");
    if (recreate) {
      const group = inlineGroup(recreate.dataset.inlineRecreate);
      if (group) startRecreate(group.project);
      return;
    }
    const inlineCover = event.target.closest("[data-inline-cover]");
    if (inlineCover) {
      const group = inlineGroup(inlineCover.dataset.inlineCover);
      if (group) {
        M.downloadDataUrl(coverFor(group.project), `1moji-${safeName(group.project.characterName)}-IP封面.png`);
        M.toast('IP 封面已开始下载');
      }
      return;
    }
    const inlineDelete = event.target.closest("[data-inline-delete]");
    if (inlineDelete) {
      await deleteInlineProject(inlineGroup(inlineDelete.dataset.inlineDelete));
      return;
    }
    const inlinePack = event.target.closest("[data-inline-pack]");
    if (inlinePack) {
      const [id, packIndex] = inlinePack.dataset.inlinePack.split(":");
      await downloadInlinePack(inlineGroup(id), Number(packIndex));
      return;
    }
    const inlineItemButton = event.target.closest("[data-inline-item]");
    if (inlineItemButton) {
      const [id, packIndex, itemIndex] = inlineItemButton.dataset.inlineItem.split(":").map((part, index) => index ? Number(part) : part);
      const group = inlineGroup(id);
      const item = group && group.packs[packIndex] && group.packs[packIndex].items[itemIndex];
      if (item) {
        await downloadInlineItem(item, group.project, itemIndex);
        M.toast('这一枚表情已开始下载');
      }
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
        try {
          M.downloadBlob(await M.videoBlob(record), `1moji-${safeName(record.characterName)}-${safeName(record.id)}-原版.mp4`);
          M.toast("已开始下载完整原版，未经过压缩");
        } catch (error) {
          M.toast(`原版下载失败：${error.message || error}`);
        }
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
  window.addEventListener("moji:creations-synced", () => { render(); updateStorageStatus(); });
  window.addEventListener("moji:database-saved", updateStorageStatus);
  window.addEventListener("moji:database-error", updateStorageStatus);
  window.addEventListener("moji:auth-changed", () => { render(); updateStorageStatus(); });
  document.addEventListener("moji:lang-changed", () => { render(); updateStorageStatus(); });
  window.addEventListener("focus", () => render());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) render();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) render();
  });
  window.addEventListener("pagehide", revokeVideoUrls);

  render();
  updateStorageStatus();
})();
