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
    quickDialog: $("#ipQuickDialog"),
    quickClose: $("#ipQuickClose"),
    quickCover: $("#ipQuickCover"),
    quickTitle: $("#ipQuickTitle"),
    quickMeta: $("#ipQuickMeta"),
    quickPacks: $("#ipQuickPacks"),
  };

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

  function ipCard(group) {
    const project = group.project;
    const packs = group.packs;
    const title = project.characterName || project.title || '我的 IP';
    const total = packs.reduce((sum, pack) => sum + (pack.items ? pack.items.length : 0), 0) + (group.extraVideoCount || 0);
    const packCount = packs.length + (group.extraVideoCount && !packs.some((pack) => pack.mode === 'dynamic') ? 1 : 0);
    const count = packCount ? `${packCount} 套 · ${total} 枚` : '等待第一套表情';
    return `
      <a class="saved-card saved-card--ip" href="creation.html?id=${encodeURIComponent(project.id)}&kind=ip&v=20261206-1" data-quick-ip="${escapeHtml(project.id)}" aria-label="查看${escapeHtml(title)}的全部表情包">
        <div class="saved-preview saved-preview--ip">
          <span class="tape saved-tape" aria-hidden="true"></span>
          <img src="${escapeHtml(coverFor(project))}" alt="${escapeHtml(title)}的 IP 形象" loading="lazy">
        </div>
        <div class="saved-ip-caption">
          <b>${escapeHtml(title)}</b>
          <span>${count} · 点击查看</span>
        </div>
      </a>`;
  }

  function videoCard(record) {
    const title = record.title || "我的 AI 短片";
    return `
      <a class="saved-card saved-card--ip" href="creation.html?id=${encodeURIComponent(record.id)}&kind=video&v=20261206-1" aria-label="查看${escapeHtml(title)}">
        <div class="saved-preview saved-preview--ip">
          <span class="tape saved-tape" aria-hidden="true"></span>
          <img src="${escapeHtml(coverFor(record))}" alt="${escapeHtml(record.characterName || title)}的 IP 形象" loading="lazy">
          <span class="saved-original-badge">AI 短片</span>
        </div>
        <div class="saved-ip-caption">
          <b>${escapeHtml(title)}</b>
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
        const url = video.blob ? URL.createObjectURL(video.blob) : '';
        if (url) state.quickUrls.push(url);
        const combo = video.combo || {};
        dynamic.items.push({
          label: video.title || [combo.emotion, combo.action, combo.caption].filter(Boolean).join(' + ') || 'AI 动态表情',
          dataUrl: video.poster || '',
          videoObjectUrl: url,
        });
      });
    }

    els.quickCover.src = coverFor(project);
    els.quickCover.alt = `${project.characterName || '我的'}的 IP 形象`;
    els.quickTitle.textContent = project.characterName || project.title || '我的 IP';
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

    const groups = groupSaved(savedRecords);
    state.groups = groups;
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
    const cards = [
      ...groups.map((group) => ({ type: 'ip', data: group, createdAt: group.updatedAt })),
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
    const ipCardLink = event.target.closest("[data-quick-ip]");
    if (ipCardLink) {
      event.preventDefault();
      openQuickIp(ipCardLink.dataset.quickIp);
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
  window.addEventListener("moji:auth-changed", () => render());
  window.addEventListener("focus", () => render());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) render();
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) render();
  });
  window.addEventListener("pagehide", revokeVideoUrls);

  render();
})();
