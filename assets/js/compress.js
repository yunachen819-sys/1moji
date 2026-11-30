/* =========================================================
   1moji · local spec compressor
   Exact dimensions + exact allowed format + hard size limit.
   GIF decode uses ImageDecoder; GIF encode uses gifenc (vendored ESM).
   ========================================================= */
import { GIFEncoder, quantize, applyPalette } from './vendor/gifenc.esm.js';

const M = window.Moji;
const KB = 1024;

const ICONS = {
  sticker: '<circle cx="12" cy="12" r="8.5"/><path d="M8.6 10h.01M15.4 10h.01M8.5 14c.8 1.3 2 2 3.5 2s2.7-.7 3.5-2"/>',
  banner: '<rect x="3" y="6.5" width="18" height="11" rx="1.5"/><path d="M3 10h18M7 14h4"/>',
  cover: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.5"/><path d="m5.5 17 4-4 3 3 2-2 4 4"/>',
  icon: '<rect x="3.5" y="4" width="17" height="14" rx="2"/><path d="M8 9h8M8 12h5M8 18v2M16 18v2"/>',
  avatar: '<circle cx="12" cy="8" r="3.2"/><path d="M5.5 20c.7-3.5 2.9-5.3 6.5-5.3s5.8 1.8 6.5 5.3"/>',
  'artist-banner': '<path d="M5 21V3M5 4h12l-2 4 2 4H5"/>',
};

const TYPES = {
  sticker: {
    key: 'sticker',
    name: '表情包',
    title: '压缩表情包',
    w: 240,
    h: 240,
    max: 500 * KB,
    formats: ['png', 'jpg'],
    color: 'pink',
    lede: '静态 PNG / JPEG，动态 MP4 → GIF；上传后自动裁切、抽帧并压到 240 × 240。',
    rules: ['尺寸固定 240 × 240 px', '静态输出自动选择 PNG / JPEG', '动态输出 GIF，保留动画与透明', '体积不超过 500 KB'],
  },
  banner: {
    key: 'banner',
    name: '详情页横幅',
    title: '压缩详情页横幅',
    w: 750,
    h: 400,
    max: 500 * KB,
    formats: ['jpg', 'png'],
    color: 'peach',
    lede: '把横幅居中裁到 750 × 400，再压到 500 KB 以内。',
    rules: ['尺寸固定 750 × 400 px', '格式 JPG 或 PNG', '体积不超过 500 KB'],
  },
  cover: {
    key: 'cover',
    name: '表情封面图',
    title: '压缩表情封面图',
    w: 240,
    h: 240,
    max: 500 * KB,
    formats: ['png'],
    color: 'blue',
    lede: '封面只接受 PNG，固定 240 × 240，保留透明背景。',
    rules: ['尺寸固定 240 × 240 px', '格式必须是 PNG', '体积不超过 500 KB'],
  },
  icon: {
    key: 'icon',
    name: '聊天页图标',
    title: '压缩聊天页图标',
    w: 50,
    h: 50,
    max: 100 * KB,
    formats: ['png'],
    color: 'yellow',
    lede: '聊天页图标只接受 PNG，固定 50 × 50，体积压到 100 KB 以内。',
    rules: ['尺寸固定 50 × 50 px', '格式必须是 PNG', '体积不超过 100 KB'],
  },
  avatar: {
    key: 'avatar',
    name: '艺术家头像',
    title: '压缩艺术家头像',
    w: 640,
    h: 640,
    max: 500 * KB,
    formats: ['jpg', 'png'],
    color: 'lilac',
    lede: '头像居中裁到 640 × 640，输出 JPG 或 PNG，不超过 500 KB。',
    rules: ['尺寸固定 640 × 640 px', '格式 JPG 或 PNG', '体积不超过 500 KB'],
  },
  'artist-banner': {
    key: 'artist-banner',
    name: '艺术家主页横幅',
    title: '压缩艺术家主页横幅',
    w: 750,
    h: 400,
    max: 80 * KB,
    formats: ['jpg', 'png'],
    color: 'mint',
    lede: '主页横幅 750 × 400，最严格的是 80 KB，默认用 JPEG 压。',
    rules: ['尺寸固定 750 × 400 px', '格式 JPG 或 PNG', '体积不超过 80 KB'],
  },
};

const FORMAT_META = {
  jpg: { label: 'JPEG', ext: 'jpg', mime: 'image/jpeg' },
  png: { label: 'PNG', ext: 'png', mime: 'image/png' },
  gif: { label: 'GIF', ext: 'gif', mime: 'image/gif' },
  mp4: { label: 'MP4', ext: 'mp4', mime: 'video/mp4' },
};

const params = new URLSearchParams(window.location.search);
const requestedType = params.get('type');
const type = TYPES[requestedType] ? TYPES[requestedType] : TYPES.sticker;

const state = {
  file: null,
  input: null,
  format: type.formats[0],
  stickerMode: 'static',
  output: null,
  outputUrl: null,
  busy: false,
  runId: 0,
  loadId: 0,
};

const els = {
  typeIcon: document.getElementById('typeIcon'),
  title: document.getElementById('compressTitle'),
  lede: document.getElementById('compressLede'),
  badge: document.getElementById('compressBadge'),
  switch: document.getElementById('compressSwitch'),
  stickerConfig: document.getElementById('stickerConfig'),
  stickerModeButtons: document.querySelectorAll('[data-sticker-mode]'),
  stickerOutputFormat: document.getElementById('stickerOutputFormat'),
  stickerAcceptFormat: document.getElementById('stickerAcceptFormat'),
  modeNow: document.getElementById('modeNow'),
  panelOutputBlock: document.querySelector('.panel-output-block'),
  panelSizeBlock: document.querySelector('.panel-size-block'),
  specTitle: document.getElementById('specTitle'),
  specRules: document.getElementById('specRules'),
  fixedSize: document.getElementById('fixedSize'),
  formatSelect: document.getElementById('formatSelect'),
  formatNote: document.getElementById('formatNote'),
  dropzone: document.getElementById('dropzone'),
  fileInput: document.getElementById('fileInput'),
  dropHint: document.getElementById('dropHint'),
  previewWrap: document.getElementById('previewWrap'),
  previewImg: document.getElementById('previewImg'),
  previewMeta: document.getElementById('previewMeta'),
  changeFileBtn: document.getElementById('changeFileBtn'),
  stageLabel: document.getElementById('stageLabel'),
  stageStatus: document.getElementById('stageStatus'),
  stageLoading: document.getElementById('stageLoading'),
  loadingText: document.getElementById('loadingText'),
  stageHint: document.getElementById('stageHint'),
  beforeBlock: document.getElementById('beforeBlock'),
  beforeInfo: document.getElementById('beforeInfo'),
  downloadBtn: document.getElementById('downloadBtn'),
  resetBtn: document.getElementById('resetBtn'),
  resultBox: document.getElementById('resultBox'),
  resultIcon: document.getElementById('resultIcon'),
  resultTitle: document.getElementById('resultTitle'),
  resultText: document.getElementById('resultText'),
};

/* ---------- helpers ---------- */

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const kb = (bytes) => `${Math.round((bytes / KB) * 10) / 10} KB`;

function fmtLabel(key) {
  return FORMAT_META[key] ? FORMAT_META[key].label : String(key).toUpperCase();
}

function formatOfFile(file) {
  const mime = (file.type || '').toLowerCase();
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('png')) return 'png';
  if (mime.includes('gif')) return 'gif';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('avif')) return 'avif';
  if (mime.includes('mp4')) return 'mp4';
  const name = (file.name || '').toLowerCase();
  if (/\.(jpe?g)$/.test(name)) return 'jpg';
  if (/\.png$/.test(name)) return 'png';
  if (/\.gif$/.test(name)) return 'gif';
  if (/\.webp$/.test(name)) return 'webp';
  if (/\.avif$/.test(name)) return 'avif';
  if (/\.mp4$/.test(name)) return 'mp4';
  return 'unknown';
}

function isGifFile(file) {
  return formatOfFile(file) === 'gif';
}

function isMp4File(file) {
  return formatOfFile(file) === 'mp4';
}

function createCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function drawCover(source, sourceW, sourceH) {
  const canvas = createCanvas(type.w, type.h);
  const ctx = canvas.getContext('2d');
  const scale = Math.max(type.w / sourceW, type.h / sourceH);
  const w = sourceW * scale;
  const h = sourceH * scale;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, type.w, type.h);
  ctx.drawImage(source, (type.w - w) / 2, (type.h - h) / 2, w, h);
  return canvas;
}

function flattenOnPaper(canvas) {
  const out = createCanvas(canvas.width, canvas.height);
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#fffdf7';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(canvas, 0, 0);
  return out;
}

function canvasToBlob(canvas, mime, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

function hasTransparency(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 255) return true;
  }
  return false;
}

/* ---------- page setup ---------- */

function setStickerMode(mode) {
  if (type.key !== 'sticker') return;
  state.stickerMode = mode;
  const dynamic = mode === 'dynamic';
  state.format = dynamic ? 'gif' : 'auto';
  els.stickerModeButtons.forEach((button) => {
    const active = button.dataset.stickerMode === mode;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  els.stickerOutputFormat.textContent = dynamic ? 'GIF' : '自动（PNG / JPEG）';
  els.stickerAcceptFormat.textContent = dynamic ? 'MP4' : 'PNG / JPEG';
  els.modeNow.textContent = dynamic ? '当前：动态压缩' : '当前：静态压缩';
  els.fileInput.accept = dynamic ? 'video/mp4,.mp4' : 'image/png,image/jpeg,.png,.jpg,.jpeg';
  els.dropHint.textContent = dynamic
    ? '动态：MP4 → GIF · 240 × 240 · ≤ 500 KB'
    : '静态：PNG / JPEG · 240 × 240 · ≤ 500 KB';
  const rules = dynamic
    ? ['尺寸固定 240 × 240 px', '动态输出 GIF（保留动画）', '接受 MP4，体积 ≤ 500 KB']
    : ['尺寸固定 240 × 240 px', '静态输出自动选择 PNG / JPEG', '接受 PNG / JPEG，体积 ≤ 500 KB'];
  els.specRules.innerHTML = rules.map((rule) => `<div class="spec-rule">${rule}</div>`).join('');
  els.badge.textContent = dynamic
    ? '动态压缩 · MP4 → GIF · 240 × 240 · ≤ 500 KB'
    : '静态压缩 · PNG / JPEG · 240 × 240 · ≤ 500 KB';
  els.stageHint.textContent = dynamic
    ? '动态模式接收 MP4；输出 GIF，自动抽帧并保留动画。'
    : '静态模式接受 PNG / JPEG；输出格式自动选择，透明背景会保留。';
  if (!state.file) {
    els.stageStatus.textContent = dynamic ? '动态模式 · 等待 MP4' : '静态模式 · 等待 PNG / JPEG';
  }
}

function renderType() {
  document.title = `${type.title} · 1moji`;
  els.title.textContent = type.title;
  els.lede.textContent = type.lede;
  els.typeIcon.dataset.type = type.key;
  els.typeIcon.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[type.key]}</svg>`;
  const isSticker = type.key === 'sticker';
  els.badge.textContent = isSticker
    ? '240 × 240 · 静态 PNG / JPEG · 动态 GIF · ≤ 500 KB'
    : `${type.w} × ${type.h} · ${type.formats.map(fmtLabel).join(' / ')} · ≤ ${kb(type.max)}`;
  els.specTitle.textContent = type.name;
  els.specRules.innerHTML = type.rules.map((rule) => `<div class="spec-rule">${rule}</div>`).join('');
  els.fixedSize.textContent = `${type.w} × ${type.h} px`;
  els.stageHint.textContent = '所有处理都在浏览器本地完成，图片不会上传。';
  els.dropHint.textContent = `支持 JPG / PNG / WEBP / GIF · ${type.w} × ${type.h} · ≤ ${kb(type.max)}`;
  els.stickerConfig.hidden = !isSticker;
  els.panelOutputBlock.hidden = isSticker;
  els.panelSizeBlock.hidden = isSticker;
  if (isSticker) setStickerMode(state.stickerMode);
  Array.from(els.switch.querySelectorAll('a')).forEach((link) => {
    link.classList.toggle('is-active', link.dataset.type === type.key);
  });
  document.querySelectorAll('.compress-panel').forEach((panel) => {
    panel.dataset.type = type.key;
  });
}

function formatOptions(lockedFormat) {
  if (type.key === 'sticker') return type.formats;
  const formats = lockedFormat ? [lockedFormat] : type.formats;
  els.formatSelect.innerHTML = formats
    .map((key) => `<option value="${key}">${fmtLabel(key)}</option>`)
    .join('');
  els.formatSelect.value = state.format;
  if (!formats.includes(state.format)) {
    state.format = formats[0];
    els.formatSelect.value = state.format;
  }
  els.formatSelect.disabled = formats.length === 1 || state.busy;
  if (lockedFormat) {
    els.formatNote.textContent = lockedFormat === 'gif' ? '动态 GIF 只能输出 GIF' : '规格只允许这一种格式';
  } else if (formats.length === 1) {
    els.formatNote.textContent = '规格只允许这一种格式';
  } else {
    els.formatNote.textContent = `规格允许 ${formats.map(fmtLabel).join(' / ')}`;
  }
  return formats;
}

function setLoading(text) {
  els.loadingText.textContent = text;
  els.stageLoading.hidden = false;
  els.stageStatus.textContent = '处理中…';
}

function hideLoading() {
  els.stageLoading.hidden = true;
}

function showDropzone() {
  els.dropzone.hidden = false;
  els.previewWrap.hidden = true;
  els.beforeBlock.hidden = true;
  els.resultBox.hidden = true;
  els.downloadBtn.disabled = true;
  els.resetBtn.disabled = !state.file;
  els.stageLabel.textContent = '上传原图';
  els.stageStatus.textContent = state.file ? '已选择' : '等待图片';
  els.stageHint.textContent = type.key === 'sticker'
    ? (state.stickerMode === 'dynamic'
      ? '动态模式接收 MP4；输出 GIF，自动抽帧并保留动画。'
      : '静态模式接受 PNG / JPEG；输出格式自动选择，透明背景会保留。')
    : '所有处理都在浏览器本地完成，图片不会上传。';
}

function clearOutput() {
  if (state.outputUrl) {
    URL.revokeObjectURL(state.outputUrl);
    state.outputUrl = null;
  }
  state.output = null;
  els.previewImg.removeAttribute('src');
  els.downloadBtn.disabled = true;
}

function resetAll() {
  state.runId += 1;
  state.loadId += 1;
  state.busy = false;
  hideLoading();
  clearOutput();
  if (state.input && state.input.bitmap && state.input.bitmap.close) state.input.bitmap.close();
  state.file = null;
  state.input = null;
  els.fileInput.value = '';
  els.formatSelect.disabled = false;
  els.resetBtn.disabled = true;
  els.previewWrap.hidden = true;
  els.beforeBlock.hidden = true;
  els.resultBox.hidden = true;
  els.dropzone.hidden = false;
  els.stageLabel.textContent = '上传原图';
  els.stageStatus.textContent = '等待图片';
  els.stageHint.textContent = '所有处理都在浏览器本地完成，图片不会上传。';
  renderType();
  if (type.key === 'sticker') {
    setStickerMode(state.stickerMode);
  } else {
    els.formatSelect.value = type.formats[0];
    state.format = type.formats[0];
    formatOptions(null);
  }
}

/* ---------- decode input ---------- */

async function decodeGif(file) {
  const buffer = await file.arrayBuffer();
  if (!window.ImageDecoder) {
    const bitmap = await createImageBitmap(new Blob([buffer], { type: 'image/gif' }));
    return {
      bitmap,
      sourceWidth: bitmap.width,
      sourceHeight: bitmap.height,
      inputFormat: 'gif',
      isGif: true,
      isDynamic: false,
      frameCount: 1,
      fallback: true,
      frames: [drawCover(bitmap, bitmap.width, bitmap.height)],
      delays: [100],
    };
  }

  const decoder = new ImageDecoder({ data: buffer, type: 'image/gif' });
  await decoder.tracks.ready;
  const track = decoder.tracks.selectedTrack;
  const count = track.frameCount || 1;
  const dynamic = count > 1;
  const decodeAll = type.key === 'sticker' && dynamic;
  const limit = decodeAll ? Math.min(count, 160) : 1;
  const frames = [];
  const delays = [];
  let sourceWidth = track.codedWidth || track.displayWidth || 0;
  let sourceHeight = track.codedHeight || track.displayHeight || 0;
  try {
    for (let i = 0; i < limit; i += 1) {
      const { image } = await decoder.decode({ frameIndex: i });
      const iw = image.displayWidth || image.codedWidth || track.displayWidth || track.codedWidth || 0;
      const ih = image.displayHeight || image.codedHeight || track.displayHeight || track.codedHeight || 0;
      if (i === 0 && iw && ih) {
        sourceWidth = iw;
        sourceHeight = ih;
      }
      const frameDelay = Math.max(20, Math.round((image.duration || 100000) / 1000));
      frames.push(drawCover(image, iw, ih));
      delays.push(frameDelay);
      image.close();
    }
  } finally {
    decoder.close();
  }

  return {
    sourceWidth: sourceWidth || (frames[0] && frames[0].width) || 0,
    sourceHeight: sourceHeight || (frames[0] && frames[0].height) || 0,
    inputFormat: 'gif',
    isGif: true,
    isDynamic: dynamic,
    frameCount: count,
    decodedFrames: frames.length,
    frames,
    delays,
    note: dynamic && !decodeAll ? '动态 GIF 已取首帧，按静态素材处理' : (count > limit ? '帧数较多，已取前 160 帧' : ''),
  };
}

function seekVideo(video, time) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      video.removeEventListener('seeked', finish);
      resolve();
    };
    video.addEventListener('seeked', finish, { once: true });
    try {
      const safe = Math.max(0, Math.min(time, Math.max(0, video.duration - 0.03)));
      video.currentTime = safe;
    } catch (error) {
      finish();
    }
    setTimeout(finish, 1400);
  });
}

async function decodeMp4(file) {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
  document.body.appendChild(video);

  try {
    await new Promise((resolve, reject) => {
      let done = false;
      const finish = (error) => {
        if (done) return;
        done = true;
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onError);
        if (error) reject(error);
        else resolve();
      };
      const onLoaded = () => finish();
      const onError = () => finish(new Error('MP4 无法解码'));
      video.addEventListener('loadedmetadata', onLoaded, { once: true });
      video.addEventListener('error', onError, { once: true });
      video.src = url;
      video.load();
      setTimeout(() => {
        if (video.readyState >= 1) finish();
        else finish(new Error('MP4 读取超时'));
      }, 3500);
    });

    const duration = video.duration;
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height || !isFinite(duration) || duration <= 0) {
      throw new Error('MP4 尺寸或时长不可用');
    }

    const fps = 10;
    const count = Math.min(100, Math.max(1, Math.ceil(duration * fps)));
    const interval = duration / count;
    const frames = [];
    const delays = [];

    for (let i = 0; i < count; i += 1) {
      els.loadingText.textContent = `正在从 MP4 抽帧 ${i + 1} / ${count}…`;
      const time = Math.min(duration - 0.02, i * interval + 0.001);
      await seekVideo(video, time);
      await new Promise((resolve) => setTimeout(resolve, 24));
      frames.push(drawCover(video, width, height));
      delays.push(Math.max(20, Math.round(interval * 1000)));
    }

    return {
      sourceWidth: width,
      sourceHeight: height,
      inputFormat: 'mp4',
      isGif: false,
      isDynamic: count > 1,
      frameCount: count,
      decodedFrames: count,
      duration,
      frames,
      delays,
      note: `MP4 已按 ${fps}fps 抽帧，输出 GIF`,
    };
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    URL.revokeObjectURL(url);
  }
}

async function decodeFile(file) {
  if (isMp4File(file)) {
    return decodeMp4(file);
  }
  if (isGifFile(file)) {
    try {
      return await decodeGif(file);
    } catch (error) {
      console.warn('GIF decode failed, fallback to first frame', error);
      const bitmap = await createImageBitmap(file);
      return {
        bitmap,
        sourceWidth: bitmap.width,
        sourceHeight: bitmap.height,
        inputFormat: 'gif',
        isGif: true,
        isDynamic: false,
        frameCount: 1,
        fallback: true,
        frames: [drawCover(bitmap, bitmap.width, bitmap.height)],
        delays: [100],
        note: '动态 GIF 解析失败，已按首帧处理',
      };
    }
  }

  const bitmap = await createImageBitmap(file);
  return {
    bitmap,
    sourceWidth: bitmap.width,
    sourceHeight: bitmap.height,
    inputFormat: formatOfFile(file),
    isGif: false,
    isDynamic: false,
    frameCount: 1,
    frames: [drawCover(bitmap, bitmap.width, bitmap.height)],
    delays: [100],
  };
}

function defaultFormat(input) {
  if (type.key === 'sticker' && input.isDynamic) return 'gif';
  const allowed = type.formats;
  if (allowed.includes(input.inputFormat)) return input.inputFormat;
  if (allowed.includes('png') && ['webp', 'avif', 'unknown'].includes(input.inputFormat)) return 'png';
  if (allowed.includes('jpg')) return 'jpg';
  return allowed[0];
}

/* ---------- encoders ---------- */

async function encodeJpeg(canvas, max) {
  const flat = flattenOnPaper(canvas);
  const qualities = [0.92, 0.85, 0.78, 0.7, 0.62, 0.55, 0.48, 0.4, 0.34, 0.28, 0.22, 0.16, 0.1, 0.06];
  let smallest = null;
  for (const quality of qualities) {
    const blob = await canvasToBlob(flat, 'image/jpeg', quality);
    if (!blob) continue;
    if (!smallest || blob.size < smallest.blob.size) smallest = { blob, quality };
    if (blob.size <= max) return { blob, over: false, quality };
  }
  return { blob: smallest && smallest.blob, over: true, quality: smallest && smallest.quality };
}

function posterize(canvas, levels) {
  const out = createCanvas(canvas.width, canvas.height);
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0);
  const imageData = ctx.getImageData(0, 0, out.width, out.height);
  const data = imageData.data;
  const step = 255 / (levels - 1);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    data[i] = Math.round(data[i] / step) * step;
    data[i + 1] = Math.round(data[i + 1] / step) * step;
    data[i + 2] = Math.round(data[i + 2] / step) * step;
  }
  ctx.putImageData(imageData, 0, 0);
  return out;
}

async function encodePng(canvas, max) {
  const direct = await canvasToBlob(canvas, 'image/png');
  if (direct && direct.size <= max) return { blob: direct, over: false, posterized: false };
  let smallest = direct ? { blob: direct, levels: 255 } : null;
  for (const levels of [32, 16, 8, 4, 3, 2]) {
    const reduced = posterize(canvas, levels);
    const blob = await canvasToBlob(reduced, 'image/png');
    if (!blob) continue;
    if (!smallest || blob.size < smallest.blob.size) smallest = { blob, levels };
    if (blob.size <= max) return { blob, over: false, posterized: true, levels };
  }
  return { blob: smallest && smallest.blob, over: true, levels: smallest && smallest.levels };
}

function gifBlobFromFrames(frames, delays, colors) {
  const w = type.w;
  const h = type.h;
  const gif = GIFEncoder();
  frames.forEach((canvas, index) => {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const data = ctx.getImageData(0, 0, w, h).data;
    let alpha = false;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) {
        alpha = true;
        break;
      }
    }
    const format = alpha ? 'rgba4444' : 'rgb565';
    const palette = alpha
      ? quantize(data, colors, { format, oneBitAlpha: true })
      : quantize(data, colors);
    const indexData = applyPalette(data, palette, format);
    let transparentIndex = -1;
    if (alpha) {
      transparentIndex = palette.findIndex((color) => color.length > 3 && color[3] === 0);
    }
    const delay = Math.max(20, Math.min(1000, Math.round(delays[index] || 100)));
    gif.writeFrame(indexData, w, h, {
      palette,
      delay,
      transparent: transparentIndex >= 0,
      transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
      repeat: index === 0 ? 0 : undefined,
      dispose: 2,
    });
  });
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

function pickGifFrames(frames, delays, skip) {
  if (skip <= 1) return { frames, delays: delays.slice() };
  const picked = [];
  const pickedDelays = [];
  for (let i = 0; i < frames.length; i += skip) {
    picked.push(frames[i]);
    let delay = 0;
    for (let j = i; j < Math.min(i + skip, delays.length); j += 1) delay += delays[j] || 100;
    pickedDelays.push(delay);
  }
  return { frames: picked, delays: pickedDelays };
}

async function encodeGif(frames, delays, max) {
  const attempts = frames.length > 1
    ? [
        { colors: 256, skip: 1 },
        { colors: 128, skip: 1 },
        { colors: 64, skip: 1 },
        { colors: 32, skip: 1 },
        { colors: 128, skip: 2 },
        { colors: 64, skip: 2 },
        { colors: 32, skip: 2 },
        { colors: 64, skip: 3 },
        { colors: 32, skip: 3 },
        { colors: 32, skip: 4 },
      ]
    : [
        { colors: 256, skip: 1 },
        { colors: 128, skip: 1 },
        { colors: 64, skip: 1 },
        { colors: 32, skip: 1 },
        { colors: 16, skip: 1 },
      ];

  let smallest = null;
  for (const attempt of attempts) {
    const picked = pickGifFrames(frames, delays, attempt.skip);
    const blob = gifBlobFromFrames(picked.frames, picked.delays, attempt.colors);
    if (!smallest || blob.size < smallest.blob.size) {
      smallest = { blob, colors: attempt.colors, skipped: attempt.skip, frameCount: picked.frames.length };
    }
    if (blob.size <= max) {
      return {
        blob,
        over: false,
        colors: attempt.colors,
        skipped: attempt.skip,
        frameCount: picked.frames.length,
      };
    }
  }
  return { ...smallest, over: true };
}

/* ---------- process ---------- */

function showResult(ok, title, text) {
  els.resultBox.hidden = false;
  els.resultBox.classList.toggle('is-ok', ok);
  els.resultBox.classList.toggle('is-error', !ok);
  els.resultIcon.textContent = ok ? '✓' : '!';
  els.resultTitle.textContent = title;
  els.resultText.textContent = text;
}

function renderBefore() {
  if (!state.input || !state.file) return;
  const input = state.input;
  const rows = [
    ['原图文件', state.file.name],
    ['原始尺寸', `${input.sourceWidth} × ${input.sourceHeight} px`],
    ['原始格式', fmtLabel(input.inputFormat)],
    ['原始体积', M.formatBytes(state.file.size)],
  ];
  if (input.isGif) rows.push(['GIF 帧数', `${input.frameCount} 帧${input.isDynamic ? ' · 动态' : ' · 静态'}${input.note ? ' · 已取首帧' : ''}`]);
  if (input.inputFormat === 'mp4') {
    rows.push(['MP4 时长', `${(input.duration || 0).toFixed(1)} 秒`]);
    rows.push(['抽帧', `${input.frameCount} 帧 · 10fps`]);
  }
  if (input.note) rows.push(['处理说明', input.note]);
  els.beforeInfo.innerHTML = rows
    .map(([label, value]) => `<div class="info-row"><span>${label}</span><b title="${M.escapeHtml(String(value))}">${M.escapeHtml(String(value))}</b></div>`)
    .join('');
  els.beforeBlock.hidden = false;
}

function showOutput(result) {
  state.output = result;
  if (state.outputUrl) URL.revokeObjectURL(state.outputUrl);
  state.outputUrl = URL.createObjectURL(result.blob);
  els.previewImg.src = state.outputUrl;
  els.previewImg.alt = `${type.name}压缩结果`;
  els.previewWrap.hidden = false;
  els.dropzone.hidden = true;
  els.stageLabel.textContent = '压缩结果';
  els.beforeBlock.hidden = false;
  els.resultBox.hidden = false;

  const detail = [];
  detail.push(`${type.w} × ${type.h}`);
  detail.push(fmtLabel(result.format));
  detail.push(M.formatBytes(result.blob.size));
  if (result.format === 'gif' && result.frameCount > 1) detail.push(`${result.frameCount} 帧`);
  if (result.skipped > 1) detail.push(`已抽帧 ${result.skipped}×`);
  els.previewMeta.textContent = detail.join(' · ');

  if (result.over) {
    els.stageStatus.textContent = '超过上限';
    showResult(false, '还没压到规格内', `输出 ${M.formatBytes(result.blob.size)}，上限 ${kb(type.max)}。试试换一种允许的格式。`);
    els.downloadBtn.disabled = true;
    els.stageHint.textContent = '当前结果不合格，不提供下载。换格式或换图再试。';
  } else {
    els.stageStatus.textContent = '已符合规格';
    showResult(true, '符合规格', `${fmtLabel(result.format)} · ${M.formatBytes(result.blob.size)} / 上限 ${kb(type.max)}`);
    els.downloadBtn.disabled = false;
    els.stageHint.textContent = type.key === 'sticker' && state.stickerMode === 'static'
      ? (result.format === 'png' ? '自动选择 PNG，透明背景已保留。' : '自动选择 JPEG，体积更小。')
      : (result.format === 'gif'
        ? `动态 GIF 共 ${result.frameCount} 帧${result.skipped > 1 ? '（为压到上限已抽帧）' : ''}，透明背景会保留。`
        : (result.format === 'png' ? 'PNG 透明背景已保留。' : 'JPEG 已自动铺上纸色背景。'));
  }
  els.resetBtn.disabled = false;
  els.formatSelect.disabled = state.busy || els.formatSelect.options.length === 1;
}

async function processFile() {
  if (!state.input || state.busy) return;
  const run = ++state.runId;
  state.busy = true;
  clearOutput();
  els.resultBox.hidden = true;
  els.downloadBtn.disabled = true;
  els.formatSelect.disabled = true;
  els.resetBtn.disabled = true;
  setLoading(state.input.isDynamic ? '正在重编动态 GIF…' : '正在压缩并检查规格…');

  try {
    let result;
    if (type.key === 'sticker') {
      if (state.stickerMode === 'dynamic') {
        const useFrames = state.input.isDynamic && state.input.frames.length > 1;
        const frames = useFrames ? state.input.frames : [state.input.frames[0]];
        const delays = useFrames ? state.input.delays : [100];
        els.loadingText.textContent = useFrames ? `正在压 ${frames.length} 帧 GIF…` : '正在生成 GIF…';
        result = await encodeGif(frames, delays, type.max);
        result.format = 'gif';
      } else {
        els.loadingText.textContent = '正在自动选择 PNG / JPEG…';
        const frame = state.input.frames[0];
        const preferPng = hasTransparency(frame) || state.input.inputFormat === 'png';
        const order = preferPng ? ['png', 'jpg'] : ['jpg', 'png'];
        let chosen = null;
        let fallback = null;
        for (const format of order) {
          const attempt = format === 'png'
            ? await encodePng(frame, type.max)
            : await encodeJpeg(frame, type.max);
          attempt.format = format;
          if (!chosen && !attempt.over && attempt.blob && attempt.blob.size <= type.max) {
            chosen = attempt;
            break;
          }
          if (!fallback || (attempt.blob && (!fallback.blob || attempt.blob.size < fallback.blob.size))) {
            fallback = attempt;
          }
        }
        result = chosen || fallback;
      }
    } else if (state.format === 'gif') {
      const frames = [state.input.frames[0]];
      els.loadingText.textContent = '正在生成 GIF…';
      result = await encodeGif(frames, [100], type.max);
      result.format = 'gif';
    } else if (state.format === 'jpg') {
      els.loadingText.textContent = '正在压缩 JPEG…';
      result = await encodeJpeg(state.input.frames[0], type.max);
      result.format = 'jpg';
    } else {
      els.loadingText.textContent = '正在生成 PNG…';
      result = await encodePng(state.input.frames[0], type.max);
      result.format = 'png';
    }

    if (run !== state.runId) return;
    if (!result || !result.blob) throw new Error('编码失败');
    if (!result.format) result.format = state.format;
    result.over = result.over || result.blob.size > type.max;
    state.busy = false;
    hideLoading();
    showOutput(result);
  } catch (error) {
    console.error(error);
    if (run !== state.runId) return;
    state.busy = false;
    hideLoading();
    els.previewWrap.hidden = true;
    els.dropzone.hidden = true;
    els.stageStatus.textContent = '处理失败';
    showResult(false, '这次没压成', '换一张图，或换一种规格允许的格式再试。');
    els.resetBtn.disabled = false;
    els.formatSelect.disabled = els.formatSelect.options.length === 1;
  }
}

/* ---------- events ---------- */

async function handleFile(file) {
  if (!file) return;
  const inputFormat = formatOfFile(file);

  if (type.key === 'sticker') {
    if (inputFormat === 'mp4') {
      if (state.stickerMode !== 'dynamic') setStickerMode('dynamic');
    } else if (inputFormat === 'png' || inputFormat === 'jpg') {
      if (state.stickerMode !== 'static') setStickerMode('static');
    } else {
      M.toast('静态接受 PNG / JPEG，动态接受 MP4');
      return;
    }
  } else {
    if (inputFormat === 'mp4') {
      M.toast('这个规格只接受图片，不支持 MP4');
      return;
    }
    if (!file.type.startsWith('image/') && !/\.(gif|png|jpe?g|webp|avif)$/i.test(file.name)) {
      M.toast('请选择图片文件');
      return;
    }
  }

  const load = ++state.loadId;
  state.runId += 1;
  state.busy = false;
  state.file = file;
  state.input = null;
  clearOutput();
  els.fileInput.value = '';
  els.dropzone.hidden = true;
  els.previewWrap.hidden = true;
  els.beforeBlock.hidden = true;
  els.resultBox.hidden = true;
  els.downloadBtn.disabled = true;
  els.resetBtn.disabled = true;
  els.stageLabel.textContent = inputFormat === 'mp4' ? '读取 MP4' : '读取原图';
  setLoading(inputFormat === 'mp4' ? '正在读取 MP4 并抽帧…' : '正在读取图片…');

  try {
    const input = await decodeFile(file);
    if (load !== state.loadId) return;
    state.input = input;
    if (type.key === 'sticker') {
      state.format = state.stickerMode === 'dynamic' ? 'gif' : 'auto';
    } else {
      state.format = defaultFormat(input);
      formatOptions(null);
    }
    renderBefore();
    els.stageLabel.textContent = '准备压缩';
    hideLoading();
    await processFile();
  } catch (error) {
    console.error(error);
    if (load !== state.loadId) return;
    hideLoading();
    els.stageStatus.textContent = '读取失败';
    els.dropzone.hidden = false;
    els.resetBtn.disabled = false;
    M.toast('这张图打不开，换一张试试');
  }
}

function switchStickerMode(mode) {
  if (type.key !== 'sticker' || state.stickerMode === mode) return;
  if (state.file) {
    const inputFormat = formatOfFile(state.file);
    const compatible = mode === 'dynamic'
      ? inputFormat === 'mp4'
      : (inputFormat === 'png' || inputFormat === 'jpg');
    if (!compatible) {
      resetAll();
      setStickerMode(mode);
      M.toast(mode === 'dynamic' ? '动态模式接收 MP4，请重新选视频' : '静态模式接受 PNG / JPEG，请重新选图');
      return;
    }
  }
  setStickerMode(mode);
  if (state.file) processFile();
  M.toast(mode === 'dynamic' ? '已切到动态压缩 · MP4 → GIF' : '已切到静态压缩 · PNG / JPEG');
}

function bindEvents() {
  els.fileInput.addEventListener('change', () => {
    handleFile(els.fileInput.files && els.fileInput.files[0]);
  });

  els.dropzone.addEventListener('dragover', (event) => {
    event.preventDefault();
    els.dropzone.classList.add('is-dragover');
  });
  els.dropzone.addEventListener('dragleave', () => els.dropzone.classList.remove('is-dragover'));
  els.dropzone.addEventListener('drop', (event) => {
    event.preventDefault();
    els.dropzone.classList.remove('is-dragover');
    handleFile(event.dataTransfer.files && event.dataTransfer.files[0]);
  });

  els.formatSelect.addEventListener('change', () => {
    if (type.key === 'sticker') return;
    state.format = els.formatSelect.value;
    processFile();
  });

  els.stickerModeButtons.forEach((button) => {
    button.addEventListener('click', () => switchStickerMode(button.dataset.stickerMode));
  });

  els.changeFileBtn.addEventListener('click', () => els.fileInput.click());
  els.resetBtn.addEventListener('click', resetAll);

  els.downloadBtn.addEventListener('click', () => {
    if (!state.output || state.output.over || state.output.blob.size > type.max) return;
    const outputFormat = state.output.format || state.format;
    const ext = FORMAT_META[outputFormat] ? FORMAT_META[outputFormat].ext : outputFormat;
    M.downloadBlob(state.output.blob, `1moji-${type.key}-${type.w}x${type.h}.${ext}`);
    M.toast(`已下载 ${fmtLabel(outputFormat)} · ${M.formatBytes(state.output.blob.size)}`);
  });
}

function init() {
  renderType();
  if (type.key === 'sticker') {
    setStickerMode(state.stickerMode);
  } else {
    formatOptions(null);
    els.formatSelect.value = type.formats[0];
    state.format = type.formats[0];
  }
  showDropzone();
  if (type.key === 'sticker') setStickerMode(state.stickerMode);
  bindEvents();
  if (requestedType && !TYPES[requestedType]) {
    M.toast('未知的素材类型，已切到表情包');
  }
}

function boot() {
  if (!window.Moji) {
    setTimeout(boot, 30);
    return;
  }
  init();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
