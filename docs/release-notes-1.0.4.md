# 云拾 v1.0.4 发行说明

**发布日期：** 2026-12-17  
**版本：** 1.0.4  
**上一版本：** 1.0.3

## 概要

v1.0.4 是云拾的“多端部署”版本。它在保留搜索、解析、批量下载、音质选择和元数据写入等核心能力的基础上，新增了 **单文件 Cloudflare Worker 云端版**、**API-only Worker** 与 **Render 免费 API 部署包**，让用户可以把服务部署到公网后，直接通过手机使用，不再依赖本地电脑保持开机。

本版本还完善了 GitHub Pages 部署教程、`workers.dev` 访问受限时的替代方案，以及 Cloudflare 控制台的部署与排错说明。

> 本文件描述的是 **v1.0.4** 的功能范围。仓库后续 v1.1.0 中的在线播放、同步歌词、评论等功能不属于本版本。

## 版本亮点

- **完全不用电脑的云端版**：一个约 0.85 MB 的 `yunshi-cloud-worker-1.0.4.js` 同时内嵌 PWA 和 API 网关，部署到 Cloudflare Worker 后，手机打开 HTTPS 地址即可安装使用。
- **多种部署方式**：本地 Node、Cloudflare Worker 全栈、任意 HTTPS 静态托管 + 独立 API、GitHub Pages + API-only Worker、Render 免费 API。
- **手机端体验补全**：截图二维码后通过网易云音乐 App「扫一扫 → 相册」完成登录；支持从电脑复制登录信息到手机导入；支持局域网访问的防火墙放行工具。
- **下载链路保持稳健**：无损及以上音质强制校验 FLAC；遇到 CORS 受限的 FLAC 节点时，自动改用备用 CDN 节点或通过 API 网关 `/audio` 流式中转。
- **部署产物更完整**：同时提供静态 PWA 包、完整项目包、单文件云端 Worker、API-only Worker、Render API 包和可直接上传的 `worker.js`。

## 本版新增

### 1. 单文件 Cloudflare Worker（PWA + API 云端版）

- 新增 [dist/yunshi-cloud-worker-1.0.4.js](../dist/yunshi-cloud-worker-1.0.4.js) 与可直接上传的 [dist/cloud-worker/worker.js](../dist/cloud-worker/worker.js)。
- 完整 PWA 的 HTML、CSS、JS、图标、Service Worker 与 API 网关（含 eapi、登录、音频中转）都被打包进同一个 Worker。
- PWA 和 `/api` 位于同一个域名，应用自动探测同源 API，无需单独配置 API 地址。
- 部署后手机直接访问 Worker 的 HTTPS 地址，即可安装为 PWA；日常使用不需要电脑保持开机。

### 2. API-only Worker 与 GitHub Pages 部署

- 新增 [dist/yunshi-api-worker-1.0.4.js](../dist/yunshi-api-worker-1.0.4.js)，只包含 API 网关，适合 PWA 已经部署在 GitHub Pages 等静态托管的场景。
- 新增教程 [github-pages-api.md](github-pages-api.md)，覆盖 Worker 创建、代码部署、`/health` 验证、API 地址填写与常见问题。

### 3. Render 免费 API 备用方案

- 新增 Render 部署目录 [deploy/render/](../deploy/render/)（单文件 `server.mjs` 与 `package.json`）及压缩包 [dist/yunshi-render-api-1.0.4.zip](../dist/yunshi-render-api-1.0.4.zip)。
- 当所在网络无法访问 `*.workers.dev` 时，可以把 API 部署到 Render，再在 PWA 设置中填写 Render 地址。
- 新增教程 [render-api.md](render-api.md) 和免费域名方案 [free-domain-worker.md](free-domain-worker.md)。

### 4. 可直接上传的 Worker 入口文件

- 为 Cloudflare 控制台新增 `dist/cloud-worker/worker.js`，文件名即默认入口名，可直接通过编辑器左侧 **Explorer → Upload** 上传，避免在手机上粘贴约 0.85 MB 文本造成截断或入口文件错误。
- README 的云端部署步骤改为“上传入口文件并 Deploy”，并补充了 `No workers bound to this worker` 的排查方法。

### 5. 手机端与部署文档完善

- 补充手机端使用章节：局域网访问、HTTPS 安装为 PWA、云端版三种方式。
- 补充手机端登录说明：二维码截图后在网易云音乐 App 内从相册识别。
- 补充 Windows 局域网快速访问脚本 `start-mobile.bat` 与防火墙放行脚本 `allow-firewall.bat` 的使用说明。
- 补充 `workers.dev` 在部分网络不可用时的处理方式：自定义域名或 Render 免费 API。

## 改进

- **运行环境要求更新为 Node.js 20+**：本地网关与构建脚本使用 Node.js 20 及以上版本；运行时仍不需要安装任何 npm 依赖。
- **Cloudflare Workers 兼容性改进**：共享 API 代码不再依赖 Node 专用的动态模块加载，eapi 加密在 Node 与 Workers 中统一使用 WebCrypto；单文件云端 Worker 使用 ES Module 格式并以无外部依赖的方式构建。
- **部署说明更准确**：
  - 部署后必须执行 **Deploy**，不能只停留在保存或 Preview；
  - 应复制 Worker 概览页给出的公开地址，不要使用预览链接或自行拼接子域；
  - API-only 版根路径 `/` 返回 404 是正常现象，应访问 `/health` 验证。
- **下载 CDN 回退说明更完整**：队列中的「备用 CDN」「API 中转」标记会显示部分 FLAC 实际使用的线路，便于排查网络问题。

## 本版包含的主要功能

### 搜索与解析

- 按关键词搜索单曲、歌单、专辑、艺人，带分页与数量统计。
- 粘贴网易云分享链接或 `163cn.tv` 短链接时自动识别并打开单曲、歌单、专辑、艺人。
- 首页解析面板支持直接输入数字 ID 并手动选择实体类型。
- 艺人页支持「热门 50 首」与「全部歌曲」；歌单、专辑可加载完整曲目列表。

### 账号

- 支持网易云音乐 App 扫码登录。
- 支持手动导入 `MUSIC_U` / `__csrf` Cookie，并先请求账号信息验证。
- 登录后显示昵称、头像、用户 ID 和会员标识，可刷新状态或退出登录。
- 支持「复制登录信息」，用于把登录状态迁移到手机端或另一台设备。
- Cookie 只保存在当前浏览器本地；网关不保存会话、不记录日志。

### 音质与 FLAC 校验

- 可选音质：标准、较高、极高、无损、Hi-Res、超清母带。
- 无损及以上请求严格要求接口返回真正的 FLAC；返回 MP3 或试听片段时任务直接失败，不生成假无损文件。
- 当普通接口返回的地址不足以满足无损请求时，会尝试 eapi 加密接口升级。

### 批量下载

- 队列支持并发 1–4、暂停/继续、取消、重试失败、清除已完成，并在刷新后恢复未完成任务。
- 队列逐首显示解析音源、下载音频、获取歌词与封面、写入元数据、保存文件等阶段和字节进度。
- 支持浏览器默认下载与 Chromium 桌面端的本地文件夹保存（File System Access API）。
- 部分 FLAC 文件由不返回 CORS 头的 CDN 节点提供时，自动改用同一签名路径的备用节点；仍失败时通过 API 网关 `/audio` 中转。

### 元数据、歌词与封面

- **MP3**：写入 ID3v2.3 标签，包括标题、艺人、专辑、专辑艺人、年份、音轨、碟号、歌词和封面。
- **FLAC**：写入/替换 Vorbis Comment 与 PICTURE 元数据块，音频帧逐字节保留。
- 可在设置中分别关闭内嵌封面、内嵌歌词，或开启 `.lrc` 歌词、封面图片的单独保存，以及歌词翻译。
- 提供独立的「歌词与封面」工具，可单独保存歌词和封面，不下载音频。
- 歌曲列表中的歌词和封面快捷按钮同样可用。

### PWA

- 包含 `manifest.webmanifest`、Service Worker、192/512 图标、maskable 图标和 apple-touch-icon。
- 可安装到桌面或手机主屏幕；离线时可打开应用外壳。
- Service Worker 只缓存应用外壳，不缓存 API 响应、音频和封面。

## 验证情况

- v1.0.4 的 20 项自动化测试通过：包括标签写入、工具函数、eapi 加密、CDN 回退、单文件云端 Worker、API-only Worker 和 Render API 包。
- 真实接口冒烟测试通过：搜索、歌单、专辑、艺人、歌词、歌曲地址、二维码与 `/audio` 中转。
- 单文件云端 Worker 在本地模拟运行时中验证了 PWA 静态资源、`/api/health` 与同源 API。
- 浏览器流程曾使用 Edge 验证真实 MP3 下载、ID3 标签写入、歌词/封面保存、二维码渲染、移动端布局与离线外壳。
- 线上 Cloudflare / Render 的可达性取决于账号与所在网络；`*.workers.dev` 在部分网络可能无法访问。

## 升级说明

### 从 v1.0.3 升级

1. **静态 PWA**：替换 `pwa/` 下的文件后刷新页面；Service Worker 缓存版本为 `yunshi-v1.0.4`，必要时强制刷新一次。
2. **Node 自托管**：确认 Node.js 版本为 20 或以上，替换项目文件后重启 `node server.mjs` 或 `start.bat`。
3. **Cloudflare 云端版**：重新上传并部署 v1.0.4 的 `worker.js` 或 API-only Worker；旧版 Worker 不会自动更新代码。
4. **GitHub Pages**：如果只更新了 PWA 而没有更换 API，仍可继续使用原来可访问的 API 地址；若切换到 API-only Worker 或 Render，请在设置中重新填写并测试。
5. **登录状态**：同一站点地址下，浏览器里的 Cookie、下载队列和设置通常可以保留；更换域名后需要重新登录或导入 Cookie。

### 升级前请确认

- 本地 Node.js 已升级到 20+（v1.0.4 不再以 Node 18 作为支持目标）。
- 使用 Cloudflare 时，已确认 Worker 的 `workers.dev` 路由启用、部署已成功，并复制了正确的公开地址。
- 如果当前网络无法访问 `*.workers.dev`，请使用自定义域名或 Render 备用方案。

## 已知限制

- 纯静态部署必须额外配置 API 网关；这是浏览器跨域和网易云接口要求决定的，不能只靠静态文件绕过。
- 使用在线服务仍然需要联网；会员音质取决于账号权益、歌曲版权和网易云接口实际返回。
- `*.workers.dev` 在部分网络或地区可能无法访问，可绑定自定义域名或改用 Render。
- Cloudflare Worker 免费套餐的 `/audio` 大文件中转受请求时长和套餐限制；超大 FLAC 或慢网络建议使用 Node 自托管。
- 文件夹保存仅在支持 File System Access API 的桌面 Chromium 中可用；手机端使用浏览器下载目录。
- 扫码登录依赖网关实现 `/login/qr/*` 路由；云拾网关与通用 NCMAPI 均兼容。
- 单文件云端 Worker 不会自动更新；发布新版本后需要重新上传并部署。

## v1.0.4 交付文件

| 文件 | 用途 |
| --- | --- |
| [dist/yunshi-pwa-1.0.4.zip](../dist/yunshi-pwa-1.0.4.zip) | 静态 PWA 包，上传到任意 HTTPS 静态托管 |
| [dist/yunshi-fullstack-1.0.4.zip](../dist/yunshi-fullstack-1.0.4.zip) | 完整项目：PWA、API 网关、本地服务器、部署配置、文档和测试 |
| [dist/yunshi-cloud-worker-1.0.4.js](../dist/yunshi-cloud-worker-1.0.4.js) | PWA + API 合一的单文件 Cloudflare Worker（版本化文件） |
| [dist/cloud-worker/worker.js](../dist/cloud-worker/worker.js) | 与上面内容相同，可直接作为 Worker 入口文件上传 |
| [dist/yunshi-api-worker-1.0.4.js](../dist/yunshi-api-worker-1.0.4.js) | API-only 单文件 Worker，配合 GitHub Pages 等静态 PWA |
| [dist/yunshi-render-api-1.0.4.zip](../dist/yunshi-render-api-1.0.4.zip) | Render 免费 API 部署包 |

## 相关文档

- [项目 README](../README.md)
- [PWA 包独立说明](../pwa/README.md)
- [应用内使用与部署指南](../pwa/guide.html)
- [GitHub Pages + API 部署教程](github-pages-api.md)
- [Render API 部署教程](render-api.md)
- [免费域名 + Worker 自定义域名教程](free-domain-worker.md)

---

请仅下载你有权保存的音乐。会员权益、可下载音质与曲目可用性以网易云音乐官方为准；本项目与网易云音乐官方无关，不提供绕过版权保护的功能。
