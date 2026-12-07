/* 无浏览器依赖的前端回归测试：跳过 init，直接执行 studio.js 内部纯逻辑。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const filename = path.join(__dirname, '..', 'assets', 'js', 'studio.js');
let source = fs.readFileSync(filename, 'utf8');
const exposure = `
  window.__studioTest = {
    state, ipAiState, AI_IP_VARIANTS, isBusy, buildAiIpPrompt,
    descriptionSelectionKey, discardStaleAiDescription, confirmAiIpCandidate,
    requestAiIpImage, fetchImageDataUrl,
  };
})();`;
source = source.replace('  init();\n})();', exposure);
assert.notEqual(source.includes('window.__studioTest'), false, '测试入口注入失败');

const elements = new Map();
function element(selector) {
  if (!elements.has(selector)) {
    elements.set(selector, {
      value: '', textContent: '', disabled: false, readOnly: false, hidden: false,
      style: { setProperty() {} },
      classList: { add() {}, remove() {}, toggle() {} },
    });
  }
  return elements.get(selector);
}

const sandbox = {
  console,
  window: {
    MOJI: { characters: {} },
    Moji: {
      $: element,
      $$: () => [],
      escapeHtml: (value) => String(value),
      toast() {}, formatBytes() {}, downloadBlob() {},
    },
  },
};
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename });
const api = sandbox.window.__studioTest;
const { state, ipAiState } = api;

function resetSelection() {
  state.theme = 'work';
  state.customTheme = '';
  state.styles = new Set(['hand']);
  state.customStyles = [];
  state.personalities = new Set(['fierce']);
  state.entity = 'animal';
  state.customDesc = '';
  state.descAuto = false;
  state.descAiKey = '';
  state.ipReference = null;
  state.ip = null;
  state.generatingDescription = false;
  state.generatingIp = false;
  state.generatingPack = false;
  ipAiState.busy = false;
}

resetSelection();
assert.equal(api.isBusy(), false);
ipAiState.busy = true;
assert.equal(api.isBusy(), true, '候选采用期间必须锁定相关操作');
ipAiState.busy = false;

assert.equal(api.AI_IP_VARIANTS.some((text) => /呆萌|正面站立/.test(text)), false,
  '候选方案不能覆盖当前性格或随机动作');
state.customDesc = '一只眉峰轻挑的小石头，叉腰压着帽檐';
const manualPrompt = api.buildAiIpPrompt(api.AI_IP_VARIANTS[0], '');
assert.match(manualPrompt, /主题：工作职场/);
assert.match(manualPrompt, /视觉风格：手绘/);
assert.match(manualPrompt, /性格气质：奶凶/);
assert.match(manualPrompt, /粗轮廓，平涂/);
assert.match(manualPrompt, /纯白背景/);
assert.doesNotMatch(manualPrompt, /表情呆萌|正面站立/);

// 新鲜 AI 描述已经包含参数，不重复拼接；修改性格后必须作废，不能新旧混用。
state.customDesc = '全新原创动物角色，贴合工作职场主题，手绘风格，奶凶性格；一只小石头叉腰；卡通贴纸表情包，粗轮廓，平涂，纯白背景。';
state.descAiKey = api.descriptionSelectionKey();
const currentAiPrompt = api.buildAiIpPrompt(api.AI_IP_VARIANTS[0], '');
assert.doesNotMatch(currentAiPrompt, /视觉风格：|性格气质：/);
state.personalities = new Set(['cold']);
api.discardStaleAiDescription();
assert.equal(state.customDesc, '', '选项变化后必须清除含旧参数的 AI 描述');
assert.equal(state.descAiKey, '');

// 完整长描述不应再从末尾静默截断；超出预算时应在发送请求前明确报错。
resetSelection();
state.customDesc = '长'.repeat(260);
state.ipReference = { dataUrl: 'data:image/png;base64,test' };
assert.throws(
  () => api.buildAiIpPrompt(api.AI_IP_VARIANTS[0], '改'.repeat(180)),
  /未发送生图请求/,
);

// 随机请求尚未返回时，旧候选也不能进入采用流程。
resetSelection();
state.generatingDescription = true;
ipAiState.selected = 0;
ipAiState.candidates = [{ url: 'old-candidate' }];
const adoption = api.confirmAiIpCandidate();
assert.equal(ipAiState.busy, false, '随机描述期间必须阻止采用旧候选');
adoption.then(async () => {
  // 临时图片只允许第一次读取：候选必须在生成阶段转为 data URL，采用时不能再请求原地址。
  const expectedDataUrl = 'data:image/png;base64,b2ZmbGluZS1pcA==';
  let remoteReads = 0;
  sandbox.FileReader = class {
    readAsDataURL(blob) {
      this.result = blob.dataUrl;
      this.onload();
    }
  };
  sandbox.fetch = async (url) => {
    if (url === '/api/image/generate') {
      return {
        ok: true,
        json: async () => ({ ok: true, id: 'abcdef12', format: 'png', size: '1K' }),
      };
    }
    if (url === '/api/image/abcdef12/file') {
      remoteReads += 1;
      if (remoteReads > 1) return { ok: false, status: 404 };
      return { ok: true, blob: async () => ({ dataUrl: expectedDataUrl }) };
    }
    if (url === expectedDataUrl) {
      return { ok: true, blob: async () => ({ dataUrl: expectedDataUrl }) };
    }
    throw new Error(`未预期的请求：${url}`);
  };
  const candidate = await api.requestAiIpImage('测试原创角色', []);
  assert.equal(candidate.url, expectedDataUrl, '候选必须使用已保存的 data URL');
  assert.equal(candidate.sourceUrl, '/api/image/abcdef12/file');
  assert.equal(remoteReads, 1, '生成阶段只读取一次临时图片');
  assert.equal(await api.fetchImageDataUrl(candidate.url), expectedDataUrl, '采用阶段应读取本地图片');
  assert.equal(remoteReads, 1, '采用阶段不能再次读取已过期的远程图片');
  console.log('studio random-description frontend tests: OK');
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
