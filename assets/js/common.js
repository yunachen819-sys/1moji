/* 1moji · small helpers shared by both pages */
(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const STORAGE = {
    history: "moji.history.v1",
    saved: "moji.saved.v1",
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  }

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      return false;
    }
  }

  function getHistory() {
    return read(STORAGE.history, []);
  }

  function addHistory(id) {
    if (!window.MOJI || !window.MOJI.characters[id]) return;
    const entries = getHistory().filter((entry) => entry.id !== id);
    entries.unshift({ id, viewedAt: Date.now() });
    write(STORAGE.history, entries.slice(0, 12));
  }

  function clearHistory() {
    write(STORAGE.history, []);
  }

  function getSaved() {
    return read(STORAGE.saved, []);
  }

  function saveCreation(record) {
    const entries = getSaved();
    entries.unshift(record);
    const trimmed = entries.slice(0, 12);
    const ok = write(STORAGE.saved, trimmed);
    return { ok, count: trimmed.length };
  }

  function removeSaved(id) {
    write(STORAGE.saved, getSaved().filter((entry) => entry.id !== id));
  }

  function clearSaved() {
    write(STORAGE.saved, []);
  }

  function timeAgo(timestamp) {
    const diff = Math.max(0, Date.now() - Number(timestamp || 0));
    const minute = 60 * 1000;
    const hour = 60 * minute;
    const day = 24 * hour;
    if (diff < minute) return "刚刚";
    if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`;
    if (diff < day) return `${Math.floor(diff / hour)} 小时前`;
    if (diff < 7 * day) return `${Math.floor(diff / day)} 天前`;
    const d = new Date(timestamp);
    return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
  }

  function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, filename);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }

  function toast(message, action) {
    let el = $("#toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    const actionHtml = action
      ? `<a class="toast-action" href="${escapeHtml(action.href || "#")}">${escapeHtml(action.label || "去看看")}</a>`
      : "";
    el.innerHTML = `<span class="toast-spark" aria-hidden="true">✷</span><span>${escapeHtml(message)}</span>${actionHtml}`;
    el.classList.remove("is-visible");
    void el.offsetWidth;
    el.classList.add("is-visible");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove("is-visible"), 3600);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (err) {
        ok = false;
      }
      area.remove();
      return ok;
    }
  }

  function initCommon() {
    // Sticker images that fail to load should not leave a broken icon.
    $$("img").forEach((img) => {
      img.addEventListener("error", () => {
        img.style.opacity = "0";
      }, { once: true });
    });
  }

  window.Moji = {
    $,
    $$,
    escapeHtml,
    getHistory,
    addHistory,
    clearHistory,
    getSaved,
    saveCreation,
    removeSaved,
    clearSaved,
    timeAgo,
    formatBytes,
    downloadDataUrl,
    downloadBlob,
    toast,
    copyText,
    initCommon,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCommon);
  } else {
    initCommon();
  }
})();
