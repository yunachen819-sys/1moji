/* 1moji · 全息舱纯展示：16:9、不拉伸、纯黑背景，每秒同步服务器 */
(function () {
  const API = '/api/holographic/current';
  const frame = document.getElementById('holoFrame');
  const video = document.getElementById('holoVideo');
  const ASPECT = 16 / 9;
  let currentSignature = '';
  let pollTimer = 0;
  let lastObjectUrl = '';
  let currentAudio = { enabled: true, volume: 1 };
  let audioUnlocked = false;

  function localSelectionKey() {
    try {
      const keys = Object.keys(localStorage).filter((key) => key.startsWith('moji.holographic.selection.'));
      if (!keys.length) return '';
      return keys[0];
    } catch (error) {
      return '';
    }
  }

  function localSelection() {
    try {
      const key = localSelectionKey();
      return key ? JSON.parse(localStorage.getItem(key) || 'null') : null;
    } catch (error) {
      return null;
    }
  }

  function fitStage() {
    // Keep the source at its original scale and aspect ratio. The remaining
    // screen area is filled with the same solid cream as the video background,
    // so nothing is enlarged or cropped and no black bars appear.
    frame.style.width = '100vw';
    frame.style.height = '100vh';
    frame.style.left = '0';
    frame.style.top = '0';
    frame.style.transform = 'none';
    window.__holoStage = { width: window.innerWidth, height: window.innerHeight, aspect: window.innerWidth / Math.max(1, window.innerHeight) };
  }

  function enterFullscreen() {
    const root = document.documentElement;
    if (document.fullscreenElement || !root.requestFullscreen) return;
    root.requestFullscreen().catch(() => {});
  }

  function stopCurrent() {
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (lastObjectUrl) {
      URL.revokeObjectURL(lastObjectUrl);
      lastObjectUrl = '';
    }
  }

  function playSource(source) {
    if (!source) {
      stopCurrent();
      return;
    }
    video.loop = true;
    if (source === video.currentSrc || source === video.getAttribute('src')) {
      video.play().catch(() => {});
      return;
    }
    stopCurrent();
    video.src = source;
    video.load();
    video.muted = true;
    video.play().catch(() => {});
    applyAudio();
  }

  function applyAudio(audio) {
    if (audio) {
      currentAudio = {
        enabled: Boolean(audio.enabled),
        volume: Math.max(0, Math.min(1, Number(audio.volume) || 0)),
      };
    }
    const audible = currentAudio.enabled && currentAudio.volume > 0;
    video.volume = currentAudio.volume;
    if (!audible) {
      video.muted = true;
      return;
    }
    if (audioUnlocked) {
      video.muted = false;
      video.play().catch(() => {});
      return;
    }
    // Try to start with sound even before a gesture. Browsers that block
    // audible autoplay fall back to muted playback and unlock on first tap.
    video.muted = false;
    video.play().catch(() => {
      video.muted = true;
      video.play().catch(() => {});
    });
  }

  async function refreshAudio() {
    try {
      const response = await fetch(API, { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) return;
      const data = await response.json();
      if (data.audio) applyAudio(data.audio);
    } catch (error) {
      // Keep the current sound settings on a transient failure.
    }
  }

  function unlockAudio() {
    audioUnlocked = true;
    applyAudio();
  }

  async function latestSelection() {
    try {
      const response = await fetch(API, { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (response.ok) {
        const data = await response.json();
        if (data.video && data.video.url) {
          return {
            source: data.video.source || '',
            url: data.video.url,
            title: data.video.title || '',
            version: data.video.version || data.video.updatedAt || '',
          };
        }
        return null;
      }
      return undefined;
    } catch (error) {
      // A transient network failure must not blank the screen; keep the last
      // good video until the next successful poll.
      return undefined;
    }
    const local = localSelection();
    if (!local) return null;
    return {
      source: local.source || '',
      url: local.src || local.url || '',
      title: local.title || '',
      version: local.updatedAt || '',
    };
  }

  async function poll() {
    try {
      await refreshAudio();
      const selection = await latestSelection();
      if (selection === undefined) return;
      const signature = selection ? `${selection.version}|${selection.url}` : '';
      if (signature === currentSignature) {
        // Safety net for browsers/devices that fail to honor the native loop:
        // never leave the panel black when the selected video has ended.
        if (!selection) return;
        if (video.paused && video.readyState >= 2 && !document.hidden) {
          if (video.ended) video.currentTime = 0;
          video.play().catch(() => {});
        }
        return;
      }
      currentSignature = signature;
      if (!selection) {
        stopCurrent();
        return;
      }
      if (selection.url.startsWith('data:') || selection.url.startsWith('blob:')) {
        lastObjectUrl = selection.url.startsWith('blob:') ? selection.url : '';
      }
      playSource(selection.url);
    } catch (error) {
      // Keep the previous frame; retry next second.
    }
  }

  window.addEventListener('resize', fitStage);
  window.addEventListener('orientationchange', fitStage);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      fitStage();
      video.play().catch(() => {});
      poll();
    }
  });
  video.muted = true;
  video.addEventListener('ended', () => {
    // Some browsers fire ended instead of looping cleanly for certain MP4s.
    video.currentTime = 0;
    video.play().catch(() => {});
  });
  document.addEventListener('contextmenu', (event) => event.preventDefault());
  // Browsers require a user gesture for true fullscreen. A single tap/click or
  // keypress both enters fullscreen and leaves the screen completely clean.
  document.addEventListener('pointerdown', () => { unlockAudio(); enterFullscreen(); }, { once: true });
  document.addEventListener('keydown', () => { unlockAudio(); enterFullscreen(); }, { once: true });
  enterFullscreen();

  fitStage();
  poll();
  pollTimer = window.setInterval(poll, 1000);
})();
