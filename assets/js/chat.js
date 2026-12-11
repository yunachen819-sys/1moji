/* 1moji · Doubao Seeduplex realtime voice conversation */
(function () {
  'use strict';

  const DATA = window.MOJI;
  const M = window.Moji;
  if (!DATA) return;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const API = '/api/voice';
  const IMAGE_API = '/api/image';
  const INPUT_SAMPLE_RATE = 16000;
  const INPUT_FRAME_MS = 20;
  const INPUT_FRAME_BYTES = INPUT_SAMPLE_RATE * 2 * INPUT_FRAME_MS / 1000;
  // 公网 HTTPS 下 25 次/秒的小包会让 fetch 排队；120ms 批次仍保持实时，
  // 但请求量降到约 8 次/秒，避免旧音频被拥堵丢弃。
  const INPUT_PUSH_MS = 120;
  const INPUT_PUSH_BYTES = INPUT_SAMPLE_RATE * 2 * INPUT_PUSH_MS / 1000;
  const SILENCE_FRAME = new Uint8Array(INPUT_PUSH_BYTES);
  const STORAGE_KEY = 'moji.voice.character';

  const CHARACTER_COPY = {
    maodan: {
      tagline: '软乎乎地听你说完，再一起把灵感捏圆。',
      welcome: '嗨，我是小毛蛋。你想做一个什么样的 IP？可以说说它是小猫、饭团还是别的小家伙，喜欢什么颜色、风格和性格。说完了告诉我一声，我们就在这个页面把主形象和 4 枚表情做出来。',
    },
    mamie: {
      tagline: '带一杯奶茶，把你的校园灵感慢慢聊出来。',
      welcome: '我是马咩猪！今天想捏一个怎样的新朋友呀？告诉我它的样子、颜色、风格和性格，比如一只爱喝奶茶的粉色小马。你说完，我们就在这个页面直接做出来！',
    },
    potato: {
      tagline: '看起来有点凶，其实很想听听你的好点子。',
      welcome: '我是土豆地雷。别紧张，直接把你的点子丢过来！它长什么样，是什么风格，脾气怎么样？描述完整以后说一声“生成吧”，我们就在这个页面直接生成。',
    },
  };

  const COMPANION_VIDEOS = {
    maodan: 'assets/video/04.mp4',
    mamie: 'assets/video/mamie/01.mp4',
    potato: 'assets/video/potato/06.mp4',
  };

  const THEME_NAMES = {
    universal: '万能通用', hot: '网络热点', festival: '节日', study: '考试学习', work: '工作职场',
    couple: '情侣', graduation: '毕业', moments: '朋友圈', redpacket: '红包相关', gaming: '游戏',
    fitness: '运动健身', roast: '怼人斗图', group: '群聊必备', solar: '节气', invite: '邀约', motivate: '励志',
  };
  const ENTITY_NAMES = { person: '人物', animal: '动物', plant: '植物', food: '食物', object: '物品' };
  const STYLE_NAMES = {
    hand: '手绘', q: 'Q版', cute: '萌系', funny: '搞怪', healing: '治愈', pixel: '像素', doodle: '涂鸦',
    watercolor: '水彩', anime: '二次元', minimal: '极简', flat: '扁平化', cyberpunk: '赛博朋克', vector: '矢量风',
  };
  const PERSONALITY_NAMES = {
    soft: '软萌', cool: '酷飒', lively: '活泼', optimist: '乐天', fierce: '奶凶', tsundere: '傲娇', lazy: '慵懒',
    zen: '佛系', darkhorse: '腹黑', wacky: '搞怪', sassy: '毒舌', quiet: '安静', sunny: '阳光', healing: '治愈',
  };

  const els = {
    setup: $('#voiceSetup'),
    setupTitle: $('#voiceSetupTitle'),
    setupText: $('#voiceSetupText'),
    picker: $('#characterPicker'),
    stage: $('#companionStage'),
    avatar: $('#companionAvatar'),
    video: $('#companionVideo'),
    name: $('#companionName'),
    tagline: $('#companionTagline'),
    companionState: $('#companionState'),
    messages: $('#conversationMessages'),
    welcomeName: $('#welcomeName'),
    welcomeText: $('#welcomeText'),
    micButton: $('#micButton'),
    micVolume: $('#micVolume'),
    voiceStatus: $('#voiceStatus'),
    voiceHint: $('#voiceHint'),
    commit: $('#commitVoice'),
    restart: $('#restartVoice'),
    textComposer: $('#textComposer'),
    textInput: $('#textInput'),
    sendText: $('#sendText'),
    sendTextLabel: $('#sendTextLabel'),
    prompts: $('#ideaPrompts'),
    liveOutput: $('#liveOutput'),
    liveOutputTitle: $('#liveOutputTitle'),
    liveOutputProfile: $('#liveOutputProfile'),
    liveCandidates: $('#liveCandidates'),
    liveCandidateGrid: $('#liveCandidateGrid'),
    liveIpNameWrap: $('#liveIpNameWrap'),
    liveIpName: $('#liveIpName'),
    liveStartRow: $('#liveStartRow'),
    liveStartBtn: $('#liveStartBtn'),
    liveResult: $('#liveResult'),
    liveResultVideo: $('#liveResultVideo'),
    workspace: $('#voiceConversation'),
    liveStudioLink: $('#liveStudioLink'),
    liveMainImage: $('#liveMainImage'),
    liveMainPlaceholder: $('#liveMainPlaceholder'),
    liveProgressBar: $('#liveProgressBar'),
    liveOutputStatus: $('#liveOutputStatus'),
    liveModifyBtn: $('#liveModifyBtn'),
    liveRetryBtn: $('#liveRetryBtn'),
    liveConfirmBtn: $('#liveConfirmBtn'),
    handoff: $('#handoff'),
    handoffDescription: $('#handoffDescription'),
    handoffTags: $('#handoffTags'),
    handoffSeconds: $('#handoffSeconds'),
    handoffNow: $('#handoffNow'),
    handoffCancel: $('#handoffCancel'),
    toast: $('#voiceToast'),
  };

  const state = {
    character: 'maodan',
    config: null,
    sessionId: '',
    source: null,
    connection: 'idle',
    recording: false,
    micMuted: false,
    switching: false,
    sendingText: false,
    waitingTextReply: false,
    textOnly: false,
  };

  let mediaStream = null;
  let recorderContext = null;
  let recorderSource = null;
  let recorderNode = null;
  let recorderGain = null;
  let micStartToken = 0;
  let micHealthTimer = null;
  let micRecovering = false;
  let audioFrameTimer = null;
  let audioFrameChunks = [];
  let audioFrameBufferedBytes = 0;
  let audioSendChain = Promise.resolve();
  let pendingAudioPosts = 0;
  let audioErrorShown = false;
  let outputPlayer = null;
  let audioInterruptUntil = 0;
  let lastInterruptAt = 0;
  let lastBargeRms = 0;
  let currentResponseId = '';
  const blockedResponseIds = new Set();
  let currentUserMessage = null;
  let currentUserItemId = '';
  let lastUserMessage = null;
  let lastUserItemId = '';
  let currentAssistantMessage = null;
  let handoffUrl = '';
  let handoffTimer = null;
  let handoffInterval = null;
  let toastTimer = null;
  let connectionAttempt = 0;
  let connectionTimeoutTimer = null;
  let messageScrollFrame = 0;
  let liveImageConfig = null;
  let liveProfile = null;
  let liveStudioUrl = '';
  let liveMainUrl = '';
  let liveCandidates = [];
  let liveCandidateIndex = 0;
  let livePublishing = false;
  let liveGenerationToken = 0;
  let liveBusy = false;
  let pendingLiveParams = null;
  let liveRequestKey = '';

  function char() {
    return DATA.characters[state.character] || DATA.characters.maodan;
  }

  function syncCompanionVideo(speaking) {
    const video = els.video;
    if (!video) return;
    if (speaking && state.connection === 'open' && video.dataset.failed !== 'true') {
      if (video.dataset.active !== 'true') {
        video.dataset.active = 'true';
        try { video.currentTime = 0; } catch (_) { /* metadata may not be ready */ }
        video.play().catch(() => {
          video.dataset.failed = 'true';
          video.dataset.active = '';
        });
      }
      return;
    }
    video.dataset.active = '';
    if (!video.paused) video.pause();
  }

  function setStatus(title, hint, mode = '') {
    els.voiceStatus.textContent = title;
    if (hint !== undefined) els.voiceHint.textContent = hint;
    els.stage.classList.toggle('is-listening', mode === 'listening');
    els.stage.classList.toggle('is-speaking', mode === 'speaking');
    els.stage.classList.toggle('is-connecting', mode === 'connecting');
    syncCompanionVideo(mode === 'speaking');
    if (els.companionState) {
      els.companionState.classList.toggle('is-live', Boolean(mode && mode !== 'error'));
      const stateText = $('span', els.companionState);
      if (stateText) stateText.textContent = title;
    }
  }

  function showToast(message, duration = 4200) {
    window.clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.hidden = false;
    toastTimer = window.setTimeout(() => { els.toast.hidden = true; }, duration);
  }

  async function postJSON(path, payload, options = {}) {
    const response = await fetch(`${API}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
      keepalive: Boolean(options.keepalive),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok === false) {
      const error = data.error;
      throw new Error((error && (error.message || error)) || `语音服务请求失败（HTTP ${response.status}）`);
    }
    return data;
  }

  function applyCharacter(id) {
    if (!DATA.characters[id]) return;
    state.character = id;
    const character = char();
    const copy = CHARACTER_COPY[id] || CHARACTER_COPY.maodan;
    document.body.style.setProperty('--voice-tone', character.theme);
    document.body.style.setProperty('--voice-tone-soft', `${character.theme}66`);
    els.avatar.src = character.avatar;
    els.avatar.alt = character.name;
    if (els.video) {
      syncCompanionVideo(false);
      els.video.dataset.failed = '';
      const source = COMPANION_VIDEOS[id] || COMPANION_VIDEOS.maodan;
      if (!els.video.src.endsWith(source)) {
        els.video.src = source;
        els.video.load();
      }
      els.video.poster = character.avatar;
    }
    els.name.textContent = character.name;
    els.tagline.textContent = copy.tagline;
    els.welcomeName.textContent = character.name;
    els.welcomeText.textContent = copy.welcome;
    $$('.utterance--assistant .utterance-speaker', els.messages).forEach((speaker) => {
      speaker.textContent = character.name;
    });
    $$('.character-option', els.picker).forEach((button) => {
      const active = button.dataset.character === id;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    try { localStorage.setItem(STORAGE_KEY, id); } catch (_) { /* private mode */ }
  }

  function renderCharacterPicker() {
    els.picker.textContent = '';
    DATA.order.forEach((id) => {
      const character = DATA.characters[id];
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'character-option';
      button.dataset.character = id;
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', `和${character.name}对话`);
      const image = document.createElement('img');
      image.src = character.avatar;
      image.alt = '';
      const label = document.createElement('span');
      label.textContent = character.name;
      button.append(image, label);
      button.addEventListener('click', () => switchCharacter(id));
      els.picker.appendChild(button);
    });
  }

  function messagesNearBottom() {
    return els.messages.scrollHeight - els.messages.scrollTop - els.messages.clientHeight < 72;
  }

  function scrollMessages(force = false) {
    if (!force && !messagesNearBottom()) return;
    if (messageScrollFrame) return;
    messageScrollFrame = requestAnimationFrame(() => {
      messageScrollFrame = 0;
      if (force || messagesNearBottom()) {
        // 流式更新不能反复启动 smooth 动画，否则字幕越多越卡。
        els.messages.scrollTop = els.messages.scrollHeight;
      }
    });
  }

  function addMessage(role, text, pending = false) {
    const article = document.createElement('article');
    article.className = `utterance utterance--${role}${pending ? ' is-pending' : ''}`;
    const speaker = document.createElement('span');
    speaker.className = 'utterance-speaker';
    speaker.textContent = role === 'user' ? '你' : (role === 'assistant' ? char().name : '实时状态');
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    article.append(speaker, paragraph);
    els.messages.appendChild(article);
    // 全双工只保留最近两轮字幕，不再制造需要上下翻页的聊天窗。
    while (els.messages.children.length > 4) els.messages.firstElementChild.remove();
    scrollMessages(role === 'user');
    return { el: article, paragraph };
  }

  function updateMessage(message, text, pending = false) {
    if (!message) return;
    message.paragraph.textContent = text;
    message.el.classList.toggle('is-pending', pending);
    scrollMessages();
  }

  function resetMessages() {
    els.messages.textContent = '';
    currentUserMessage = null;
    currentUserItemId = '';
    lastUserMessage = null;
    lastUserItemId = '';
    currentAssistantMessage = null;
    addMessage('assistant', (CHARACTER_COPY[state.character] || CHARACTER_COPY.maodan).welcome);
  }

  function setControls() {
    const open = state.connection === 'open';
    const connecting = state.connection === 'connecting';
    els.micButton.disabled = connecting || !state.config || !state.config.enabled;
    els.micButton.classList.toggle('is-live', open && !state.micMuted);
    els.micButton.classList.toggle('is-muted', state.micMuted);
    els.micButton.setAttribute('aria-label', !open ? '开始语音对话' : (state.micMuted ? '打开麦克风' : '关闭麦克风'));
    els.commit.disabled = !open || connecting;
    if (els.restart) els.restart.disabled = connecting || state.sendingText || !state.config || !state.config.enabled;
    els.sendText.disabled = state.sendingText || state.waitingTextReply || !els.textInput.value.trim() || Boolean(handoffUrl);
    els.sendTextLabel.textContent = state.sendingText ? '发送中' : (state.waitingTextReply ? '回复中' : '发送');
    els.textInput.readOnly = state.waitingTextReply;
    els.textComposer.setAttribute('aria-busy', String(state.sendingText || state.waitingTextReply));
    $$('.character-option', els.picker).forEach((button) => { button.disabled = state.switching || state.sendingText; });
  }

  function bytesToBase64(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    return window.btoa(binary);
  }

  function base64ToBytes(value) {
    const raw = window.atob(value || '');
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }

  function downsampleToPcm16(input, inputRate, targetRate = INPUT_SAMPLE_RATE) {
    const ratio = inputRate / targetRate;
    const length = Math.floor(input.length / ratio);
    const output = new Int16Array(length);
    for (let i = 0; i < length; i += 1) {
      const start = Math.floor(i * ratio);
      const end = Math.min(Math.floor((i + 1) * ratio), input.length);
      let sum = 0;
      for (let j = start; j < end; j += 1) sum += input[j];
      const sample = Math.max(-1, Math.min(1, sum / Math.max(1, end - start)));
      output[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
    return new Uint8Array(output.buffer);
  }

  function clearInputAudio() {
    audioFrameChunks = [];
    audioFrameBufferedBytes = 0;
  }

  function appendInputAudio(bytes) {
    if (!bytes || !bytes.length) return;
    audioFrameChunks.push(bytes.slice());
    audioFrameBufferedBytes += bytes.length;
    // 实时通话优先保留最新约250ms；积压旧音频只会让ASR和打断越来越慢。
    while (audioFrameBufferedBytes > INPUT_SAMPLE_RATE * 2 * 0.25 && audioFrameChunks.length) {
      audioFrameBufferedBytes -= audioFrameChunks.shift().length;
    }
  }

  function readInputBytes(target, count) {
    let offset = 0;
    while (offset < count && audioFrameChunks.length) {
      const chunk = audioFrameChunks[0];
      const take = Math.min(count - offset, chunk.length);
      target.set(chunk.subarray(0, take), offset);
      offset += take;
      audioFrameBufferedBytes -= take;
      if (take === chunk.length) audioFrameChunks.shift();
      else audioFrameChunks[0] = chunk.subarray(take);
    }
    return offset;
  }

  function nextInputFrame() {
    if (!state.recording || state.micMuted) return SILENCE_FRAME;
    const frame = new Uint8Array(INPUT_PUSH_BYTES);
    // 每100ms批量上传，未读满的部分补静音；后端会重新拆成20ms包。
    readInputBytes(frame, Math.min(INPUT_PUSH_BYTES, audioFrameBufferedBytes));
    return frame;
  }

  function sendNextInputFrame() {
    const sessionId = state.sessionId;
    if (!sessionId || state.connection !== 'open') {
      stopAudioPump();
      return;
    }
    // 静音/麦克风重启时不要向 Seeduplex 发假音频；静音状态由 mute.commit 管理。
    if (state.micMuted || !state.recording) return;
    if (pendingAudioPosts > 14) {
      if (!audioErrorShown) {
        audioErrorShown = true;
        showToast('语音上传有些拥堵，正在自动追赶');
      }
      return;
    }
    const frame = nextInputFrame();
    pendingAudioPosts += 1;
    const audio = bytesToBase64(frame);
    audioSendChain = audioSendChain
      .then(() => postJSON('/audio', { session_id: sessionId, audio }))
      .catch((error) => {
        if (state.sessionId === sessionId && state.connection === 'open' && !audioErrorShown) {
          audioErrorShown = true;
          showToast(`语音发送失败：${error.message}`);
        }
      })
      .finally(() => { pendingAudioPosts = Math.max(0, pendingAudioPosts - 1); });
  }

  function startAudioPump() {
    if (audioFrameTimer || !state.sessionId || state.connection !== 'open') return;
    audioErrorShown = false;
    sendNextInputFrame();
    audioFrameTimer = window.setInterval(sendNextInputFrame, INPUT_PUSH_MS);
  }

  function stopAudioPump(clearBuffer = true) {
    window.clearInterval(audioFrameTimer);
    audioFrameTimer = null;
    if (clearBuffer) clearInputAudio();
  }

  async function drainInputAudio() {
    let remaining = audioFrameBufferedBytes;
    while (state.sessionId && remaining > 0) {
      const frame = new Uint8Array(INPUT_FRAME_BYTES);
      const take = Math.min(INPUT_FRAME_BYTES, remaining);
      readInputBytes(frame, take);
      remaining -= take;
      const sessionId = state.sessionId;
      pendingAudioPosts += 1;
      audioSendChain = audioSendChain
        .then(() => postJSON('/audio', { session_id: sessionId, audio: bytesToBase64(frame) }))
        .catch(() => {})
        .finally(() => { pendingAudioPosts = Math.max(0, pendingAudioPosts - 1); });
      await new Promise((resolve) => window.setTimeout(resolve, INPUT_FRAME_MS));
    }
    await audioSendChain;
  }

  function stopAssistantForBargeIn() {
    if ((!outputPlayer || !outputPlayer.sources.size) && !currentAssistantMessage) return false;
    const now = Date.now();
    if (now - lastInterruptAt < 450) return false;
    lastInterruptAt = now;
    // Stop locally before the network round-trip so the voice cuts immediately.
    audioInterruptUntil = now + 150;
    currentAssistantMessage = null;
    stopPlayback();
    cancelResponse();
    setStatus('正在听你说…', '已经停下来听你说', 'listening');
    return true;
  }

  function detectBargeIn(rms) {
    if (!state.recording || state.micMuted) return;
    const speaking = Boolean(currentAssistantMessage) || Boolean(outputPlayer && outputPlayer.sources.size);
    if (!speaking) {
      lastBargeRms = 0;
      return;
    }
    // Require a short, clear voice onset. Echo cancellation suppresses most
    // speaker feedback; two frames keeps false triggers low without feeling slow.
    if (rms >= 0.045) lastBargeRms += 1;
    else lastBargeRms = Math.max(0, lastBargeRms - 1);
    if (lastBargeRms >= 2) {
      lastBargeRms = 0;
      stopAssistantForBargeIn();
    }
  }

  function microphoneErrorMessage(error) {
    const text = `${error && error.name ? error.name : ''} ${error && error.message ? error.message : ''}`;
    if (/NotAllowed|Permission|denied/i.test(text)) {
      return '请在浏览器地址栏的站点设置中允许使用麦克风，然后点“重新连接”。macOS 也要允许当前浏览器使用麦克风。';
    }
    if (/NotFound|DevicesNotFound/i.test(text)) return '没有检测到可用麦克风，请先检查系统输入设备。';
    if (!window.isSecureContext) return '浏览器只允许在 HTTPS 或 127.0.0.1 下使用麦克风。请不要通过普通 HTTP 内网链接进行语音对话。';
    return `麦克风启动失败：${error && error.message ? error.message : '请检查设备后重试'}`;
  }

  async function recoverMicrophone(reason) {
    if (micRecovering || state.micMuted || !state.sessionId || state.connection !== 'open') return;
    micRecovering = true;
    try {
      const sessionId = state.sessionId;
      await stopMicrophone();
      if (state.sessionId !== sessionId || state.connection !== 'open' || state.micMuted) return;
      const started = await startMicrophone();
      if (started && state.sessionId === sessionId && state.connection === 'open') {
        await postJSON('/unmute', { session_id: sessionId }).catch(() => {});
        startAudioPump();
        setStatus('正在听你说…', `${reason || '麦克风已恢复'}，可以继续说`, 'listening');
      }
    } catch (error) {
      state.micMuted = true;
      setStatus('麦克风没有恢复', microphoneErrorMessage(error), 'error');
    } finally {
      micRecovering = false;
    }
  }

  function watchMicrophoneHealth() {
    window.clearInterval(micHealthTimer);
    micHealthTimer = window.setInterval(() => {
      if (!state.recording || state.micMuted || micRecovering) return;
      const track = mediaStream && mediaStream.getAudioTracks()[0];
      if (!track || track.readyState === 'ended') {
        recoverMicrophone('麦克风连接中断');
        return;
      }
      if (recorderContext && recorderContext.state === 'suspended') {
        recorderContext.resume().catch(() => {});
      }
    }, 1200);
  }

  async function startMicrophone() {
    if (state.recording || state.micMuted || !state.sessionId) return false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error(window.isSecureContext ? '当前浏览器不支持麦克风采集，请使用新版 Chrome、Edge 或 Safari。' : '当前页面不是安全上下文');
    }
    const sessionId = state.sessionId;
    const token = ++micStartToken;
    const stillNeeded = () => token === micStartToken && sessionId === state.sessionId && state.connection === 'open' && !state.micMuted;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      throw new Error('当前浏览器不支持 Web Audio，请换新版浏览器。');
    }
    clearInputAudio();
    // iOS/Safari 要求在点击手势内创建并恢复 AudioContext；不能等
    // getUserMedia 的异步授权结束后才创建，否则会一直处于 suspended。
    const context = new AudioContextClass();
    if (context.state === 'suspended') await context.resume().catch(() => {});
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (error) {
      await context.close().catch(() => {});
      throw error;
    }
    if (!stillNeeded()) {
      stream.getTracks().forEach((track) => track.stop());
      await context.close().catch(() => {});
      return false;
    }
    let source;
    let node;
    let gain;
    try {
      source = context.createMediaStreamSource(stream);
      node = context.createScriptProcessor(512, 1, 1);
      gain = context.createGain();
      gain.gain.value = 0;
      node.onaudioprocess = (event) => {
        if (!state.recording || state.micMuted) return;
        const input = event.inputBuffer.getChannelData(0);
        let sum = 0;
        for (let i = 0; i < input.length; i += 1) sum += input[i] * input[i];
        const rms = Math.sqrt(sum / input.length);
        els.micVolume.style.width = `${Math.min(100, Math.round(rms * 330))}%`;
        detectBargeIn(rms);
        appendInputAudio(downsampleToPcm16(input, context.sampleRate));
      };
      source.connect(node);
      node.connect(gain);
      gain.connect(context.destination);
    } catch (error) {
      try { if (node) node.disconnect(); } catch (_) { /* partial setup */ }
      try { if (source) source.disconnect(); } catch (_) { /* partial setup */ }
      try { if (gain) gain.disconnect(); } catch (_) { /* partial setup */ }
      stream.getTracks().forEach((track) => track.stop());
      await context.close().catch(() => {});
      throw error;
    }
    mediaStream = stream;
    recorderContext = context;
    recorderSource = source;
    recorderNode = node;
    recorderGain = gain;
    state.recording = true;
    const track = stream.getAudioTracks()[0];
    if (track) {
      track.addEventListener('ended', () => recoverMicrophone('麦克风连接中断'), { once: true });
    }
    watchMicrophoneHealth();
    markConversationStarted();
    setControls();
    return true;
  }

  async function stopMicrophone() {
    micStartToken += 1;
    state.recording = false;
    window.clearInterval(micHealthTimer);
    micHealthTimer = null;
    els.micVolume.style.width = '0%';
    const node = recorderNode;
    const source = recorderSource;
    const gain = recorderGain;
    const stream = mediaStream;
    const context = recorderContext;
    recorderNode = null;
    recorderSource = null;
    recorderGain = null;
    mediaStream = null;
    recorderContext = null;
    try { if (node) node.disconnect(); } catch (_) { /* already disconnected */ }
    try { if (source) source.disconnect(); } catch (_) { /* already disconnected */ }
    try { if (gain) gain.disconnect(); } catch (_) { /* already disconnected */ }
    if (stream) stream.getTracks().forEach((track) => track.stop());
    if (context && context.state !== 'closed') await context.close().catch(() => {});
    clearInputAudio();
  }

  async function forceCommit() {
    if (!state.sessionId || state.connection !== 'open') return;
    const sessionId = state.sessionId;
    els.commit.disabled = true;
    setStatus('正在整理这段话…', '稍等一下，我马上就回复', 'connecting');
    stopAudioPump(false);
    let failed = false;
    try {
      await drainInputAudio();
      await postJSON('/audio_commit', { session_id: sessionId });
    } catch (error) {
      failed = true;
      showToast(`提交失败：${error.message}`);
    } finally {
      if (state.sessionId === sessionId && state.connection === 'open') {
        startAudioPump();
        els.commit.disabled = false;
        if (failed) setStatus(state.micMuted ? '麦克风已关闭' : '正在听你说…', '提交没有成功，可以再说一次或重试点这里', state.micMuted ? '' : 'listening');
      }
    }
  }

  function resizeTextInput() {
    els.textInput.style.height = 'auto';
    els.textInput.style.height = `${Math.min(96, Math.max(42, els.textInput.scrollHeight))}px`;
    setControls();
  }

  async function ensureVoiceSession() {
    if (state.connection === 'open' && state.sessionId) return true;
    if (!state.config || !state.config.enabled) {
      showToast('请先配置并连接豆包语音服务，再发送文字。');
      return false;
    }
    if (state.connection !== 'connecting') await startConversation();
    const deadline = Date.now() + 20000;
    while (state.connection === 'connecting' && Date.now() < deadline) {
      await new Promise((resolve) => window.setTimeout(resolve, 100));
    }
    return state.connection === 'open' && Boolean(state.sessionId);
  }

  async function sendTextMessage(event) {
    event.preventDefault();
    if (state.sendingText || state.waitingTextReply || handoffUrl) return;
    const text = els.textInput.value.trim();
    if (!text) {
      els.textInput.focus();
      return;
    }
    state.sendingText = true;
    markConversationStarted();
    selectCandidateFromText(text);
    nameFromText(text);
    if (pendingLiveParams && !liveBusy && !liveMainUrl && isExplicitStartText(text)) {
      const params = pendingLiveParams;
      pendingLiveParams = null;
      if (els.liveStartRow) els.liveStartRow.hidden = true;
      startLiveGeneration(params, paramsToStudioUrl(params));
    }
    setControls();
    const message = addMessage('user', text, true);
    els.textInput.value = '';
    resizeTextInput();
    setStatus('正在发送文字…', '语音和文字会保留在同一段对话里', 'connecting');

    try {
      if (state.connection !== 'open') state.textOnly = true;
      if (!state.config || !state.config.enabled) {
        state.textOnly = true;
        await loadConfig();
      }
      if (!state.config || !state.config.enabled) throw new Error('语音服务尚未配置或仍不可用，请先检查连接。');
      if (!await ensureVoiceSession()) throw new Error('服务还没有连接成功，请检查配置或点“重新连接”。');
      const sessionId = state.sessionId;
      if (outputPlayer || currentAssistantMessage) {
        cancelResponse();
        audioInterruptUntil = Date.now() + 150;
        stopPlayback();
      }
      currentUserMessage = null;
      state.waitingTextReply = true;
      await postJSON('/text', { session_id: sessionId, text });
      updateMessage(message, text, false);
      if (state.sessionId === sessionId && !handoffUrl && (els.voiceStatus.textContent === '正在发送文字…' || els.voiceStatus.textContent === 'Sending text…')) {
        setStatus('正在思考你的灵感…', '也可以通过麦克风继续补充', 'connecting');
      }
    } catch (error) {
      state.waitingTextReply = false;
      updateMessage(message, `${text}\n\n（发送失败，请检查连接后重试）`, false);
      els.textInput.value = text;
      resizeTextInput();
      showToast(`文字发送失败：${error.message}`, 6500);
      setStatus('文字还没有发出去', '检查连接后再次点击发送', 'error');
    } finally {
      state.sendingText = false;
      setControls();
    }
  }

  class PcmStreamPlayer {
    constructor(sampleRate = 24000) {
      this.sampleRate = sampleRate;
      this.context = null;
      this.nextPlayTime = 0;
      this.sources = new Set();
      this.stopped = false;
    }

    async start() {
      if (this.stopped) return;
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error('当前浏览器无法播放语音');
      if (!this.context || this.context.state === 'closed') this.context = new AudioContextClass({ sampleRate: this.sampleRate });
      if (this.context.state === 'suspended') await this.context.resume();
      this.nextPlayTime = Math.max(this.context.currentTime + 0.015, this.nextPlayTime || 0);
    }

    async enqueue(bytes) {
      if (this.stopped || !bytes || bytes.length < 2) return;
      await this.start();
      if (this.stopped || !this.context) return;
      const sampleCount = Math.floor(bytes.length / 2);
      const buffer = this.context.createBuffer(1, sampleCount, this.sampleRate);
      const channel = buffer.getChannelData(0);
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      for (let i = 0; i < sampleCount; i += 1) channel[i] = view.getInt16(i * 2, true) / 32768;
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.connect(this.context.destination);
      source.onended = () => this.sources.delete(source);
      this.sources.add(source);
      const startAt = Math.max(this.nextPlayTime, this.context.currentTime + 0.005);
      source.start(startAt);
      this.nextPlayTime = startAt + buffer.duration;
    }

    finish(callback) {
      if (!this.context || this.stopped) {
        if (callback) callback();
        return;
      }
      const remaining = Math.max(0, (this.nextPlayTime - this.context.currentTime) * 1000);
      window.setTimeout(() => { if (!this.stopped && callback) callback(); }, remaining + 80);
    }

    async stop() {
      this.stopped = true;
      this.sources.forEach((source) => { try { source.stop(); } catch (_) { /* already ended */ } });
      this.sources.clear();
      if (this.context && this.context.state !== 'closed') await this.context.close().catch(() => {});
      this.context = null;
      this.nextPlayTime = 0;
    }
  }

  function blockResponse(responseId) {
    if (!responseId) return;
    blockedResponseIds.add(responseId);
    if (blockedResponseIds.size > 24) blockedResponseIds.delete(blockedResponseIds.values().next().value);
  }

  async function stopPlayback() {
    const player = outputPlayer;
    const responseId = (player && player.responseId) || currentResponseId;
    outputPlayer = null;
    currentResponseId = '';
    blockResponse(responseId);
    if (player) await player.stop().catch(() => {});
  }

  async function cancelResponse() {
    const sessionId = state.sessionId;
    if (!sessionId || state.connection !== 'open') return;
    try { await postJSON('/cancel', { session_id: sessionId }); }
    catch (_) { /* 回复可能已自然结束，本地仍会停止播放 */ }
  }

  function ensureUserMessage(itemId) {
    if (currentUserMessage && (!itemId || !currentUserItemId || currentUserItemId === itemId)) {
      if (itemId) currentUserItemId = itemId;
      return currentUserMessage;
    }
    if (lastUserMessage && itemId && lastUserItemId === itemId) {
      currentUserMessage = lastUserMessage;
      currentUserItemId = itemId;
      return currentUserMessage;
    }
    currentUserItemId = itemId;
    currentUserMessage = addMessage('user', '正在听…', true);
    return currentUserMessage;
  }

  function handleTranscript(event) {
    const text = String(event.text || '');
    const itemId = String(event.itemId || '');
    if (event.phase === 'started') {
      markConversationStarted();
      const wasResponding = Boolean(outputPlayer || currentAssistantMessage);
      if (wasResponding) {
        lastInterruptAt = Date.now();
        cancelResponse();
        // 只有真正打断时才屏蔽旧音频，正常回复不增加人为延迟。
        audioInterruptUntil = Date.now() + 150;
        stopPlayback();
      } else {
        audioInterruptUntil = 0;
      }
      currentAssistantMessage = null;
      ensureUserMessage(itemId);
      updateMessage(currentUserMessage, text || '正在听…', true);
      setStatus('正在听你说…', '不用等，想到什么都可以直接说', 'listening');
      return;
    }
    // 上一轮迟到的 delta/completed 不能覆盖正在识别的新一轮。
    if (currentUserMessage && itemId && currentUserItemId && itemId !== currentUserItemId) return;
    if (event.phase !== 'failed') ensureUserMessage(itemId);
    if (event.phase === 'delta') {
      updateMessage(currentUserMessage, text || '正在听…', true);
      setStatus('正在听你说…', text ? `听到：${text.slice(0, 36)}` : '我在听，请继续说', 'listening');
    }
    if (event.phase === 'completed') {
      if (selectCandidateFromText(text)) {
        setStatus(`已选中候选 ${liveCandidateIndex + 1}`, '想微调就直接说，或者换一个候选', state.micMuted ? '' : 'listening');
      }
      nameFromText(text);
      if (pendingLiveParams && !liveBusy && !liveMainUrl && isExplicitStartText(text)) {
        const params = pendingLiveParams;
        pendingLiveParams = null;
        if (els.liveStartRow) els.liveStartRow.hidden = true;
        startLiveGeneration(params, paramsToStudioUrl(params));
      }
      updateMessage(currentUserMessage, text || '这段话没有识别清楚', false);
      lastUserMessage = currentUserMessage;
      lastUserItemId = currentUserItemId;
      currentUserMessage = null;
      currentUserItemId = '';
      setStatus('正在思考你的灵感…', '', 'connecting');
    }
    if (event.phase === 'failed') {
      if (currentUserMessage) updateMessage(currentUserMessage, text || '语音识别失败，可以再说一次', false);
      lastUserMessage = currentUserMessage;
      lastUserItemId = currentUserItemId;
      currentUserMessage = null;
      currentUserItemId = '';
    }
  }

  function handleText(event) {
    const responseId = String(event.responseId || '');
    if (responseId && blockedResponseIds.has(responseId)) return;
    if (responseId) currentResponseId = responseId;
    const text = String(event.text || '');
    if (event.phase === 'delta') {
      if (!currentAssistantMessage) currentAssistantMessage = addMessage('assistant', '', true);
      updateMessage(currentAssistantMessage, currentAssistantMessage.paragraph.textContent + text, true);
      setStatus('正在回复…', '', 'speaking');
      return;
    }
    if (event.phase === 'done') {
      if (!currentAssistantMessage && text) currentAssistantMessage = addMessage('assistant', text);
      else if (currentAssistantMessage && text) updateMessage(currentAssistantMessage, text, false);
      else if (currentAssistantMessage) updateMessage(currentAssistantMessage, currentAssistantMessage.paragraph.textContent || '我在听。', false);
      const completedText = text || (currentAssistantMessage && currentAssistantMessage.paragraph.textContent) || '';
      currentAssistantMessage = null;
      if (state.waitingTextReply) {
        state.waitingTextReply = false;
        if (!pendingLiveParams && !liveBusy) setStatus('可以继续输入', '也可以点麦克风切换回语音', '');
        setControls();
      }
    }
  }

  function handleAudio(event) {
    if (Date.now() < audioInterruptUntil) return;
    const responseId = String(event.responseId || '');
    if (responseId && blockedResponseIds.has(responseId)) return;
    if (event.type === 'voice.audio_start') {
      if (outputPlayer && outputPlayer.responseId === responseId) return;
      // 文本 delta 往往先于同一回复的 audio_start；不能把这次新回复误加入阻断列表。
      if (outputPlayer || currentResponseId !== responseId) stopPlayback();
      outputPlayer = new PcmStreamPlayer(24000);
      outputPlayer.responseId = responseId;
      currentResponseId = responseId;
      setStatus('正在回答…', state.micMuted ? '点麦克风开启后，就能随时开口打断' : '你随时开口，都可以打断我', 'speaking');
      return;
    }
    const player = outputPlayer;
    if (!player) return;
    if (responseId && player.responseId && responseId !== player.responseId) return;
    if (responseId && !player.responseId) {
      player.responseId = responseId;
      currentResponseId = responseId;
    }
    if (event.type === 'voice.audio') {
      player.enqueue(base64ToBytes(event.audio)).catch((error) => showToast(`语音播放失败：${error.message}`));
      return;
    }
    if (event.type === 'voice.audio_done') {
      player.finish(() => {
        if (outputPlayer === player && state.connection === 'open' && !handoffUrl) {
          setStatus(state.micMuted ? '麦克风已关闭' : '正在听你说…', state.micMuted ? '点左侧麦克风继续' : '接着说，或点“我说完了”', state.micMuted ? '' : 'listening');
        }
      });
    }
  }

  function isExplicitStartText(text) {
    const value = String(text || '').trim();
    return /^(?:生成|开始|开始吧|生成一下|开始生成|生成吧|直接生成|开始做)$/.test(value)
      || /(?:开始生成|生成吧|直接生成|开始做)/.test(value);
  }

  function paramsToStudioUrl(params) {
    const query = new URLSearchParams();
    query.set('chat', '1');
    query.set('autogenerate', '1');
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      query.set(key, Array.isArray(value) ? value.join(',') : String(value));
    });
    return `studio.html?${query.toString()}`;
  }

  function profileTags(params) {
    return [
      THEME_NAMES[params.theme] || params.customTheme || params.theme,
      ...(params.styles || []).map((id) => STYLE_NAMES[id] || id),
      ...(params.customStyles || []),
      ...(params.personalities || []).map((id) => PERSONALITY_NAMES[id] || id),
      ENTITY_NAMES[params.entity] || '',
    ].filter(Boolean).slice(0, 7);
  }

  function subjectFromDescription(description) {
    const text = String(description || '').trim();
    const match = text.match(/(?:一只|一个|一条|一头|一颗|一棵|一朵|一位|做一只|做一条|做成一只)\s*([^，。；,]{1,18})/);
    if (match) return match[1].trim();
    const known = ['鲨鱼', '鲸鱼', '海豚', '章鱼', '水母', '螃蟹', '虾', '猫', '狗', '兔', '猪', '熊', '熊猫', '马', '牛', '羊', '狐狸', '老虎', '狮子', '豹', '恐龙', '企鹅', '青蛙', '鸟', '鱼', '仓鼠', '松鼠', '刺猬', '番茄', '土豆', '饭团', '蛋糕', '奶茶', '汉堡', '苹果', '香蕉', '草莓', '咖啡', '包子', '饺子', '花', '树', '植物', '人物', '男孩', '女孩', '少女', '男孩'];
    return known.find((word) => text.includes(word)) || '';
  }

  function subjectLock(description) {
    const subject = subjectFromDescription(description);
    if (!subject) return '';
    const human = /人物|男孩|女孩|少女|人类|人形|男人|女人/.test(subject);
    if (human) {
      return `【主体锁定】本图只能出现一个主体，必须是「${subject}」，保持人类角色的外形设定，不能换成动物或物品。画面里不能出现第二个人、第三个同类或不同类角色，不能是角色设定图、三视图、多视图、拼图、镜像、克隆、双胞胎或重复主体。`;
    }
    return `【主体锁定】本图只能出现一个主体，必须是「${subject}」，保留这个形象的全部外形特征。绝不能生成人类、人物、男孩、女孩、人形角色或人脸；不要因为提示里有“IP、角色、表情包”就画成人。画面里不能出现第二个、第三个同类或不同类角色，不能是角色设定图、三视图、多视图、拼图、镜像、克隆、双胞胎或重复主体。`;
  }

  function livePromptBase(params) {
    const desc = String(params.description || '一个原创表情包角色').trim().slice(0, 300);
    const styles = [
      ...(params.styles || []).map((id) => STYLE_NAMES[id] || id),
      ...(params.customStyles || []),
    ].filter(Boolean).join('、') || '手绘';
    const personalities = (params.personalities || [])
      .map((id) => PERSONALITY_NAMES[id] || id).filter(Boolean).join('、') || '软萌';
    return `严格按照以下用户描述生成角色，描述中的动物/物体种类、颜色、服饰、配饰、动作和画风都必须出现，不能替换成泛泛的相似角色：${desc}。${subjectLock(desc)}${styles}风格，${personalities}性格。2D卡通贴纸，粗黑轮廓，平涂，纯白背景，单一完整角色。正面或四分之三全身像，脸和眼睛完整可见，不要背对、不要只画局部。头部、躯干、四肢和尾巴自然连接，数量正确；尾巴从身体后方自然长出，不能断裂、分叉、穿模或变成额外肢体。不要文字、logo、场景或额外角色。`;
  }

  async function loadLiveImageConfig(force = false) {
    if (liveImageConfig && !force) return liveImageConfig;
    const response = await fetch(`${IMAGE_API}/config`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error((data.error && data.error.message) || '生图服务没有连接');
    liveImageConfig = data;
    return data;
  }

  async function requestLiveImage(prompt, references = [], transparent = false, purpose = 'ip-character') {
    const response = await fetch(`${IMAGE_API}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: String(prompt).slice(0, 700),
        size: '1K',
        transparent,
        references,
        purpose,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) {
      throw new Error((data.error && data.error.message) || `生图失败（HTTP ${response.status}）`);
    }
    return {
      id: data.id,
      url: `${IMAGE_API}/${data.id}/file`,
      format: data.format,
    };
  }

  async function requestLiveCandidateBatch(prompt) {
    const response = await fetch(`${IMAGE_API}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: String(prompt).slice(0, 850),
        size: '1K',
        transparent: false,
        references: [],
        purpose: 'ip-character',
        candidateBatch: true,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) {
      throw new Error((data.error && data.error.message) || `生图失败（HTTP ${response.status}）`);
    }
    const items = Array.isArray(data.images) && data.images.length
      ? data.images
      : [{ id: data.id, format: data.format, size: data.size }];
    return items.filter((item) => item && item.id).slice(0, 3).map((item) => ({
      id: item.id,
      url: `${IMAGE_API}/${item.id}/file`,
      format: item.format || data.format,
    }));
  }

  async function requestLiveCandidateSet(base, config) {
    const model = String((config && config.candidateModel) || '');
    // schnell 适合批量三图；flux-2-pro 更忠于描述，使用 3 个并发单图请求。
    if (/schnell/i.test(model)) return requestLiveCandidateBatch(candidatePrompt(base, 0));
    const results = await Promise.allSettled([0, 1, 2].map(async (index) => {
      let lastError = null;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          return await requestLiveImage(candidatePrompt(base, index));
        } catch (error) {
          lastError = error;
          if (attempt === 0) await new Promise((resolve) => window.setTimeout(resolve, 500));
        }
      }
      throw lastError || new Error(`候选 ${index + 1} 生成失败`);
    }));
    return results.filter((result) => result.status === 'fulfilled').map((result) => result.value);
  }

  function setLiveProgress(value, text) {
    els.liveProgressBar.style.width = `${Math.max(0, Math.min(100, value))}%`;
    if (text) els.liveOutputStatus.textContent = text;
  }

  function liveStudioEditUrl(url) {
    try {
      const parsed = new URL(url, window.location.href);
      parsed.searchParams.delete('autogenerate');
      return `${parsed.pathname}${parsed.search}`;
    } catch (_) {
      return 'studio.html';
    }
  }

  function renderLiveProfile(params) {
    els.liveOutputProfile.textContent = '';
    profileTags(params).forEach((tag) => {
      const chip = document.createElement('span');
      chip.className = 'live-profile-chip';
      chip.textContent = tag;
      els.liveOutputProfile.appendChild(chip);
    });
  }

  function resetLiveOutput() {
    liveGenerationToken += 1;
    liveBusy = false;
    pendingLiveParams = null;
    liveRequestKey = '';
    liveProfile = null;
    liveStudioUrl = '';
    liveMainUrl = '';
    els.liveOutput.hidden = true;
    els.liveMainImage.hidden = true;
    els.liveMainImage.removeAttribute('src');
    els.liveMainPlaceholder.hidden = false;
    els.liveConfirmBtn.disabled = true;
    liveCandidates = [];
    liveCandidateIndex = 0;
    if (els.liveOutput) els.liveOutput.classList.remove('has-candidates');
    if (els.liveCandidates) els.liveCandidates.hidden = true;
    if (els.liveCandidateGrid) els.liveCandidateGrid.replaceChildren();
    if (els.liveIpNameWrap) els.liveIpNameWrap.hidden = true;
    if (els.liveIpName) els.liveIpName.value = '';
    if (els.liveStartRow) els.liveStartRow.hidden = true;
    if (els.liveResult) els.liveResult.hidden = true;
    if (els.liveResultVideo) {
      els.liveResultVideo.pause();
      els.liveResultVideo.removeAttribute('src');
      els.liveResultVideo.load();
    }
    els.liveOutputProfile.textContent = '';
    setLiveProgress(0, '准备生成…');
  }

  function markConversationStarted() {
    if (els.workspace) els.workspace.classList.add('is-conversation-started');
  }

  function candidatePrompt(base, index) {
    const variants = [
      '本图唯一角色：头身更圆润，正面站姿，轮廓干净，软萌亲切。',
      '本图唯一角色：身形稍微修长，四分之三侧身，表情灵动俏皮。',
      '本图唯一角色：突出标志性配饰和手势，微微仰头，角色完整。',
    ];
    return `${base}。${variants[index] || variants[0]}。整张图只画这一个角色，只出现一个头、一个身体，不要第二个角色。`;
  }

  function renderLiveCandidates() {
    if (!els.liveCandidates || !els.liveCandidateGrid) return;
    els.liveCandidates.hidden = liveCandidates.length === 0;
    els.liveOutput.classList.toggle('has-candidates', liveCandidates.length > 0);
    if (!liveCandidates.length) {
      els.liveCandidateGrid.replaceChildren();
      return;
    }
    const grid = document.createDocumentFragment();
    liveCandidates.forEach((candidate, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `live-candidate${index === liveCandidateIndex ? ' is-selected' : ''}`;
      card.dataset.index = String(index);
      card.setAttribute('aria-pressed', String(index === liveCandidateIndex));
      const image = document.createElement('img');
      image.src = candidate.url;
      image.alt = `候选 IP ${index + 1}`;
      const caption = document.createElement('figcaption');
      const name = document.createElement('b');
      name.textContent = `候选 ${index + 1}`;
      const stateText = document.createElement('span');
      stateText.textContent = index === liveCandidateIndex ? '已选中' : '选这个';
      caption.append(name, stateText);
      card.append(image, caption);
      card.addEventListener('click', () => selectLiveCandidate(index));
      grid.appendChild(card);
    });
    els.liveCandidateGrid.replaceChildren(grid);
  }

  function selectLiveCandidate(index) {
    if (livePublishing) return false;
    const candidate = liveCandidates[index];
    if (!candidate) return false;
    liveCandidateIndex = index;
    liveMainUrl = candidate.url;
    els.liveMainImage.src = candidate.url;
    els.liveMainImage.hidden = false;
    els.liveMainPlaceholder.hidden = true;
    els.liveConfirmBtn.disabled = false;
    els.liveConfirmBtn.textContent = '确认这个 IP，生成 3D 全息短片';
    els.liveOutputTitle.textContent = `已选中候选 ${index + 1}，不满意可以继续微调`;
    setLiveProgress(100, '满意就说“确认这个”，我会把它做成 3D 全息短片并投到全息舱');
    renderLiveCandidates();
    return true;
  }

  function candidateIndexFromText(text) {
    const value = String(text || '').replace(/\s+/g, '');
    if (!liveCandidates.length) return -1;
    if (/(第三|第3|三个|右边|最右)/.test(value)) return Math.min(2, liveCandidates.length - 1);
    if (/(第二|第2|二个|中间)/.test(value)) return Math.min(1, liveCandidates.length - 1);
    if (/(第一|第1|一个|左边|最左)/.test(value)) return 0;
    if (/(这个|就它|选它|当前)/.test(value) && liveMainUrl) return liveCandidateIndex;
    return -1;
  }

  function selectCandidateFromText(text) {
    const index = candidateIndexFromText(text);
    if (index < 0) return false;
    return selectLiveCandidate(index);
  }

  function nameFromText(text) {
    const value = String(text || '').trim();
    const match = value.match(/(?:名字叫|取名叫|就叫|它叫|命名为|名字是)\s*([^，。！？!?\s]{1,20})/);
    if (!match || !els.liveIpName || !liveCandidates.length) return false;
    els.liveIpName.value = match[1];
    if (els.liveIpNameWrap) els.liveIpNameWrap.hidden = false;
    setStatus('已记下这个名字', '只使用你亲口说的名字，不会自动改名', state.micMuted ? '' : 'listening');
    return true;
  }

  async function startLiveGeneration(params, studioUrl, force = false) {
    const requestKey = `${studioUrl || paramsToStudioUrl(params)}|${JSON.stringify(params || {})}`;
    if (!force && liveRequestKey === requestKey && (liveBusy || liveMainUrl)) return;
    liveRequestKey = requestKey;
    const token = ++liveGenerationToken;
    liveProfile = params;
    liveStudioUrl = studioUrl || paramsToStudioUrl(params);
    liveMainUrl = '';
    liveBusy = true;
    els.liveOutput.hidden = false;
    if (els.liveStartRow) els.liveStartRow.hidden = true;
    els.liveOutputTitle.textContent = '正在生成 3 个候选 IP';
    els.liveStudioLink.href = liveStudioEditUrl(liveStudioUrl);
    els.liveRetryBtn.disabled = true;
    els.liveConfirmBtn.disabled = true;
    els.liveConfirmBtn.textContent = '确认这个 IP，生成 3D 全息短片';
    els.liveMainImage.hidden = true;
    els.liveMainImage.removeAttribute('src');
    els.liveMainPlaceholder.hidden = false;
    els.liveMainPlaceholder.textContent = '3 个候选生成中';
    const mainFrame = els.liveMainImage.closest('.live-image-frame');
    mainFrame.classList.add('is-loading');
    liveCandidates = [];
    liveCandidateIndex = 0;
    if (els.liveResult) els.liveResult.hidden = true;
    if (els.liveIpNameWrap) els.liveIpNameWrap.hidden = true;
    if (els.liveIpName) els.liveIpName.value = '';
    if (els.liveStartRow) els.liveStartRow.hidden = true;
    renderLiveCandidates();
    renderLiveProfile(params);
    setLiveProgress(15, '正在生成 3 个候选 IP，通常需要几十秒…');
    els.liveOutput.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    try {
      const config = await loadLiveImageConfig(true);
      if (!config.enabled) throw new Error('AI 生图服务未启用，请先检查 .env 中的生图 Key');
      const base = livePromptBase(params);
      // 候选模型：schnell 批量三图；flux-2-pro 并发三图，优先描述一致性。
      const batch = await requestLiveCandidateSet(base, config);
      if (token !== liveGenerationToken) return;
      if (!batch.length) throw new Error('没有拿到候选图片');
      liveCandidates = await Promise.all(batch.map(async (candidate) => {
        try {
          const cleaned = await cleanWhiteBackground(candidate.url);
          return { ...candidate, url: await isolateSingleSubject(cleaned) };
        } catch (error) {
          return candidate;
        }
      }));
      if (!liveCandidates.length) {
        throw new Error((results[0] && results[0].reason && results[0].reason.message) || '3 个候选都没有生成成功');
      }
      liveCandidateIndex = 0;
      liveMainUrl = liveCandidates[0].url;
      mainFrame.classList.remove('is-loading');
      selectLiveCandidate(0);
      if (state.sessionId && state.connection === 'open') {
        try {
          await postJSON('/ip_ready', { session_id: state.sessionId });
        } catch (error) {
          showToast(`候选已生成，但语音确认状态同步失败：${error.message}`, 6000);
        }
      }
      els.liveOutputTitle.textContent = liveCandidates.length === 3 ? '3 个候选 IP 已生成' : `生成了 ${liveCandidates.length} 个候选`;
      if (els.liveIpNameWrap) els.liveIpNameWrap.hidden = false;
      setLiveProgress(100, '先选一个候选，再给它起名字；名字只使用你输入的内容');
    } catch (error) {
      if (token !== liveGenerationToken) return;
      mainFrame.classList.remove('is-loading');
      els.liveMainPlaceholder.textContent = '生成失败';
      els.liveOutputTitle.textContent = '这次没有生成成功';
      setLiveProgress(0, error.message || '生图失败，请稍后重试');
      els.liveCandidates.hidden = true;
      els.liveOutput.classList.remove('has-candidates');
    } finally {
      if (token === liveGenerationToken) {
        liveBusy = false;
        els.liveRetryBtn.disabled = false;
      }
    }
  }

  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('IP 形象读取失败'));
      image.src = src;
    });
  }

  async function imageUrlToDataUrl(url) {
    if (String(url).startsWith('data:image/')) return url;
    const response = await fetch(url);
    if (!response.ok) throw new Error('IP 形象读取失败');
    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('IP 形象读取失败'));
      reader.readAsDataURL(blob);
    });
  }

  async function render3DCharacter(imageUrl) {
    const reference = await imageUrlToDataUrl(imageUrl);
    const prompt = '以参考图为唯一造型依据，重绘成高质量 3D 卡通角色：圆润立体的体积感，柔软哑光或毛绒材质，细腻高光和柔和中性光，轻微景深，像精致 3D 动画电影角色。严格保持参考图的姿势、头身比、脸型、五官、花纹、配色和完整造型；头部必须与身体自然连接，四肢、爪子和尾巴的数量、长度、方向、连接位置完全一致，不得添加、删除或重画任何身体部位。必须是正面或四分之三全身像，脸和眼睛完整可见，不能背对镜头、不能只画局部、不能裁切。尾巴如果存在，必须自然连接在身体后方，符合该动物的真实解剖，不能断裂、分叉、穿模、变成细管或额外尾巴。背景必须是纯白色 #FFFFFF，干净无渐变、无地面、无投影、无场景、无纹理。单一完整角色，全身居中，四周留出走动空间，不要文字、logo、道具或额外角色。';
    const rendered = await requestLiveImage(prompt, [reference], false, 'ip-cutout');
    return { ...rendered, url: await cleanWhiteBackground(rendered.url) };
  }

  async function isolateSingleSubject(imageUrl) {
    const image = await loadImageElement(imageUrl);
    // 候选图只需要在卡片里展示；限制像素处理尺寸，避免手机端
    // 对 1024² 图像做多轮连通域扫描时卡住页面。
    const scaleFactor = Math.min(1, 640 / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scaleFactor));
    const height = Math.max(1, Math.round(image.height * scaleFactor));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, width, height);
    const frame = ctx.getImageData(0, 0, width, height);
    const pixels = frame.data;
    const corners = [
      [0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1],
    ].map(([x, y]) => {
      const index = (y * width + x) * 4;
      return [pixels[index], pixels[index + 1], pixels[index + 2]];
    });
    const bg = [0, 1, 2].map((channel) => Math.round(corners.reduce((sum, color) => sum + color[channel], 0) / corners.length));
    const labels = new Int32Array(width * height);
    labels.fill(-1);
    const queue = new Int32Array(width * height);
    const components = [];
    const background = new Uint8Array(width * height);
    const nearBackground = (index) => {
      const p = index * 4;
      if (pixels[p + 3] <= 16) return true;
      const diff = Math.max(
        Math.abs(pixels[p] - bg[0]),
        Math.abs(pixels[p + 1] - bg[1]),
        Math.abs(pixels[p + 2] - bg[2])
      );
      return diff <= 28;
    };
    // Flood-fill from the borders so white/cream areas enclosed by the
    // character outline are kept as part of the character instead of being
    // punched out as background.
    let bgHead = 0;
    let bgTail = 0;
    for (let x = 0; x < width; x += 1) {
      [x, (height - 1) * width + x].forEach((index) => {
        if (!background[index] && nearBackground(index)) {
          background[index] = 1;
          queue[bgTail++] = index;
        }
      });
    }
    for (let y = 0; y < height; y += 1) {
      [y * width, y * width + width - 1].forEach((index) => {
        if (!background[index] && nearBackground(index)) {
          background[index] = 1;
          queue[bgTail++] = index;
        }
      });
    }
    while (bgHead < bgTail) {
      const index = queue[bgHead++];
      const x = index % width;
      const y = Math.floor(index / width);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (!background[next] && nearBackground(next)) {
          background[next] = 1;
          queue[bgTail++] = next;
        }
      }
    }
    const isForeground = (index) => pixels[index * 4 + 3] > 24 && !background[index];
    let componentId = 0;
    for (let start = 0; start < width * height; start += 1) {
      if (labels[start] !== -1 || !isForeground(start)) continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      labels[start] = componentId;
      let minX = width;
      let maxX = 0;
      let minY = height;
      let maxY = 0;
      let area = 0;
      while (head < tail) {
        const index = queue[head++];
        const x = index % width;
        const y = Math.floor(index / width);
        area += 1;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if (!dx && !dy) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
            const next = ny * width + nx;
            if (labels[next] === -1 && isForeground(next)) {
              labels[next] = componentId;
              queue[tail++] = next;
            }
          }
        }
      }
      components.push({ id: componentId, area, minX, maxX, minY, maxY });
      componentId += 1;
    }
    if (!components.length) return imageUrl;
    components.sort((a, b) => b.area - a.area);
    const main = components[0];
    const mainWidth = main.maxX - main.minX + 1;
    const mainHeight = main.maxY - main.minY + 1;
    if (main.area < width * height * 0.004 || mainWidth < width * 0.03 || mainHeight < height * 0.03) return imageUrl;
    const included = new Set([main.id]);
    // Keep small detached accessories inside the main character's bounds.
    components.slice(1).forEach((component) => {
      if (component.area < 16) return;
      const cx = (component.minX + component.maxX) / 2;
      const cy = (component.minY + component.maxY) / 2;
      if (cx >= main.minX && cx <= main.maxX && cy >= main.minY && cy <= main.maxY) included.add(component.id);
    });
    let minX = main.minX;
    let maxX = main.maxX;
    let minY = main.minY;
    let maxY = main.maxY;
    included.forEach((id) => {
      const component = components.find((item) => item.id === id);
      if (!component) return;
      minX = Math.min(minX, component.minX);
      maxX = Math.max(maxX, component.maxX);
      minY = Math.min(minY, component.minY);
      maxY = Math.max(maxY, component.maxY);
    });
    const cleaned = ctx.createImageData(width, height);
    const out = cleaned.data;
    for (let index = 0; index < width * height; index += 1) {
      const p = index * 4;
      if (included.has(labels[index])) {
        out[p] = pixels[p];
        out[p + 1] = pixels[p + 1];
        out[p + 2] = pixels[p + 2];
        out[p + 3] = pixels[p + 3];
      } else {
        out[p] = 255;
        out[p + 1] = 255;
        out[p + 2] = 255;
        out[p + 3] = 255;
      }
    }
    const cut = document.createElement('canvas');
    cut.width = width;
    cut.height = height;
    cut.getContext('2d').putImageData(cleaned, 0, 0);
    const result = document.createElement('canvas');
    const size = 640;
    result.width = size;
    result.height = size;
    const resultCtx = result.getContext('2d');
    resultCtx.fillStyle = '#ffffff';
    resultCtx.fillRect(0, 0, size, size);
    const padding = Math.round(Math.max(maxX - minX, maxY - minY) * 0.1) + 18;
    const sourceX = Math.max(0, minX - padding);
    const sourceY = Math.max(0, minY - padding);
    const sourceW = Math.min(width - sourceX, maxX - minX + 1 + padding * 2);
    const sourceH = Math.min(height - sourceY, maxY - minY + 1 + padding * 2);
    const scale = Math.min((size - 36) / sourceW, (size - 36) / sourceH);
    const drawW = sourceW * scale;
    const drawH = sourceH * scale;
    resultCtx.drawImage(cut, sourceX, sourceY, sourceW, sourceH, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);
    return result.toDataURL('image/png');
  }

  async function cleanWhiteBackground(imageUrl) {
    const image = await loadImageElement(imageUrl);
    const scale = Math.min(1, 640 / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, width, height);
    const frame = ctx.getImageData(0, 0, width, height);
    const pixels = frame.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      // Remove the checkerboard/off-white background while keeping the
      // slightly warm body color and the dark outline of the character.
      if (min > 202 && max - min < 16) {
        pixels[i] = 255;
        pixels[i + 1] = 255;
        pixels[i + 2] = 255;
        pixels[i + 3] = 255;
      }
    }
    ctx.putImageData(frame, 0, 0);
    return canvas.toDataURL('image/png');
  }

  async function buildHolographicFrame(imageUrl) {
    const image = await loadImageElement(imageUrl);
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 900;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(520 / image.width, 560 / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
    return canvas.toDataURL('image/jpeg', 0.92);
  }

  const HOLO_ACTIONS = [
    { id: 'walk-back-forth', label: '左右来回走动', prompt: '先向画面左侧走几步，再转身走回右侧，像在镜头前来回散步' },
    { id: 'spin', label: '边走边转圈', prompt: '一边向侧面走几步一边完整转一圈，手臂自然展开，最后回到正面' },
    { id: 'happy-dance', label: '轻快跳舞', prompt: '做一段轻快的舞蹈，左右踏步、摆手、扭动身体，节奏明显' },
    { id: 'wave-dance', label: '挥手舞', prompt: '一边左右摇摆一边连续挥手，像在开心地打招呼' },
    { id: 'moonwalk', label: '滑步后退', prompt: '做滑步和后退步，再转身滑回原位，脚步有清楚的滑动感' },
    { id: 'spin-heart', label: '转圈比心', prompt: '先转一圈，再停下来双手比心，最后保持笑脸' },
    { id: 'swing-dance', label: '左右摇摆舞', prompt: '双手叉腰，左右摆胯摇摆，像在跳轻松的摇摆舞' },
    { id: 'tap-dance', label: '踢踏舞步', prompt: '做轻快的踢踏舞步，左右脚交替点地，身体跟着节奏晃动' },
    { id: 'jump-spin', label: '蹦跳转圈', prompt: '轻跳两下，再在空中转半圈落地，动作活泼' },
    { id: 'side-slide', label: '侧步滑行', prompt: '向左侧步滑行，再向右侧步滑回，双臂随身体摆动' },
    { id: 'one-foot-spin', label: '单脚旋转', prompt: '抬起一只脚，一边以另一只脚为轴转两圈，一边向侧面移动，再稳稳落地' },
    { id: 'stretch-twist', label: '伸展扭腰', prompt: '先向上伸展双手，再左右扭腰，做一组舒展动作' },
    { id: 'clap-dance', label: '拍手舞', prompt: '一边踏步一边拍手，左右移动，笑容明显' },
    { id: 'wave-arms', label: '波浪手', prompt: '双臂做波浪形起伏，身体跟着左右流动，像海浪一样' },
    { id: 'street-dance', label: '街舞律动', prompt: '做一段简单的街舞律动，肩膀和膝盖跟着节拍上下起伏' },
    { id: 'back-walk-turn', label: '倒退走转身', prompt: '向后退几步，突然转身 180 度，再向前走回镜头前' },
    { id: 'circle-walk', label: '绕圈走', prompt: '在画面中绕一个小圈走动，身体始终面向镜头' },
    { id: 'jump-clap', label: '跳跃击掌', prompt: '向侧面跳起并在空中击掌，落地后继续向另一侧轻跳一次' },
    { id: 'tail-spin', label: '甩尾转圈', prompt: '甩动尾巴或手臂，借着转身的惯性转一圈，动作灵动' },
    { id: 'nod-step', label: '点头踏步', prompt: '跟着节奏点头，同时左右踏步，像在打拍子' },
    { id: 'arm-swing-walk', label: '摆臂走路', prompt: '大幅度摆动手臂，从左走到右，再转身走回来' },
    { id: 'spin-wave', label: '转圈挥手', prompt: '转一圈后面对镜头挥手，再轻轻跳一下' },
    { id: 'shuffle', label: '小碎步', prompt: '快速小碎步左右移动，双手在身侧轻轻摆动' },
    { id: 'jump-turn', label: '跳跃转身', prompt: '向前跳一步同时转身，落地后做一个可爱的定格姿势' },
    { id: 'cross-step', label: '交叉步舞', prompt: '做交叉步舞蹈，左脚跨到右边、右脚跨到左边，反复几次' },
    { id: 'kick-dance', label: '踢腿舞', prompt: '左右交替踢腿，配合手臂摆动，动作有节奏' },
    { id: 'hip-sway', label: '摆胯舞', prompt: '双手举起，左右摆胯，做一段轻松的律动' },
    { id: 'forward-back', label: '前后走动', prompt: '向镜头走近几步，再退回去，重复一次，像在镜头前踱步' },
    { id: 'ballet-spin', label: '芭蕾旋转', prompt: '双手优雅展开，做两次芭蕾式旋转，再轻轻收势' },
    { id: 'robot-dance', label: '机器人舞', prompt: '做一段可爱的机器人舞，手臂和头部一节一节地动' },
    { id: 'tai-chi', label: '云手太极', prompt: '慢慢做云手和转身动作，动作柔和流畅，像在打太极' },
    { id: 'disco', label: '复古迪斯科', prompt: '做复古迪斯科动作，一手向上、一手向下，边指边踏步' },
    { id: 'celebration', label: '庆祝跳跃', prompt: '双手举起连续跳两下，做庆祝动作，落地后比出胜利手势' },
    { id: 'shy-spin', label: '害羞转圈', prompt: '害羞地低头转半圈，再抬眼看镜头，轻轻摆手' },
    { id: 'taunt-wave', label: '招手挑衅', prompt: '向镜头勾勾手指，再转身走两步，回头招手' },
    { id: 'run-stop', label: '跑动急停', prompt: '向画面一侧小跑几步，突然急停，转身面对镜头' },
    { id: 'slide-turn', label: '滑步转身', prompt: '做一个滑步，接一个干净利落的转身，再摆出造型' },
    { id: 'heart-sway', label: '比心摇摆', prompt: '双手比心，左右摇摆身体，最后把心举到镜头前' },
    { id: 'jump-360', label: '跳转 360 度', prompt: '向侧面起跳并在空中完成 360 度转身，落地后继续走动两步' },
    { id: 'blow-kiss', label: '走动飞吻', prompt: '向镜头走两步，送出一个飞吻，再害羞地退回去' },
    { id: 'twist-dance', label: '扭扭舞', prompt: '做经典的扭扭舞，膝盖和腰一起左右扭动，手臂跟着摆' },
    { id: 'jump-rope', label: '无绳跳绳', prompt: '假装在跳绳，双脚连续轻跳，手腕做出摇绳动作' },
    { id: 'air-guitar', label: '空气吉他', prompt: '做弹空气吉他的动作，身体跟着节奏摇摆，最后甩头收尾' },
    { id: 'penguin-walk', label: '企鹅摇摆走', prompt: '像企鹅一样左右摇摆地走几步，再转一圈' },
    { id: 'skip', label: '轻快蹦跳', prompt: '像小朋友一样轻快地蹦跳前进，再蹦跳回到原位' },
    { id: 'hand-wave-walk', label: '边走边挥手', prompt: '从左走到右，一边走一边向镜头挥手，走到右边再转身' },
    { id: 'freeze-dance', label: '定格舞', prompt: '跳几个动作后突然定格，再继续跳两拍，最后摆出结束姿势' },
    { id: 'spin-jump-clap', label: '转圈跳拍手', prompt: '转一圈、跳一下、拍两次手，三个动作连贯完成' },
    { id: 'salsa', label: '萨尔萨舞步', prompt: '做简单的萨尔萨舞步，前后踏步、摆胯，手臂自然摆动' },
  ];

  const HOLO_PATHS = [
    { id: 'left-near-right-far', prompt: '从画面左后方出发，走到镜头前（适度变大，仍全身完整），再横移到右侧，退到右后方（变小），最后走回画面中间' },
    { id: 'front-back-circle', prompt: '先走到镜头前（变大），再绕到左侧远处（变小），从后方绕到右侧，最后回到镜头前' },
    { id: 'diagonal-depth', prompt: '从右上远处斜着走到左下近处，再从左下近处走到右上远处，来回变化大小但始终全身完整' },
    { id: 'zigzag', prompt: '在画面里走 Z 字形：左近→右远→左远→右近，持续左右移动并改变与镜头的距离' },
    { id: 'center-sides', prompt: '先适度靠近镜头再退到画面左侧，横穿到右侧，再走到远处中间，最后适度走回镜头前' },
    { id: 'circle-near', prompt: '沿着画面边缘绕一大圈，每绕到前方就适度靠近镜头，每绕到后方就远离镜头' },
    { id: 'far-to-near', prompt: '从画面最深处的正中间出发，慢慢走到镜头前适度变大，再转身走回远处变小' },
    { id: 'across-depth', prompt: '从左远处走到右近处，再退到左近处，横穿画面的同时不断前后移动' },
  ];

  let selectedHoloAction = null;


  function holoActionStorageKey() {
    const scope = M && typeof M.currentUserScope === 'function' ? M.currentUserScope() : 'local';
    return `moji.holo.action-history.${scope}.v1`;
  }

  function readUsedActions() {
    try {
      const value = JSON.parse(localStorage.getItem(holoActionStorageKey()) || '[]');
      return Array.isArray(value) ? value.filter((id) => HOLO_ACTIONS.some((action) => action.id === id)) : [];
    } catch (error) {
      return [];
    }
  }

  function randomIndex(length) {
    if (window.crypto && window.crypto.getRandomValues) {
      const buffer = new Uint32Array(1);
      window.crypto.getRandomValues(buffer);
      return buffer[0] % length;
    }
    return Math.floor(Math.random() * length);
  }

  function pickHoloAction() {
    const used = readUsedActions();
    let pool = HOLO_ACTIONS.filter((action) => !used.includes(action.id));
    if (!pool.length) {
      const last = used[used.length - 1] || '';
      pool = HOLO_ACTIONS.filter((action) => action.id !== last);
      try { localStorage.setItem(holoActionStorageKey(), '[]'); } catch (error) { /* private mode */ }
    }
    selectedHoloAction = pool[randomIndex(pool.length)] || HOLO_ACTIONS[0];
    return selectedHoloAction;
  }

  function pickHoloPath() {
    return HOLO_PATHS[randomIndex(HOLO_PATHS.length)] || HOLO_PATHS[0];
  }

  function markHoloActionUsed(action) {
    if (!action) return;
    const used = readUsedActions();
    if (!used.includes(action.id)) used.push(action.id);
    try { localStorage.setItem(holoActionStorageKey(), JSON.stringify(used.slice(-HOLO_ACTIONS.length))); } catch (error) { /* private mode */ }
  }

  function threeDVideoPrompt(profile, action, path) {
    const character = String((profile && profile.description) || char().name || '原创 IP').slice(0, 120);
    const motion = action || selectedHoloAction || HOLO_ACTIONS[0];
    return [
      `首帧角色是：${character}。`,
      '把首帧中的角色做成高质量 3D 卡通动画短片：圆润立体的体积感，柔软哑光或毛绒材质，细腻高光和柔和中性光，轻微景深，像精致 3D 动画电影角色。',
      '角色必须保持首帧的脸型、五官、配色、服装和完整解剖结构，不换角色、不变形。头部、四肢和尾巴的数量、长度和连接方式必须始终正确；尾巴不能断裂、分叉、穿模或变成额外肢体。',
      `【本片唯一动作】${motion.prompt}。这是这一条视频唯一的主要动作，必须清楚、完整地做出来。`,
      `【空间移动】${(path || HOLO_PATHS[0]).prompt}。角色必须在画面里持续走动，不能固定站在一个点超过一秒。`,
      '【远近与 3D】必须通过真实的前后走动改变角色在画面中的大小：靠近镜头时适度变大（最大约画面高度 70%），走远时变小，产生透视、体积和景深。任何时刻头、脚、尾巴和全部肢体都必须完整在画面内，不能贴边、不能裁切；宁可小一点也不要超出画面。',
      '绝对不要只站在原地呼吸、眨眼、轻微晃动或原地踏步，也不要重复上一段的固定动作；必须有明显的左右位移、前后远近变化、转身或舞蹈节奏。',
      '动作连续自然，最后回到接近首帧的姿势，适合循环播放。',
      '镜头固定全景，留出左右走动空间，角色全身始终完整入镜，不推近、不裁切；靠近时与画面上下边缘都要留出空白。动作中尽量保持正脸或侧脸可见，不要长时间背对镜头。',
      '【背景要求】纯白色 #FFFFFF 无缝背景，绝对不要场景、地面、接触阴影、渐变、纹理、光斑、道具、文字、logo、水印、气泡、符号或第二个角色。',
      '画面中只出现这一个角色，不要切成多格。',
    ].join('');
  }

  async function fetchVideoTask(taskId) {
    const response = await fetch(`/api/video/tasks/${encodeURIComponent(taskId)}`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) {
      throw new Error((data.error && data.error.message) || `查询视频任务失败（HTTP ${response.status}）`);
    }
    return data.task || {};
  }

  async function waitForHolographicVideo(taskId, token) {
    const startedAt = Date.now();
    let failures = 0;
    while (Date.now() - startedAt < 8 * 60 * 1000) {
      await new Promise((resolve) => window.setTimeout(resolve, 3500));
      if (token !== liveGenerationToken) throw new Error('已开始新的生成，这一条已取消');
      let task;
      try {
        task = await fetchVideoTask(taskId);
        failures = 0;
      } catch (error) {
        failures += 1;
        if (failures >= 4) throw error;
        continue;
      }
      const status = String(task.status || '').toLowerCase();
      const elapsed = Math.round((Date.now() - startedAt) / 1000);
      setLiveProgress(Math.min(84, 28 + elapsed), `3D 短片生成中 · ${elapsed} 秒，完成后会自动投放全息舱…`);
      if (status === 'succeeded') return task;
      if (status === 'failed' || status === 'cancelled') {
        const raw = task.error;
        const message = typeof raw === 'string' ? raw : (raw && (raw.message_zh || raw.message)) || '视频生成失败';
        throw new Error(message);
      }
    }
    throw new Error('等了 8 分钟还没出片，请稍后重试');
  }

  async function publishToChamber() {
    if (!liveProfile || !liveMainUrl || livePublishing) return;
    livePublishing = true;
    const token = liveGenerationToken;
    const holoAction = pickHoloAction();
    const holoPath = pickHoloPath();
    els.liveConfirmBtn.disabled = true;
    els.liveRetryBtn.disabled = true;
    els.liveOutputTitle.textContent = 'IP 已确认，正在生成 3D 全息短片';
    setLiveProgress(8, '正在把选中的 IP 重绘成 3D 角色…');
    try {
      const configResponse = await fetch('/api/video/config', { cache: 'no-store' });
      const config = await configResponse.json().catch(() => ({}));
      if (!configResponse.ok || !config.enabled) {
        throw new Error((config.error && config.error.message) || '视频生成服务未启用，请检查 .env 中的视频 Key');
      }
      let frameSource = liveMainUrl;
      try {
        setLiveProgress(10, '正在把选中的 IP 重绘成 3D 角色，保留原本造型…');
        const rendered = await render3DCharacter(liveMainUrl);
        if (token !== liveGenerationToken) return;
        frameSource = rendered.url;
      } catch (error) {
        showToast(`3D 角色重绘失败，改用原 IP 生成视频：${error.message}`, 6000);
      }
      const firstFrame = await buildHolographicFrame(frameSource);
      if (token !== liveGenerationToken) return;
      setLiveProgress(18, '正在提交视频任务…');
      const submit = await fetch('/api/video/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: threeDVideoPrompt(liveProfile, holoAction, holoPath),
          firstFrame,
          duration: 8,
          resolution: '768P',
          ratio: '16:9',
        }),
      });
      const submitted = await submit.json().catch(() => ({}));
      if (!submit.ok || !submitted.ok || !submitted.taskId) {
        throw new Error((submitted.error && submitted.error.message) || `提交视频任务失败（HTTP ${submit.status}）`);
      }
      setLiveProgress(26, '任务已提交，正在排队生成 3D 短片…');
      const task = await waitForHolographicVideo(submitted.taskId, token);
      if (token !== liveGenerationToken) return;
      setLiveProgress(88, '3D 短片生成完成，正在下载并发送到全息舱…');
      const fileResponse = await fetch(`/api/video/tasks/${encodeURIComponent(submitted.taskId)}/file`);
      if (!fileResponse.ok) throw new Error('视频下载失败');
      const videoBlob = await fileResponse.blob();
      if (!videoBlob.size) throw new Error('视频文件为空');
      const titleBase = String((els.liveIpName && els.liveIpName.value) || '').trim();
      if (!titleBase) throw new Error('请先给这个 IP 起一个名字');
      const title = `${titleBase} · 3D 全息短片`;
      const upload = await fetch(`/api/holographic/upload?title=${encodeURIComponent(title)}`, {
        method: 'POST',
        headers: { 'Content-Type': videoBlob.type || 'video/mp4' },
        body: videoBlob,
      });
      const uploaded = await upload.json().catch(() => ({}));
      if (!upload.ok || !uploaded.ok || !uploaded.url) {
        throw new Error((uploaded.error && uploaded.error.message) || '视频上传失败');
      }
      const selected = await fetch('/api/holographic/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: uploaded.url,
          title,
          source: 'chat',
          key: `chat-3d:${submitted.taskId}`,
        }),
      });
      const selectedData = await selected.json().catch(() => ({}));
      if (!selected.ok || !selectedData.ok) {
        throw new Error((selectedData.error && selectedData.error.message) || '发送到全息舱失败');
      }
      if (M && M.upsertCreation) {
        try {
          M.upsertCreation({
            id: `voice-ip-${state.sessionId || Date.now()}`,
            kind: 'ip',
            characterId: state.character,
            characterName: titleBase,
            title: titleBase,
            caption: titleBase,
            ipImage: liveMainUrl,
            ipOriginal: liveMainUrl,
            tagline: '来自语音对话的 3D 全息 IP',
            origin: 'voice-chat',
            createdAt: Date.now(),
          });
        } catch (error) { /* best effort */ }
      }
      markHoloActionUsed(holoAction);
      els.liveOutputTitle.textContent = '3D 全息短片已投放到全息舱';
      if (els.liveResult && els.liveResultVideo) {
        els.liveResult.hidden = false;
        els.liveResultVideo.src = uploaded.url;
        els.liveResultVideo.load();
        els.liveResultVideo.play().catch(() => {});
        els.liveResult.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      setLiveProgress(100, '全息舱已换上新短片，正在循环播放。');
      els.liveConfirmBtn.textContent = '已投放全息舱';
      els.liveConfirmBtn.disabled = true;
      showToast('3D 全息短片已投放到全息舱', 6000);
    } catch (error) {
      els.liveOutputTitle.textContent = '3D 全息短片没有生成成功';
      setLiveProgress(0, error.message || '请稍后重试');
      els.liveConfirmBtn.disabled = false;
    } finally {
      livePublishing = false;
      els.liveRetryBtn.disabled = false;
    }
  }

  function finalizeLiveDesign() {
    const name = String((els.liveIpName && els.liveIpName.value) || '').trim();
    if (!name) {
      if (els.liveIpName) {
        els.liveIpName.focus();
        els.liveIpName.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      showToast('请先给这个 IP 起一个名字；名字只使用你输入的内容');
      return;
    }
    return publishToChamber();
  }

  function handleGenerate(event) {
    const params = event.params || {};
    pendingLiveParams = null;
    startLiveGeneration(params, event.studioUrl || paramsToStudioUrl(params));
  }

  function assistantPromisesGeneration(text) {
    const value = String(text || '').trim();
    if (!value || /[?？]|吗|要不要|是否|确认一下/.test(value)) return false;
    return /(?:这就|马上|现在|立刻|立即|开始|正在).{0,10}(?:给你|为你|帮你)?.{0,10}(?:重新)?生成/.test(value)
      || /生成专属.{0,20}(?:IP|形象|主形象)/i.test(value)
      || /(?:重新|再)生成.{0,10}(?:IP|形象|主形象)/i.test(value);
  }

  function maybeGenerateFromAssistantPromise(text) {
    if (!pendingLiveParams || liveBusy || liveMainUrl) return;
    if (!assistantPromisesGeneration(text)) return;
    const params = pendingLiveParams;
    pendingLiveParams = null;
    startLiveGeneration(params, paramsToStudioUrl(params));
  }

  function handleFinalize(event) {
    if (event && event.studioUrl) liveStudioUrl = event.studioUrl;
    finalizeLiveDesign();
  }

  function clearHandoffTimer() {
    window.clearTimeout(handoffTimer);
    window.clearInterval(handoffInterval);
    handoffTimer = null;
    handoffInterval = null;
  }

  function goToStudio() {
    if (!handoffUrl) return;
    const target = handoffUrl;
    clearHandoffTimer();
    closeConversation();
    window.location.href = target;
  }

  async function cancelHandoff() {
    clearHandoffTimer();
    handoffUrl = '';
    els.handoff.hidden = true;
    state.micMuted = state.textOnly;
    if (state.connection === 'open') {
      startAudioPump();
      if (state.textOnly) {
        setStatus('继续文字对话', '在输入框里继续补充就好', '');
      } else {
        try {
          await startMicrophone();
          setStatus('正在听你说…', '好，再补充一点细节也可以', 'listening');
        } catch (error) {
          state.micMuted = true;
          setStatus('麦克风未开启', microphoneErrorMessage(error), 'error');
        }
      }
    }
    setControls();
  }

  function handleVoiceEvent(event) {
    if (!event || !event.type) return;
    if (event.type === 'voice.status' && event.status === 'connected') {
      window.clearTimeout(connectionTimeoutTimer);
      connectionTimeoutTimer = null;
      if (state.connection === 'open') return;
      if (document.hidden) {
        closeConversation();
        return;
      }
      state.connection = 'open';
      state.micMuted = state.textOnly;
      els.setup.hidden = true;
      setControls();
      setStatus(state.textOnly ? '正在连接文字对话…' : '正在准备麦克风…', state.textOnly ? '' : '请在浏览器提示中点击“允许”', 'connecting');
      if (state.textOnly) {
        setStatus('文字对话已连接', '直接输入并发送即可；点麦克风可随时切换语音', '');
        setControls();
        return;
      }
      const sessionId = state.sessionId;
      startMicrophone()
        .then((started) => {
          if (started && state.sessionId === sessionId && state.connection === 'open' && !state.micMuted) {
            startAudioPump();
            setStatus('正在听你说…', '说说它的样子、风格和性格吧', 'listening');
          }
        })
        .catch((error) => {
          if (state.sessionId !== sessionId) return;
          state.micMuted = true;
          setControls();
          setStatus('麦克风没有打开', microphoneErrorMessage(error), 'error');
          showToast(microphoneErrorMessage(error), 7000);
        });
      return;
    }
    if (event.type === 'voice.transcript') handleTranscript(event);
    else if (event.type === 'voice.text') handleText(event);
    else if (event.type.startsWith('voice.audio')) handleAudio(event);
    else if (event.type === 'voice.confirmation') {
      pendingLiveParams = event.params || null;
      if (pendingLiveParams) {
        if (els.liveOutput) {
          els.liveOutput.hidden = false;
          els.liveOutputTitle.textContent = '设定已整理好，等你确认开始';
        }
        renderLiveProfile(pendingLiveParams);
        if (els.liveStartRow) els.liveStartRow.hidden = false;
        els.liveOutput.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else if (els.liveStartRow) {
        els.liveStartRow.hidden = true;
      }
      setStatus('等你确认', '可以就说“可以生成”；想改哪里，直接告诉它', state.micMuted ? '' : 'listening');
    }
    else if (event.type === 'voice.revision_confirmation') {
      setStatus('要按这个方向重新生成吗？', event.feedback ? `修改点：${event.feedback}` : '确认后我会重新生成 IP 主形象', state.micMuted ? '' : 'listening');
      if (liveProfile) els.liveOutputTitle.textContent = '等待你确认是否重新生成 IP';
    }
    else if (event.type === 'voice.final_confirmation') {
      setStatus('最后确认一下', '满意就说“确认就用这个形象”，我会跳转到表情包生成页', state.micMuted ? '' : 'listening');
    }
    else if (event.type === 'voice.finalize') handleFinalize(event);
    else if (event.type === 'voice.generate') handleGenerate(event);
    else if (event.type === 'voice.error') {
      state.waitingTextReply = false;
      setControls();
      showToast(event.message || '语音连接出现问题，请重新连接。', 7000);
      if (event.fatal === false) {
        setStatus('再补充一点就好', event.message || '换个说法再描述一次', state.micMuted ? '' : 'listening');
        return;
      }
      setStatus('语音连接失败', event.message || '请检查 API Key 和网络后重新连接', 'error');
      cleanupConnection();
      state.connection = 'error';
      setControls();
    } else if (event.type === 'voice.closed') {
      cleanupConnection();
      state.connection = 'idle';
      setStatus('对话已结束', '点麦克风或“重新连接”再开始');
      setControls();
    }
  }

  function cleanupConnection() {
    window.clearTimeout(connectionTimeoutTimer);
    connectionTimeoutTimer = null;
    stopAudioPump();
    stopMicrophone();
    stopPlayback();
    audioInterruptUntil = 0;
    blockedResponseIds.clear();
    if (state.source) state.source.close();
    state.source = null;
    state.sessionId = '';
    currentUserMessage = null;
    currentUserItemId = '';
    lastUserMessage = null;
    lastUserItemId = '';
    currentAssistantMessage = null;
    audioSendChain = Promise.resolve();
    pendingAudioPosts = 0;
  }

  async function closeConversation() {
    connectionAttempt += 1;
    const sessionId = state.sessionId;
    state.sessionId = '';
    if (state.source) state.source.close();
    state.source = null;
    cleanupConnection();
    state.connection = 'idle';
    if (sessionId) {
      try { await postJSON('/close', { session_id: sessionId }, { keepalive: true }); } catch (_) { /* page may be unloading */ }
    }
    setControls();
  }

  async function startConversation() {
    if (!state.config || !state.config.enabled || state.connection === 'connecting') return;
    clearHandoffTimer();
    handoffUrl = '';
    els.handoff.hidden = true;
    await closeConversation();
    const attempt = ++connectionAttempt;
    const characterId = state.character;
    state.connection = 'connecting';
    state.micMuted = false;
    setControls();
    setStatus('正在接通语音…', '豆包 Seeduplex 正在准备对话', 'connecting');
    let sessionId = '';
    try {
      const result = await postJSON('/session', { character: characterId });
      sessionId = result.session_id;
      if (!sessionId) throw new Error('语音服务没有返回会话 ID');
      if (attempt !== connectionAttempt || characterId !== state.character) {
        await postJSON('/close', { session_id: sessionId }).catch(() => {});
        return;
      }
      state.sessionId = sessionId;
      const source = new EventSource(`${API}/events?session_id=${encodeURIComponent(sessionId)}`);
      state.source = source;
      window.clearTimeout(connectionTimeoutTimer);
      connectionTimeoutTimer = window.setTimeout(async () => {
        if (state.sessionId !== sessionId || state.connection !== 'connecting') return;
        await closeConversation();
        state.connection = 'error';
        setStatus('连接超时', '请点击“重新连接”；如果反复超时，检查豆包语音服务是否已开通', 'error');
        setControls();
        showToast('语音服务连接超时，请重新连接。', 6500);
      }, 12000);
      source.onmessage = (message) => {
        if (attempt !== connectionAttempt || state.sessionId !== sessionId) return;
        let event;
        try { event = JSON.parse(message.data); } catch (_) { return; }
        handleVoiceEvent(event);
      };
      source.onerror = () => {
        if (attempt !== connectionAttempt || state.sessionId !== sessionId || state.connection === 'idle') return;
        if (source.readyState === EventSource.CLOSED) {
          setStatus('语音连接中断', '请点“重新连接”再试一次', 'error');
          cleanupConnection();
          state.connection = 'error';
          setControls();
        } else {
          setStatus('正在恢复连接…', '网络有点波动，请稍等', 'connecting');
        }
      };
    } catch (error) {
      if (sessionId) await postJSON('/close', { session_id: sessionId }).catch(() => {});
      if (attempt !== connectionAttempt) return;
      cleanupConnection();
      state.connection = 'error';
      setStatus('暂时连不上语音服务', error.message, 'error');
      els.setup.hidden = false;
      els.setupTitle.textContent = '语音服务暂时不可用';
      els.setupText.textContent = error.message;
      setControls();
    }
  }

  async function restartConversation() {
    resetLiveOutput();
    resetMessages();
    await startConversation();
  }

  async function switchCharacter(id) {
    if (id === state.character || state.switching) return;
    state.switching = true;
    const wasActive = state.connection === 'open' || state.connection === 'connecting' || Boolean(state.sessionId);
    setControls();
    clearHandoffTimer();
    handoffUrl = '';
    els.handoff.hidden = true;
    await closeConversation();
    resetLiveOutput();
    applyCharacter(id);
    resetMessages();
    state.switching = false;
    setControls();
    if (wasActive && state.config && state.config.enabled) await startConversation();
    else setStatus('点击麦克风开始', '换好了，点击后再开始新的对话');
  }

  async function toggleMicrophone() {
    state.textOnly = false;
    if (state.connection === 'connecting') return;
    if (state.connection !== 'open') {
      await startConversation();
      return;
    }
    if (handoffUrl) return;
    state.micMuted = !state.micMuted;
    clearInputAudio();
    if (state.micMuted) {
      stopAudioPump();
      // 先告诉 Seeduplex 进入静音；只停止本地收音会让服务端误以为用户还在说话。
      postJSON('/mute', { session_id: state.sessionId }).catch(() => {});
      await stopMicrophone();
    } else if (!state.recording) {
      try {
        await startMicrophone();
        await postJSON('/unmute', { session_id: state.sessionId }).catch(() => {});
        startAudioPump();
      } catch (error) {
        state.micMuted = true;
        await stopMicrophone();
        showToast(microphoneErrorMessage(error), 6500);
      }
    }
    setControls();
    setStatus(state.micMuted ? '麦克风已关闭' : '正在听你说…', state.micMuted ? '只停止收音，IP 的回答仍会正常播报' : '接着说就好', state.micMuted ? '' : 'listening');
  }

  async function loadConfig() {
    try {
      const response = await fetch(`${API}/config`, { cache: 'no-store' });
      const config = await response.json().catch(() => ({}));
      if (!response.ok || !config.ok) throw new Error('当前服务不支持语音接口，请用 start.command 启动。');
      state.config = config;
      if (!config.enabled) {
        state.connection = 'idle';
        els.setup.hidden = false;
        setStatus('等待配置语音 API', '配置完成后重启服务，再刷新本页', 'error');
        setControls();
        return;
      }
      els.setup.hidden = true;
      state.connection = 'idle';
      setStatus('点击麦克风开始', '也可以先在下方输入文字；进入页面不会自动开启声音或麦克风');
      setControls();
    } catch (error) {
      state.config = { enabled: false };
      state.connection = 'error';
      els.setup.hidden = false;
      els.setupTitle.textContent = '语音服务还没有连上';
      els.setupText.textContent = `${error.message} 手动表情包生成不受影响。`;
      setStatus('语音服务未连接', '请通过 start.command 启动网站', 'error');
      setControls();
    }
  }

  function bindEvents() {
    els.micButton.addEventListener('click', toggleMicrophone);
    els.commit.addEventListener('click', forceCommit);
    els.textComposer.addEventListener('submit', sendTextMessage);
    els.textInput.addEventListener('input', resizeTextInput);
    els.textInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        sendTextMessage(event);
      }
    });
    if (els.restart) els.restart.addEventListener('click', restartConversation);
    if (els.liveStartBtn) {
      els.liveStartBtn.addEventListener('click', () => {
        if (!pendingLiveParams || liveBusy) return;
        const params = pendingLiveParams;
        pendingLiveParams = null;
        if (els.liveStartRow) els.liveStartRow.hidden = true;
        startLiveGeneration(params, paramsToStudioUrl(params));
      });
    }
    els.liveRetryBtn.addEventListener('click', () => {
      if (!liveBusy && liveProfile) startLiveGeneration(liveProfile, liveStudioUrl, true);
    });
    els.liveConfirmBtn.addEventListener('click', finalizeLiveDesign);
    els.liveModifyBtn.addEventListener('click', async () => {
      if (!state.config || !state.config.enabled) {
        showToast('语音服务还没有连接，请先完成配置。');
        return;
      }
      if (state.connection !== 'open') await startConversation();
      else if (state.micMuted) await toggleMicrophone();
      els.micButton.focus();
      setStatus('正在听你说…', '直接说哪里想改，例如“脸再圆一点”“换成粉色”', state.micMuted ? '' : 'listening');
    });
    els.handoffNow.addEventListener('click', goToStudio);
    els.handoffCancel.addEventListener('click', cancelHandoff);
    els.prompts.addEventListener('click', (event) => {
      const button = event.target.closest('[data-idea]');
      if (!button) return;
      els.textInput.value = button.dataset.idea;
      resizeTextInput();
      els.textInput.focus();
      setStatus('示例已填入输入框', '可以直接发送，也可以改成你的版本', state.micMuted ? '' : 'listening');
    });
    document.addEventListener('pointerdown', () => {
      if (outputPlayer && outputPlayer.context && outputPlayer.context.state === 'suspended') outputPlayer.context.resume().catch(() => {});
      if (recorderContext && recorderContext.state === 'suspended') recorderContext.resume().catch(() => {});
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.connection === 'open' && !handoffUrl) {
        // 后台页面不继续保持计费会话；回来后由用户主动重连。
        closeConversation().then(() => {
          state.micMuted = true;
          setStatus('对话已暂停', '回到页面后，点麦克风或“重新连接”继续');
          setControls();
        });
      }
    });
    window.addEventListener('beforeunload', () => {
      if (!state.sessionId) return;
      const body = JSON.stringify({ session_id: state.sessionId });
      fetch(`${API}/close`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true,
      }).catch(() => {});
    });
  }

  function init() {
    renderCharacterPicker();
    bindEvents();
    const params = new URLSearchParams(window.location.search);
    let initial = params.get('character') || '';
    if (!DATA.characters[initial]) {
      try { initial = localStorage.getItem(STORAGE_KEY) || 'maodan'; } catch (_) { initial = 'maodan'; }
    }
    applyCharacter(DATA.characters[initial] ? initial : 'maodan');
    resizeTextInput();
    setControls();
    loadConfig();
  }

  init();
})();
