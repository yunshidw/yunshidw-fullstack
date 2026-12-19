# 云拾 · 网易云音乐在线听歌与下载 PWA

一个可安装的网易云音乐 PWA：搜索并解析单曲、歌单、专辑与艺人，支持**在线听歌、同步歌词、查看与发布评论**，可按音质批量下载，并把封面、歌词与曲目信息写入音频文件。

- **纯静态前端**：`pwa/` 只有 HTML、CSS、JavaScript 与图标，无构建步骤，可直接部署到任意 HTTPS 静态托管。
- **自带 API 网关**：`api/core.js` 是零依赖 CORS 网关，可运行在 Node.js 与 Cloudflare Workers；`server.mjs` 一条命令同时托管前端与 API。
- **账号登录**：支持网易云音乐 App 扫码登录或手动导入 Cookie，登录信息仅保存在当前浏览器。
- **无损校验**：请求无损及以上音质时，接口若只返回 MP3 或试听片段，任务直接失败，不会生成假无损文件。
- **多端部署**：本地 Node、Cloudflare Worker 全栈/仅 API、单文件云端 Worker、Render 均可。

> 当前版本：**v1.2.0**。完整改动见 [CHANGELOG.md](CHANGELOG.md)。

> 请仅下载你有权保存的音乐。本项目与网易云音乐官方无关，不提供绕过版权保护的功能。

## 界面预览

![云拾桌面端](docs/preview-desktop.png)

| 正在播放与同步歌词 | 评论 |
| --- | --- |
| <img src="docs/preview-player.png" alt="正在播放与同步歌词" width="520"> | <img src="docs/preview-comments.png" alt="评论" width="520"> |

| 移动端搜索 | 移动端正在播放 |
| --- | --- |
| <img src="docs/preview-mobile.png" alt="移动端" width="280"> | <img src="docs/preview-mobile-player.png" alt="移动端播放与歌词" width="280"> |

## 功能

- **搜索与解析**：单曲、歌单、专辑、艺人搜索与分页；自动识别分享链接与 `163cn.tv` 短链；艺人页支持热门 50 首与全部歌曲。
- **账号**：扫码登录、Cookie 导入、查看会员状态、复制登录信息用于跨设备迁移（仅发送到自己的设备）。
- **音质**：标准 / 较高 / 极高（MP3）与无损 / Hi-Res / 超清母带（FLAC）。下载与在线播放音质各自独立设置。
- **在线播放**：播放队列、上一首/下一首、暂停继续、进度拖动、媒体会话（锁屏控制）；只流式播放，不保存文件。
- **同步歌词**：LRC 逐行高亮与自动滚动，支持翻译合并；暂不支持逐字 YRC。
- **评论**：查看热门/最新评论与加载更多；登录后可发布评论（可能受网易云风控限制）。
- **批量下载**：并发 1–4、暂停/继续、取消、重试、刷新后恢复队列；显示阶段与字节进度。
- **元数据**：MP3 写入 ID3v2.3，FLAC 写入 Vorbis Comment，音频帧原样保留；可单独保存 `.lrc` 与封面。

## 快速开始

需要 Node.js 20+，运行时无需安装任何 npm 依赖。

```bash
node server.mjs
# 打开 http://localhost:8787
```

Windows 可直接双击 `start.bat`。`server.mjs` 同时提供静态前端与 `/api` 网关，应用会自动连接同源 API，无需填写地址。

手机局域网访问：双击 `start-mobile.bat`，按提示打开打印出的局域网地址；打不开时以管理员身份运行 `allow-firewall.bat` 放行 8787 端口。通过 `http://局域网IP` 访问时不能安装 PWA，也不能离线打开。

## 部署

应用内也附带说明页：`pwa/guide.html`（设置 →「部署与使用说明」）。

### Cloudflare Worker 全栈（推荐）

`wrangler.toml` 会把 `pwa/` 作为静态资源、`api/worker.js` 作为 `/api/*` 一起部署：

```bash
npm install -g wrangler
wrangler login
wrangler deploy
```

只部署 API：

```bash
wrangler deploy -c wrangler.api.toml
```

### 静态托管 + 独立 API

把 `pwa/` 上传到 GitHub Pages / Cloudflare Pages / Netlify / Vercel，然后部署一个 API 网关：

- 本项目的 Cloudflare Worker（`wrangler deploy -c wrangler.api.toml`）；
- 本项目的 `node server.mjs`（置于 HTTPS 反向代理后）；
- 或兼容的 [NeteaseCloudMusicApi](https://github.com/Binaryify/NeteaseCloudMusicApi) 服务。

在应用「设置 → API 网关」填写地址并「测试并保存」，或在部署前编辑 `pwa/config.js`：

```js
window.YUNSHI_CONFIG = {
  apiBase: 'https://yunshi-api.example.workers.dev',
  defaultQuality: 'lossless',
}
```

> 不要把登录 Cookie 发给不可信的公共网关，请优先使用自己部署的 API。

### 单文件云端 Worker（无需电脑）

用手机或任意电脑打开 Cloudflare 控制台创建 Worker，上传并 Deploy [dist/cloud-worker/worker.js](dist/cloud-worker/worker.js)（与 `dist/yunshi-cloud-worker-1.2.0.js` 内容相同），然后访问 Worker 的 HTTPS 地址即可安装为 PWA。

### 已用 GitHub Pages 托管 PWA

只需再部署一个 API-only Worker：上传并 Deploy [dist/api-worker/worker.js](dist/api-worker/worker.js)（与 `dist/yunshi-api-worker-1.2.0.js` 内容相同），然后把 Worker 地址填入应用「设置 → API 网关」。由于部分网络无法访问 `*.workers.dev`，也可以改用下面的 Render 备用方案，或给 Worker 绑定自定义域名。

### Render 免费 API（备用）

部署 `deploy/render/` 下的 `server.mjs` 与 `package.json`：Runtime 选 Node，Build 用 `npm install`，Start 用 `npm start`，Health Check Path 填 `/health`。免费实例 15 分钟无访问会休眠，首次访问需等待唤醒。

## API 网关

`api/core.js` 同时兼容 `/api/xxx` 与 `/xxx` 路径，CORS 开放，Cookie 通过 POST 请求体传递，不写入 URL 或日志。主要路由：

| 路由 | 作用 |
| --- | --- |
| `GET /health` | 健康检查 |
| `POST /cloudsearch`（`/search`） | 搜索 |
| `POST /song/detail`、`/playlist/detail`、`/playlist/track/all`、`/album` | 实体详情 |
| `POST /artists`、`/artist/top/song`、`/artist/songs` | 艺人信息与歌曲 |
| `POST /song/url/v1`、`/song/download/url/v1`、`/song/url` | 播放/下载地址 |
| `POST /lyric/new`（`/lyric`） | 歌词与翻译 |
| `POST /comment/music`、`/comment/hot`、`/comment` | 查看与发布评论 |
| `POST /login/qr/key`、`/qr/create`、`/qr/check`、`/user/account` | 扫码登录与账号 |
| `GET /audio?url=...`、`POST /resolve` | CDN 音频中转、短链解析（仅限网易云域名） |

网关不保存会话或任务。音频由浏览器直连网易云 CDN，只有 CORS 受限的节点才会经 `/audio` 中转。

## 目录结构

```text
pwa/                    可直接部署的静态 PWA
api/                    API 网关（core.js 与 Worker 入口）
server.mjs              本地 / 自托管 Node 服务器
deploy/render/          Render 部署包
docs/                   界面预览截图
tests/                  单元测试与冒烟测试
tools/                  构建脚本
dist/                   预构建发布包
wrangler.toml           全栈部署配置
wrangler.api.toml       仅 API 部署配置
start.bat                Windows 一键启动
start-mobile.bat        局域网访问启动
allow-firewall.bat      放行 8787 端口
```

## 构建与测试

```bash
npm test                 # Node 单元/集成测试（标签、歌词、Worker、部署包等）
npm run test:api         # 冒烟测试，需先运行 node server.mjs，会访问真实网易云接口
npm run build:cloud      # 生成单文件云端 Worker
npm run build:api        # 生成 API-only Worker
npm run build:render     # 生成 deploy/render/server.mjs
python tools/build_release.py  # 生成 pwa/fullstack/render 发布 zip
```

标签测试依赖 `ffmpeg` / `ffprobe`；仓库自带小型测试音频与封面。

## 已知限制

- 纯静态部署必须额外配置 API 网关，无法只靠静态文件跨域请求网易云接口。
- 会员音质取决于账号权益、版权与接口返回，部分歌曲无法获取所选音质。
- 在线播放 FLAC 需要浏览器支持解码，否则请改用 MP3 音质。
- 发布评论需要登录，且可能被网易云风控或验证码拦截；网关不包含绕过风控的能力。
- 浏览器可能限制连续下载，可允许站点「下载多个文件」或使用 Chromium 的文件夹保存；文件夹句柄不会跨刷新保留。
- 在线播放不缓存音频，离线只能打开应用外壳。
- 蓝牙耳机与系统媒体键通过 Media Session 控制播放：需先在页面内点击播放过一次，且受浏览器与系统支持情况影响；锁屏后若浏览器音频被系统回收，按键可能失效。

## 免责声明

- 本项目为个人学习、技术交流与个人备份工具，与网易云音乐及其关联公司无任何关系，未获其授权、认可或赞助。
- 本项目不提供任何音乐内容，也不存储或分发音乐文件；所有歌曲、封面、歌词、评论等内容的版权归原权利人所有。
- 请仅播放或下载你有权使用的内容，并遵守所在地法律法规与网易云音乐用户协议；因使用本项目产生的版权纠纷或账号风险由使用者自行承担。
- 本项目不提供绕过付费、会员权益、DRM 或版权保护的功能；登录 Cookie 仅保存在当前浏览器，不会上传到开发者服务器，请勿将 Cookie 交给不可信的第三方 API 网关。
- 本项目按“现状”提供，不保证功能可用性、音质、接口稳定性与数据安全；因使用或无法使用本项目造成的直接或间接损失，作者不承担责任。
- 本项目开发过程中使用了 AI 辅助，请注意甄别生成内容。

## 许可

本项目代码以 [MIT License](LICENSE) 开源，可自由使用、修改与再分发，请保留版权与许可声明。第三方库（如二维码渲染使用的 qrcode-generator）的许可见各自目录中的许可文件。

## 第三方与声明

- 二维码渲染使用 [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)（MIT），许可证见 `pwa/vendor/qrcode.LICENSE.txt`。
- 本项目仅用于个人学习与备份你有权保存的音乐，不提供绕过付费/版权保护的能力。
- 本项目开发过程中使用了 AI 辅助，请注意甄别生成内容。
