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

  function toTraditional(text) {
    const key = normalize(text);
    if (S2T_PHRASES[key]) return S2T_PHRASES[key];
    return Array.from(text).map((char) => S2T_CHARS[char] || char).join('');
  }

  function translateCore(core) {
    if (language === 'zh-CN') return core;
    if (language === 'zh-HK') return toTraditional(core);
    const key = normalize(core);
    if (!key) return core;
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
    return core;
  }

  function translateText(value) {
    if (language === 'zh-CN') return value;
    if (!value || !value.trim()) return value;
    if (language === 'zh-HK') {
      const match = value.match(/^(\s*)([\s\S]*?)(\s*)$/);
      if (!match) return value;
      return `${match[1]}${toTraditional(match[2])}${match[3]}`;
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
    document.querySelectorAll('.i18n-switch button').forEach((button) => {
      const active = button.dataset.lang === language;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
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
