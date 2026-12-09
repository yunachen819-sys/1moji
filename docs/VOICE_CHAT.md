# 豆包 Seeduplex 语音对话配置指南

首页的「开始生成」和底部独立「语音对话」按钮都会进入 `chat.html`。你可以选择小毛蛋、马咩猪或土豆地雷，用语音或手动输入文字描述理想的 IP。模型通过 Function Calling 整理主题、风格、性格和形象描述，先复述并询问是否生成；只有你随后明确说「可以」「好的」「生成吧」等确认词，才会在当前对话页生成 **1 个 IP 主形象**，不会同时生成表情包。对结果不满意时继续说话，新的确认设定会重新生成。表示满意后，助手会再次询问是否最终采用；你第二次明确确认后，才带着这张 IP 主形象进入 `studio.html`，在那里选择静态 / 动态并生成整套表情。修改意见会使上一次确认失效。

> 当前先支持站内三套原创 IP 作为聊天形象。「换成自己生成的 IP」已在界面中预留，属于后续功能。

## 1. 需要购买什么

需要的是**火山引擎「豆包语音」的实时语音模型 3.0（Seeduplex）**，不是火山方舟的普通文本模型，也不是项目里已有的腾讯云 TokenHub Key。

第一次测试建议：

1. 登录并完成火山引擎要求的账号认证。
2. 打开[豆包语音控制台](https://console.volcengine.com/speech/new)，找到端到端实时语音 / 实时语音模型 3.0（Seeduplex），按控制台提示开通。
3. 先选**按调用后付费**，不用一开始购买大额资源包。若控制台提供免费额度，可先用来联调。
4. 在[API Key 管理](https://console.volcengine.com/speech/new/setting/apikeys)创建 Key，并确认它与已开通服务的项目一致。

如果控制台暂时没有 Seeduplex 开通入口，以账号实际权限为准，按页面提示申请体验或联系火山引擎支持；不要改用普通方舟文本模型 Key 代替，它们的接口不同。

官方资料：

- [Seeduplex API 协议](https://docs.volcengine.com/docs/doubao-voice/end-to-end-real-time-voice-full-duplex-version?lang=zh)
- [接入必读](https://docs.volcengine.com/docs/doubao-voice/access-must-read?lang=zh)
- [模型价格](https://docs.volcengine.com/docs/doubao-voice/billing-instructions?lang=zh)

### 费用怎么估

截至 2026-12-04，官方价格页列出的「豆包实时语音大模型」后付费单价为：

| 计费项 | 单价 |
| --- | ---: |
| 输入文本 | 10 元 / 百万 token |
| 输入音频 | 80 元 / 百万 token |
| 输出文本 | 80 元 / 百万 token |
| 输出音频 | 300 元 / 百万 token |

官方估算输入音频约 6.25 token/秒、输出音频约 25 token/秒。因此，不计文本和缓存差异时：

- 持续上行收音约 **0.03 元/分钟**；
- 模型持续播报约 **0.45 元/分钟**；
- 实际费用还受上下文、文本、缓存命中和真实 token 用量影响，以控制台账单为准。

不用对话时请离开对话页或关闭服务，后端会结束会话。麦克风静音主要用于保护隐私，实时会话仍保持连接；不需要测试时也不要反复重连。价格可能调整，购买前以[官方价格页](https://docs.volcengine.com/docs/doubao-voice/billing-instructions?lang=zh)和控制台为准。

**语音费和 IP 生图费是两笔费用。** 自动进入生成页后，如果已经配置 TokenHub 生图，会按现有逻辑一次请求 3 个候选形象；采用候选图时还可能请求透明背景处理。未配置生图时会使用站内本地演示形象。页面已经移除刷新后的自动生成标记，避免刷新重复提交生图。

## 2. 配置本机 Key

在项目根目录打开 `.env`，加入下面几项。没有这个文件时，从 `.env.example` 复制一份。

```bash
DOUBAO_API_KEY=在这里粘贴你的豆包语音Key
DOUBAO_VOICE_MODEL=1.2.6.1
DOUBAO_VOICE_ID=zh_female_vv_uranus_bigtts
DOUBAO_VOICE_WS_URL=wss://openspeech.bytedance.com/api/v3/duplex/realtime/dialogue
```

注意：

- `DOUBAO_API_KEY` 与 `TOKENHUB_API_KEY` **不能混用**。
- 等号两侧不要加空格，Key 不要带中文引号。
- 不要把 Key 写进 `chat.js`、HTML、截图或 Git 提交；`.env` 已被 `.gitignore` 忽略。
- 浏览器只访问同源 `/api/voice/*`，由 `server.py` 在服务端带上 Key 连接豆包。
- 修改 `.env` 后必须重启服务，正在运行的进程不会自动重读。

## 3. 启动和试用

1. 先停止旧的 1moji 服务。
2. 双击 `start.command`，或在项目目录运行：

   ```bash
   python3 server.py
   ```

3. 打开 <http://127.0.0.1:8787/index.html>。
4. 点「开始生成」，首次使用时允许浏览器访问麦克风。
5. 可以这样说：

   > 我想要一只圆滚滚的橘猫，奶油黄和粉色，手绘 Q 版，有点懒又很治愈，主要用于打工人日常。就这样，生成吧。

6. 不想说话时，可在底部输入框手动输入：Enter 发送、Shift+Enter 换行。文字和语音共用当前会话，点击示例只会填入输入框，修改后再发送。仅使用文字时不会主动打开麦克风；点麦克风可随时切回语音。
7. 模型调用生成工具后会出现 4 秒交接提示。点「立即生成」可直接过去，点「再聊两句」可取消这次跳转。
8. 在生成页确认主题、风格、性格和描述；AI 生图不可用时会回退到本地演示形象。

### 浏览器要求

- 推荐最新版 Chrome 或 Edge；Safari 需支持 Web Audio、EventSource 和 PCM 播放。
- 本机请用 `127.0.0.1` 或 `localhost`。
- 浏览器通常只允许 **HTTPS 或 localhost** 使用麦克风。普通 `http://局域网IP:8787` 无法收音；局域网语音请双击 `start-lan-https.command`，按终端提示在每台设备上信任私有根证书，再打开 HTTPS `语音对话` 地址。
- 如果 macOS 没有弹出权限提示，到「系统设置 → 隐私与安全性 → 麦克风」允许当前浏览器，然后重新连接。

## 4. 对话到生成的数据流

```text
首页「开始生成」
  → chat.html 选择现有 IP
  → 浏览器采集单声道 PCM / 16kHz / int16
  → 每 20ms 发送 640 字节到本机后端
  → 后端通过 WSS 转发给 Seeduplex
  → SSE 返回识别文本、回答文本和 24kHz PCM 音频
  → 模型调用 generate_ip
  → 后端校验并生成 studio.html 参数
  → 4 秒交接提示
  → 生成页预填并自动生成 IP
```

工具返回的参数包括：

| 参数 | 用途 |
| --- | --- |
| `theme` / `customTheme` | 主题或自定义主题 |
| `styles` / `customStyles` | 标准风格 ID / 自定义风格，最多 5 个 |
| `personalities` | 性格 ID，最多 5 个 |
| `entity` | 人物、动物、植物、食物、物品 |
| `description` | 具体 IP 外观描述，最多 120 字 |

## 5. 本地语音接口

| 接口 | 作用 |
| --- | --- |
| `GET /api/voice/config` | 查询是否已配置，不返回 Key |
| `POST /api/voice/session` | 用 `character` 创建指定 IP 人设的会话 |
| `GET /api/voice/events?session_id=...` | SSE 获取文本、音频、错误和生成跳转事件 |
| `POST /api/voice/audio` | 发送 base64 PCM 音频包 |
| `POST /api/voice/audio_commit` | 用户说完了，强制提交当前音频 |
| `POST /api/voice/mute` / `unmute` | 显式关闭或恢复麦克风，避免服务端持续等待输入 |
| `POST /api/voice/text` | 通过文本模型进行一轮问答，复用相同人设、生成工具和确认状态机 |
| `POST /api/voice/ip_ready` | 对话页显示完主形象后标记预览就绪，之后才允许最终确认 |
| `POST /api/voice/cancel` | 取消当前回复 |
| `POST /api/voice/close` | 关闭会话 |

`--no-ai-api` 会同时关闭语音、生图和视频接口。公网临时预览仍保持关闭，避免任何拿到链接的人消耗你的 API 额度。

## 6. 常见问题

### 页面提示「等待配置语音 API」

检查 `.env` 里的变量名是不是 `DOUBAO_API_KEY`，保存后是否重启了 `server.py`。终端启动日志也应显示语音服务已启用。

### 提示鉴权失败、401、403

检查 Key 是否属于豆包语音控制台、对应项目是否已开通 Seeduplex、账号是否欠费。不要把火山方舟或 TokenHub 的 Key 填进来。

### 一直连接但没有回答

- 用有线耳机或降噪较好的麦克风，避免环境太吵。
- 确认说话音量正常，网络可以访问 `openspeech.bytedance.com`。
- 说完后点一次「我说完了」，会发送 `input_audio_buffer.commit`。
- 查看终端错误信息和上游返回的 logid；联系官方支持时提供 logid。

### 手机能打开网站，但不能语音

普通局域网 HTTP 地址不是浏览器认可的安全上下文。请在本机 `127.0.0.1` 测试，或为正式部署配置 HTTPS。

### 对话成功了，但没有自动生成真实图片

语音只负责整理设定和触发页面流程。真实 IP 图片仍使用项目已有的 TokenHub 生图配置；请另外配置 `TOKENHUB_IMAGE_API_KEY`。没有生图 Key 时会使用本地演示形象，不会假装生成成功。
