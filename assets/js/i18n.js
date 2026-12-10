/* 1moji · Simplified Chinese / English / Traditional Chinese UI switch */
(function () {
  'use strict';
  const DATA = window.MOJI_I18N_DATA || { en: {}, s2t: {}, s2tPhrases: {} };
  const STORAGE_KEY = 'moji.lang.v1';
  const LANGS = ['zh-CN', 'en', 'zh-HK'];
  const EXCLUDED = 'script,style,code,pre,textarea,.i18n-switch,.utterance--user,[data-i18n-ignore],.notranslate';
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];

  function normalize(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  const EN = {};
  Object.entries(DATA.en || {}).forEach(([key, value]) => { EN[normalize(key)] = value; });
  const S2T_PHRASES = {};
  Object.entries(DATA.s2tPhrases || {}).forEach(([key, value]) => { S2T_PHRASES[normalize(key)] = value; });
  const S2T_CHARS = DATA.s2t || {};

  function initialLanguage() {
    let saved = '';
    try { saved = localStorage.getItem(STORAGE_KEY) || ''; } catch (error) { saved = ''; }
    if (saved === 'zh-TW') saved = 'zh-HK';
    return LANGS.includes(saved) ? saved : 'zh-CN';
  }

  let language = initialLanguage();
  const originalTitle = document.title;
  let applying = false;
  let observer = null;
  let scanTimer = 0;
  const textOriginal = new WeakMap();
  const textLast = new WeakMap();
  const attrOriginal = new WeakMap();
  const attrLast = new WeakMap();

  const ZH_LABELS = {
    'MAKE SOMETHING CUTE': '做点可爱的东西',
    'GALLERY': '作品集',
    'SELECTED WORKS · 作品集': '精选作品 · 作品集',
    'YOUR TURN · 轮到你啦': '轮到你了',
    'HOW IT WORKS · 功能流程': '使用流程',
    'STICKER SHEET · 表情一览': '表情一览',
    'MY CREATIONS · 只属于你': '我的创作 · 只属于你',
    'KEEP MAKING · 继续捏': '继续创作',
    'IDEA CAPTURED · 灵感已收到': '灵感已收到',
    'FULL DUPLEX': '全双工',
    'LIVE': '实时',
    'READY · 整套预览': '整套预览',
    'IP PREVIEW · 先确认形象': 'IP 预览 · 先确认形象',
    'AI · 形象提案': 'AI · 形象提案',
    'AI · 生图': 'AI · 生图',
    'AI · 短片': 'AI · 短片',
    'STEP 01 / 主题': '第 01 步 / 主题',
    'STEP 02 / 风格': '第 02 步 / 风格',
    'STEP 03 / 性格': '第 03 步 / 性格',
    'STEP 04 / IP 形象': '第 04 步 / IP 形象',
    'STEP 05 / 表情包形式': '第 05 步 / 表情包形式',
    'STEP 06 / 配置表情包组合': '第 06 步 / 配置表情包组合',
    'WELCOME BACK · 欢迎回来': '欢迎回来',
    'JOIN THE FUN · 创建账号': '创建账号',
    'COMPRESS · 规格处理': '压缩 · 规格处理',
    'TOOLBOX · 上架规格': '工具箱 · 上架规格',
    'OVERVIEW · 数据概览': '数据概览',
    'PUBLIC WORKS & IP · 公开作品': '公开作品与 IP',
    'USER MANAGEMENT · 用户管理': '用户管理',
    'ACTIVITY LOG · 操作日志': '操作日志',
    'STICKER ASSET · 表情素材': '表情素材',
    'HOLOGRAPHIC · 全息仓': '全息仓',
    'NOW SHOWING': '正在展示',
    'SELECTED WORKS': '精选作品',
    'YOUR TURN': '轮到你了',
    'HOW IT WORKS': '使用流程',
    'STICKER SHEET': '表情一览',
    'KEEP MAKING': '继续创作',
    'WELCOME BACK': '欢迎回来',
    'JOIN THE FUN': '一起玩',
    'MY IP · 我的 IP': '我的 IP',
    '● LIVE': '● 实时',
    'CREATE': '创作',
    'MOTION': '动效',
    'READY': '就绪',
    'CHOOSE': '选择',
    'LIVE': '实时',
    'NOW SHOWING': '正在展示',
    'NEW': '新',
    'CHOOSE': '选择',
    'YOUR LITTLE HAPPY CORNER': '你的快乐角落',
    'NO.01': '01',
    'NO.02': '02',
    'NO.03': '03',
    'NO. 01': '01',
    'NO. 02': '02',
    'NO. 03': '03',
    'MAODAN · 01': '小毛蛋 · 01',
    'MAMIE · 02': '马咩猪 · 02',
    'POTATO · 03': '土豆地雷 · 03',
    'MAODAN / ORIGINAL IP': '小毛蛋 / 原创 IP',
    'MAMIE / ORIGINAL IP': '马咩猪 / 原创 IP',
    'POTATO / ORIGINAL IP': '土豆地雷 / 原创 IP',
    '1MOJI · CREATE': '1MOJI · 创作',
    '1MOJI · LOCAL COMPRESSOR': '1MOJI · 本地压缩器',
    'SPEC / 必须满足': '规格 / 必须满足',
    '01 / STICKER': '01 / 表情包',
    '02 / DETAIL BANNER': '02 / 详情页横幅',
    '03 / COVER': '03 / 封面图',
    '04 / CHAT ICON': '04 / 聊天图标',
    '05 / ARTIST AVATAR': '05 / 艺术家头像',
    '06 / ARTIST BANNER': '06 / 艺术家主页横幅',
  };

  function toTraditional(text) {
    const key = normalize(text);
    if (S2T_PHRASES[key]) return S2T_PHRASES[key];
    return Array.from(text).map((char) => S2T_CHARS[char] || char).join('');
  }

  function translateCore(core) {
    const key = normalize(core);
    if (!key) return core;
    if (language === 'zh-CN' || language === 'zh-HK') {
      let zh = ZH_LABELS[key] || core;
      let zhMatch = key.match(/^NOW SHOWING\s*·\s*(.+)$/i);
      if (zhMatch) zh = `正在展示 · ${zhMatch[1]}`;
      zhMatch = key.match(/^NO\.?\s*(\d+)$/i);
      if (zhMatch) zh = zhMatch[1];
      return language === 'zh-HK' ? toTraditional(zh) : zh;
    }
    if (EN[key]) return EN[key];
    // Dynamic counters and small labels.
    let match = key.match(/^(\d+)\s*张$/);
    if (match) return `${match[1]} stickers`;
    match = key.match(/^(\d+)\s*枚$/);
    if (match) return `${match[1]} stickers`;
    match = key.match(/^共\s*(\d+)\s*枚$/);
    if (match) return `${match[1]} stickers total`;
    match = key.match(/^(\d+)\s*段$/);
    if (match) return `${match[1]} clips`;
    match = key.match(/^(\d+)\s*套\s*[·/]\s*(\d+)\s*枚$/);
    if (match) return `${match[1]} sets · ${match[2]} stickers`;
    match = key.match(/^(\d+)\s*套表情\s*·\s*(\d+)\s*枚$/);
    if (match) return `${match[1]} sets · ${match[2]} stickers`;
    match = key.match(/^(\d+)\s*小时前$/);
    if (match) return `${match[1]} hour${match[1] === '1' ? '' : 's'} ago`;
    match = key.match(/^(\d+)\s*分钟前$/);
    if (match) return `${match[1]} minute${match[1] === '1' ? '' : 's'} ago`;
    match = key.match(/^(\d+)\s*天前$/);
    if (match) return `${match[1]} day${match[1] === '1' ? '' : 's'} ago`;
    match = key.match(/^(\d+)\s*秒前$/);
    if (match) return `${match[1]} second${match[1] === '1' ? '' : 's'} ago`;
    match = key.match(/^(\d+)\s*套$/);
    if (match) return `${match[1]} sets`;
    match = key.match(/^已选\s*(\d+)\s*\/\s*(\d+)\s*个(.+)$/);
    if (match) return `${match[1]} / ${match[2]} ${EN[match[3].trim()] || match[3].trim().toLowerCase()} selected`;
    match = key.match(/^(\d+)\s*个动图$/);
    if (match) return `${match[1]} animations`;
    match = key.match(/^(\d+)\s*枚\s*·\s*(.+)$/);
    if (match) return `${match[1]} stickers · ${EN[match[2].trim()] || match[2].trim()}`;
    match = key.match(/^候选\s*(\d+)$/);
    if (match) return `Candidate ${match[1]}`;
    match = key.match(/^已选中候选\s*(\d+)(.*)$/);
    if (match) return `Candidate ${match[1]} selected${match[2] ? ' — refine it if you like' : ''}`;
    match = key.match(/^生成了\s*(\d+)\s*个候选$/);
    if (match) return `${match[1]} candidates generated`;
    if (key === '3 个候选 IP 已生成') return '3 IP candidates ready';
    if (key === '正在生成 3 个候选 IP') return 'Generating 3 IP candidates';
    if (key === '3D 全息短片已投放到全息舱') return '3D holographic clip sent to the chamber';
    if (key === '已投放到全息舱，正在循环播放') return 'Sent to the chamber · Looping';
    return core
      .replace(/(\d+)\s*套表情\s*·\s*(\d+)\s*枚/g, (_, sets, count) => `${sets} sets · ${count} stickers`)
      .replace(/(\d+)\s*小时前/g, (_, n) => `${n} hour${n === '1' ? '' : 's'} ago`)
      .replace(/(\d+)\s*分钟前/g, (_, n) => `${n} minute${n === '1' ? '' : 's'} ago`)
      .replace(/(\d+)\s*天前/g, (_, n) => `${n} day${n === '1' ? '' : 's'} ago`);
  }

  function translateText(value) {
    if (!value || !value.trim()) return value;
    if (language === 'zh-HK') {
      const match = value.match(/^(\s*)([\s\S]*?)(\s*)$/);
      if (!match) return value;
      const key = normalize(match[2]);
      return `${match[1]}${toTraditional(ZH_LABELS[key] || match[2])}${match[3]}`;
    }
    const match = value.match(/^(\s*)([\s\S]*?)(\s*)$/);
    if (!match) return value;
    const leading = match[1];
    const core = match[2];
    const trailing = match[3];
    // Preserve intentional line breaks for exact paragraph matches.
    const translated = translateCore(core);
    return `${leading}${translated}${trailing}`;
  }

  function excluded(node) {
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    return !element || Boolean(element.closest(EXCLUDED));
  }

  function applyTextNode(node, forceOriginal) {
    if (!node || !node.parentElement || excluded(node)) return;
    const current = node.nodeValue || '';
    const last = textLast.get(node);
    if (forceOriginal || !textOriginal.has(node) || (last !== undefined && current !== last)) {
      textOriginal.set(node, current);
    }
    const original = textOriginal.get(node);
    if (original === undefined) return;
    const next = translateText(original);
    if (next !== current) {
      applying = true;
      node.nodeValue = next;
      applying = false;
    }
    textLast.set(node, next);
  }

  function applyElementAttrs(element) {
    if (!element || element.nodeType !== Node.ELEMENT_NODE || (element.closest(EXCLUDED) && element.tagName !== 'TEXTAREA')) return;
    let originals = attrOriginal.get(element);
    if (!originals) {
      originals = new Map();
      attrOriginal.set(element, originals);
    }
    let lasts = attrLast.get(element);
    if (!lasts) {
      lasts = new Map();
      attrLast.set(element, lasts);
    }
    ATTRS.forEach((name) => {
      if (!element.hasAttribute(name)) return;
      const current = element.getAttribute(name) || '';
      if (!originals.has(name) || (lasts.has(name) && current !== lasts.get(name))) {
        originals.set(name, current);
      }
      const original = originals.get(name);
      if (original === undefined) return;
      const next = translateText(original);
      if (next !== current) element.setAttribute(name, next);
      lasts.set(name, next);
    });
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) {
      applyTextNode(root, false);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
    if (root.nodeType === Node.ELEMENT_NODE) applyElementAttrs(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE && node.closest(EXCLUDED) && node.tagName !== 'TEXTAREA') return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let node = walker.nextNode();
    while (node) {
      if (node.nodeType === Node.TEXT_NODE) applyTextNode(node, false);
      else applyElementAttrs(node);
      node = walker.nextNode();
    }
  }

  function applyAll() {
    if (!document.body) return;
    document.documentElement.lang = language;
    document.title = translateText(originalTitle);
    applyElementAttrs(document.body);
    walk(document.body);
    const switchLabels = language === 'en'
      ? { 'zh-CN': 'SC', en: 'EN', 'zh-HK': 'TC' }
      : language === 'zh-HK'
        ? { 'zh-CN': '簡', en: '英', 'zh-HK': '繁' }
        : { 'zh-CN': '简', en: '英', 'zh-HK': '繁' };
    document.querySelectorAll('.i18n-switch button[data-lang]').forEach((button) => {
      const active = button.dataset.lang === language;
      if (switchLabels[button.dataset.lang]) button.textContent = switchLabels[button.dataset.lang];
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const cycle = document.querySelector('.i18n-cycle');
    if (cycle) {
      const names = language === 'en'
        ? { 'zh-CN': 'Simplified Chinese', en: 'English', 'zh-HK': 'Traditional Chinese' }
        : { 'zh-CN': '简体中文', en: 'English', 'zh-HK': '繁體中文（香港）' };
      const shorts = language === 'en'
        ? { 'zh-CN': 'SC', en: 'EN', 'zh-HK': 'TC' }
        : { 'zh-CN': '简', en: '英', 'zh-HK': '繁' };
      const current = names[language] || names['zh-CN'];
      cycle.textContent = shorts[language] || shorts['zh-CN'];
      cycle.title = language === 'en' ? `Switch language · ${current}` : `切换语言 · ${current}`;
      cycle.setAttribute('aria-label', language === 'en' ? `Switch language, current ${current}` : `切换语言，当前${current}`);
    }
  }

  function scheduleApply() {
    window.clearTimeout(scanTimer);
    scanTimer = window.setTimeout(() => {
      if (applying) return;
      applyAll();
    }, 20);
  }

  function setLanguage(next, persist = true) {
    if (!LANGS.includes(next)) return;
    language = next;
    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, next); } catch (error) { /* private mode */ }
    }
    applyAll();
    document.dispatchEvent(new CustomEvent('moji:lang-changed', { detail: { language: next } }));
  }

  function buildSwitch() {
    if (document.querySelector('.i18n-switch')) return;
    const host = document.querySelector('.topbar-right') || document.querySelector('.topbar') || document.querySelector('.admin-topbar') || document.querySelector('.holo-panel-actions') || document.body;
    const box = document.createElement('div');
    box.className = 'i18n-switch' + (host === document.body ? ' i18n-switch--floating' : '');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Language');
    const labels = [['zh-CN', '简', '简体中文'], ['en', 'EN', 'English'], ['zh-HK', '繁', '繁體中文（香港）']];
    labels.forEach(([code, short, full]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.lang = code;
      button.textContent = short;
      button.title = full;
      button.setAttribute('aria-label', full);
      if (code === language) { button.classList.add('is-active'); button.setAttribute('aria-pressed', 'true'); }
      button.addEventListener('click', () => setLanguage(code));
      box.appendChild(button);
    });
    const cycle = document.createElement('button');
    cycle.type = 'button';
    cycle.className = 'i18n-cycle';
    cycle.textContent = '简';
    cycle.title = '切换语言';
    cycle.setAttribute('aria-label', '切换语言');
    cycle.addEventListener('click', () => {
      const next = LANGS[(LANGS.indexOf(language) + 1) % LANGS.length];
      setLanguage(next);
    });
    box.appendChild(cycle);
    if (host === document.body) {
      host.appendChild(box);
    } else {
      host.insertBefore(box, host.firstChild);
    }
  }

  function observe() {
    if (observer) observer.disconnect();
    observer = new MutationObserver((mutations) => {
      if (applying) return;
      let should = false;
      for (const mutation of mutations) {
        if (mutation.type === 'characterData') {
          applyTextNode(mutation.target, false);
        } else if (mutation.type === 'attributes') {
          applyElementAttrs(mutation.target);
        } else if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => walk(node));
        }
        should = true;
      }
      if (should) scheduleApply();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
  }

  function init() {
    buildSwitch();
    document.documentElement.lang = language;
    applyAll();
    observe();
  }

  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    let next = event.newValue;
    if (next === 'zh-TW') next = 'zh-HK';
    if (!LANGS.includes(next) || next === language) return;
    language = next;
    applyAll();
    document.dispatchEvent(new CustomEvent('moji:lang-changed', { detail: { language: next } }));
  });

  window.MojiI18n = {
    get language() { return language; },
    setLanguage,
    translate: translateText,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
