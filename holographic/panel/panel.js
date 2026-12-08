/* 1moji · 全息舱控制台 */
(function () {
  const DATA = window.MOJI;
  const M = window.Moji;
  if (!DATA || !M) return;

  const API = '/api/holographic';
  const builtinGrid = document.getElementById('builtinGrid');
  const builtinCount = document.getElementById('builtinCount');
  const mineGrid = document.getElementById('mineGrid');
  const mineCount = document.getElementById('mineCount');
  const mineEmpty = document.getElementById('mineEmpty');
  const currentTitle = document.getElementById('holoCurrentTitle');
  const refreshMine = document.getElementById('refreshMine');
  const copyShowUrl = document.getElementById('copyShowUrl');
  const soundToggle = document.getElementById('soundToggle');
  const volumeRange = document.getElementById('volumeRange');
  const volumeValue = document.getElementById('volumeValue');
  const toast = document.getElementById('holoToast');
  let mineUrls = [];
  let currentSelection = null;
  let currentAudio = { enabled: true, volume: 1 };
  let audioSaveTimer = 0;
  let sending = false;

  function paintAudio() {
    if (!soundToggle || !volumeRange || !volumeValue) return;
    const enabled = Boolean(currentAudio.enabled) && Number(currentAudio.volume) > 0;
    soundToggle.textContent = enabled ? '声音开启' : '声音关闭';
    soundToggle.classList.toggle('is-off', !enabled);
    soundToggle.setAttribute('aria-pressed', String(enabled));
    const percent = Math.round(Math.max(0, Math.min(1, Number(currentAudio.volume) || 0)) * 100);
    if (document.activeElement !== volumeRange) volumeRange.value = String(percent);
    volumeValue.textContent = `${percent}%`;
  }

  async function saveAudio() {
    window.clearTimeout(audioSaveTimer);
    audioSaveTimer = window.setTimeout(async () => {
      try {
        const response = await fetch(`${API}/audio`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(currentAudio),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.ok) throw new Error((data.error && data.error.message) || '声音设置没有保存');
        currentAudio = { enabled: Boolean(data.audio.enabled), volume: Number(data.audio.volume) };
        paintAudio();
      } catch (error) {
        showToast(error.message || '声音设置没有保存');
      }
    }, 140);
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

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => { toast.hidden = true; }, 3000);
  }

  function cardSelection(card) {
    return {
      source: card.dataset.source,
      src: card.dataset.src || '',
      videoId: card.dataset.videoId || '',
      packId: card.dataset.packId || '',
      itemIndex: Number(card.dataset.itemIndex || 0),
      title: card.dataset.title || '动图',
      key: card.dataset.key || '',
    };
  }

  function selectionSignature(selection) {
    if (!selection) return '';
    return selection.key || `${selection.source || ''}|${selection.src || selection.url || ''}|${selection.videoId || ''}|${selection.packId || ''}|${selection.itemIndex || 0}`;
  }

  function syncCurrentCards() {
    const signature = selectionSignature(currentSelection);
    document.querySelectorAll('.holo-card').forEach((card) => {
      const selected = selectionSignature(cardSelection(card)) === signature;
      card.classList.toggle('is-current', selected);
      card.setAttribute('aria-pressed', String(selected));
    });
  }

  async function uploadBlob(blob, title) {
    const safeType = blob.type === 'video/webm' ? 'video/webm' : 'video/mp4';
    const response = await fetch(`${API}/upload?title=${encodeURIComponent(title)}`, {
      method: 'POST',
      headers: { 'Content-Type': safeType },
      body: blob,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok || !data.url) {
      throw new Error((data.error && data.error.message) || `视频上传失败（HTTP ${response.status}）`);
    }
    return data.url;
  }

  async function sendToChamber(selection) {
    if (sending) return;
    sending = true;
    currentTitle.textContent = '正在发送到全息舱…';
    try {
      let url = selection.src;
      if (selection.source !== 'asset') {
        const response = await fetch(selection.src);
        if (!response.ok) throw new Error('读取视频失败');
        const blob = await response.blob();
        url = await uploadBlob(blob, selection.title);
      }
      const response = await fetch(`${API}/select`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          url,
          title: selection.title,
          source: selection.source,
          key: selection.key,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok || !data.video) {
        throw new Error((data.error && data.error.message) || `发送失败（HTTP ${response.status}）`);
      }
      currentSelection = { ...selection, url: data.video.url, key: data.video.key || selection.key };
      currentTitle.textContent = selection.title || (englishMode() ? 'Holographic clip' : '全息短片');
    currentTitle.classList.add('notranslate');
      syncCurrentCards();
      showToast('已发送到全息舱');
    } catch (error) {
      currentTitle.textContent = selection.title;
      showToast(error.message || '发送失败，请重试');
    } finally {
      sending = false;
    }
  }

  function createCard({ source, src, key, videoId, packId, itemIndex, title, subtitle, poster }) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'holo-card';
    card.dataset.source = source;
    card.dataset.src = src || '';
    card.dataset.key = key || '';
    card.dataset.videoId = videoId || '';
    card.dataset.packId = packId || '';
    card.dataset.itemIndex = String(itemIndex || 0);
    card.dataset.title = title;
    const media = document.createElement('video');
    media.muted = true;
    media.loop = true;
    media.playsInline = true;
    media.preload = 'metadata';
    if (poster) media.poster = normalizeMediaUrl(poster);
    if (src) media.src = normalizeMediaUrl(src);
    card.appendChild(media);
    const foot = document.createElement('div');
    foot.className = 'holo-card-foot';
    const name = document.createElement('b');
    name.textContent = title;
    name.classList.add('notranslate');
    const kind = document.createElement('span');
    kind.textContent = contentText(subtitle, englishMode() ? 'My creation' : '我的创作');
    foot.append(name, kind);
    card.appendChild(foot);
    card.addEventListener('click', () => sendToChamber(cardSelection(card)));
    card.addEventListener('pointerenter', () => { media.play().catch(() => {}); });
    card.addEventListener('pointerleave', () => { media.pause(); try { media.currentTime = 0; } catch (error) { /* ignore */ } });
    return card;
  }

  function normalizeMediaUrl(url) {
    const value = String(url || '');
    if (value.startsWith('assets/')) return `/${value}`;
    return value;
  }

  function renderBuiltins() {
    const cards = [];
    DATA.order.forEach((id) => {
      const character = DATA.characters[id];
      if (!character) return;
      character.stickers.forEach((sticker, index) => {
        const number = String(index + 1).padStart(2, '0');
        const src = id === 'maodan'
          ? `/assets/video/${number}.mp4`
          : `/assets/video/${id}/${number}.mp4`;
        cards.push(createCard({
          source: 'asset', src, key: `asset:${src}`,
          title: `${character.name} · ${sticker.label}`, subtitle: '站内',
          poster: sticker.src,
        }));
      });
    });
    builtinGrid.replaceChildren(...cards);
    builtinCount.textContent = `${cards.length} 个动图`;
  }

  async function renderMine() {
    mineUrls.forEach((url) => URL.revokeObjectURL(url));
    mineUrls = [];
    const cards = [];

    const saved = M.getSaved();
    saved.filter((record) => record.kind !== 'ip' && record.mode === 'dynamic').forEach((pack) => {
      (pack.items || []).forEach((item, index) => {
        if (!item.videoDataUrl) return;
        const key = `pack:${pack.id}:${index}`;
        cards.push(createCard({
          source: 'pack', packId: pack.id, itemIndex: index, key,
          title: item.label || pack.title || '动态表情',
          subtitle: pack.characterName || '我的创作',
          src: item.videoDataUrl, poster: item.dataUrl || '',
        }));
      });
    });

    try {
      const videos = await M.getVideoCreations();
      videos.forEach((record) => {
        if (!record.blob) return;
        const url = URL.createObjectURL(record.blob);
        mineUrls.push(url);
        cards.push(createCard({
          source: 'video', videoId: record.id, key: `video:${record.id}`,
          title: record.title || 'AI 短片', subtitle: record.characterName || 'AI 短片',
          src: url, poster: record.poster || '',
        }));
      });
    } catch (error) {
      // Keep pack items available even if IndexedDB fails.
    }

    mineGrid.replaceChildren(...cards);
    mineCount.textContent = `${cards.length} 个动图`;
    mineEmpty.hidden = cards.length > 0;
    syncCurrentCards();
  }

  async function readServerCurrent() {
    try {
      const response = await fetch(`${API}/current`, { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('offline');
      const data = await response.json();
      if (data.audio) {
        currentAudio = {
          enabled: Boolean(data.audio.enabled),
          volume: Math.max(0, Math.min(1, Number(data.audio.volume) || 0)),
        };
        paintAudio();
      }
      if (!data.video) return null;
      return {
        source: data.video.source || '',
        url: data.video.url || '',
        title: data.video.title || '',
        key: data.video.key || '',
      };
    } catch (error) {
      // Keep the last state if the server blips.
      return currentSelection || null;
    }
  }

  async function pollCurrent() {
    const selection = await readServerCurrent();
    const nextSignature = selectionSignature(selection);
    if (nextSignature !== selectionSignature(currentSelection)) {
      currentSelection = selection;
      currentTitle.textContent = selection ? contentText(selection.title, englishMode() ? 'Holographic clip' : '全息短片') : (englishMode() ? 'No video selected yet' : '还没有选择视频');
      syncCurrentCards();
    }
  }

  async function copyAddress() {
    const url = `${window.location.origin}/holographic/show`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('全息舱展示地址已复制');
    } catch (error) {
      window.prompt('全息舱展示地址', url);
    }
  }

  renderBuiltins();
  renderMine();
  pollCurrent();
  refreshMine.addEventListener('click', renderMine);
  if (copyShowUrl) copyShowUrl.addEventListener('click', copyAddress);
  if (soundToggle) {
    soundToggle.addEventListener('click', () => {
      currentAudio.enabled = !(currentAudio.enabled && currentAudio.volume > 0);
      if (currentAudio.enabled && currentAudio.volume <= 0) currentAudio.volume = 1;
      paintAudio();
      saveAudio();
    });
  }
  if (volumeRange) {
    volumeRange.addEventListener('input', () => {
      currentAudio.volume = Math.max(0, Math.min(1, Number(volumeRange.value) / 100));
      if (currentAudio.volume > 0) currentAudio.enabled = true;
      paintAudio();
      saveAudio();
    });
  }
  document.addEventListener('moji:lang-changed', () => {
    renderBuiltins();
    renderMine();
    pollCurrent();
  });
  paintAudio();
  window.setInterval(pollCurrent, 1000);
})();
