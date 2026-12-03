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

网站左侧是**四个一级页面**，顺序固定为：

1. **首页** → `index.html`：公开展示的作品集，顶部三张角色卡轮换放映室（每张 8 段视频）+ 下方三套作品。
2. **表情包生成** → `studio.html`：一条长页面完成「主题 → 风格 → 性格 → IP 形象 → 静态 / 动态 → 配置表情包」。
3. **工具箱** → `toolbox.html`：6 项表情包上架规格速查 + 单项压缩；点任意卡片进入 `compress.html`。
4. **我的创作** → `creations.html`：只收你自己生成保存的表情包和浏览历史，和公开展示的作品分开。

首页只负责公开展示，不再混入「浏览历史 / 生成保存」；保存过的整套表情会进入「我的创作」。

## 如何打开

**推荐：双击 `start.command`。**

它会在本机启动一个静态服务器，并自动打开 <http://127.0.0.1:8787/index.html>。关闭终端窗口或按 `Ctrl+C` 即可停止。

> 不要直接双击 `index.html`。浏览器对本地 `file://` 页面的限制会让 Canvas 导出 PNG 失败。如果已经用别的方式起了服务器，直接访问对应地址也可以。

其他系统的启动方式：

```bash
cd 1moji-site
python3 -m http.server 8787 --bind 127.0.0.1
# 然后打开 http://127.0.0.1:8787/index.html
```

## 内网访问

如果想让同一 Wi-Fi / 局域网里的手机或同事打开：

1. 双击 **`start-lan.command`**。
2. 终端会打印类似 `http://10.10.10.26:8787/index.html` 的内网链接。
3. 把链接发给同一网络里的设备即可。

macOS 防火墙或路由器的「设备隔离 / AP 隔离」可能会阻止访问；遇到打不开时先检查这两项。这个链接暴露的是本机当前目录下的静态站点，同一网络内的人都能访问，不需要时请关闭终端或按 `Ctrl+C` 停止。

## 公网临时访问

如果要把站点临时发到公网：

1. 双击 **`start-public.command`**。
2. 终端会通过 Cloudflare Quick Tunnel 生成一个 `https://xxxx.trycloudflare.com` 链接。
3. 把链接发给别人即可；这是一个**公开链接**，拿到链接的人都能访问。

Quick Tunnel 不需要 Cloudflare 账号，但地址是随机临时的，没有可用性保证；关闭终端、按 `Ctrl+C`、网络切换或 Cloudflare 回收隧道后，链接都会失效（表现为 `ERR_NAME_NOT_RESOLVED`）。需要固定域名和长期公网访问时，建议改用 Cloudflare Named Tunnel，或把静态站点部署到 Vercel / Netlify / 国内对象存储。

## AI 生图（Seedream）

![AI 生图](docs/preview-ai-image.jpg)

生成页第 6 步下方有「AI 生图」面板：用腾讯云 TokenHub 的 `seedream-image-v5.0-pro` 文生图 / 参考生图，可选 1K–2K、透明 PNG，还能勾选「带上当前 IP 当参考图」保持角色一致。生成的图可以下载，也可以一键设为「AI 短片」的首帧。

### 配置

在 `.env` 里补生图 Key（和视频 Key 可以不同；不填 `TOKENHUB_IMAGE_API_KEY` 时会复用 `TOKENHUB_API_KEY`）：

```bash
TOKENHUB_IMAGE_API_KEY=sk-你的生图Key
TOKENHUB_IMAGE_MODEL=seedream-image-v5.0-pro
TOKENHUB_IMAGE_TIMEOUT=240
```

改完重启站点，`.env` 只在启动时读取。

### 本地接口

| 本地接口 | 作用 |
| --- | --- |
| `GET /api/image/config` | 前端读取模型、尺寸和提示词限制 |
| `POST /api/image/generate` | 提交生成：`prompt`、`size`、`transparent`、`references`（data URL 数组） |
| `GET /api/image/{id}/file` | 同源下载 PNG / JPEG |

上游接口是 `POST /v1/wand/si-image/generation`。

### 参数与费用

- 模型 `seedream-image-v5.0-pro`：文生图、参考生图（最多 10 张参考图）；站点默认只带当前 IP 的 1 张。
- 清晰度 1K / 1.5K / 2K；提示词 ≤ 600 字符。
- 透明背景会请求 `background=transparent` + PNG，适合直接当贴纸；不透明时默认 JPEG。
- 单张通常 30–120 秒，带参考图或透明背景会更慢。每次生成都计入 TokenHub 用量，页面不会自动重试提交。

## AI 短片（视频生成）

![AI 短片](docs/preview-ai-video.jpg)

生成页第 6 步下方有「AI 短片」面板：把当前 IP 形象当作首帧，通过腾讯云 TokenHub 的 `minimax-video-h3-lite` 生成 4–15 秒 MP4，可预览和下载；不再单独显示「镜头描述」输入框，会自动按当前组合生成镜头提示词，时长和清晰度仍可设置。

### 配置

1. 把 `.env.example` 复制为 `.env`。
2. 填入 TokenHub API Key（控制台：<https://console.cloud.tencent.com/tokenhub/apikey>）：

   ```bash
   TOKENHUB_API_KEY=sk-你的Key
   TOKENHUB_BASE_URL=https://tokenhub.tencentmaas.com
   TOKENHUB_VIDEO_MODEL=minimax-video-h3-lite
   ```

3. 重启站点。`.env` 只在服务启动时读取，改完要重新启动。

`.env` 已加入 `.gitignore`，不会提交；API Key 只在本机 `server.py` 里使用，浏览器拿不到，也不会出现在页面源码里。新加坡地域请把 `TOKENHUB_BASE_URL` 换成 `https://tokenhub-intl.tencentmaas.com`（Key 也要是那个地域的）。

### 启动方式

AI 短片依赖 `server.py` 的本地代理，所以：

- **本机**：双击 `start.command`，或 `python3 server.py`。
- **局域网**：双击 `start-lan.command`。同一 Wi-Fi 下的人也能用你的 Key 生成视频，不用时请关闭。
- **公网**：`start-public.command` 改用 8788 端口并带 `--no-ai-api`，公网链接不会暴露 Key，AI 生图 / AI 短片面板都会提示不可用。

直接双击 HTML、或用 `python3 -m http.server` 启动时，页面其它功能正常，但 AI 短片会提示「视频服务没连上」。

### 本地接口

浏览器只和本机说话，由 `server.py` 转发到 TokenHub：

| 本地接口 | 作用 |
| --- | --- |
| `GET /api/video/config` | 前端读取模型和参数限制，不返回 Key |
| `POST /api/video/generate` | 提交任务：`prompt`、`firstFrame`（可选 data URL）、`duration`、`resolution` |
| `GET /api/video/tasks/{task_id}` | 查询进度，成功后返回签名视频地址 |
| `GET /api/video/tasks/{task_id}/file` | 同源下载 MP4（带 `?name=` 指定文件名） |

上游接口是 `POST /v1/wand/minimax-video-v2/generation` 和 `GET /v1/wand/minimax-video-v2/tasks/{task_id}`。

### 参数与费用

- 模型 `minimax-video-h3-lite`：文生 / 图生（首帧 / 首尾帧）/ 多模态参考生；站点只用「首帧 + 文案」。
- 时长 4–15 秒；清晰度 480P / 768P（不支持 2K，传 1080P / 2K 会静默降到 768P）。480P + 4 秒最省。
- 画幅跟随首帧（1:1）；只有文生视频才需要 `ratio`。
- 每次生成都会计入 TokenHub 用量。页面不会自动重试提交，失败也不会偷偷重复扣费；网络抖动只重试「查询」，不重试「提交」。
- 生成失败时面板会显示上游原因；更完整的任务记录在 TokenHub 控制台。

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
4. **生成 IP 形象**：选快捷类型（人物 / 动物 / 植物 / 食物 / 物品）或直接写描述，AI 一次生成 3 个全新形象方案；点击某个方案就直接采用并自动去背成透明 PNG，不需要再点确认按钮；可继续优化直到满意，随后自动进入静态 / 动态选择。
5. **选择表情包形式**：IP 形象生成后解锁。静态表情包轻量、适合微信；动态表情包是循环动效演示。
6. **配置表情包组合**：三列分别选「表情 / 动作 / 文案」，表情和动作必选、文案可选；只有当前选中的标签会置灰，其他标签仍可换选，添加组合前可点「重选」取消。每个组合在预览卡里都有独立的「生成」按钮，底部不再显示「上一步 / 生成整套表情包」操作栏。静态组合生成带动作标记的静态图；动态组合逐条录制循环 WebM 动效，并直接以视频展示。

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

- **生成保存**：显示从生成页保存下来的整套封面，支持单张下载和删除。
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
- 自定义主题、自定义风格、随机描述
- 作品筛选、搜索、随机看一套
- 浏览历史自动记录，可清空
- 整套表情保存到 `localStorage`，可下载封面、删除、清空
- 放映室：每个角色 8 段完整播完再切换 / 左右滑动换表情包 / 卡内圆点换表情 / 暂停 / 静音
- 工具箱独立页：6 项上架规格速查，点卡片进入单项压缩
- AI 生图：调 TokenHub `seedream-image-v5.0-pro` 文生图 / 参考生图，支持透明 PNG、下载、设为短片首帧
- AI 短片：把 IP 形象或 AI 生图当首帧，调 TokenHub `minimax-video-h3-lite` 生成 MP4，可预览 / 下载
- 首页作品卡 → 生成页的深链接预填
- 响应式：桌面固定左侧栏，平板 / 手机改为底部导航
- 键盘焦点、`prefers-reduced-motion` 适配

## 输出说明

| 类型 | 单枚 | 整套 |
| --- | --- | --- |
| 静态 | 所选尺寸 PNG（240 / 512 / 1024） | 1600 宽整套排版预览 PNG |
| 动态 | 所选尺寸 PNG 单帧 | 循环动效 WebM 演示 |
| AI 生图 | PNG / JPEG（1K / 1.5K / 2K，可透明） | 同源下载，可直接设为短片首帧 |
| AI 短片 | MP4（4–15 秒，480P / 768P） | 同源下载，文件名可自定义 |

> 动态单枚下载会保留一张静态帧，整套动效请用结果区上方的「下载动态演示」。WebM 是浏览器端演示格式，不是微信上架格式；正式版可以替换为 GIF / 视频编码服务。AI 短片走 TokenHub，需要本机 `server.py` 和 `.env`。

## 目录

```
1moji-site/
├── index.html                  # 作品集 / 首页：视频 + 作品 + 功能流程
├── studio.html                 # 表情包生成独立页（一页六步）
├── toolbox.html                # 工具箱独立页（6 项上架规格速查）
├── compress.html               # 单项压缩页（从规格卡进入）
├── creations.html              # 我的创作：生成保存 + 浏览历史
├── server.py                   # 本地静态服务 + TokenHub 视频代理（API Key 只在这一侧）
├── .env.example                # 视频生成配置模板（复制成 .env 后填 Key）
├── start.command               # macOS 本机预览
├── start-lan.command           # macOS 局域网预览
├── start-public.command        # Cloudflare 公网临时预览（关闭视频接口）
├── README.md
├── assets/
│   ├── css/style.css
│   ├── js/data.js              # 角色、表情、文案数据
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
└── tools/prepare_assets.py     # 从原始素材生成贴纸与封面
```

## 重要说明

- **IP 形象使用 AI 生图**：第 4 步会按你的类型 / 描述、主题、风格和性格，调用 TokenHub 生成 3 个原创方案；确定时再用参考图去背成透明 PNG。整套表情仍在浏览器 Canvas 上排版。公网只读站不转发 API Key，会回退到本地原型演示。
- **AI 生图和 AI 短片都是可选项**：不配置 `.env` 也能正常生成、压缩和下载表情包，只是这两个面板会提示未配置。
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
