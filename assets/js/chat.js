/* 1moji · Doubao Seeduplex realtime voice conversation */
(function () {
  'use strict';

  const DATA = window.MOJI;
  if (!DATA) return;

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const API = '/api/voice';
  const IMAGE_API = '/api/image';
  const INPUT_SAMPLE_RATE = 16000;
  const INPUT_FRAME_MS = 20;
  const INPUT_FRAME_BYTES = INPUT_SAMPLE_RATE * 2 * INPUT_FRAME_MS / 1000;
  const INPUT_PUSH_MS = 100;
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
    textOnly: false,
  };

  let mediaStream = null;
  let recorderContext = null;
  let recorderSource = null;
  let recorderNode = null;
  let recorderGain = null;
  let micStartToken = 0;
  let audioFrameTimer = null;
  let audioFrameChunks = [];
  let audioFrameBufferedBytes = 0;
  let audioSendChain = Promise.resolve();
  let pendingAudioPosts = 0;
  let audioErrorShown = false;
  let outputPlayer = null;
  let audioInterruptUntil = 0;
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
  let liveGenerationToken = 0;
  let liveBusy = false;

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
    els.companionState.classList.toggle('is-live', Boolean(mode && mode !== 'error'));
    const stateText = $('span', els.companionState);
    if (stateText) stateText.textContent = title;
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
    els.restart.disabled = connecting || state.sendingText || !state.config || !state.config.enabled;
    els.sendText.disabled = state.sendingText || !els.textInput.value.trim() || Boolean(handoffUrl);
    els.sendTextLabel.textContent = state.sendingText ? '发送中' : '发送';
    els.textComposer.setAttribute('aria-busy', String(state.sendingText));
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
    const frame = nextInputFrame();
    if (pendingAudioPosts > 8) {
      if (!audioErrorShown) {
        audioErrorShown = true;
        showToast('音频发送有延迟，请检查本机服务是否仍在运行。');
      }
      return;
    }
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

  function microphoneErrorMessage(error) {
    const text = `${error && error.name ? error.name : ''} ${error && error.message ? error.message : ''}`;
    if (/NotAllowed|Permission|denied/i.test(text)) {
      return '请在浏览器地址栏的站点设置中允许使用麦克风，然后点“重新连接”。macOS 也要允许当前浏览器使用麦克风。';
    }
    if (/NotFound|DevicesNotFound/i.test(text)) return '没有检测到可用麦克风，请先检查系统输入设备。';
    if (!window.isSecureContext) return '浏览器只允许在 HTTPS 或 127.0.0.1 下使用麦克风。请不要通过普通 HTTP 内网链接进行语音对话。';
    return `麦克风启动失败：${error && error.message ? error.message : '请检查设备后重试'}`;
  }

  async function startMicrophone() {
    if (state.recording || state.micMuted || !state.sessionId) return false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error(window.isSecureContext ? '当前浏览器不支持麦克风采集，请使用新版 Chrome、Edge 或 Safari。' : '当前页面不是安全上下文');
    }
    const sessionId = state.sessionId;
    const token = ++micStartToken;
    const stillNeeded = () => token === micStartToken && sessionId === state.sessionId && state.connection === 'open' && !state.micMuted;
    clearInputAudio();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    if (!stillNeeded()) {
      stream.getTracks().forEach((track) => track.stop());
      return false;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      stream.getTracks().forEach((track) => track.stop());
      throw new Error('当前浏览器不支持 Web Audio，请换新版浏览器。');
    }
    const context = new AudioContextClass();
    if (context.state === 'suspended') await context.resume().catch(() => {});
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
      node = context.createScriptProcessor(1024, 1, 1);
      gain = context.createGain();
      gain.gain.value = 0;
      node.onaudioprocess = (event) => {
        if (!state.recording || state.micMuted) return;
        const input = event.inputBuffer.getChannelData(0);
        let sum = 0;
        for (let i = 0; i < input.length; i += 1) sum += input[i] * input[i];
        const rms = Math.sqrt(sum / input.length);
        els.micVolume.style.width = `${Math.min(100, Math.round(rms * 330))}%`;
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
    setControls();
    return true;
  }

  async function stopMicrophone() {
    micStartToken += 1;
    state.recording = false;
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
    if (state.sendingText || handoffUrl) return;
    const text = els.textInput.value.trim();
    if (!text) {
      els.textInput.focus();
      return;
    }
    state.sendingText = true;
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
        audioInterruptUntil = Date.now() + 800;
        stopPlayback();
      }
      currentUserMessage = null;
      await postJSON('/text', { session_id: sessionId, text });
      updateMessage(message, text, false);
      if (state.sessionId === sessionId && !handoffUrl && els.voiceStatus.textContent === '正在发送文字…') {
        setStatus('正在思考你的灵感…', '也可以通过麦克风继续补充', 'connecting');
      }
    } catch (error) {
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
      this.nextPlayTime = Math.max(this.context.currentTime + 0.04, this.nextPlayTime || 0);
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
      const startAt = Math.max(this.nextPlayTime, this.context.currentTime + 0.01);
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
      const wasResponding = Boolean(outputPlayer || currentAssistantMessage);
      if (wasResponding) {
        cancelResponse();
        // 只有真正打断时才屏蔽旧音频，正常回复不增加人为延迟。
        audioInterruptUntil = Date.now() + 800;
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
    if (event.phase === 'delta') updateMessage(currentUserMessage, text || '正在听…', true);
    if (event.phase === 'completed') {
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
      currentAssistantMessage = null;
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

  function livePromptBase(params) {
    const desc = String(params.description || '一个原创表情包角色').trim().slice(0, 180);
    const styles = [
      ...(params.styles || []).map((id) => STYLE_NAMES[id] || id),
      ...(params.customStyles || []),
    ].filter(Boolean).join('、') || '手绘';
    const personalities = (params.personalities || [])
      .map((id) => PERSONALITY_NAMES[id] || id).filter(Boolean).join('、') || '软萌';
    return `角色本体必须严格保持：${desc}。${styles}风格，${personalities}性格。2D卡通贴纸，粗黑轮廓，平涂，纯白背景，单一完整角色，不要文字、logo、场景或额外角色。`;
  }

  async function loadLiveImageConfig(force = false) {
    if (liveImageConfig && !force) return liveImageConfig;
    const response = await fetch(`${IMAGE_API}/config`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) throw new Error((data.error && data.error.message) || '生图服务没有连接');
    liveImageConfig = data;
    return data;
  }

  async function requestLiveImage(prompt, references = []) {
    const response = await fetch(`${IMAGE_API}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: String(prompt).slice(0, 470),
        size: '1K',
        transparent: false,
        references,
        purpose: 'ip-character',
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
    liveProfile = null;
    liveStudioUrl = '';
    liveMainUrl = '';
    els.liveOutput.hidden = true;
    els.liveMainImage.hidden = true;
    els.liveMainImage.removeAttribute('src');
    els.liveMainPlaceholder.hidden = false;
    els.liveConfirmBtn.disabled = true;
    els.liveOutputProfile.textContent = '';
    setLiveProgress(0, '准备生成…');
  }

  async function startLiveGeneration(params, studioUrl) {
    const token = ++liveGenerationToken;
    liveProfile = params;
    liveStudioUrl = studioUrl || paramsToStudioUrl(params);
    liveMainUrl = '';
    liveBusy = true;
    els.liveOutput.hidden = false;
    els.liveOutputTitle.textContent = '正在生成 IP 主形象';
    els.liveStudioLink.href = liveStudioEditUrl(liveStudioUrl);
    els.liveRetryBtn.disabled = true;
    els.liveConfirmBtn.disabled = true;
    els.liveMainImage.hidden = true;
    els.liveMainImage.removeAttribute('src');
    els.liveMainPlaceholder.hidden = false;
    els.liveMainPlaceholder.textContent = '主形象生成中';
    const mainFrame = els.liveMainImage.closest('.live-image-frame');
    mainFrame.classList.add('is-loading');
    renderLiveProfile(params);
    setLiveProgress(12, '正在生成 IP 主形象，通常需要几十秒…');
    els.liveOutput.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    try {
      const config = await loadLiveImageConfig(true);
      if (!config.enabled) throw new Error('AI 生图服务未启用，请先检查 .env 中的生图 Key');
      const main = await requestLiveImage(livePromptBase(params));
      if (token !== liveGenerationToken) return;
      liveMainUrl = main.url;
      els.liveMainImage.src = main.url;
      els.liveMainImage.hidden = false;
      els.liveMainPlaceholder.hidden = true;
      mainFrame.classList.remove('is-loading');
      if (state.sessionId && state.connection === 'open') {
        try {
          await postJSON('/ip_ready', { session_id: state.sessionId });
        } catch (error) {
          showToast(`形象已生成，但语音确认状态同步失败：${error.message}`, 6000);
        }
      }
      els.liveOutputTitle.textContent = 'IP 主形象已经生成';
      setLiveProgress(100, '满意就继续用语音说“这个可以”，我会再和你确认一次；不满意就继续说哪里想改');
      els.liveConfirmBtn.disabled = false;
    } catch (error) {
      if (token !== liveGenerationToken) return;
      mainFrame.classList.remove('is-loading');
      els.liveMainPlaceholder.textContent = '生成失败';
      els.liveOutputTitle.textContent = '这次没有生成成功';
      setLiveProgress(0, error.message || '生图失败，请稍后重试');
    } finally {
      if (token === liveGenerationToken) {
        liveBusy = false;
        els.liveRetryBtn.disabled = false;
      }
    }
  }

  function finalizeLiveDesign() {
    if (!liveProfile || liveBusy) return;
    if (!liveMainUrl) {
      showToast('IP 主形象还没有生成完成，请稍后再确认。');
      return;
    }
    let target = liveStudioEditUrl(liveStudioUrl || paramsToStudioUrl(liveProfile));
    try {
      const parsed = new URL(target, window.location.href);
      parsed.searchParams.set('ipImage', liveMainUrl);
      parsed.searchParams.set('ipConfirmed', '1');
      target = `${parsed.pathname}${parsed.search}`;
    } catch (_) { /* keep the prefilled studio URL */ }
    els.liveOutputTitle.textContent = '形象已确认，正在去生成表情包';
    setLiveProgress(100, '现在跳到表情包生成页面…');
    window.setTimeout(() => {
      closeConversation();
      window.location.href = target;
    }, 450);
  }

  function handleGenerate(event) {
    const params = event.params || {};
    startLiveGeneration(params, event.studioUrl || paramsToStudioUrl(params));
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
      startAudioPump();
      if (state.textOnly) {
        setStatus('文字对话已连接', '直接输入并发送即可；点麦克风可随时切换语音', '');
        setControls();
        return;
      }
      const sessionId = state.sessionId;
      startMicrophone()
        .then((started) => {
          if (started && state.sessionId === sessionId && state.connection === 'open' && !state.micMuted) {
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
      // 只停止收音，不打断回答：用户说完后仍能听到 IP 开口回应。
      await stopMicrophone();
    } else if (!state.recording) {
      try { await startMicrophone(); }
      catch (error) {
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
    els.restart.addEventListener('click', restartConversation);
    els.liveRetryBtn.addEventListener('click', () => {
      if (!liveBusy && liveProfile) startLiveGeneration(liveProfile, liveStudioUrl);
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
