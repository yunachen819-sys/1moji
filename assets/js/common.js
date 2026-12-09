/* 1moji · small helpers shared by both pages */
(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const STORAGE = {
    history: "moji.history.v1",
    saved: "moji.saved.v1",
  };
  const AUTH_USER_KEY = "moji.auth.user.v1";
  const GUEST_KEY = "moji.auth.guest.v1";
  const GUEST_SESSION_KEY = "moji.auth.guest.session.v1";

  function guestSessionId() {
    try {
      let id = localStorage.getItem(GUEST_SESSION_KEY);
      if (!id) {
        id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
        localStorage.setItem(GUEST_SESSION_KEY, id);
      }
      return id;
    } catch (error) {
      return "temporary";
    }
  }

  function currentUserScope() {
    try {
      const guest = JSON.parse(localStorage.getItem(GUEST_KEY) || "null");
      if (guest && guest.guest === true) return `guest-${guestSessionId()}`;
      const user = JSON.parse(localStorage.getItem(AUTH_USER_KEY) || "null");
      if (user && user.id != null) return `user-${String(user.id)}`;
    } catch (error) {
      // Fall through to the current guest session.
    }
    // Every fresh guest entry gets a new session namespace. Reloading the page
    // keeps that session, while entering guest mode again starts empty.
    return `guest-${guestSessionId()}`;
  }

  function scopedKey(key) {
    return `${key}.${currentUserScope()}`;
  }

  // 登录用户的作品同时写入服务端 SQLite；图片/视频先进本地对象存储，
  // JSON 中只保留对象 URL。游客不上传，离线时继续使用当前作用域的副本。
  const databaseState = { online: null, lastError: "", queue: Promise.resolve(), syncing: null };
  const uploadedDataUrls = new Map();

  function isDatabaseAccount(scope = currentUserScope()) {
    return /^user-\d+$/.test(scope);
  }

  async function databaseFetch(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
      headers: options.body && !(options.body instanceof Blob)
        ? { "Content-Type": "application/json", ...(options.headers || {}) }
        : (options.headers || {}),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.ok === false) {
      throw new Error((data.error && data.error.message) || `作品服务暂时不可用（${response.status}）`);
    }
    databaseState.online = true;
    databaseState.lastError = "";
    return data;
  }

  function reportDatabaseError(error) {
    databaseState.online = false;
    databaseState.lastError = String((error && error.message) || error || "作品同步失败");
    window.dispatchEvent(new CustomEvent("moji:database-error", { detail: { message: databaseState.lastError } }));
  }

  async function uploadDatabaseObject(blob, scope) {
    if (!isDatabaseAccount(scope)) throw new Error("游客文件不会上传到账号数据库");
    if (!(blob instanceof Blob) || !blob.size) throw new Error("文件内容为空");
    const result = await databaseFetch("/api/creation-objects", {
      method: "POST",
      headers: { "Content-Type": blob.type || "application/octet-stream" },
      body: blob,
    });
    return result.object;
  }

  async function databaseRecordValue(value, scope) {
    if (typeof value === "string" && /^data:(?:image|video)\/[a-z0-9.+-]+;base64,/i.test(value)) {
      if (uploadedDataUrls.has(value)) return uploadedDataUrls.get(value);
      const response = await fetch(value);
      const object = await uploadDatabaseObject(await response.blob(), scope);
      uploadedDataUrls.set(value, object.url);
      if (uploadedDataUrls.size > 160) uploadedDataUrls.delete(uploadedDataUrls.keys().next().value);
      return object.url;
    }
    if (Array.isArray(value)) {
      const items = [];
      for (const item of value) items.push(await databaseRecordValue(item, scope));
      return items;
    }
    if (value && Object.getPrototypeOf(value) === Object.prototype) {
      const output = {};
      for (const [key, item] of Object.entries(value)) {
        if (typeof item !== "function" && typeof item !== "undefined") output[key] = await databaseRecordValue(item, scope);
      }
      return output;
    }
    return value;
  }

  function queueDatabaseSave(record) {
    const scope = currentUserScope();
    if (!isDatabaseAccount(scope) || !record || !record.id) return;
    const snapshot = JSON.parse(JSON.stringify(record));
    snapshot.kind = ["ip", "pack", "video"].includes(snapshot.kind) ? snapshot.kind : "pack";
    databaseState.queue = databaseState.queue.then(async () => {
      if (currentUserScope() !== scope) return;
      const stored = await databaseRecordValue(snapshot, scope);
      await databaseFetch("/api/creations/save", {
        method: "POST", body: JSON.stringify({ record: stored }),
      });
      window.dispatchEvent(new CustomEvent("moji:database-saved", { detail: { id: snapshot.id } }));
    }).catch(reportDatabaseError);
  }

  function queueDatabaseAction(path, body) {
    const scope = currentUserScope();
    if (!isDatabaseAccount(scope)) return;
    databaseState.queue = databaseState.queue.then(async () => {
      if (currentUserScope() !== scope) return;
      await databaseFetch(path, { method: "POST", body: JSON.stringify(body) });
    }).catch(reportDatabaseError);
  }

  async function syncCreations() {
    const scope = currentUserScope();
    if (!isDatabaseAccount(scope)) return { records: [], remote: false };
    if (databaseState.syncing) return databaseState.syncing;
    databaseState.syncing = (async () => {
      try {
        const data = await databaseFetch("/api/creations");
        if (currentUserScope() !== scope) return { records: [], remote: false };
        const local = read(STORAGE.saved, []);
        const remoteIds = new Set(data.records.map((record) => record.id));
        const merged = [...data.records, ...local.filter((record) => !remoteIds.has(record.id))];
        write(STORAGE.saved, merged.slice(0, 24));
        // 旧版本仅保存在浏览器中的账号作品，首次连接时迁移到数据库。
        local.filter((record) => !remoteIds.has(record.id)).slice(0, 24).forEach(queueDatabaseSave);
        databaseFetch("/api/creation-history").then((result) => {
          if (currentUserScope() !== scope) return;
          const localHistory = getHistory();
          const remoteHistoryIds = new Set(result.history.map((item) => item.id));
          write(STORAGE.history, [...result.history, ...localHistory.filter((item) => !remoteHistoryIds.has(item.id))].slice(0, 12));
          localHistory.filter((item) => !remoteHistoryIds.has(item.id)).slice(0, 12).forEach((item) => {
            queueDatabaseAction("/api/creation-history/view", { id: item.id });
          });
        }).catch(reportDatabaseError);
        window.dispatchEvent(new CustomEvent("moji:creations-synced", { detail: { remote: true } }));
        return { records: merged, remote: true };
      } catch (error) {
        reportDatabaseError(error);
        return { records: read(STORAGE.saved, []), remote: false, error: error.message };
      } finally {
        databaseState.syncing = null;
      }
    })();
    return databaseState.syncing;
  }

  function databaseStatus() {
    return { online: databaseState.online, lastError: databaseState.lastError, account: isDatabaseAccount() };
  }

  function pruneStaleCreationStorage() {
    try {
      const activeSaved = scopedKey(STORAGE.saved);
      const activeHistory = scopedKey(STORAGE.history);
      // These unscoped keys belonged to the old guest space and are no longer
      // visible. Keeping their large base64 images would fill the quota and
      // block saving a fresh IP for the current guest/account.
      localStorage.removeItem(STORAGE.saved);
      localStorage.removeItem(STORAGE.history);
      Object.keys(localStorage).forEach((key) => {
        const isOldGuestSaved = key.startsWith(`${STORAGE.saved}.guest`) && key !== activeSaved;
        const isOldGuestHistory = key.startsWith(`${STORAGE.history}.guest`) && key !== activeHistory;
        if (isOldGuestSaved || isOldGuestHistory) localStorage.removeItem(key);
      });
    } catch (error) {
      // Storage may be unavailable; the page can still render.
    }
  }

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
      const raw = localStorage.getItem(scopedKey(key));
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(scopedKey(key), JSON.stringify(value));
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
    queueDatabaseAction("/api/creation-history/view", { id });
  }

  function clearHistory() {
    write(STORAGE.history, []);
    queueDatabaseAction("/api/creation-history/clear", {});
  }

  function getSaved() {
    return read(STORAGE.saved, []);
  }

  function saveCreation(record) {
    const entries = getSaved();
    entries.unshift(record);
    const trimmed = entries.slice(0, 12);
    const ok = write(STORAGE.saved, trimmed);
    queueDatabaseSave(record);
    return { ok, count: trimmed.length };
  }

  function upsertCreation(record) {
    const entries = getSaved();
    const index = entries.findIndex((entry) => entry.id === record.id);
    if (index >= 0) entries.splice(index, 1, record);
    else entries.unshift(record);
    const trimmed = entries.slice(0, 24);
    const result = { ok: write(STORAGE.saved, trimmed), count: trimmed.length };
    queueDatabaseSave(record);
    return result;
  }

  function removeSaved(id) {
    write(STORAGE.saved, getSaved().filter((entry) => entry.id !== id));
    queueDatabaseAction("/api/creations/delete", { id });
  }

  function removeCreationGroup(id) {
    write(STORAGE.saved, getSaved().filter((entry) => entry.id !== id && entry.ipId !== id));
    queueDatabaseAction("/api/creations/delete", { id });
  }

  function clearSaved() {
    write(STORAGE.saved, []);
    queueDatabaseAction("/api/creations/clear", {});
  }

  pruneStaleCreationStorage();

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

  /* AI 短片体积较大，用 IndexedDB 保存原始 Blob，不塞进 localStorage。 */
  const VIDEO_DB_NAME = "moji.creations.v1";
  const VIDEO_STORE = "videos";
  let videoDbPromise = null;

  function openVideoDb() {
    if (videoDbPromise) return videoDbPromise;
    videoDbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("当前浏览器不支持 IndexedDB，无法保存短片"));
        return;
      }
      const request = indexedDB.open(VIDEO_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(VIDEO_STORE)) {
          db.createObjectStore(VIDEO_STORE, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("短片数据库打开失败"));
      request.onblocked = () => reject(new Error("短片数据库被其他页面占用，请关闭旧页面后重试"));
    });
    return videoDbPromise;
  }

  function notifyVideoCreations() {
    window.dispatchEvent(new CustomEvent("moji:videos-changed"));
  }

  async function saveVideoCreation(record) {
    if (!record || !record.id || !(record.blob instanceof Blob) || !record.blob.size) {
      throw new Error("没有可保存的原始短片");
    }
    record.userScope = currentUserScope();
    const db = await openVideoDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE, "readwrite");
      tx.objectStore(VIDEO_STORE).put(record);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("短片保存失败"));
      tx.onabort = () => reject(tx.error || new Error("短片保存被取消"));
    });
    notifyVideoCreations();
    queueVideoSave(record);
    return record;
  }

  function queueVideoSave(record) {
    const scope = currentUserScope();
    if (!isDatabaseAccount(scope)) return;
    const snapshot = { ...record, kind: "video" };
    delete snapshot.blob;
    databaseState.queue = databaseState.queue.then(async () => {
      if (currentUserScope() !== scope) return;
      const object = await uploadDatabaseObject(record.blob, scope);
      snapshot.videoUrl = object.url;
      snapshot.size = object.size;
      const stored = await databaseRecordValue(snapshot, scope);
      await databaseFetch("/api/creations/save", {
        method: "POST", body: JSON.stringify({ record: stored }),
      });
      window.dispatchEvent(new CustomEvent("moji:database-saved", { detail: { id: snapshot.id } }));
    }).catch(reportDatabaseError);
  }

  async function videoBlob(record) {
    if (record && record.blob instanceof Blob && record.blob.size) return record.blob;
    const url = record && (record.videoUrl || record.objectUrl);
    if (!url) throw new Error("原始短片不存在，请重新生成后再下载");
    const response = await fetch(url, { credentials: "same-origin" });
    if (!response.ok) throw new Error("原始短片读取失败，请稍后重试");
    const blob = await response.blob();
    if (!blob.size) throw new Error("原始短片内容为空");
    record.blob = blob;
    return blob;
  }

  async function getVideoCreations() {
    const db = await openVideoDb();
    const records = await new Promise((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE, "readonly");
      const request = tx.objectStore(VIDEO_STORE).getAll();
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error || new Error("短片读取失败"));
    });
    const scope = currentUserScope();
    const local = records
      .filter((record) => (record.userScope || "guest") === scope)
      .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    if (!isDatabaseAccount(scope)) return local;
    try {
      const data = await databaseFetch("/api/creations");
      if (currentUserScope() !== scope) return [];
      const localIds = new Set(local.map((record) => record.id));
      const remote = data.records.filter((record) => record.kind === "video" && !localIds.has(record.id));
      return [...local, ...remote].sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    } catch (error) {
      reportDatabaseError(error);
      return local;
    }
  }

  async function removeVideoCreation(id) {
    const db = await openVideoDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE, "readwrite");
      tx.objectStore(VIDEO_STORE).delete(id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("短片删除失败"));
    });
    notifyVideoCreations();
    queueDatabaseAction("/api/creations/delete", { id });
  }

  async function clearVideoCreations() {
    const ids = (await getVideoCreations()).map((record) => record.id);
    if (!ids.length) return;
    const db = await openVideoDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(VIDEO_STORE, "readwrite");
      const store = tx.objectStore(VIDEO_STORE);
      ids.forEach((id) => store.delete(id));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("短片清空失败"));
    });
    notifyVideoCreations();
  }

  async function compressVideo(blob, filename) {
    if (!(blob instanceof Blob) || !blob.size) throw new Error("原始短片不存在，无法压缩");
    const name = filename || "1moji-AI短片-压缩.mp4";
    let response;
    try {
      response = await fetch(`/api/video/compress?name=${encodeURIComponent(name)}`, {
        method: "POST",
        headers: { "Content-Type": blob.type || "video/mp4" },
        body: blob,
      });
    } catch (error) {
      throw new Error("压缩服务没连上，请用 start.command 启动站点");
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error((data.error && data.error.message) || `压缩失败（HTTP ${response.status}）`);
    }
    const compressed = await response.blob();
    if (!compressed.size) throw new Error("压缩结果为空，请改用原版下载");
    return {
      blob: compressed,
      originalSize: Number(response.headers.get("X-Original-Size")) || blob.size,
      compressedSize: Number(response.headers.get("X-Compressed-Size")) || compressed.size,
    };
  }

  function initCommon() {
    // Sticker images that fail to load should not leave a broken icon.
    $$("img").forEach((img) => {
      img.addEventListener("error", () => {
        img.style.opacity = "0";
      }, { once: true });
    });
    syncCreations();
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
    upsertCreation,
    removeSaved,
    removeCreationGroup,
    clearSaved,
    syncCreations,
    uploadDatabaseObject,
    databaseStatus,
    saveVideoCreation,
    getVideoCreations,
    videoBlob,
    removeVideoCreation,
    clearVideoCreations,
    compressVideo,
    timeAgo,
    formatBytes,
    downloadDataUrl,
    downloadBlob,
    toast,
    copyText,
    initCommon,
    currentUserScope,
    guestSessionId,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCommon);
  } else {
    initCommon();
  }
  window.addEventListener("moji:auth-changed", () => syncCreations());
  window.addEventListener("online", () => syncCreations());
})();
