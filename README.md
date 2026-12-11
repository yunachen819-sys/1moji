# 1moji · 表情包制造所

一个用手账纸、贴纸和黑色马克笔做出来的原创表情包网站。

![首页](docs/preview-home.jpg)
![我的创作](docs/preview-creations.jpg)
![生成内容 - 主题与风格](docs/preview-studio.jpg)
![生成 IP 形象](docs/preview-ip.jpg)
![配置表情包](docs/preview-pack.jpg)
![工具箱](docs/preview-toolbox.jpg)
![压缩素材](docs/preview-compress.jpg)
![动态 MP4 转 GIF](docs/preview-compress-mp4.jpg)

网站导航包含**四个原有页面 + 一个独立语音对话入口**：

1. **首页** → `index.html`：公开展示的作品集，顶部三张角色卡轮换放映室（每张 8 段视频）+ 下方三套作品。
2. **表情包生成** → `studio.html`：一条长页面完成「主题 → 风格 → 性格 → IP 形象 → 静态 / 动态 → 配置表情包」。
3. **工具箱** → `toolbox.html`：6 项表情包上架规格速查 + 单项压缩；点任意卡片进入 `compress.html`。
4. **我的创作** → `creations.html`：只收你自己生成保存的表情包和浏览历史，和公开展示的作品分开。
5. **语音对话** → `chat.html`：独立入口位于导航最末端；首页「开始生成」也保留进入同一语音灵感室。

首页只负责公开展示，不再混入「浏览历史 / 生成保存」；保存过的整套表情会进入「我的创作」。

首页主按钮「开始生成」会先进入 `chat.html` 语音灵感室：和现有 IP 描述想要的形象，模型整理并确认设定后，只在当前对话页生成 1 个 IP 主形象；不满意可以继续说并按新设定重新生成。满意并再次确认后，会带着这张主形象进入完整表情包生成页，在那里生成整套表情。语音模型使用豆包 Seeduplex，首次配置请看 **[豆包语音配置指南](docs/VOICE_CHAT.md)**。

## 如何打开

**推荐：双击 `start.command`。**

它会在本机启动一个静态服务器，并自动打开 <http://127.0.0.1:8787/index.html>。关闭终端窗口或按 `Ctrl+C` 即可停止。

> 不要直接双击 `index.html`。浏览器对本地 `file://` 页面的限制会让 Canvas 导出 PNG 失败。如果已经用别的方式起了服务器，直接访问对应地址也可以。

其他系统的启动方式：

```bash
cd 1moji-site
python3 server.py --port 8787 --bind 127.0.0.1
# 然后打开 http://127.0.0.1:8787/index.html
```

如果只用 `python3 -m http.server 8787` 启动静态站，作品展示、本地图片处理和游客模式仍可使用，但登录、注册、语音、AI 生图和 AI 短片接口都不可用。

## 登录、注册与游客模式

![登录页](docs/preview-auth-desktop.png)
![手机登录页](docs/preview-auth-mobile.png)

打开 <http://127.0.0.1:8787/auth.html>，或点击任意页面右上角的「登录 / 注册」：

- **用户名注册**：2–20 位中文、字母、数字、下划线或短横线 + 密码。
- **邮箱注册**：邮箱 + 密码；注册后自动登录，之后也能用邮箱登录。当前本地版本**不发送验证码、不标记邮箱已验证**。
- **登录**：用户名或邮箱 + 密码；可选 30 天保持登录，未勾选时服务器会话最长 1 天。
- **游客模式**：点击「先逛逛，不急着注册」，不创建账号、不需要登录，直接进入首页体验；顶栏会显示「游客模式」。
- **账户状态**：登录后顶栏显示用户名 / 邮箱前缀，点击名字进入「我的创作」，旁边按钮退出登录。

账号数据保存在 `data/moji.db`（已加入 `.gitignore`，静态服务也禁止访问整个 `data/` 目录）。密码使用 PBKDF2-HMAC-SHA256 加盐哈希，不保存明文；随机会话令牌只以 SHA-256 哈希形式落库，浏览器使用 `HttpOnly + SameSite=Lax` Cookie。接口包含同源校验、IP + 账号双维度原子限流和请求体大小限制。

> **当前边界**：这是可在本机使用的账号功能，不是完整的公网认证服务。作品、浏览历史和 AI 短片仍保存在当前浏览器 `localStorage / IndexedDB`，**不会随账号云同步**。正式上线还需 HTTPS、邮箱验证码、找回密码、持久化限流、数据库备份、账号数据同步和相应隐私合规流程。

账号离线测试：

```bash
PYTHONPATH=. python3 -B -m unittest tools.test_auth -v
# 本机安装 Google Chrome 时，还可跑真实浏览器回归（使用临时数据库）：
node tools/test_auth_browser.mjs
```

浏览器回归覆盖两种注册、成功 / 失败登录、自动登录、退出、游客进入、退出 503 / 超时兜底、安全跳转、协议弹窗、桌面和 390px 手机布局，并生成 `docs/preview-auth-*.png`。

## 管理后台 · 用户与数据概览

![管理后台](docs/preview-admin-desktop.png)
![手机管理后台](docs/preview-admin-mobile.png)

### 设置第一个管理员

1. 用新版 `server.py` 启动网站，先在登录页注册一个普通账号。
2. 在项目目录运行本机命令（把标识换成实际用户名或邮箱）：

   ```bash
   python3 admin.py set-admin 用户名或邮箱
   python3 admin.py list-admins
   ```

3. 打开 <http://127.0.0.1:8787/admin.html>，或使用该账号登录后点击顶栏的「后台」入口。

授权只在本机命令中完成，**没有网页自助提权入口**。新版服务运行期间授权立即生效；从旧版升级时需要先重启服务。`start.command` / `start-lan.command` 会检查 `/api/admin/config` 和 `/api/content/config`，避免误复用没有后台或内容管理接口的旧进程。

取消管理员可运行 `python3 admin.py remove-admin 用户名或邮箱`。系统会阻止禁用 / 降级当前自己的账号，也会保留至少一名有效管理员；取消最后一名管理员前，需要先授予另一个有效账号。

### 后台模块

- **数据概览**：注册用户、有效账号、7 日新增、有效会话、有效管理员、用户名 / 邮箱注册构成、7 日注册趋势和最近注册。
- **用户管理**：按用户名 / 邮箱搜索，按状态 / 角色筛选，分页查看；可以禁用 / 启用账号、设置 / 取消管理员。
- **账号状态**：禁用会立即撤销该用户全部会话并阻止登录，但不删除账号；重新启用后需要重新登录，旧 Cookie 不会复活。账号状态检查与会话创建位于同一写事务，登录 / 禁用并发时也不会留下可复活会话。
- **角色变更**：现有会话会实时读取最新角色，无需重新登录；普通用户直接请求后台 API 会得到 403。
- **操作日志**：记录操作管理员、目标用户、角色 / 状态变更和时间；本机命令授权显示为「本机命令」。日志不包含密码、会话令牌或 API Key。

后台账号接口包括 `GET /api/admin/overview`、`GET /api/admin/users`、`POST /api/admin/users/status` 和 `POST /api/admin/users/role`，全部要求有效管理员会话；写接口同时要求同源 JSON 请求。公开作品保存在服务端内容表中，个人创作与浏览历史仍只保存在用户浏览器，后台不能查看这些私人数据。

后台离线测试：

```bash
PYTHONPATH=. python3 -B -m unittest tools.test_admin -v
# 账号 + 后台一起回归：
PYTHONPATH=. python3 -B -m unittest tools.test_auth tools.test_admin -v
```

同一个 `tools/test_auth_browser.mjs` 还会继续验证本机命令授权、后台概览、作品编辑、上下架、素材上传、用户搜索、禁用 / 恢复、角色变更、日志、管理员入口、普通用户 403 和手机后台，并生成 `docs/preview-admin-*.png`。

## 公开作品 / IP 管理

![公开作品管理](docs/preview-admin-content.png)

后台左侧「作品管理」可以维护现有小毛蛋、马咩猪、土豆地雷三套公开 IP：

- **作品信息**：名称、副标题、一句话介绍、详细介绍，保存后同步更新首页卡片和作品详情。
- **封面**：上传并预览新封面；支持 PNG / JPEG / WebP，单张不超过 5MB，不接受 SVG 或任意文件路径。
- **表情素材**：新增、替换图片、修改文案与 1–3 个心情标签、调整顺序、删除素材；每套最多 24 枚。
- **上下架**：下架后从首页作品卡、筛选和放映室隐藏，后台内容与素材保留，可以重新上架。
- **排序**：通过上移 / 下移调整作品顺序，通过前移 / 后移调整每套表情顺序。
- **操作日志**：记录作品信息、封面、上下架、表情增删改和排序操作，不包含图片路径、密码或会话令牌。

首次创建内容表时会导入原有三套作品和 24 枚表情，之后以后台保存为准。当前只支持编辑现有三套 IP，**不提供删除整套 IP 或新建整套作品的入口**。每套作品至少保留一枚表情，上架作品必须有封面，首页至少保留一套上架作品。

新版 `server.py` 会把 `/assets/js/data.js` 动态生成为与原结构兼容的数据，首页无需单独调用管理接口；只输出已上架内容。作品数量、筛选按钮、详情编号和放映室角色数量会同步变化，放映室最多使用每套前 8 枚表情，作品详情展示全部已上架素材。

上传图片写入 `data/content_assets/`（整个 `data/` 目录已禁止静态访问），通过随机 `/api/content/assets/{id}` 地址提供公开图片。图片会校验格式、大小和文件签名；替换或删除后，不再被引用的上传图片会自动清理，原始静态素材不受影响。

内容管理接口为 `GET /api/admin/content` 及 `/api/admin/content/work/*`、`/api/admin/content/sticker*`，全部要求管理员会话和同源 JSON 写请求。`GET /api/content/config` 仅用于启动器识别新版内容服务。

内容离线测试：

```bash
PYTHONPATH=. python3 -B -m unittest tools.test_content -v
# 账号 + 用户后台 + 作品内容一起回归：
PYTHONPATH=. python3 -B -m unittest tools.test_auth tools.test_admin tools.test_content -v
```

真实 Chrome 回归还覆盖修改名称后验证首页、下架后验证隐藏、重新上架、真实 PNG 封面上传、表情新增 / 编辑 / 删除与日志。

## 内网访问

如果想让同一 Wi-Fi / 局域网里的手机或同事打开：

1. 双击 **`start-lan.command`**。
2. 终端会打印类似 `http://10.10.10.26:8787/index.html` 的内网链接。
3. 把链接发给同一网络里的设备即可。

macOS 防火墙或路由器的「设备隔离 / AP 隔离」可能会阻止访问；遇到打不开时先检查这两项。这个链接暴露的是本机当前目录下的静态站点，同一网络内的人都能访问，不需要时请关闭终端或按 `Ctrl+C` 停止。

### 局域网语音（HTTPS）

普通 `http://局域网IP:8787` 不是浏览器允许使用麦克风的安全上下文。需要在手机或其他电脑上使用语音时：

1. 双击 **`start-lan-https.command`**。它会保留 HTTP `8787`，并新增 HTTPS `8788`。
2. 首次在每台设备上打开终端打印的 `证书下载` 地址，下载并信任 **`1moji LAN Root CA`**。这是这台 Mac 生成的私有根证书，只应用于本项目的局域网访问。
3. 打开终端打印的 HTTPS `语音对话` 地址，类似 `https://10.10.10.26:8788/chat.html`，允许浏览器使用麦克风。
4. 如果局域网 IP 变化，先停止旧的 HTTPS 启动器，再重新运行即可更新站点证书；私有根证书保持不变，无需重复安装。

HTTPS 启动器同时支持命令行 `zsh start-lan-https.command --no-open`，用于不自动打开浏览器的后台启动。

## 公网临时访问

如果要把站点临时发到公网：

1. 双击 **`start-public.command`**。
2. 终端会通过 Cloudflare Quick Tunnel 生成一个 `https://xxxx.trycloudflare.com` 链接。
3. 把链接发给别人即可；这是一个**公开链接**，拿到链接的人都能访问。

Quick Tunnel 不需要 Cloudflare 账号，但地址是随机临时的，没有可用性保证；关闭终端、按 `Ctrl+C`、网络切换或 Cloudflare 回收隧道后，链接都会失效（表现为 `ERR_NAME_NOT_RESOLVED`）。需要固定域名和长期公网访问时，建议改用 Cloudflare Named Tunnel，或把静态站点部署到 Vercel / Netlify / 国内对象存储。

## AI 语音对话（Seeduplex）

`chat.html` 支持小毛蛋、马咩猪、土豆地雷三个现有人设，界面采用「上方 IP 状态区 + 下方最近两轮纯文本实时字幕」，不使用传统聊天气泡。浏览器采集 16kHz PCM，后端通过 WebSocket 连接豆包实时语音模型 3.0，前端用 SSE 接收识别文本、回复文本和 24kHz PCM 音频。底部输入框支持手动文字对话，Enter 发送、Shift+Enter 换行，文字通过文本模型按“一轮输入、一轮回复”处理，与语音共用相同人设、IP 工具和确认状态机；工具 schema 转换为文本 API 的嵌套 `function` 格式，不使用 Seeduplex 不支持的 `response.create`，纯文字模式不会主动打开麦克风。模型调用 `generate_ip` 后先进入待确认状态并复述设定；用户随后明确确认，系统只会在当前对话页生成 1 个 IP 主形象，不生成表情包。用户不满意可继续语音修改并重新生成。用户表示满意后，系统会再次询问是否最终采用；第二次确认后调用 `confirm_ip`，带着已确认的主形象进入 `studio.html`，在那里选择形式并生成整套表情。面板中保留「去完整生成页编辑」入口。

麦克风关闭/恢复会显式发送 `input_audio_mute.commit` / `input_audio_unmute.commit`；页面监测音频上下文和麦克风轨道，异常断开时自动重建。浏览器以约 120ms 的批次上传音频，服务端再拆成 20ms 包发送给 Seeduplex，避免公网高频小包拥堵导致识别断断续续。用户说“生成”或“开始”会直接触发候选 IP 生成，不需要再次点击按钮。

IP 候选通过快速模型一次批量生成 3 张，避免 3 个并发 edit 任务排队；最终 3D 重绘仍使用高质量 edit 模型。表情包生成页也会自动补齐缺少的方案，不需要手动再点“补生成”。

在 `.env` 中配置：

```bash
DOUBAO_API_KEY=你的豆包语音Key
DOUBAO_VOICE_MODEL=1.2.6.1
DOUBAO_VOICE_ID=zh_female_vv_uranus_bigtts
```

修改后重启 `server.py`。语音 Key 与 TokenHub Key 不通用，也不会发送到浏览器。API 开通、后付费价格、麦克风权限和故障排查见 **[docs/VOICE_CHAT.md](docs/VOICE_CHAT.md)**。公网 `--no-ai-api` 模式下语音接口保持关闭。

## AI 随机描述（DeepSeek-V4.1-Flash）

「生成 IP 形象 → 随机生成描述」已接入 TokenHub 的 **DeepSeek-V4.1-Flash**（模型 ID：`deepseek-v4.1-flash`）。用户必须先选好主题、风格和性格，快捷类型可选；浏览器只提交这些选项与近期描述，不提交 API Key。

在 `.env` 中配置：

```bash
TOKENHUB_TEXT_API_KEY=sk-你的文本模型Key
TOKENHUB_TEXT_MODEL=deepseek-v4.1-flash
TOKENHUB_TEXT_TIMEOUT=60
```

不填 `TOKENHUB_TEXT_API_KEY` 时，会依次复用 `TOKENHUB_IMAGE_API_KEY`、`TOKENHUB_API_KEY`。修改后重启 `server.py`，并确认 TokenHub 控制台已开通该模型；未配置 Key 时按钮会明确报错，不会用前端固定文案冒充模型结果。模型与协议见 [TokenHub 语言模型调用概览](https://cloud.tencent.com/document/product/1823/130079)。该模型默认开启深度思考，本功能按 [DeepSeek 调用指南](https://cloud.tencent.com/document/product/1823/132248)显式传入 `thinking: {"type": "disabled"}`，让短提示词任务直接返回正文。

后端每次随机抽取表情、动作、配饰、细节、轮廓和配色组成“设计签”，其中表情和动作词库会跟随首选性格；设计签与用户选项一起发给模型，并结合服务端近期 16 条和浏览器近期 8 条结果避重。模型只返回一段角色设计正向提示词，后端清理 Markdown / 前缀，拦截额外说明、负面提示词及常见现有角色或品牌名；重复或不合规时最多重新请求一次，历史检查与写入在并发下保持原子性。最终描述由后端补齐用户参数与「卡通贴纸表情包，粗轮廓，平涂，纯白背景」，上限 260 字，不返回额外说明。选项变化会作废旧 AI 描述，新随机描述会使旧 IP 失效，候选生成与采用期间会锁定相关输入。

本地接口：`POST /api/ip-description/random`，请求字段为 `theme`、`styles`、`personalities`、可选 `entity` 和 `previousPrompts`；`GET /api/ip-description/config` 用于启动器识别服务版本与配置。随机接口仅允许同源调用，上游地址为 `POST /v1/chat/completions`。修改后端后必须重启服务；启动器也会检查该配置接口，避免误复用没有随机描述路由的旧进程。

白底 IP 角色生成请求使用 `purpose=ip-character`。由于当前生图接口没有独立 `negative_prompt` 参数，后端会把固定的版权、近似设计、文字、水印、非纯白背景等排除项拼入自然语言提示词；这部分不接受浏览器覆盖。采用角色后在浏览器本地清除与边缘连通的纯色背景，不再调用第二次模型去背；角色内部未与边缘连通的白色区域会保留。原创约束和避重机制用于降低风险，不构成法律意义上的零相似保证。

离线测试（所有模型响应均为模拟，不产生费用）：

```bash
PYTHONPATH=. python3 -m unittest tools.test_ip_description -v
node tools/test_studio_random_description.js
```

## AI 生图（fal · FLUX.2 Pro Edit）

![AI 生图](docs/preview-ai-image.jpg)

生成页第 6 步在添加静态组合后会立即自动调用 fal 的 `fal-ai/flux-2-pro/edit`。当前 IP 参考图由后端上传到 fal CDN，并以 `image_urls` 数组提交；没有参考图的 IP 候选请求会使用服务端缓存的 1024×1024 白底底图。静态模型只负责角色、表情和动作，提示词明确禁止生成文字；用户文案由浏览器使用本地字体逐字绘制，避免模型写错中文。透明结果还会在本地清除与边缘连通的统一背景。页面不再显示额外设置区或生成按钮，生成进度、排版后原图预览和「原版下载」都留在组合卡片内，连续添加多组时自动排队。

### 配置

生图与视频共用服务端 `FAL_KEY`，在 `.env` 中设置：

```bash
IMAGE_PROVIDER=fal
FAL_KEY=你的falKey
FAL_FLUX_EDIT_MODEL=fal-ai/flux-2-pro/edit
FAL_IMAGE_TIMEOUT=240
```

改完重启站点，`.env` 只在启动时读取。Key 不会进入 HTML、JavaScript 或接口响应。需要回退旧生图服务时，可设置 `IMAGE_PROVIDER=tokenhub`，并保留 `TOKENHUB_IMAGE_API_KEY` 与 `TOKENHUB_IMAGE_MODEL=seedream-image-v5.0-pro`。

### 本地接口

| 本地接口 | 作用 |
| --- | --- |
| `GET /api/image/config` | 前端读取服务方、模型、尺寸和提示词限制 |
| `POST /api/image/generate` | 提交生成：`prompt`、`size`、`transparent`、`references`（data URL 数组） |
| `GET /api/image/{id}/file` | 同源预览 / 下载 PNG / JPEG |

上游使用 `https://queue.fal.run/fal-ai/flux-2-pro/edit` 异步队列和 fal CDN 上传。服务端只轮询查询，不因网络抖动重复提交付费任务，并记录 request_id、引用图数量、上传和模型耗时。

### 参数与费用

- 输入使用 `image_urls` 数组，输出读取 `images[0].url`，不会误用视频模型的 `video.url`。
- 固定 `image_size=auto`、`safety_tolerance=2`、`enable_safety_checker=true`、`sync_mode=false`；普通请求输出 JPEG，透明去背请求输出 PNG。
- 透明请求会向模型追加透明 alpha 通道与干净边缘提示，并在浏览器本地移除与边缘连通的统一背景；网页卡片底色不会写入下载 PNG。复杂或非均匀背景仍应以导出图的 alpha 通道检查结果为准。
- 费用由输入和输出百万像素数决定；多图或较大图片可能增加费用，以 [FLUX.2 Pro Edit 模型页](https://fal.ai/models/fal-ai/flux-2-pro/edit) 和 fal 控制台为准。
- 每添加一个组合都会自动调用一次模型并计费。生成需要等待上传和队列处理，页面不会自动重复提交。

## AI 短片（fal · MiniMax H3 Max Turbo）

![AI 短片](docs/preview-ai-video.jpg)

生成页第 6 步在添加动态组合后会立即自动把当前 IP 形象或 AI 生图当作首帧，通过 fal 的 `minimax/h3-max-turbo/image-to-video` 生成 MP4；没有首帧时改用 `minimax/h3-max-turbo/text-to-video`。固定使用 **2 秒 / 768P**，不再显示额外设置区或生成按钮。排队、生成、原版预览和下载均在卡片内完成；连续添加多组时自动排队，并自动保存原版。

### 配置

1. 在 [fal Keys 控制台](https://fal.ai/dashboard/keys) 创建 Key，消费现成模型时使用 `API` 权限预设即可。
2. 把 `.env.example` 复制为 `.env`，填入：

   ```bash
   VIDEO_PROVIDER=fal
   FAL_KEY=你的falKey
   FAL_MODEL=minimax/h3-max-turbo/text-to-video
   FAL_IMAGE_MODEL=minimax/h3-max-turbo/image-to-video
   FAL_TIMEOUT=60
   FAL_UPLOAD_TIMEOUT=90
   ```

3. 重启站点。`.env` 只在服务启动时读取，改完要重新启动。

`.env` 已加入 `.gitignore`；`FAL_KEY` 只在本机 `server.py` 里使用，不会出现在 HTML、JavaScript 或接口响应里。首帧会先由后端上传到 fal CDN，再提交模型；浏览器始终只调用同源 `/api/video/*`。CDN 上传使用独立 90 秒超时和 SHA-256 短期缓存；上传网络失败最多仅重试一次上传，此阶段尚未创建视频任务。若任务提交阶段网络异常，系统不会自动重复提交，应先到 fal 控制台确认是否已有 request_id，避免重复扣费。

### 启动方式

AI 短片依赖 `server.py` 的本地代理，所以：

- **本机**：双击 `start.command`，或 `python3 server.py`。
- **局域网**：双击 `start-lan.command`。同一 Wi-Fi 下的人也能用你的 Key 生成视频，不用时请关闭。
- **公网**：`start-public.command` 改用 8788 端口并带 `--no-ai-api`，公网链接不会暴露 Key，AI 生图 / AI 短片面板都会提示不可用。

直接双击 HTML、或用 `python3 -m http.server` 启动时，页面其它本地功能正常，但语音对话、AI 生图和 AI 短片都会提示服务未连接。

### 本地接口

| 本地接口 | 作用 |
| --- | --- |
| `GET /api/video/config` | 前端读取服务方、模型和参数限制，不返回 Key |
| `POST /api/video/generate` | 提交任务：`prompt`、`firstFrame`（可选 data URL）、`duration`、`resolution`、`ratio` |
| `GET /api/video/tasks/{task_id}` | 查询 fal 队列；完成后读取模型结果 |
| `GET /api/video/tasks/{task_id}/file` | 同源播放 / 下载 MP4（支持 Range 和 `?name=` 文件名） |

上游使用 `https://queue.fal.run` 的异步队列和 `https://rest.fal.ai/storage/upload/initiate` 的首帧上传接口，无需额外安装 Python 包。fal 返回的媒体地址可能过期，需要长期保留时请下载原版；页面也会在生成后尝试保存到「我的创作」。

### 参数与费用

- 图生视频：`minimax/h3-max-turbo/image-to-video`；文生视频：`minimax/h3-max-turbo/text-to-video`。
- 站点时长 2–15 秒，清晰度 480P / 768P，提示词扩展固定为 `balanced`；模型实际输出可能比请求时长久约 0.7 秒。
- 图生视频画幅跟随首帧（本站为 1:1）；文生视频使用 `aspect_ratio`。
- 费用按实际生成秒数计算，组合卡片固定 **2 秒 + 768P** 以优先保证清晰度。价格与余额以 [fal 模型页](https://fal.ai/models/minimax/h3-max-turbo/image-to-video) 和控制台为准。
- 每次提交都会消耗 fal 额度。页面不会自动重试提交；网络抖动只重试「查询」，避免重复创建付费任务。
- 服务端日志记录模型、时长、分辨率、request_id、上传和提交耗时，不记录 API Key；更完整的任务详情在 fal 控制台。
- 如需临时回退旧视频服务，可在 `.env` 设置 `VIDEO_PROVIDER=tokenhub`，并保留 `TOKENHUB_API_KEY`、`TOKENHUB_VIDEO_MODEL` 配置。

## 页面结构

### `index.html` · 作品集（首页）

- **左侧固定侧边栏**：首页 / 表情包生成 / 工具箱 / 我的创作，四个模块都跳转到独立页面。
- **顶部放映室**：小毛蛋、马咩猪、土豆地雷三张角色卡轮流到最前面；每张卡的 8 段真实 MP4 会**全部播完**，才自动切到下一个角色。左右滑动整叠可手动换表情包，卡内 8 个圆点换单个表情，3 个角色圆点可指定角色；支持暂停 / 静音。视频双层交叉淡入，尺寸固定、不缩放、不闪黑。
- **下方作品集**：小毛蛋、马咩猪、土豆地雷三套原创 IP，每套 8 枚。支持按角色筛选、按名字 / 标签 / 心情搜索。
- **作品详情**：点开任意一套作品可以看完整表情表，并带着这个角色进入生成页（会自动预填对应的主题、类型、风格和性格）。
- **功能流程**：从「挑主题 → 捏 IP → 选形式 → 配置整套」的四步说明。
- **工具箱入口**：点击侧边栏「工具箱」进入独立规格速查页，不在首页弹抽屉。
- **我的创作入口**：首页作品区右上角提供「我的创作」快捷入口。

### `studio.html` · 表情包生成（独立页）

**所有步骤在同一个长页面里，上下滑动完成，不跳转页面。页面顶部显示「进度 0 / 6」。**

1. **选择主题**：16 个场景主题（万能通用 / 网络热点 / 节日 / 考试学习 / 工作职场 / 情侣 / 毕业 / 朋友圈 / 红包相关 / 游戏 / 运动健身 / 怼人斗图 / 群聊必备 / 节气 / 邀约 / 励志），也可以写自定义主题。选 1 个。
2. **选择风格**：推荐风格 7 个、基础风格 13 个、进阶专业 14 个，最多选 5 个，也可以添加自定义风格。第一个选中的风格会成为主视觉。
3. **选择性格**：性格标签 21 个 + 进阶专业词 12 个，最多选 5 个。第一个选中的性格会决定 IP 的出场表情和一句介绍。
4. **生成 IP 形象**：选快捷类型（人物 / 动物 / 植物 / 食物 / 物品）或直接写描述，也可在选好主题、风格、性格后点击「随机生成描述」，由 DeepSeek 按随机设计签生成原创正向提示词；AI 一次请求 3 个全新形象方案。点击任一候选图会直接采用该形象并进入后续创作，没有额外的「使用该形象」确认按钮；需要多个主角时可点击「保留 3 个」。若部分方案失败，可点击「补生成缺少的方案」，只补失败数量、不重做已成功图片。多个已选形象以 A / B / C 缩略图展示，点击可切换当前主角。采用时在浏览器本地清除边缘连通的统一背景，不再额外调用去背模型。
5. **选择表情包形式**：IP 形象生成后解锁。静态使用 FAL FLUX.2 Pro Edit 高清图片；动态使用 FAL 生成 MP4 短片。
6. **配置表情包组合**：三列分别选「表情 / 动作 / 文案」，表情和动作必选、文案可选；只有当前选中的标签会置灰，其他标签仍可换选，添加组合前可点「重选」取消。点击「添加为组合」后立即自动生成，无需再点生成按钮；静态使用 FLUX.2 Pro Edit 自动尺寸 PNG / JPEG、动态固定 768P MP4，生成进度、结果预览和原版下载都在对应卡片内完成。连续添加多组会自动排队，切换静态 / 动态时已有组合也会自动生成。

流程是分区可见的：1–4 步都能直接选择，5–6 步会在 IP 和形式完成后解锁；顶部进度显示完成度，已移除「下一步」按钮，选择和 IP 采用会自动进入对应区域。选择折回修改时，已生成的 IP 和整套结果会失效，需要重新生成。

### `toolbox.html` · 工具箱（独立页）

从侧边栏「工具箱」进入，和生成页完全分开。六张彩色规格卡分别是：

1. **表情包**：静态 PNG / JPEG，动态接受 MP4（输出 GIF）；240 × 240；≤ 500 KB。
2. **详情页横幅**：JPG / PNG；750 × 400；≤ 500 KB。
3. **表情封面图**：PNG；240 × 240；≤ 500 KB。
4. **聊天页图标**：PNG；50 × 50；≤ 100 KB。
5. **艺术家头像**：JPEG / PNG；640 × 640；≤ 500 KB。
6. **艺术家主页横幅**：JPEG / PNG；750 × 400；≤ 80 KB。

**点卡片进入 `compress.html?type=...` 的独立压缩页**。上传图片后自动居中裁切到固定尺寸，只允许输出该卡片规格内的格式，并循环压缩到体积上限；压不到上限时会明确提示，不会给一个不合规的下载文件。动态 MP4 会自动抽帧并输出 GIF；静态 PNG 输出会尽量保留透明背景。全部在浏览器本地处理，不上传服务器。规格按你提供的要求整理，平台后台更新时以官方最新规则为准。

### `creations.html` · 我的创作（独立页）

只展示当前浏览器里的个人内容，不参与公开展示：

- **生成保存**：每套只显示一张 IP 形象封面，点击进入 `creation.html?id=...` 查看完整一套；新生成的保存会记录每枚表情，旧记录只有封面时会明确提示。
- **浏览历史**：显示最近浏览过的作品，可继续用同一个角色生成。
- **清空当前列表**：分别清空生成保存或浏览历史。
- 数据只保存在当前浏览器 `localStorage`，不会上传服务器；换浏览器或清缓存后不会跟随。

### `compress.html` · 单项压缩页

从任一规格卡进入，页面会自动锁定对应的尺寸、格式和体积上限。

- 表情包页用两个大按钮切换「静态压缩（PNG / JPEG）」和「动态压缩（MP4 → GIF）」；当前模式会同时显示在按钮高亮、标题右侧、上传区状态和「当前：…」标签上。静态会按图片透明度和体积自动选 PNG 或 JPEG。
- 静态图：居中裁切到固定尺寸，JPEG 走质量循环，PNG 走调色板 / 色阶压缩。
- 动态 MP4：浏览器内抽帧后重编码为 GIF，保留动画节奏；超过上限时自动降色、抽帧，直到塞进限制。
- 输出前再次校验尺寸、格式和字节数；不合格时只提示，不提供下载按钮。
- 六种类型共用这一套压缩器，通过 `?type=sticker / banner / cover / icon / avatar / artist-banner` 切换。
- 表情包页额外显示：输出类型切换、尺寸、文件上限、输出格式、接受格式，和图中的规格条一致。

## 已实现的小功能

- 16 个主题、34 个风格、33 个性格标签，主题单选、风格 / 性格最多各选 5 个
- 自定义主题、自定义风格、DeepSeek 随机原创描述（随机设计签 + 近期结果避重）
- 作品筛选、搜索、随机看一套
- 浏览历史自动记录，可清空
- 整套表情保存到 `localStorage`，可下载封面、删除、清空
- 放映室：每个角色 8 段完整播完再切换 / 左右滑动换表情包 / 卡内圆点换表情 / 暂停 / 静音
- 工具箱独立页：6 项上架规格速查，点卡片进入单项压缩
- AI 生图：调 fal `fal-ai/flux-2-pro/edit` 参考图编辑，支持 PNG / JPEG、原版下载、设为短片首帧
- AI 短片：把 IP 形象或 AI 生图当首帧，调 fal `minimax/h3-max-turbo/image-to-video` 生成 MP4，可预览 / 下载
- 首页作品卡 → 生成页的深链接预填
- Seeduplex 语音对话 → Function Calling 整理设定 → 生成页自动预填并生成
- 三个现有 IP 对话人设、实时 transcript、PCM 语音播放、后台自动结束会话
- 响应式：桌面固定左侧栏，平板 / 手机改为底部导航
- 键盘焦点、`prefers-reduced-motion` 适配

## 输出说明

| 类型 | 单枚 | 整套 |
| --- | --- | --- |
| 静态 | 所选尺寸 PNG（240 / 512 / 1024） | 1600 宽整套排版预览 PNG |
| 动态 | 所选尺寸 PNG 单帧 | 循环动效 WebM 演示 |
| AI 生图 | PNG / JPEG（image_size=auto） | 同源下载，可直接设为短片首帧 |
| AI 短片 | MP4（2–15 秒，480P / 768P） | 同源下载，文件名可自定义 |

> 动态单枚下载会保留一张静态帧，整套动效请用结果区上方的「下载动态演示」。WebM 是浏览器端演示格式，不是微信上架格式；正式版可以替换为 GIF / 视频编码服务。AI 短片走 fal，需要本机 `server.py` 和 `.env`。

## 用户创作数据库与本地对象存储

同一 SQLite 数据库 `data/moji.db` 增加 `creations`、`creation_history` 和 `creation_objects` 表。登录用户的 IP、表情包、视频元数据和浏览历史按用户 ID 隔离；图片与视频二进制文件保存到 `data/objects/<散列前缀>/<随机对象 ID>`，数据库只记录 MIME、大小、SHA-256、相对路径和所有权。作品 JSON 中只保存对象 URL，不保存 Base64 文件正文。

- `GET /api/creations`：读取当前账号的作品；`POST /api/creations/save` 保存或覆盖单条；`POST /api/creations/delete` 删除 IP 及其关联表情包；`POST /api/creations/clear` 清空当前账号。
- `GET /api/creation-history`、`POST /api/creation-history/view`、`POST /api/creation-history/clear`：浏览历史，每账号最多 12 条。
- `POST /api/creation-objects`：上传 PNG / JPEG / WebP / GIF 或 MP4 / WebM；`GET /api/creation-objects/<id>`：仅文件所属账号可读取，支持视频 Range 请求。
- 所有接口都要求有效登录 Cookie 和同源请求。游客使用当前浏览器会话，不上传作品；登录用户离线时先本机暂存，恢复连接后同步。

Docker 的 `1moji-data` 卷同时持久化 SQLite 和对象文件。备份时需同时备份数据库及 `data/objects/`，不要只复制数据库。

## Docker 服务器部署

项目包含 `Dockerfile` 和 `docker-compose.yml`，可在安装了 Docker Compose v2 的 Linux 服务器上运行：

```bash
# .env 仅放在服务器，用于后端读取 API Key；不会复制进镜像。
chmod 600 .env
sudo docker compose up -d --build
sudo docker compose ps
```

容器只监听 `127.0.0.1:18787`，由 Nginx 按域名或 IP 转发公网请求。账号、会话、公开作品和后台上传素材持久化在 `1moji-data` Docker 卷中；全息舱选择、声音设置和上传视频持久化在 `1moji-runtime` 卷中。本机 `runtime/` 历史素材不会进入镜像。详细运维命令和 Nginx 配置见 `deploy/README.md` 与 `deploy/nginx-1moji.conf`。

## 目录

```
1moji-site/
├── index.html                  # 作品集 / 首页：视频 + 作品 + 功能流程
├── auth.html                   # 登录、用户名 / 邮箱注册与游客入口
├── admin.html                  # 管理后台：数据概览、用户、角色、状态与日志
├── chat.html                   # Seeduplex 语音灵感室
├── studio.html                 # 表情包生成独立页（一页六步）
├── toolbox.html                # 工具箱独立页（6 项上架规格速查）
├── compress.html               # 单项压缩页（从规格卡进入）
├── creations.html              # 我的创作：IP 封面 + 浏览历史
├── creation.html               # 单个 IP 的完整一套表情
├── server.py                   # 本地静态服务 + 账号 / 管理 API + AI 服务代理
├── auth.py                     # SQLite 账号、角色、状态、会话与后台日志
├── content.py                  # 公开作品、上下架、表情素材与上传图片存储
├── creations_store.py           # 登录用户作品、历史与本地对象存储
├── admin.py                    # 本机管理员授权 / 取消授权 / 列表命令
├── data/moji.db                # 运行时生成的账号与作品内容数据库（不提交、不公开）
├── data/objects/               # 登录用户图片 / 视频本地对象存储（需鉴权读取）
├── ip_description.py           # DeepSeek 随机设计签、避重、输出校验与原创约束
├── voice_bridge.py             # Seeduplex WSS 桥接、SSE 事件与生成工具
├── .env.example                # AI 配置模板（复制成 .env 后填 Key）
├── start.command               # macOS 本机预览
├── start-lan.command           # macOS 局域网预览
├── start-public.command        # Cloudflare 公网临时预览（关闭视频接口）
├── README.md
├── assets/
│   ├── css/style.css
│   ├── css/auth.css            # 登录 / 注册页样式
│   ├── css/account.css         # 全站顶栏账户状态样式
│   ├── css/admin.css           # 管理后台桌面 / 手机样式
│   ├── css/admin-content.css   # 公开作品、封面与表情编辑器样式
│   ├── css/chat.css            # 语音灵感室样式
│   ├── js/auth.js              # 登录注册校验、提交、游客跳转与协议弹窗
│   ├── js/account.js           # 顶栏账户状态、管理员入口与退出登录
│   ├── js/admin.js             # 后台概览、筛选分页、操作确认与日志渲染
│   ├── js/admin-content.js     # 作品信息、封面、表情、排序与上下架交互
│   ├── js/data.js              # 静态备用数据；新版服务运行时动态生成              # 角色、表情、文案数据
│   ├── js/chat.js              # 麦克风、PCM 播放、SSE 与生成跳转
│   ├── js/common.js            # 提示、存储、复制等公共交互
│   ├── js/compress.js          # 单项压缩：裁切、格式转换、GIF 重编码
│   ├── js/app.js               # 首页作品筛选 / 详情 / 三卡放映室
│   ├── js/creations.js         # 我的创作：生成保存 / 浏览历史
│   ├── js/studio.js            # 长页流程、Canvas 合成、WebM 导出
│   ├── js/vendor/gifenc.esm.js # GIF 重编码库
│   ├── fonts/ZCOOLKuaiLe.ttf   # 站酷快乐体（SIL OFL）
│   ├── img/stickers/           # 24 枚透明贴纸
│   ├── img/covers/             # 3 张作品封面
│   └── video/                  # 首页 24 段素材
│       ├── 01-08.mp4           # 小毛蛋 8 段
│       ├── mamie/              # 马咩猪 8 段（TokenHub 生成）
│       └── potato/             # 土豆地雷 8 段（TokenHub 生成）
├── docs/                       # 预览截图
└── tools/
    ├── prepare_assets.py       # 从原始素材生成贴纸与封面
    ├── test_auth.py            # 账号、密码、会话与 HTTP 接口离线测试
    ├── test_admin.py           # 后台权限、迁移、并发保护与 CLI 测试
    ├── test_content.py         # 作品内容、素材上传、公开数据与保护规则测试
    ├── test_auth_browser.mjs   # Chrome 账号 + 后台完整操作与响应式回归
    ├── test_ip_description.py  # 随机描述与固定排除项离线测试
    └── test_studio_random_description.js # 前端状态、参数与长度回归测试
```

## 重要说明

- **IP 形象使用 AI 生图**：第 4 步会按你的类型 / 描述、主题、风格和性格，调用 TokenHub 生成 3 个原创方案；确定时再用参考图去背成透明 PNG。整套表情仍在浏览器 Canvas 上排版。公网只读站不转发 API Key，会回退到本地原型演示。
- **随机描述、AI 生图和 AI 短片都是可选项**：不配置 `.env` 也能正常生成、压缩和下载本地演示内容，对应 AI 功能会提示未配置。
- **独立页面导航**：表情包生成、工具箱、作品集三个侧边栏入口都进入各自的 HTML 页面，不使用抽屉。工具箱负责 6 项上架规格速查和单项压缩，不参与生成流程；生成页内部从主题到整套表情的所有操作都在 `studio.html` 内完成。
- **素材版权**：小毛蛋、马咩猪、土豆地雷三套原创 IP 及全部贴纸来自项目原始素材，版权归创作者所有；本站点仅作作品展示与创作工具演示，请勿商用。
- **字体**：站酷快乐体（ZCOOL KuaiLe），SIL Open Font License 1.1，许可见 `assets/fonts/OFL.txt`。
- **存储**：浏览历史与生成保存在你的浏览器 `localStorage` 里，最多各保留 12 条；清理浏览器数据会一起清空。

## 本地生成素材

素材处理脚本需要 Python + Pillow + numpy（用来从原始截图中抠掉白底、生成封面）：

```bash
python3 tools/prepare_assets.py
```

站点本身是纯 HTML / CSS / JavaScript，无构建步骤、无前端依赖。

---

先造一个 IP，再做一套表情。

### 全息仓展示

- `/holographic/panel`：选择要投放到全息仓的站内动图或自己生成的动态表情。点击即通过 `/api/holographic/select` 发送到全息舱，不需要在本机打开展示页。
- `/holographic/show`：纯视频展示页，没有播放按钮、进度条和任何文字控件；每秒从 `/api/holographic/current` 获取一次最新选择。

全息舱全屏显示，视频使用 `object-fit: contain` 保持原始比例和原始大小；比例不一致时用与视频背景一致的纯奶油色填充整屏，不出现黑边。用户生成的动态视频会先上传到 `/api/holographic/upload`，再由控制台投放，因此展示端可以是同一局域网中的另一台设备。

### 语音对话生成流程

从首页「开始生成」进入 `chat.html` 后，页面顶部是实时对话区，未开口时 IP 头像居中；开始说话或输入后收缩到左上角。确认生成后会在对话区下方并行生成 3 个候选 IP，可用语音说“第一个 / 第二个 / 第三个”或点击候选切换。确认最终候选后，页面会先把 IP 重绘成纯白背景的 3D 角色，再调用图生视频模型，做成 16:9、6 秒、带左右走动和舞蹈动作的 3D 循环短片，上传并直接投放到 `/holographic/show`，不需要再跳转表情包生成页。

控制台还可以开关全息舱声音并调节音量；展示端每秒同步声音状态，首次在浏览器打开时轻触一次屏幕即可解锁有声音播放。

生成候选时会把用户描述里的主体（如鲨鱼、猫、番茄）锁进提示词，并禁止随意替换成人物或人形角色；语音摘要丢失主体时后端会保留原始描述。

候选图还会强制“单主体”：不允许双角色、重复角色、三视图、多视图、拼图或镜像克隆。

### 语言切换

右上角支持简体中文、English、繁體中文（香港）三种界面语言；选择保存在 `moji.lang.v1`，刷新后保持。英文覆盖全站静态与动态 UI 文案，中文到香港繁體会完整转换；用户自己输入的对话内容不会被改写。

### 中文字体

简体中文界面使用「cjkFonts 全濑体」（cjkFonts AllSeto）；香港繁體界面使用「致一圆体」（Zhiyi Sans，传承字形）。乐米小熊日记体只作缺字回退。字体文件本地化在 `assets/fonts/allseto/` 与 `assets/fonts/zhiyi/`。来源：https://www.maoken.com/freefonts/5012.html 与 https://www.maoken.com/freefonts/26847.html。

候选图除提示词约束外，还会做单主体后处理：从白色背景中识别分离的角色连通区域，保留最大主体及与主体相连的配饰，丢弃其他重复角色并重新居中到纯白画布。

3D 角色重绘与视频提示词会锁定解剖结构：头身连接、四肢/爪/尾巴数量与位置必须与参考图一致，尾巴不得断裂、分叉、穿模或额外生长；角色保持正脸或四分之三全身入镜。

语音生成必须由用户明确触发：暂停/停止收音、助手自己说“这就生成”或重复工具调用都不会开始生成；只有用户说“开始生成”等明确指令，或在助手明确询问生成后确认，才会进入候选 IP 生成。

### 英文字体

英文界面使用 Agrave Pro（7 个字重，SIL Open Font License 1.1，免费商用）。字体文件本地化在 `assets/fonts/agrave/`，来源：https://www.maoken.com/english/32002.html。中文界面中的英文也使用 Agrave Pro，中文字符使用 cjkFonts 全濑体（乐米小熊日记体仅作缺字回退）。

所有页面共用同一语言设置，并通过 `storage` 事件在已打开页面之间即时同步。英文模式下，用户自己生成且标题仍为中文的 IP/表情包会使用英文通用标题，避免中英混排；页面标题、按钮、空状态和时间文案也会一起切换。

IP 名字只由用户定义：候选生成后必须由用户输入名字，或说“它叫……”，未命名时不会开始生成。AI 不会替 IP 取名，也不会把用户的名字自动改成通用英文标题；名字作为专有名词在所有语言和字体下原样保留。

我的创作只保存最后采用的 IP：语音对话同一会话使用稳定记录 ID 覆盖旧版本，表情包生成页只保存用户点击采用的那一个候选，并清理同一会话的上一版草稿；旧版重复的语音 IP 会在打开我的创作时合并为最新一条。

站点左上角品牌区使用手绘小熊 logo（`assets/img/logo-chick.png`），位于数字「1」标记前面；桌面侧栏和移动端品牌区都已加入。

全息视频空间移动：每个 3D 短片随机选择左右/斜线/绕圈路径，要求角色在画面内持续走动、靠近变大、走远变小，产生透视和景深；同时限制靠近时的最大尺寸，尽量保持全身完整。

游客模式创作空间：每次明确进入游客模式都会生成新的会话命名空间并清空旧游客保存；即使服务器旧账号 Cookie 仍在，客户端也优先使用空白的游客空间。游客自己创作后才会出现内容，重新进入游客模式会重新从空白开始。
