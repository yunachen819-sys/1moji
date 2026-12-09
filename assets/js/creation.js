/* 1moji · 单个 IP 的全部创作 */
(function () {
  const DATA = window.MOJI;
  const M = window.Moji;
  if (!DATA || !M) return;
  const { $, escapeHtml, timeAgo, formatBytes } = M;
  const params = new URLSearchParams(window.location.search);
  const id = params.get('id') || '';
  const kindParam = params.get('kind') || 'ip';
  const kind = kindParam === 'video' ? 'video' : kindParam === 'image' ? 'image' : 'ip';
  let record = null;
  let project = null;
  let packs = [];
  let allItems = [];
  let objectUrl = '';
  let extraVideoUrls = [];

  const els = {
    cover: $('#detailCover'),
    video: $('#detailVideo'),
    title: $('#detailTitle'),
    meta: $('#detailMeta'),
    description: $('#detailDescription'),
    items: $('#detailItems'),
    empty: $('#detailEmpty'),
    count: $('#detailCount'),
    download: $('#downloadDetail'),
    recreate: $('#recreateDetail'),
    downloadAll: $('#downloadAll'),
    original: $('#downloadOriginal'),
    remove: $('#deleteDetail'),
  };

  function safeName(value) {
    return String(value || '1moji').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 70);
  }

  function coverFor(entry) {
    if (entry.ipOriginal) return entry.ipOriginal;
    if (entry.ipImage) return entry.ipImage;
    if (entry.poster) return entry.poster;
    if (entry.cover) return entry.cover;
    if (entry.dataUrl) return entry.dataUrl;
    const byName = Object.values(DATA.characters).find((item) => item.name === entry.characterName);
    return (byName && (byName.avatar || byName.cover)) || DATA.characters.maodan.avatar;
  }

  function packMatchesProject(pack, target) {
    if (pack.ipId) return pack.ipId === target.id;
    return Boolean(
      (pack.ipImage && target.ipImage && pack.ipImage === target.ipImage) ||
      (pack.ipOriginal && target.ipOriginal && pack.ipOriginal === target.ipOriginal)
    );
  }

  function packsForProject(target, saved) {
    const candidates = saved.filter((item) => item.kind !== 'ip' && item.kind !== 'video');
    const matched = candidates.filter((item) => packMatchesProject(item, target));
    if (matched.length || !target.characterName) return matched;
    // Last-resort compatibility for very old packs that stored neither an
    // ipId nor the IP artwork, but still carry the same IP name.
    const named = candidates.filter((item) => item.characterName === target.characterName);
    if (named.length) return named;
    const projects = saved.filter((item) => item.kind === 'ip');
    return projects.length === 1 ? candidates : [];
  }

  function itemMedia(item, mode) {
    const label = item.label || '表情';
    const source = item.dataUrl || item.thumb || '';
    const videoSource = item.videoObjectUrl || (mode === 'dynamic' ? item.videoDataUrl : '');
    if (videoSource) {
      return `<video src="${escapeHtml(videoSource)}"${item.dataUrl ? ` poster="${escapeHtml(item.dataUrl)}"` : ''} controls loop muted playsinline preload="metadata" aria-label="${escapeHtml(label)}动效"></video>`;
    }
    return `<img src="${escapeHtml(source)}" alt="${escapeHtml(label)}" loading="lazy">`;
  }

  function mergeLinkedVideos(packList, videoRecords, target) {
    if (!videoRecords.length) return packList;
    const items = packList.flatMap((pack) => pack.items || []);
    const packedIds = new Set(items.map((item) => item.videoId).filter(Boolean));
    const extra = videoRecords.filter((video) => !packedIds.has(video.id));
    if (!extra.length) return packList;

    let dynamic = packList.find((pack) => pack.mode === 'dynamic');
    if (!dynamic) {
      dynamic = {
        id: `linked-videos-${target && target.id}`,
        title: `${target ? target.characterName : '我的'} · 动态表情包`,
        mode: 'dynamic',
        items: [],
      };
      packList = [...packList, dynamic];
    }
    extra.forEach((video) => {
      const url = video.blob ? URL.createObjectURL(video.blob) : '';
      if (url) extraVideoUrls.push(url);
      const combo = video.combo || {};
      dynamic.items = [...(dynamic.items || []), {
        id: video.id,
        videoId: video.id,
        label: video.title || [combo.emotion, combo.action, combo.caption].filter(Boolean).join(' + ') || 'AI 动态表情',
        dataUrl: video.poster || '',
        videoObjectUrl: url,
      }];
    });
    return packList;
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

  function startRecreate(entry) {
    if (!entry) return;
    const handoff = {
      id: entry.id,
      characterId: entry.characterId || '',
      characterName: entry.characterName || entry.title || '我的 IP',
      ipImage: entry.ipImage || '',
      ipOriginal: entry.ipOriginal || entry.ipImage || '',
      tags: entry.tags || [],
      tagline: entry.tagline || '',
      createdAt: entry.createdAt || Date.now(),
    };
    try {
      sessionStorage.setItem('moji.recreate.ip.v1', JSON.stringify(handoff));
      window.location.href = 'studio.html?recreate=1';
    } catch (error) {
      M.toast('IP 形象读取失败，请重新打开这个 IP 再试');
    }
  }

  function renderPackGroups(entry) {
    allItems = [];
    packs.forEach((pack) => {
      (Array.isArray(pack.items) ? pack.items : []).forEach((item) => {
        allItems.push({ ...item, packTitle: pack.title || entry.characterName || '表情包', mode: pack.mode });
      });
    });

    const totalItems = allItems.length;
    els.count.textContent = packs.length
      ? (englishMode() ? `${packs.length} sets · ${totalItems} stickers` : `${packs.length} 套 · ${totalItems} 枚`)
      : (englishMode() ? 'No stickers yet' : '还没有表情');
    els.downloadAll.hidden = totalItems === 0;
    els.empty.hidden = totalItems > 0;

    if (!packs.length || totalItems === 0) {
      els.items.innerHTML = '';
      if (entry.kind === 'ip') {
        els.empty.querySelector('h3').textContent = englishMode() ? 'No sticker packs for this IP' : '这个 IP 还没有表情包';
        els.empty.querySelector('p').textContent = englishMode()
          ? 'The IP is saved. Generate your first set with it in the studio and the set will appear here automatically.'
          : 'IP 形象已经保存好了。回到表情包生成页，用它生成第一套表情后，就会自动归到这个 IP 下面。';
      } else {
        els.empty.querySelector('h3').textContent = englishMode() ? 'Legacy cover record' : '这是一份旧版封面记录';
        els.empty.querySelector('p').textContent = englishMode()
          ? 'Only the IP cover was saved for this record. New full sets will appear here once generated.'
          : '它只保存了 IP 封面，没有逐枚表情的记录。之后新生成并保存的整套表情，会在这里完整展开。';
      }
      return;
    }

    els.items.innerHTML = packs.map((pack, packIndex) => {
      const items = Array.isArray(pack.items) ? pack.items : [];
      return `
        <section class="detail-pack" style="--pack-index:${packIndex}">
          <div class="detail-pack-head">
            <div>
              <h3 class="notranslate">${escapeHtml(pack.title || `表情包 ${packIndex + 1}`)}</h3>
              <span>${escapeHtml(contentText(pack.characterName || entry.characterName, englishMode() ? 'My IP' : '原创 IP'))} · ${englishMode() ? `${items.length} stickers · ${pack.mode === 'dynamic' ? 'dynamic' : 'static'}` : `${items.length} 枚 · ${pack.mode === 'dynamic' ? '动态' : '静态'}`}</span>
            </div>
            <button class="mini-btn" type="button" data-pack-download="${packIndex}">下载这套</button>
          </div>
          <div class="detail-items">
            ${items.map((item, itemIndex) => `
              <article class="detail-item" style="--item-index:${itemIndex}">
                <div class="detail-item-art">${itemMedia(item, pack.mode)}</div>
                <div class="detail-item-label">
                  <span class="notranslate">${escapeHtml(item.label || `表情 ${itemIndex + 1}`)}</span>
                  <button class="mini-btn" type="button" data-item-download="${packIndex}:${itemIndex}" aria-label="下载${escapeHtml(item.label || '表情')}">下载</button>
                </div>
              </article>`).join('')}
          </div>
        </section>`;
    }).join('');
  }

  function renderIpProject(entry, packList) {
    record = entry;
    project = entry;
    packs = packList;
    els.cover.src = coverFor(entry);
    els.cover.hidden = false;
    els.video.hidden = true;
    els.title.classList.add('notranslate');
    els.title.textContent = entry.characterName || entry.title || (englishMode() ? 'My 3D IP' : '我的 3D IP');
    const total = packList.reduce((sum, pack) => sum + (Array.isArray(pack.items) ? pack.items.length : 0), 0);
    els.meta.textContent = englishMode()
      ? `${packList.length ? `${packList.length} sticker packs · ${total} stickers` : 'IP saved'} · ${timeAgo(entry.createdAt)}`
      : `${packList.length ? `${packList.length} 套表情 · ${total} 枚` : 'IP 形象已保存'} · ${timeAgo(entry.createdAt)}`;
    els.description.textContent = contentText(
      entry.tagline || entry.custom,
      englishMode()
        ? 'A 3D IP created from a voice conversation.'
        : (packList.length ? '这些表情包都来自同一个 IP 形象，已经按套整理在这里。' : '这个 IP 已经收进我的创作，之后用它生成的每一套表情都会自动归到这里。')
    );
    els.download.textContent = '下载 IP 封面';
    els.original.hidden = true;
    els.remove.hidden = false;
    if (els.recreate) els.recreate.hidden = false;
    renderPackGroups(entry);
    document.title = englishMode() ? 'My 3D IP · All stickers · 1moji' : `${entry.characterName || '我的 IP'} · 全部表情 · 1moji`;
  }

  function renderVideo(entry) {
    record = entry;
    objectUrl = entry.blob ? URL.createObjectURL(entry.blob) : (entry.videoUrl || entry.objectUrl || '');
    els.video.src = objectUrl;
    els.video.hidden = false;
    els.cover.hidden = true;
    els.title.classList.add('notranslate');
    els.title.textContent = entry.title || (englishMode() ? 'AI Clip' : '我的 AI 短片');
    els.meta.textContent = `${entry.characterName || '原创 IP'} · ${entry.duration ? `${entry.duration} 秒` : 'AI 短片'}${entry.resolution ? ` · ${entry.resolution}` : ''} · ${formatBytes(entry.size || (entry.blob && entry.blob.size))}`;
    els.description.textContent = englishMode()
      ? 'This is the full original video. Preview is not compressed; compression only happens when you download the compressed version.'
      : '这是完整原版视频。预览不会压缩，只有点击压缩下载时才会重新压缩。';
    els.download.textContent = '压缩下载';
    els.original.hidden = false;
    els.remove.hidden = false;
    els.downloadAll.hidden = true;
    if (els.recreate) els.recreate.hidden = true;
    els.count.textContent = '完整原版';
    els.items.innerHTML = '';
    els.empty.hidden = true;
    document.title = englishMode() ? 'AI Clip · 1moji' : `${entry.title || 'AI 短片'} · 1moji`;
  }

  function renderMissing() {
    els.cover.src = DATA.characters.maodan.avatar;
    els.title.textContent = englishMode() ? 'IP not found' : '找不到这个 IP';
    els.meta.textContent = englishMode() ? 'It may have been deleted, or this record belongs to another browser.' : '可能已经被删除，或这条记录不属于当前浏览器。';
    els.description.textContent = englishMode() ? 'Go back to My Creations and pick another IP.' : '回到「我的创作」重新选择一个 IP 形象吧。';
    els.download.hidden = true;
    els.downloadAll.hidden = true;
    els.original.hidden = true;
    els.remove.hidden = true;
    if (els.recreate) els.recreate.hidden = true;
    els.empty.hidden = false;
    els.empty.querySelector('h3').textContent = englishMode() ? 'Nothing to show' : '没有可展示的内容';
    els.empty.querySelector('p').textContent = englishMode() ? 'Return to My Creations to see other saved IPs.' : '返回我的创作，看看其它保存的 IP 形象。';
  }

  async function compressAndDownload() {
    if (!record) return;
    const old = els.download.textContent;
    els.download.disabled = true;
    els.download.textContent = '正在压缩…';
    try {
      const blob = await M.videoBlob(record);
      const filename = `1moji-${safeName(record.characterName)}-${safeName(record.id)}-压缩.mp4`;
      const result = await M.compressVideo(blob, filename);
      M.downloadBlob(result.blob, filename);
      M.toast(`压缩完成：${formatBytes(result.originalSize)} → ${formatBytes(result.compressedSize)}`);
    } catch (error) {
      M.toast(`压缩失败：${error.message || error}`);
    } finally {
      els.download.disabled = false;
      els.download.textContent = old;
    }
  }

  if (els.recreate) {
    els.recreate.addEventListener('click', () => startRecreate(project));
  }

  els.download.addEventListener('click', () => {
    if (kind === 'video') {
      compressAndDownload();
    } else if (project) {
      M.downloadDataUrl(coverFor(project), `1moji-${safeName(project.characterName)}-IP封面.png`);
      M.toast('IP 封面已开始下载');
    }
  });

  els.original.addEventListener('click', async () => {
    if (!record) return;
    try {
      const blob = await M.videoBlob(record);
      M.downloadBlob(blob, `1moji-${safeName(record.characterName)}-${safeName(record.id)}-原版.mp4`);
      M.toast('完整原版已开始下载');
    } catch (error) {
      M.toast(`原版下载失败：${error.message || error}`);
    }
  });

  function downloadItems(items, prefix = '') {
    items.forEach((item, index) => {
      const isVideo = Boolean(item.videoDataUrl);
      const source = isVideo ? item.videoDataUrl : item.dataUrl || item.thumb;
      if (!source) return;
      const packPart = item.packTitle ? `${safeName(item.packTitle)}-` : '';
      const extension = isVideo ? 'mp4' : (String(source).startsWith('data:image/webp') ? 'webp' : 'png');
      setTimeout(() => {
        M.downloadDataUrl(source, `1moji-${safeName(project && project.characterName)}-${prefix}${packPart}${String(index + 1).padStart(2, '0')}-${safeName(item.label)}.${extension}`);
      }, index * 180);
    });
  }

  els.downloadAll.addEventListener('click', () => {
    if (!allItems.length) return;
    downloadItems(allItems);
    M.toast(`全部 ${allItems.length} 枚表情已开始下载`);
  });

  els.items.addEventListener('click', (event) => {
    const packButton = event.target.closest('[data-pack-download]');
    if (packButton) {
      const pack = packs[Number(packButton.dataset.packDownload)];
      if (!pack) return;
      const items = (pack.items || []).map((item) => ({ ...item, packTitle: '' }));
      downloadItems(items);
      M.toast(`「${pack.title || '这套表情'}」已开始下载`);
      return;
    }

    const button = event.target.closest('[data-item-download]');
    if (!button || !project) return;
    const [packIndex, itemIndex] = button.dataset.itemDownload.split(':').map(Number);
    const item = packs[packIndex] && packs[packIndex].items && packs[packIndex].items[itemIndex];
    if (!item) return;
    const isVideo = Boolean(item.videoDataUrl);
    const source = isVideo ? item.videoDataUrl : item.dataUrl || item.thumb;
    if (source) {
      const extension = isVideo ? 'mp4' : (String(source).startsWith('data:image/webp') ? 'webp' : 'png');
      M.downloadDataUrl(source, `1moji-${safeName(project.characterName)}-${safeName(item.label)}.${extension}`);
      M.toast('这一枚表情已开始下载');
    }
  });

  els.remove.addEventListener('click', async () => {
    if (!project || !window.confirm('删除这个 IP 和它名下的全部表情？此操作不可撤销。')) return;
    if (kind === 'video' && record) {
      await M.removeVideoCreation(record.id);
    } else {
      if (M.removeCreationGroup) M.removeCreationGroup(project.id);
      else M.removeSaved(project.id);
      try {
        const videos = await M.getVideoCreations();
        for (const video of videos.filter((item) => item.ipId === project.id)) {
          await M.removeVideoCreation(video.id);
        }
      } catch (error) {
        // Image records are already removed; leave unrelated video records intact.
      }
    }
    window.location.href = 'creations.html#saved';
  });

  function revokeVideoUrls() {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = '';
    extraVideoUrls.forEach((url) => URL.revokeObjectURL(url));
    extraVideoUrls = [];
  }

  window.addEventListener('pagehide', revokeVideoUrls);

  async function init() {
    if (kind === 'video') {
      try {
        const records = await M.getVideoCreations();
        record = records.find((item) => item.id === id);
      } catch (error) {
        M.toast(`短片读取失败：${error.message || error}`);
      }
      if (record) renderVideo(record);
      else renderMissing();
      return;
    }

    const saved = M.getSaved();
    const found = saved.find((item) => item.id === id);
    if (!found) {
      renderMissing();
      return;
    }

    if (kind === 'ip' && found.kind === 'ip') {
      let belongs = packsForProject(found, saved);
      try {
        const linked = (await M.getVideoCreations()).filter((video) => video.ipId === found.id);
        belongs = mergeLinkedVideos(belongs, linked, found);
      } catch (error) {
        // The static packs can still render if IndexedDB is unavailable.
      }
      renderIpProject(found, belongs);
      return;
    }

    // Legacy links / records that only contain one pack still open correctly.
    const belongs = packsForProject(found, saved);
    if (found.kind === 'ip') {
      renderIpProject(found, belongs);
    } else {
      renderIpProject(
        {
          ...found,
          kind: found.kind || 'pack',
          characterName: found.characterName || found.title || '我的 IP',
          ipImage: found.ipImage || found.dataUrl || '',
          ipOriginal: found.ipOriginal || '',
        },
        belongs.length ? belongs : [found]
      );
    }
  }

  init();

  // A pack may finish saving while this tab is in the background. Refresh the
  // IP detail when the user comes back, without requiring another hard reload.
  let refreshing = false;
  async function refreshDetail() {
    if (kind === 'video' || refreshing || document.hidden) return;
    refreshing = true;
    try {
      revokeVideoUrls();
      await init();
    } finally {
      refreshing = false;
    }
  }
  window.addEventListener('focus', refreshDetail);
  window.addEventListener('moji:auth-changed', refreshDetail);
  document.addEventListener('moji:lang-changed', refreshDetail);
  window.addEventListener('moji:creations-synced', refreshDetail);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshDetail();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refreshDetail();
  });
})();
