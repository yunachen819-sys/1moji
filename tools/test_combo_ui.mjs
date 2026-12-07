/* 1moji combo inline UI test. Run against the local site and Chrome CDP on port 9223.
 * All paid generation endpoints are mocked; existing local media is only used for preview.
 */
import { readFile, writeFile } from 'node:fs/promises';

const CDP = 'http://127.0.0.1:9223';
const SITE = 'http://127.0.0.1:8787/studio.html';
const TASK_ID = 'fal-i2v:00000000-0000-4000-8000-000000000001';
const failInitialCandidates = process.env.TEST_MISSING === '1';
const directCandidate = process.env.TEST_DIRECT === '1';
const imageIds = [
  'aaaaaaaa00000000000000000000000001',
  'aaaaaaaa00000000000000000000000002',
  'aaaaaaaa00000000000000000000000003',
  'aaaaaaaa00000000000000000000000004',
  'aaaaaaaa00000000000000000000000005',
];
const imageBody = (await readFile('tools/fixtures/ip-on-white.png')).toString('base64');
const videoBody = (await readFile('assets/video/01.mp4')).toString('base64');

const targets = await fetch(`${CDP}/json`).then((response) => response.json());
const target = targets.find((item) => item.type === 'page');
if (!target) throw new Error('No Chrome page target');
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true });
  ws.addEventListener('error', reject, { once: true });
});

let nextId = 0;
const pending = new Map();
const runtimeErrors = [];
ws.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(JSON.stringify(message.error)));
    else resolve(message.result);
  }
  if (message.method === 'Fetch.requestPaused') {
    const { requestId, request } = message.params;
    const path = new URL(request.url).pathname;
    const isImage = /^\/api\/image\/[a-f0-9]+\/file$/.test(path);
    const isVideo = /^\/api\/video\/tasks\/.+\/file$/.test(path);
    if (isImage || isVideo) {
      send('Fetch.fulfillRequest', {
        requestId,
        responseCode: 200,
        responseHeaders: [
          { name: 'Content-Type', value: isImage ? 'image/png' : 'video/mp4' },
          { name: 'Cache-Control', value: 'no-store' },
          { name: 'Accept-Ranges', value: 'bytes' },
        ],
        body: isImage ? imageBody : videoBody,
      }).catch((error) => runtimeErrors.push(error.message));
    } else {
      send('Fetch.continueRequest', { requestId }).catch((error) => runtimeErrors.push(error.message));
    }
  }
  if (message.method === 'Runtime.exceptionThrown') {
    runtimeErrors.push(message.params.exceptionDetails.text || 'Runtime exception');
  }
});

function send(method, params = {}) {
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  }
  return result.result.value;
}

async function waitFor(expression, timeout = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(`Boolean(${expression})`)) return;
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
  throw new Error(`Timed out: ${expression}`);
}

const mockScript = `
  (() => {
    const nativeFetch = window.fetch.bind(window);
    const imageIds = ${JSON.stringify(imageIds)};
    const taskId = ${JSON.stringify(TASK_ID)};
    let imageIndex = 0;
    let videoIndex = 0;
    let characterAttempts = 0;
    const failInitialCandidates = ${failInitialCandidates};
    window.__imageRequests = [];
    window.__videoRequests = [];
    const json = (payload, status = 200) => new Response(JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
    window.fetch = async (input, init = {}) => {
      const url = typeof input === 'string' ? input : input.url;
      const path = new URL(url, location.href).pathname;
      if (path === '/api/image/config') {
        return json({ ok: true, enabled: true, reason: 'ok', model: 'seedream-image-v5.0-pro', limits: { sizes: ['1K', '1.5K', '2K'], maxPrompt: 600, maxRefs: 3, maxRefBytes: 10485760 } });
      }
      if (path === '/api/video/config') {
        return json({ ok: true, enabled: true, reason: 'ok', provider: 'fal', model: 'minimax/h3-max-turbo/text-to-video', imageModel: 'minimax/h3-max-turbo/image-to-video', limits: { duration: [2, 15], resolutions: ['480P', '768P'], ratios: ['1:1'], maxPrompt: 7000, maxFrameBytes: 10485760 } });
      }
      if (path === '/api/image/generate') {
        const body = JSON.parse(init.body || '{}');
        window.__imageRequests.push(body);
        if (body.purpose === 'ip-character') {
          characterAttempts += 1;
          if (failInitialCandidates && characterAttempts > 1 && characterAttempts <= 3) {
            return json({ ok: false, error: { message: 'offline simulated candidate failure' } }, 502);
          }
        }
        const id = imageIds[Math.min(imageIndex++, imageIds.length - 1)];
        return json({ ok: true, id, model: 'FLUX.2 Pro Edit Offline Mock', size: 'auto', format: body.transparent ? 'png' : 'jpeg', requestId: 'offline-image' });
      }
      if (path === '/api/video/generate') {
        const body = JSON.parse(init.body || '{}');
        window.__videoRequests.push(body);
        const requestTaskId = taskId + '-' + (++videoIndex);
        return json({ ok: true, taskId: requestTaskId, requestId: 'offline-video', provider: 'fal', model: 'minimax/h3-max-turbo/image-to-video', duration: body.duration, resolution: body.resolution });
      }
      if (path.startsWith('/api/video/tasks/') && !path.endsWith('/file')) {
        const requestTaskId = decodeURIComponent(path.slice('/api/video/tasks/'.length));
        return json({ ok: true, task: { id: requestTaskId, status: 'succeeded', model: 'minimax/h3-max-turbo/image-to-video', duration: 2, resolution: '768P' }, requestId: 'offline-video' });
      }
      return nativeFetch(input, init);
    };
  })();
`;

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Fetch.enable', {
    patterns: [
      { urlPattern: '*://127.0.0.1:8787/api/image/*/file*' },
      { urlPattern: '*://127.0.0.1:8787/api/video/tasks/*' },
    ],
  });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: mockScript });
  await send('Page.navigate', { url: SITE });
  await waitFor(`document.querySelectorAll('.topic-tile').length > 0 && document.querySelectorAll('.combo-chip').length > 0`);

  await evaluate(`
    document.querySelector('[data-topic="universal"]').click();
    document.querySelector('[data-style="hand"]').click();
    document.querySelector('[data-personality="soft"]').click();
    document.querySelector('[data-entity="animal"]').click();
    document.querySelector('#generateIpBtn').click();
  `);
  await waitFor(`document.querySelectorAll('[data-ai-candidate]').length === ${failInitialCandidates ? 1 : 3}`, 25000);
  if (failInitialCandidates) {
    const retryText = await evaluate(`document.querySelector('#regenerateIpCandidates').textContent`);
    if (!retryText.includes('补生成缺少的 2 个')) throw new Error(`Missing retry action: ${retryText}`);
    await evaluate(`document.querySelector('#regenerateIpCandidates').click()`);
    await waitFor(`document.querySelectorAll('[data-ai-candidate]').length === 3`, 25000);
  }
  const expectedVariants = directCandidate ? 1 : 3;
  console.log('Candidates ready; testing', directCandidate ? 'direct adoption' : 'adopt all');
  if (directCandidate) {
    await evaluate(`document.querySelector('[data-ai-candidate="0"]').click()`);
  } else {
    await evaluate(`document.querySelector('#selectAllIpCandidates').click()`);
  }
  await waitFor(`!document.querySelector('#ipResult').hidden && document.querySelectorAll('[data-ip-variant]').length === ${expectedVariants} && document.querySelector('#ipAiCandidates').hidden`, 30000);
  await new Promise((resolve) => setTimeout(resolve, 500));
  const multiIpResult = await evaluate(`(() => ({
    direct: ${directCandidate},
    selected: document.querySelectorAll('.ai-ip-candidate.is-selected').length,
    variants: document.querySelectorAll('[data-ip-variant]').length,
    confirmButtonRemoved: !document.querySelector('#confirmIpCandidate'),
    activeBeforeSwitch: document.querySelector('#ipName').textContent,
  }))()`);
  if (multiIpResult.variants !== expectedVariants || !multiIpResult.confirmButtonRemoved) {
    throw new Error(`IP adoption assertion failed: ${JSON.stringify(multiIpResult)}`);
  }
  multiIpResult.transparentCorners = await evaluate(`(async () => {
    const image = new Image();
    image.src = document.querySelector('#ipImage').src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const points = [[0,0],[canvas.width-1,0],[0,canvas.height-1],[canvas.width-1,canvas.height-1]];
    return points.every(([x,y]) => ctx.getImageData(x,y,1,1).data[3] === 0);
  })()`);
  if (!multiIpResult.transparentCorners) throw new Error('Adopted IP still has an opaque background');
  if (!directCandidate) {
    await evaluate(`document.querySelectorAll('[data-ip-variant]')[1].click()`);
    await waitFor(`document.querySelectorAll('[data-ip-variant]')[1].classList.contains('is-active')`);
    multiIpResult.activeAfterSwitch = await evaluate(`document.querySelector('#ipName').textContent`);
    if (multiIpResult.activeAfterSwitch === multiIpResult.activeBeforeSwitch) {
      throw new Error('IP variant switch did not change the active character');
    }
  }

  await evaluate(`document.querySelector('[data-mode="static"]').click()`);
  console.log('IP adopted; testing static transparency and exact caption');
  await evaluate(`
    document.querySelector('[data-combo-kind="emotion"][data-combo-value="开心"]').click();
    document.querySelector('[data-combo-kind="action"][data-combo-value="跳跃"]').click();
    document.querySelector('[data-combo-kind="caption"][data-combo-value="冲冲冲"]').click();
    document.querySelector('#addComboBtn').click();
  `);
  // No generate-button click: adding the combo must start the request automatically.
  await waitFor(`document.querySelector('.combo-item-preview img') && document.querySelector('.combo-item-preview img').complete && document.querySelector('.combo-item-preview img').naturalWidth > 0`, 25000);

  const staticResult = await evaluate(`(() => {
    const request = window.__imageRequests.at(-1);
    const card = document.querySelector('[data-combo-card="0"]');
    return {
      size: request.size,
      transparent: request.transparent,
      references: request.references.length,
      preview: Boolean(card.querySelector('.combo-item-preview img')),
      localComposite: card.querySelector('.combo-item-preview img').src.startsWith('data:image/png'),
      exactCaptionAlt: card.querySelector('.combo-item-preview img').alt.includes('冲冲冲'),
      promptHasCaption: request.prompt.includes('冲冲冲'),
      originalDownload: Boolean(card.querySelector('[data-combo-download]')),
      meta: card.querySelector('.combo-item-result-meta').textContent.trim(),
      oldPanelHidden: document.querySelector('#aiImagePanel').hidden,
      autoRequests: window.__imageRequests.length,
      settingsRemoved: !document.querySelector('.combo-settings, .combo-ai-settings, .combo-direct-note'),
    };
  })()`);
  staticResult.transparentCorners = await evaluate(`(async () => {
    const source = document.querySelector('[data-combo-card="0"] .combo-item-preview img');
    const image = new Image();
    image.src = source.src;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    return [[0,0],[canvas.width-1,0],[0,canvas.height-1],[canvas.width-1,canvas.height-1]]
      .every(([x,y]) => ctx.getImageData(x,y,1,1).data[3] === 0);
  })()`);
  if (staticResult.size !== '2K' || !staticResult.transparent || staticResult.references !== 1 || !staticResult.preview || !staticResult.localComposite || !staticResult.exactCaptionAlt || staticResult.promptHasCaption || !staticResult.transparentCorners || !staticResult.originalDownload || !staticResult.oldPanelHidden || staticResult.autoRequests !== (failInitialCandidates ? 6 : 4) || !staticResult.settingsRemoved) {
    throw new Error(`Static inline generation assertion failed: ${JSON.stringify(staticResult)}`);
  }
  await evaluate(`document.querySelector('[data-combo-card="0"]').scrollIntoView({ block: 'center' })`);
  await new Promise((resolve) => setTimeout(resolve, 300));
  const staticScreenshot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile('docs/preview-static-exact-caption.png', Buffer.from(staticScreenshot.data, 'base64'));

  await evaluate(`
    document.querySelector('[data-mode="dynamic"]').click();
    document.querySelector('[data-combo-kind="emotion"][data-combo-value="难过"]').click();
    document.querySelector('[data-combo-kind="action"][data-combo-value="跳舞"]').click();
    document.querySelector('[data-combo-kind="caption"][data-combo-value="晚安"]').click();
    document.querySelector('#addComboBtn').click();
    document.querySelector('[data-combo-kind="emotion"][data-combo-value="兴奋"]').click();
    document.querySelector('[data-combo-kind="action"][data-combo-value="拥抱"]').click();
    document.querySelector('[data-combo-kind="caption"][data-combo-value="加油"]').click();
    document.querySelector('#addComboBtn').click();
  `);
  // Two dynamic combos are added without clicking generate: the second must auto-queue.
  await waitFor(`document.querySelectorAll('.combo-item-preview video').length === 3`, 45000);

  const dynamicResult = await evaluate(`(() => {
    const request = window.__videoRequests.at(-1);
    const cards = [...document.querySelectorAll('.combo-item-preview video')].map((video) => video.closest('.combo-item'));
    return {
      duration: request.duration,
      resolution: request.resolution,
      autoRequests: window.__videoRequests.length,
      videos: cards.length,
      poster: cards.every((card) => Boolean(card.querySelector('video').getAttribute('poster'))),
      originalDownload: cards.every((card) => Boolean(card.querySelector('[data-combo-download]'))),
      oldPanelHidden: document.querySelector('#aiVideoPanel').hidden,
    };
  })()`);
  if (dynamicResult.duration !== 2 || dynamicResult.resolution !== '768P' || dynamicResult.autoRequests !== 3 || dynamicResult.videos !== 3 || !dynamicResult.poster || !dynamicResult.originalDownload || !dynamicResult.oldPanelHidden) {
    throw new Error(`Dynamic auto-queue assertion failed: ${JSON.stringify(dynamicResult)}`);
  }

  await evaluate(`document.querySelector('[data-combo-card="0"]').scrollIntoView({ block: 'center' })`);
  await new Promise((resolve) => setTimeout(resolve, 500));
  const screenshot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile('docs/preview-combo-inline.png', Buffer.from(screenshot.data, 'base64'));

  console.log(JSON.stringify({ multiIpResult, staticResult, dynamicResult, runtimeErrors, screenshot: 'docs/preview-combo-inline.png' }, null, 2));
  if (runtimeErrors.length) throw new Error(`Browser runtime errors: ${runtimeErrors.join('; ')}`);
} finally {
  ws.close();
}
