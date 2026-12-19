# 云拾 · 网易云音乐搜索与下载 PWA

一个可安装、可离线打开应用外壳的网易云音乐下载 PWA。搜索并解析单曲、歌单、专辑与艺人，选择音质批量下载，把封面、歌词与曲目信息写入音频文件；歌词与封面也可以单独下载。

- **纯静态前端**：`pwa/` 目录只有 HTML、CSS、JavaScript、图标和一份 manifest，没有构建步骤，可直接部署到任何 HTTPS 静态托管。
- **自带 API 网关**：`api/core.js` 是一个零依赖的 CORS 网关，能跑在 Node.js 和 Cloudflare Workers 上；`server.mjs` 可以一条命令同时托管前端和 API。
- **可导入账号**：支持网易云音乐 App 扫码登录，也支持手动粘贴浏览器 Cookie。登录信息只保存在当前浏览器，网关不存储、不记录。
- **无损及以上只保存真正的 FLAC**：接口若只返回 MP3 或试听片段，任务会失败并说明原因，不生成假无损文件。

> 请仅下载你有权保存的音乐。会员权益、可下载音质与曲目可用性以网易云音乐官方为准；本项目与网易云音乐官方无关，不提供绕过版权保护的功能。
> 本项目借助DeepSeek-V4.1-Flash开发

## 界面预览

![云拾桌面端](docs/preview-desktop.png)

| 移动端搜索 |
| --- |
| <img src="docs/preview-mobile.png" alt="云拾移动端" width="300"> |

## 功能

### 搜索与解析

- 搜索单曲、歌单、专辑、艺人，带分页和数量统计。
- 粘贴网易云分享链接时自动识别实体类型；也支持 `163cn.tv` 短链接（由 API 网关跟随跳转后解析）。
- 首页「解析一个链接」面板可以输入数字 ID，并手动指定它是单曲、歌单、专辑还是艺人。
- 艺人页面提供「热门 50 首」与「全部歌曲」两个视图；点击全部后会分页补全所有歌曲，下载全部时也会自动补齐后再加入队列。

### 账号

- **扫码登录**：通过网易云登录接口获取二维码，用网易云音乐 App 扫码并确认。
- **Cookie 导入**：粘贴 `MUSIC_U=...; __csrf=...`，验证后保存。只有 `MUSIC_U` 一段也可以自动识别。
- 在「设置 → 账号与会员」查看昵称、头像、用户 ID 和会员标识（由接口返回的 `vipType` 推导），可刷新状态或退出登录。
- 登录后可以点击「复制登录信息」，把 Cookie 发送到手机端或另一台设备的云拾中导入，用于跨设备迁移登录状态。请只发送到自己的设备，并在导入后删除聊天记录；不再使用时请退出登录并清除本地数据。
- Cookie 保存在 `localStorage`，每次请求放在 POST 请求体中发送到你所配置的 API 网关；自带网关只把它转发给网易云，不落盘、不写日志。

### 音质

| 选项 | 目标 | 说明 |
| --- | --- | --- |
| 标准 | MP3 | 约 128 kbps |
| 较高 | MP3 | 约 192 kbps |
| 极高 | MP3 | 约 320 kbps |
| 无损 | FLAC | CD 级无损；接口必须返回 `type: flac` |
| Hi-Res | FLAC | 高解析度无损 |
| 超清母带 | FLAC | 母带级音质 |

- 全局音质可以在顶部搜索栏、歌单/专辑/艺人页面以及设置中切换，三处保持同步。
- 无损、Hi-Res、超清母带请求会同时检查返回类型与 `freeTrialInfo`：返回 MP3 或试听片段时，任务直接失败，不会写入 `.flac` 假文件。
- 每首歌实际能取到的最高音质取决于账号的会员权益、歌曲版权与区域，不是所有歌都能取到所选音质。

### 批量下载

- 歌单、专辑、艺人支持逐首勾选、全选、下载所选；首页与搜索结果的歌曲行可单首下载。
- 队列支持并发 1–4、暂停/继续、取消、重试失败、清除已完成，以及刷新后恢复未完成任务。
- 下载进度包含阶段提示（解析音源、下载音频、获取歌词与封面、写入元数据、保存文件）和字节进度。
- 音频优先直连网易云 CDN。部分无损/FLAC 文件会由不返回 CORS 头的 CDN 节点（实测 `m704`、`m804`）提供，浏览器无法直接读取：应用会先用同一签名路径的备用 CDN 节点重试（`m801`、`m701` 等），全部失败时再由 API 网关的 `/audio` 路由流式中转，然后照常写入元数据。队列里的「备用 CDN」「API 中转」标记会说明实际走了哪条线路。音频地址过期时会报错，可重试。
- 若浏览器限制连续下载，可在设置中使用 File System Access API 选择本地文件夹（HTTPS / localhost 的 Chromium 桌面浏览器），或者允许站点「下载多个文件」。

### 元数据与歌词、封面

- **MP3**：重写 ID3v2.3，写入标题（TIT2）、艺人（TPE1）、专辑（TALB）、专辑艺人（TPE2）、年份（TYER）、音轨（TRCK）、碟号（TPOS）、歌词（USLT，带翻译时写入合并歌词）与正面封面（APIC）。
- **FLAC**：重写 Vorbis Comment 与 PICTURE 元数据块，写入 TITLE、ARTIST、ALBUM、ALBUMARTIST、TRACKNUMBER、DISCNUMBER、DATE、LYRICS 等字段；替换旧封面并嵌入新封面。**音频帧按字节原样复制**。
- 可在设置中分别关闭内嵌封面、内嵌歌词，或开启「另存 `.lrc`」「另存封面图片」「歌词包含翻译」。
- API 返回非 MP3/FLAC 容器时保存原始音频，并在队列提示可用单独的歌词/封面文件补齐；不会把标签强塞进不支持的容器。
- **独立工具「歌词与封面」**：输入单曲链接/ID，或歌单、专辑、艺人链接，解析后勾选保存 `.lrc` 与封面图片。歌曲列表右侧也有歌词和封面快捷按钮。
- 单独保存的歌词与封面使用与音频相同的文件名模板与保存目录策略。

## 快速开始（本地）

需要 Node.js 20 或更高版本。运行时**不需要安装任何 npm 依赖**。

```bash
node server.mjs
# 打开 http://localhost:8787
```

**Windows 一键启动**：直接双击根目录的 [start.bat](start.bat)。它会自动查找 Node.js；如果系统 `node` 不在 PATH 中，会回退使用 DeepSeek Harness 自带的 Node 运行时，然后打开浏览器。服务已经在运行时，双击只会打开页面，不会重复启动。

如果必须手动执行命令而系统又识别不了 `node`，可以在 PowerShell 中直接使用自带运行时的完整路径：

```powershell
& "$env:USERPROFILE\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe" server.mjs
```

也可以安装 Node.js 20+ 并把安装目录加入系统 PATH，之后就能直接使用 `node server.mjs`。

`server.mjs` 同时提供静态前端与 `/api` 网关。应用会自动探测同源 `/api/health` 并连接，不需要填写 API 地址。

## 手机端使用

### 方式一：局域网直接访问（最快，适合临时使用）

1. 确保手机和电脑连接**同一个 Wi-Fi**。
2. 在电脑上双击 [start-mobile.bat](start-mobile.bat)。它会把服务监听在 `0.0.0.0`，并打印手机可访问的局域网地址，例如 `http://192.168.1.20:8787`。
3. 如果手机打不开页面，在电脑上以管理员身份运行 [allow-firewall.bat](allow-firewall.bat)（会弹出 UAC 授权）。它会添加一条允许 TCP 8787 入站的 Windows 防火墙规则。Windows 提示“是否允许 Node.js 访问网络”时也要选择允许。
4. 在手机浏览器中打开命令行打印的那个局域网地址，例如 `http://10.193.178.105:8787`。
5. 如果仍提示 `ERR_ADDRESS_UNREACHABLE`：确认手机没有使用移动数据/其他 Wi-Fi，且手机 Wi-Fi 的 IP 与电脑在同一网段（电脑在 `10.193.178.x` 时，手机也应类似）；公司、学校或访客 Wi-Fi 可能开启了客户端隔离，此时请改用方式二，或临时使用手机热点让电脑连接。

这种方式不需要安装 Node、不需要构建，也不需要域名。限制：

- 通过 `http://局域网IP` 访问时，浏览器不会注册 Service Worker，**不能安装为 PWA，也不能离线打开应用外壳**；搜索、解析、下载、队列、歌词/封面和音质选择都可以使用。
- `File System Access` 文件夹保存通常只在桌面 Chromium 可用；手机端下载会进入浏览器/系统的下载目录。
- 手机端登录有两种方式：
  - 在手机端点击「扫码登录」，**截图二维码**，打开网易云音乐 App 的「扫一扫」→ 右上角「相册」→ 选择刚才的截图 → 确认登录，再回到云拾等待完成。
  - 在电脑端登录后进入「设置 → 账号与会员」，点击 **复制登录信息**，通过微信文件传输助手等方式发到手机，再在手机端「设置 → 手动导入 Cookie」中粘贴并验证。该内容等同于登录凭证，请只发送到自己的设备，导入后删除聊天记录。

停止服务：在运行 `start-mobile.bat` 的窗口按 `Ctrl+C`，或直接关闭该窗口。

### 方式二：部署到 HTTPS 后安装为 PWA（推荐长期使用）

1. 按下一节「部署」把 `pwa/` 部署到 HTTPS 静态托管或 Cloudflare Worker 全栈，并配置好 HTTPS 的 API 地址。注意：已安装的 HTTPS PWA 不能不安全地请求电脑上的 `http://` 局域网 API，手机端长期使用请使用 HTTPS 网关。
2. 在手机上打开部署后的 HTTPS 地址。
   - Android Chrome / Edge：浏览器菜单 →「安装应用」或「添加到主屏幕」。
   - iPhone / iPad Safari：分享 →「添加到主屏幕」。
3. 从主屏幕图标打开云拾。登录方式同上：可以截图二维码后到网易云音乐 App 的「扫一扫 → 相册」识别，也可以从电脑端复制登录信息到手机端粘贴导入。
4. 下载的文件会保存到浏览器的下载目录；iOS 可在下载完成后选择保存到“文件”App。手机端不支持选择本地文件夹，会使用浏览器默认下载。

### 方式三：完全不用电脑——单文件 Cloudflare Worker（云端版）

如果希望**以后手机独立使用，不再开电脑**，可以使用单文件云端版：

- 文件：[dist/yunshi-cloud-worker-1.0.4.js](dist/yunshi-cloud-worker-1.0.4.js)
- 一个 JS 文件同时内嵌完整的 PWA 和 API 网关，约 0.85 MB，不需要其他模块、Pages 项目或单独的 API 地址。
- 部署到 Cloudflare Worker 后，手机直接打开 Worker 的 HTTPS 地址即可安装为 PWA；PWA 与 `/api` 同源，应用会自动连接，不需要电脑保持开机。
- 仍然需要联网，并需要一个免费的 Cloudflare 账号。

手机浏览器可完成的部署步骤：

1. 打开 Cloudflare 控制台并登录，进入 **Workers & Pages**。
2. 选择 **Create application（创建应用程序）→ Create Worker / Start with Hello World**，起一个名字并先完成创建。新版控制台没有单独的“Create Worker”一级入口是正常的；如果看不到 Create application，可直接打开 <https://dash.cloudflare.com/?to=/:account/workers-and-pages/create>。
3. 进入该 Worker 的 **Edit code**（编辑代码）。推荐直接上传，不要在手机上粘贴 0.85 MB 文本：
   - 点击编辑器左侧的 **Explorer**，在文件列表空白处右键 → **Upload**；
   - 选择 [dist/cloud-worker/worker.js](dist/cloud-worker/worker.js)（与版本化文件内容相同，文件名就是 Cloudflare 期望的入口文件名 `worker.js`）；
   - 如果出现同名文件，选择覆盖/替换原有的 `worker.js`；
   - 然后点击 **Deploy**。
4. 如果改用了粘贴方式：必须在默认入口文件（通常叫 `worker.js` 或 `index.js`）中粘贴完整内容，确保没有任何截断，再点击 **Deploy**。保存（Save）不等于上线，必须执行 Deploy。
5. 手机浏览器打开 Worker 概览页给出的完整地址 `https://<你的-worker>.<子域>.workers.dev`（不要自己猜测子域，也不要用编辑器里的 Preview 预览地址）。应用会自动探测并连接同源的 `/api`；如果显示未连接，在「设置 → API 网关」中填 Worker 根地址再点「测试并保存」。
6. 登录：点击「扫码登录」后**截图二维码**，打开网易云音乐 App 的「扫一扫 → 相册」选择截图并确认；或从其他设备导入登录信息。
7. 用手机浏览器的「安装应用 / 添加到主屏幕」把云拾安装为 PWA。

**如果打开地址提示 `No workers bound to this worker`：**

1. 进入该 Worker → **Deployments**，确认最新一次部署状态是成功/已部署（Deployed），而不是只停留在编辑或保存状态；必要时重新点击 **Deploy**。
2. 进入 **Settings → Domains & Routes**，确认 **workers.dev** 路由存在且已启用；如果被关闭，开启后保存。首次使用 Workers 的账号需要先设置 workers.dev 子域。
3. 从 Worker 概览页重新复制准确地址；`No workers bound to this worker` 通常表示这个 workers.dev 主机名没有绑定到当前 Worker，而不是 PWA 代码出错。
4. 如果在 Explorer 里上传时用了其他文件名，确保入口文件是上传后的 `worker.js`，或者删除默认模板后重新上传本项目的 `dist/cloud-worker/worker.js` 再 Deploy。
5. 若 Dashboard 预览能返回内容、但公共 `workers.dev` 地址打不开或超时，说明当前网络可能无法访问 `*.workers.dev`。可以换网络/手机流量重试，或给 Worker 绑定自定义域名；在当前项目里也可以直接改用 Render 免费 API（见下文“如果 workers.dev 无法访问”）。

说明：

- 单文件 Worker 的代码中已经包含全部页面、图标和 API 逻辑；以后更新版本时需要重新上传/部署新的 `dist/cloud-worker/worker.js`（或版本化文件）。
- 如果手机上的代码编辑器上传不便，只需找任意一台电脑帮忙完成这一步部署；完成之后日常使用不再需要电脑。
- 音频直连与备用 CDN 逻辑不变；极少数需要 `/api/audio` 中转的 FLAC 会经过该 Worker，受 Cloudflare 套餐限制。
- 重新生成该文件的命令：`npm run build:cloud`（或 `node tools/build_cloud_worker.mjs`）。

### 已经部署到 GitHub Pages，只补 API

如果 PWA 已经放在 GitHub Pages（例如 <https://yunshidw.github.io/>），不需要重新部署 PWA，只要再部署一个 API-only Worker：

- API-only 单文件：[dist/yunshi-api-worker-1.0.4.js](dist/yunshi-api-worker-1.0.4.js)（约 26 KB）
- 完整图文教程：[docs/github-pages-api.md](docs/github-pages-api.md)

核心步骤：Cloudflare 控制台新建 Worker → 粘贴该文件全部内容并点击 **Deploy** → 复制 Worker 概览页的公共地址 `https://<worker>.<子域>.workers.dev` → 在 GitHub Pages 的云拾「设置 → API 网关」填这个根地址（不要加 `/api`）→「测试并保存」。完成后手机或电脑都不需要再开着 Node 服务。

API-only 版访问根路径 `/` 会返回 `{"code":404,"msg":"未知接口：/"}`，这是正常的；请访问 `/health` 验证 API 是否在线。

### 如果 workers.dev 无法访问

部分地区/网络无法访问 `*.workers.dev`（域名被 DNS 污染或网络屏蔽）。有两种处理方式：

**最稳、无需信用卡的方式：给已有 Worker 绑定免费域名**。Worker 已经部署成功，只需要一个能接入 Cloudflare 的域名作为自定义域名即可。可用 DigitalPlat 的免费域名（`.dpdns.org`、`.qzz.io`、`.us.kg`）。完整步骤见 [docs/free-domain-worker.md](docs/free-domain-worker.md)。

**备选：改用 Render 免费 Web Service**。Render 官方说明免费套餐无需信用卡，但部分账号/地区在注册或创建服务时仍可能被要求绑定支付方式；如果没有信用卡或不想绑定，请使用上面的免费域名方案。

- Render 部署包：[`deploy/render/`](deploy/render/)（单文件 `server.mjs` + `package.json`）
- 部署压缩包：[`dist/yunshi-render-api-1.0.4.zip`](dist/yunshi-render-api-1.0.4.zip)
- 详细教程：[docs/render-api.md](docs/render-api.md)

简要步骤：在 GitHub 新建仓库并上传 `deploy/render/` 下的两个文件 → Render 新建 Web Service（Runtime: Node，Build: `npm install`，Start: `npm start`，Instance Type: Free，Health Check Path: `/health`）→ 部署后打开 `https://<服务名>.onrender.com/health` → 在 GitHub Pages 的云拾设置中填这个地址。Render 免费实例 15 分钟无访问会休眠，首次访问需要约 30–60 秒唤醒；教程里给了处理方式与可选的定时唤醒工作流。

## 部署

部署说明在应用内也有：`pwa/guide.html`（设置页右上角「部署与使用说明」）。

### 方案 A：Cloudflare Worker 全栈（推荐）

根目录的 `wrangler.toml` 把 `pwa/` 作为静态资源、`api/worker.js` 作为 `/api/*` 网关一起部署：

```bash
npm install -g wrangler
wrangler login
wrangler deploy
```

访问 Wrangler 输出的 `https://<name>.<subdomain>.workers.dev`。应用会自动连接同源 `/api`，也可以绑定自定义域名。静态资源与 API 同源，不需要额外 CORS 配置。

只部署 API：

```bash
wrangler deploy -c wrangler.api.toml
```

得到 `https://<name>.<subdomain>.workers.dev`，将它填入应用「设置 → API 网关」或 `pwa/config.js` 的 `apiBase`。

### 方案 B：任意 HTTPS 静态托管 + 独立 API

1. 把 `pwa/` 目录整体上传到 GitHub Pages、Cloudflare Pages、Netlify、Vercel 等。所有路径都是相对的，支持部署在子路径（如 `https://user.github.io/yunshi/`）。
2. 部署一个 API 网关：
   - 使用本项目的 Cloudflare Worker（`wrangler deploy -c wrangler.api.toml`）；
   - 使用本项目的 `node server.mjs` 放在带 HTTPS 的服务器/反向代理后；
   - 或自行部署通用的 [NeteaseCloudMusicApi](https://github.com/Binaryify/NeteaseCloudMusicApi) 兼容服务（本项目网关的路由与其兼容）。
3. 在应用「设置 → API 网关」填入网关地址并点击「测试并保存」，或部署前编辑 `pwa/config.js`：

```js
window.YUNSHI_CONFIG = {
  apiBase: 'https://yunshi-api.example.workers.dev',
  defaultQuality: 'lossless',
}
```

::: warning
不要把登录 Cookie 发给不可信的公共网关。导入 Cookie 后，网关可以看到它。请优先使用自己部署的 API。
:::

### 方案 C：自己的服务器

`node server.mjs` 作为常驻进程（systemd / PM2），前面用 Nginx 或 Caddy 做 HTTPS 反向代理。页面与 API 同源，前端会自动连接 `/api`。

### PWA 安装要求

- 必须通过 HTTPS 或 `localhost` 访问，Service Worker 才会注册。
- 桌面 Chrome / Edge 地址栏会出现安装按钮；移动端使用浏览器菜单中的「安装应用 / 添加到主屏幕」；iPhone Safari 使用「分享 → 添加到主屏幕」。
- Service Worker 只缓存应用外壳（HTML、CSS、JS、图标、指南），不缓存 API 响应、音频与封面。离线时应用壳可打开，但搜索与下载需要网络。
- 图片、音频与 API 使用不同源；因此可能需要在静态托管上允许这些外部资源（默认没有 CSP 限制）。`pwa/_headers` 为 Netlify / Cloudflare Pages 提供了 Service Worker 的 `no-cache` 配置。

## API 网关

`api/core.js` 只依赖全局 `fetch`、`Request`、`Response`、`URLSearchParams`、`AbortSignal.timeout` 与 WebCrypto，因此同时可用于 Node.js 20+ 与 Cloudflare Workers。

- 兼容路径前缀：`/api/xxx` 或 `/xxx`。
- CORS：`Access-Control-Allow-Origin: *`；允许 `Content-Type` 与 `X-Netease-Cookie` 请求头。
- 认证 Cookie 通过 POST JSON 请求体的 `cookie` 字段传递（兼容通用 NCMAPI 的 `cookie` 参数）；不会写入 URL，也不记录日志。
- 对网易云上游主要使用不带加密的网页接口，并设置桌面 UA 与 Referer；当无损及以上请求只返回 MP3、没有地址或带登录 Cookie 时的普通地址不够理想，会再用 eapi 加密接口重试/升级。eapi 的 AES-128-ECB 与 MD5 由 `api/crypto.js` 用 WebCrypto + 纯 JS MD5 实现，因此 Node 与 Workers 共用同一套代码。

支持的路由：

| 路由 | 作用 |
| --- | --- |
| `GET /health` | 网关健康检查，返回 `{ ok: true, service: "yunshi-api" }` |
| `POST /cloudsearch`（别名 `/search`） | 搜索 |
| `POST /song/detail` | 批量歌曲详情 |
| `POST /playlist/detail` | 歌单详情 |
| `POST /playlist/track/all` | 歌单全部歌曲（带 offset/limit） |
| `POST /album` | 专辑详情 |
| `POST /artists` | 艺人信息与热门歌曲 |
| `POST /artist/top/song` / `/artist/songs` | 艺人热门 / 全部歌曲分页 |
| `POST /song/url/v1` | 播放地址（音质 `level`） |
| `POST /song/download/url/v1` | 客户端下载地址；失败时回退到播放地址 |
| `POST /song/url` | 旧版码率接口 |
| `POST /lyric/new`（别名 `/lyric`） | 歌词与翻译 |
| `POST /login/qr/key`、`/qr/create`、`/qr/check` | 扫码登录 |
| `POST /user/account`（别名 `/login/status`） | 账号信息 |
| `GET /audio?url=...` | 仅在直连与备用 CDN 节点都失败时，流式中转网易云 CDN 音频（仅允许网易云相关域名，避免成为开放代理） |
| `POST /resolve` | 解析 `163cn.tv` 短链（仅允许网易云相关域名） |

网关不会保存任何会话或任务。音频优先由浏览器直接向网易云 CDN 发起；只有部分 CORS 受限的 CDN 节点才会使用 `/audio` 中转，因此正常情况下不消耗网关带宽。

## 目录结构

```text
.
├─ pwa/                       # 可直接部署的静态 PWA
│  ├─ index.html
│  ├─ styles.css
│  ├─ config.js               # 部署前可配置的 API 地址
│  ├─ manifest.webmanifest
│  ├─ sw.js                   # 应用外壳缓存
│  ├─ guide.html              # 应用内使用/部署说明
│  ├─ README.md               # 面向 PWA 包使用者的独立说明
│  ├─ js/
│  │  ├─ app.js               # 视图、路由、登录、设置与事件
│  │  ├─ api.js               # NCMAPI 兼容客户端与音质校验
│  │  ├─ queue.js             # 下载队列
│  │  ├─ tags.js              # MP3 / FLAC 标签写入
│  │  ├─ files.js             # 浏览器下载与文件夹保存
│  │  ├─ util.js              # 解析、格式化、链接识别
│  │  └─ icons.js             # 内联 SVG 图标
│  ├─ vendor/qrcode.js        # qrcode-generator（MIT）
│  ├─ icons/                  # 生成的 PWA 图标
│  ├─ _headers / .nojekyll
├─ api/
│  ├─ core.js                 # 零依赖 CORS 网关
│  └─ worker.js               # Cloudflare Worker 入口
├─ server.mjs                 # 本地/自托管 Node 服务器
├─ start.bat                  # Windows 一键启动（自动查找 Node 并打开页面）
├─ start-mobile.bat           # Windows 手机/局域网访问启动（监听 0.0.0.0）
├─ allow-firewall.bat         # Windows 放行 TCP 8787 入站（手机访问需要）
├─ deploy/render/             # Render 免费 API 部署包（server.mjs + package.json）
├─ docs/
│  ├─ github-pages-api.md     # Cloudflare Worker API 部署与排查
│  ├─ free-domain-worker.md   # 免费域名 + Cloudflare Worker 自定义域名（无需信用卡）
│  └─ render-api.md           # Render 免费 API 部署教程（可能需要绑定支付方式）
├─ wrangler.toml              # 全栈部署（静态资源 + /api）
├─ wrangler.api.toml          # 仅 API 部署
├─ tools/
│  ├─ generate_icons.py       # PWA 图标生成脚本
│  ├─ build_release.py        # 打包静态 PWA / 完整项目 / Render API zip
│  ├─ build_cloud_worker.mjs  # 生成内嵌 PWA 的单文件云端 Worker
│  ├─ build_api_worker.mjs    # 生成 API-only 单文件 Worker（配合 GitHub Pages）
│  └─ build_render_server.mjs # 生成 deploy/render/ 下的单文件 Node API
├─ dist/                      # 发布包（zip 与单文件云端 Worker）
├─ tests/                     # 单元测试与冒烟测试
└─ README.md
```

## 发布包

```bash
python tools/build_release.py   # 生成 PWA / 完整项目 / Render API 三种 zip
npm run build:cloud             # 生成 PWA + API 合一的单文件云端 Worker
npm run build:api               # 生成 API-only 单文件 Worker（配合 GitHub Pages）
npm run build:render            # 生成 deploy/render/ 下的单文件 Node API
```

生成的文件：

- `dist/yunshi-pwa-1.0.4.zip`：只包含 `pwa/` 的内容（文件位于 zip 根目录），用于上传到静态托管。
- `dist/yunshi-fullstack-1.0.4.zip`：完整项目（PWA、API 网关、Node 服务器、部署配置、文档与测试），用于自托管或作为源码包。
- `dist/yunshi-cloud-worker-1.0.4.js`：单文件 Cloudflare Worker（内嵌完整 PWA 与 API），用于完全不用电脑的云端版。
- `dist/cloud-worker/worker.js`：与版本化单文件 Worker 内容相同，文件名就是 Cloudflare 编辑器期望的入口名，可直接在 Explorer 中上传。
- `dist/yunshi-api-worker-1.0.4.js`：API-only 单文件 Cloudflare Worker，适合 PWA 已部署在 GitHub Pages 等静态托管时单独补 API。
- `dist/yunshi-render-api-1.0.4.zip`：Render 免费 API 部署包（仅 `server.mjs` 与 `package.json`），用于 `workers.dev` 无法访问的网络。

静态 PWA 包不包含 API 网关；部署后仍需按上面的方式配置一个 API 地址（或在部署前修改包内 `config.js`）。

## 测试

```bash
# 标签写入、工具函数、eapi 加密、CDN 回退与各部署包测试
node --test tests/tags.test.mjs tests/util.test.mjs tests/crypto.test.mjs tests/audio.test.mjs tests/cloud-worker.test.mjs tests/api-worker.test.mjs tests/render-server.test.mjs

# 需要先运行 node server.mjs；会访问真实网易云接口
node tests/api-smoke.mjs
```

- 标签测试通过 `ffprobe` 验证输出文件的标题、艺人、专辑、歌词与封面流，并逐字节比较 FLAC 音频帧；需要系统 PATH 中有 `ffmpeg` / `ffprobe`。
- 仓库自带一个小型 `tests/fixtures/sample.mp3`、`sample.flac` 与 `cover.jpg`。
- 开发期间还使用 Edge + Playwright 做过搜索、歌单/专辑/艺人解析、下载队列、歌词/封面单独保存、二维码渲染、移动端布局和离线外壳测试；这些浏览器测试脚本没有包含在运行依赖中。

## 已知限制

- 纯静态托管必须额外配置一个 API 网关；这是浏览器跨域规则与网易云接口要求决定的，无法只靠静态文件绕过。
- 会员音质依赖账号权益与网易云实际返回；Hi-Res 与超清母带并非每首歌都有。
- 艺人「全部歌曲」接口返回的数量可能与艺人资料的 `musicSize` 不完全一致；界面会以实际加载到的列表为准，并显示实际数量。
- 浏览器对同一域名下的连续下载有拦截策略；批量下载请允许站点下载多个文件，或使用支持文件夹保存的 Chromium 浏览器。
- 以 File System Access API 选择的文件夹句柄不会跨页面刷新持久化，刷新后需要重新选择（未选择时自动回退为浏览器下载）。
- 扫码登录依赖你配置的 API 网关实现 `/login/qr/*` 路由；自带的 Node 网关与云拾 Worker 均已实现，通用 NCMAPI 也兼容。
- 下载音频时优先直连网易云 CDN。部分 FLAC 节点不返回 CORS 头，会自动改用同路径备用节点或经你的 API 网关 `/audio` 中转；使用 Cloudflare Worker 中转大文件时受 Worker 自身的请求时长/套餐限制，慢网络或超大文件建议使用 `server.mjs` 自托管。请确保你使用的 API 网关已更新到带 `/audio` 路由的版本。
- 备用 CDN 节点依赖网易云当前对同一签名路径的跨节点支持；若未来失效，会自动回退到 API 中转。

## 第三方与许可

- 二维码渲染使用 [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)（MIT），许可证随附于 `pwa/vendor/qrcode.LICENSE.txt`。
- 本项目仅用于个人学习与备份你有权保存的音乐，不提供绕过付费/版权保护的能力。
