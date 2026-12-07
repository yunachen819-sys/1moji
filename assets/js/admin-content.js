/* 1moji · 公开作品 / IP 内容管理 */
(function () {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const container = $("#contentWorks");
  if (!container || !window.MojiAdmin) return;

  const { api, notify, showError, clearError, loadOverview } = window.MojiAdmin;
  const state = {
    works: [],
    expandedId: "maodan",
    busy: false,
    coverWorkId: null,
    stickerImageData: "",
    stickerSaving: false,
    stickerReading: false,
    stickerReadSequence: 0,
    pendingConfirm: null,
    confirmSaving: false,
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[character]));
  }

  function formatDate(timestamp) {
    if (!timestamp) return "—";
    return new Date(timestamp * 1000).toLocaleString("zh-CN", {
      month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
    });
  }

  function setBusy(busy) {
    state.busy = busy;
    $("#contentBusy").hidden = !busy;
    $("#refreshContent").disabled = busy;
    container.setAttribute("aria-busy", String(busy));
  }

  function stickerCard(work, sticker, index) {
    const last = work.stickers.length - 1;
    return `<article class="admin-sticker-card" data-sticker-key="${escapeHtml(sticker.id)}">
      <div class="admin-sticker-card-image"><img src="${escapeHtml(sticker.src)}" alt="${escapeHtml(sticker.label)}" loading="lazy">
        <div class="admin-sticker-order"><button type="button" data-content-action="sticker-order" data-work-id="${work.id}" data-sticker-key="${escapeHtml(sticker.id)}" data-direction="-1" aria-label="前移 ${escapeHtml(sticker.label)}" ${index === 0 ? "disabled" : ""}>←</button><button type="button" data-content-action="sticker-order" data-work-id="${work.id}" data-sticker-key="${escapeHtml(sticker.id)}" data-direction="1" aria-label="后移 ${escapeHtml(sticker.label)}" ${index === last ? "disabled" : ""}>→</button></div>
      </div>
      <div class="admin-sticker-card-copy"><b>${escapeHtml(sticker.label)}</b><small>${escapeHtml(sticker.moods.join(" · "))}</small></div>
      <div class="admin-sticker-card-actions"><button type="button" data-content-action="edit-sticker" data-work-id="${work.id}" data-sticker-key="${escapeHtml(sticker.id)}">编辑</button><button type="button" data-content-action="delete-sticker" data-work-id="${work.id}" data-sticker-key="${escapeHtml(sticker.id)}">删除</button></div>
    </article>`;
  }

  function workCard(work, index) {
    const expanded = state.expandedId === work.id;
    const published = work.status === "published";
    return `<article class="admin-ip-editor" data-work-id="${escapeHtml(work.id)}">
      <header class="admin-ip-summary">
        <img class="admin-ip-summary-cover" src="${escapeHtml(work.cover)}" alt="${escapeHtml(work.name)}封面">
        <div class="admin-ip-summary-copy"><h3>${escapeHtml(work.name)}</h3><p>${escapeHtml(work.title)} · ${escapeHtml(work.latin)}</p><div class="admin-ip-summary-meta"><span class="admin-ip-status admin-ip-status--${work.status}">${published ? "已上架" : "已下架"}</span><span class="admin-ip-count">${work.count} 枚表情</span><span class="admin-ip-count">更新于 ${escapeHtml(formatDate(work.updatedAt))}</span></div></div>
        <div class="admin-ip-summary-actions">
          <div class="admin-ip-order"><button type="button" data-content-action="work-order" data-work-id="${work.id}" data-direction="-1" aria-label="上移作品" ${index === 0 ? "disabled" : ""}>↑</button><button type="button" data-content-action="work-order" data-work-id="${work.id}" data-direction="1" aria-label="下移作品" ${index === state.works.length - 1 ? "disabled" : ""}>↓</button></div>
          <button class="admin-ip-toggle ${published ? "admin-ip-toggle--unpublish" : ""}" type="button" data-content-action="toggle-status" data-work-id="${work.id}">${published ? "下架" : "上架"}</button>
          <button class="admin-ip-expand" type="button" data-content-action="expand" data-work-id="${work.id}" aria-expanded="${expanded}">${expanded ? "收起" : "编辑"}</button>
        </div>
      </header>
      <div class="admin-ip-body" ${expanded ? "" : "hidden"}>
        <div class="admin-ip-edit-grid">
          <div class="admin-cover-editor"><img src="${escapeHtml(work.cover)}" alt="${escapeHtml(work.name)}封面预览"><p>首页作品卡与详情封面。上传新图片后，旧的无引用上传图片会自动清理。</p><button class="admin-upload-button" type="button" data-content-action="cover" data-work-id="${work.id}">更换封面</button></div>
          <form class="admin-work-form-fields" data-work-form="${work.id}">
            <label class="admin-content-field"><span>作品名称</span><input name="name" type="text" maxlength="30" value="${escapeHtml(work.name)}" required></label>
            <label class="admin-content-field"><span>副标题</span><input name="subtitle" type="text" maxlength="40" value="${escapeHtml(work.subtitle)}" required></label>
            <label class="admin-content-field admin-content-field--wide"><span>一句话介绍</span><input name="tagline" type="text" maxlength="120" value="${escapeHtml(work.tagline)}" required></label>
            <label class="admin-content-field admin-content-field--wide"><span>作品介绍</span><textarea name="description" maxlength="500" required>${escapeHtml(work.description)}</textarea></label>
            <div class="admin-work-form-actions"><small>名称最长 30 字，介绍最长 500 字</small><button class="btn btn--ink" type="submit">保存作品信息</button></div>
          </form>
        </div>
        <section class="admin-sticker-editor"><header class="admin-sticker-editor-head"><div><h4>表情素材 · ${work.count} 枚</h4><p>可替换图片、修改文案与心情、调整顺序；每套至少保留一枚。</p></div><span class="admin-soft-badge">最多 24 枚</span></header>
          <div class="admin-sticker-grid">${work.stickers.map((sticker, stickerIndex) => stickerCard(work, sticker, stickerIndex)).join("")}<button class="admin-sticker-add" type="button" data-content-action="add-sticker" data-work-id="${work.id}"><span aria-hidden="true">＋</span><b>新增表情</b><small>上传一张新素材</small></button></div>
        </section>
      </div>
    </article>`;
  }

  function render() {
    const published = state.works.filter((work) => work.status === "published");
    const stickerCount = published.reduce((sum, work) => sum + work.count, 0);
    $("#contentSummary").textContent = `${published.length} 套上架 · ${stickerCount} 枚`;
    if (!state.works.some((work) => work.id === state.expandedId) && state.works[0]) state.expandedId = state.works[0].id;
    container.innerHTML = state.works.map(workCard).join("");
  }

  async function request(path, body, successMessage) {
    if (state.busy) return false;
    setBusy(true);
    try {
      const data = await api(path, { method: "POST", body });
      if (Array.isArray(data.works)) {
        state.works = data.works;
        render();
      }
      if (data.warning) showError(data.warning);
      else {
        clearError();
        notify(successMessage || "作品内容已保存");
        loadOverview();
      }
      return true;
    } catch (error) {
      if (error.handled) {
        closeConfirm(true);
        closeSticker(true);
      } else showError(error.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function loadContent() {
    if (state.busy) return;
    setBusy(true);
    try {
      const data = await api("/api/admin/content");
      state.works = data.works || [];
      render();
      clearError();
    } catch (error) {
      if (error.handled) {
        closeConfirm(true);
        closeSticker(true);
      } else {
        showError(error.message);
        container.innerHTML = `<div class="admin-content-error">${escapeHtml(error.message)}</div>`;
      }
    } finally {
      setBusy(false);
    }
  }

  function moveWork(workId, direction) {
    const index = state.works.findIndex((work) => work.id === workId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= state.works.length) return;
    const order = state.works.map((work) => work.id);
    [order[index], order[target]] = [order[target], order[index]];
    request("/api/admin/content/work/order", { order }, "作品顺序已更新");
  }

  function moveSticker(workId, key, direction) {
    const work = state.works.find((item) => item.id === workId);
    if (!work) return;
    const index = work.stickers.findIndex((sticker) => sticker.id === key);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= work.stickers.length) return;
    const order = work.stickers.map((sticker) => sticker.id);
    [order[index], order[target]] = [order[target], order[index]];
    request("/api/admin/content/sticker/order", { workId, order }, "表情顺序已更新");
  }

  function openConfirm(config) {
    state.pendingConfirm = config;
    state.confirmSaving = false;
    $("#contentConfirmTitle").textContent = config.title;
    $("#contentConfirmDescription").textContent = config.description;
    $("#confirmContentAction").textContent = config.confirmLabel || "确认操作";
    $("#confirmContentAction").disabled = false;
    $("#cancelContentConfirm").disabled = false;
    $("#closeContentConfirm").disabled = false;
    $("#contentConfirmDialog").showModal();
  }

  function closeConfirm(force = false) {
    if (state.confirmSaving && !force) return;
    const dialog = $("#contentConfirmDialog");
    if (dialog.open) dialog.close();
    state.pendingConfirm = null;
    state.confirmSaving = false;
  }

  function setConfirmSaving(saving) {
    state.confirmSaving = saving;
    $("#confirmContentAction").disabled = saving;
    $("#cancelContentConfirm").disabled = saving;
    $("#closeContentConfirm").disabled = saving;
  }

  function readImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
        reject(new Error("请选择 PNG、JPEG 或 WebP 图片"));
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        reject(new Error("图片不能超过 5MB"));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("图片读取失败，请重新选择"));
      reader.readAsDataURL(file);
    });
  }

  function setStickerSaving(saving) {
    state.stickerSaving = saving;
    $("#saveSticker").disabled = saving || state.stickerReading;
    $("#cancelSticker").disabled = saving;
    $("#closeStickerDialog").disabled = saving;
  }

  function setStickerReading(reading) {
    state.stickerReading = reading;
    $("#saveSticker").disabled = reading || state.stickerSaving;
  }

  function closeSticker(force = false) {
    if (state.stickerSaving && !force) return;
    const dialog = $("#stickerDialog");
    if (dialog.open) dialog.close();
    state.stickerReadSequence += 1;
    state.stickerImageData = "";
    setStickerReading(false);
    setStickerSaving(false);
  }

  function openSticker(work, sticker = null) {
    const form = $("#stickerForm");
    form.reset();
    state.stickerReadSequence += 1;
    state.stickerImageData = "";
    setStickerReading(false);
    setStickerSaving(false);
    $("#stickerWorkId").value = work.id;
    $("#stickerKey").value = sticker ? sticker.id : "";
    $("#stickerDialogTitle").textContent = sticker ? "编辑表情素材" : `为${work.name}新增表情`;
    $("#stickerLabel").value = sticker ? sticker.label : "";
    $$('input[name="stickerMood"]').forEach((input) => {
      input.checked = Boolean(sticker && sticker.moods.includes(input.value));
    });
    $("#stickerPreview").hidden = !sticker;
    $("#stickerPreviewPlaceholder").hidden = Boolean(sticker);
    if (sticker) $("#stickerPreview").src = sticker.src;
    else $("#stickerPreview").removeAttribute("src");
    $("#stickerFileName").textContent = sticker ? "不选择图片则保留原图；选择后将替换当前素材。" : "新增表情必须选择一张 PNG、JPEG 或 WebP 图片。";
    $("#stickerFormError").hidden = true;
    $("#saveSticker").textContent = sticker ? "保存修改" : "新增表情";
    $("#stickerDialog").showModal();
  }

  async function saveSticker(event) {
    event.preventDefault();
    if (state.stickerSaving || state.busy) return;
    const workId = $("#stickerWorkId").value;
    const key = $("#stickerKey").value;
    const label = $("#stickerLabel").value.trim();
    const moods = $$('input[name="stickerMood"]:checked').map((input) => input.value);
    const error = $("#stickerFormError");
    error.hidden = true;
    if (state.stickerReading) {
      error.textContent = "图片仍在读取，请稍等片刻再保存";
      error.hidden = false;
      return;
    }
    if (!label || !moods.length || moods.length > 3 || (!key && !state.stickerImageData)) {
      error.textContent = !label ? "请填写表情文案" : (!moods.length || moods.length > 3 ? "请选择 1–3 个心情标签" : "新增表情需要先选择图片");
      error.hidden = false;
      return;
    }
    setStickerSaving(true);
    const original = $("#saveSticker").textContent;
    $("#saveSticker").textContent = "正在保存…";
    const body = { workId, label, moods };
    if (state.stickerImageData) body.image = { dataUrl: state.stickerImageData };
    let path = "/api/admin/content/sticker";
    if (key) {
      path += "/update";
      body.stickerKey = key;
    }
    try {
      const data = await api(path, { method: "POST", body });
      if (Array.isArray(data.works)) {
        state.works = data.works;
        render();
      }
      closeSticker(true);
      if (data.warning) showError(data.warning);
      else {
        clearError();
        notify(key ? "表情素材已更新" : "新表情已添加");
        loadOverview();
      }
    } catch (requestError) {
      if (requestError.handled) closeSticker(true);
      else {
        error.textContent = requestError.message;
        error.hidden = false;
      }
    } finally {
      setStickerSaving(false);
      $("#saveSticker").textContent = original;
    }
  }

  container.addEventListener("click", (event) => {
    const button = event.target.closest("[data-content-action]");
    if (!button || state.busy) return;
    const action = button.dataset.contentAction;
    const workId = button.dataset.workId;
    const work = state.works.find((item) => item.id === workId);
    if (action === "expand") {
      state.expandedId = state.expandedId === workId ? "" : workId;
      render();
      return;
    }
    if (!work) return;
    if (action === "work-order") moveWork(workId, Number(button.dataset.direction));
    else if (action === "cover") {
      state.coverWorkId = workId;
      $("#coverFileInput").value = "";
      $("#coverFileInput").click();
    } else if (action === "toggle-status") {
      const next = work.status === "published" ? "unpublished" : "published";
      openConfirm({
        path: "/api/admin/content/work/status", body: { workId, status: next },
        title: next === "published" ? "上架这套作品？" : "下架这套作品？",
        description: next === "published" ? `${work.name} 将重新出现在首页作品集和放映室中。` : `${work.name} 将从首页公开展示中隐藏，但后台内容和素材会保留，之后可以重新上架。`,
        confirmLabel: next === "published" ? "确认上架" : "确认下架",
        message: next === "published" ? "作品已上架" : "作品已下架",
      });
    } else if (action === "sticker-order") moveSticker(workId, button.dataset.stickerKey, Number(button.dataset.direction));
    else if (action === "add-sticker") openSticker(work);
    else if (action === "edit-sticker") openSticker(work, work.stickers.find((sticker) => sticker.id === button.dataset.stickerKey));
    else if (action === "delete-sticker") {
      const sticker = work.stickers.find((item) => item.id === button.dataset.stickerKey);
      if (!sticker) return;
      openConfirm({
        path: "/api/admin/content/sticker/delete", body: { workId, stickerKey: sticker.id },
        title: "删除这枚表情？", description: `将删除“${sticker.label}”及其素材引用。此操作会记录到日志；每套作品至少保留一枚表情。`,
        confirmLabel: "确认删除", message: "表情素材已删除",
      });
    }
  });

  container.addEventListener("submit", (event) => {
    const form = event.target.closest("[data-work-form]");
    if (!form) return;
    event.preventDefault();
    const workId = form.dataset.workForm;
    request("/api/admin/content/work", {
      workId,
      name: form.elements.name.value.trim(),
      subtitle: form.elements.subtitle.value.trim(),
      tagline: form.elements.tagline.value.trim(),
      description: form.elements.description.value.trim(),
    }, "作品信息已保存");
  });

  $("#coverFileInput").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    const workId = state.coverWorkId;
    if (!file || !workId) return;
    try {
      const dataUrl = await readImage(file);
      await request("/api/admin/content/work/cover", { workId, image: { dataUrl } }, "作品封面已更新");
    } catch (error) {
      showError(error.message);
    } finally {
      event.target.value = "";
      state.coverWorkId = null;
    }
  });

  $("#stickerImageInput").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const sequence = ++state.stickerReadSequence;
    state.stickerImageData = "";
    setStickerReading(true);
    $("#stickerFileName").textContent = "正在读取图片…";
    try {
      const dataUrl = await readImage(file);
      if (sequence !== state.stickerReadSequence) return;
      state.stickerImageData = dataUrl;
      $("#stickerPreview").src = dataUrl;
      $("#stickerPreview").hidden = false;
      $("#stickerPreviewPlaceholder").hidden = true;
      $("#stickerFileName").textContent = `${file.name} · ${(file.size / 1024).toFixed(0)} KB`;
      $("#stickerFormError").hidden = true;
    } catch (error) {
      if (sequence !== state.stickerReadSequence) return;
      state.stickerImageData = "";
      $("#stickerFormError").textContent = error.message;
      $("#stickerFormError").hidden = false;
    } finally {
      if (sequence === state.stickerReadSequence) setStickerReading(false);
    }
  });

  $("#stickerForm").addEventListener("submit", saveSticker);
  $("#cancelSticker").addEventListener("click", () => closeSticker());
  $("#closeStickerDialog").addEventListener("click", () => closeSticker());
  $("#stickerDialog").addEventListener("cancel", (event) => {
    if (state.stickerSaving) event.preventDefault();
  });
  $("#stickerDialog").addEventListener("click", (event) => {
    if (event.target === $("#stickerDialog")) closeSticker();
  });

  $("#confirmContentAction").addEventListener("click", async () => {
    const pending = state.pendingConfirm;
    if (!pending || state.confirmSaving) return;
    setConfirmSaving(true);
    const ok = await request(pending.path, pending.body, pending.message);
    if (ok) closeConfirm(true);
    else setConfirmSaving(false);
  });
  $("#cancelContentConfirm").addEventListener("click", () => closeConfirm());
  $("#closeContentConfirm").addEventListener("click", () => closeConfirm());
  $("#contentConfirmDialog").addEventListener("cancel", (event) => {
    if (state.confirmSaving) event.preventDefault();
  });
  $("#contentConfirmDialog").addEventListener("click", (event) => {
    if (event.target === $("#contentConfirmDialog")) closeConfirm();
  });
  $("#refreshContent").addEventListener("click", loadContent);

  loadContent();
})();
