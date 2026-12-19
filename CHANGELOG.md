# 更新日志

## v1.2.0（2026-12-19）

**改进**

- Media Session：播放/暂停/上一首/下一首/停止与快进快退控制更可靠，蓝牙耳机与系统媒体键可直接控制播放。
- 媒体会话在首次播放前即注册，锁屏/通知栏的播放控制更早可用；修复了耳机「播放」键可能误触发暂停的问题。
- 锁屏进度条与系统媒体面板会同步当前歌曲的播放位置与总时长。
- 停止播放时清除媒体会话元数据，避免锁屏残留旧歌曲信息。
- 新增 MIT 许可证（`LICENSE`）与完整免责声明，发布包同步附带许可文件。

**升级提示**

- 本次仅涉及 PWA 前端；API 网关与 v1.1.0 兼容，可一并更新到 v1.2.0。
- PWA Service Worker 缓存版本：`yunshi-v1.2.0`。

**验证**

- Node 24 项测试通过；蓝牙耳机按键需在真机上手动验证（取决于浏览器与系统对 Media Session 的支持）。

**交付文件**：`dist/` 下的 `yunshi-pwa-1.2.0.zip`、`yunshi-fullstack-1.2.0.zip`、`yunshi-cloud-worker-1.2.0.js`、`yunshi-api-worker-1.2.0.js`、`yunshi-render-api-1.2.0.zip`。

## v1.1.0（2026-12-19）

**新增**

- 在线播放：播放队列、上一首/下一首、暂停继续、进度拖动、正在播放面板、Media Session 锁屏控制。
- 独立在线播放音质设置（默认极高 MP3），严格校验：请求无损却只返回 MP3 或试听片段时停止并提示，不静默降级。
- 同步歌词：LRC 逐行高亮与自动滚动，支持多时间戳、翻译合并。
- 评论：查看热门/最新评论、加载更多；登录后可发布评论（最多 140 字）。
- API 网关新增 `/comment/music`、`/comment/hot`、`/comment` 路由。
- 桌面端与移动端播放器、歌词、评论界面适配。

**升级提示**

- 评论功能需要 API 网关 v1.1.0；部署过旧版 Worker、`server.mjs` 或 Render 包时，请用 v1.1.0 对应文件重新部署。
- 仅更新 PWA 时在线播放与歌词仍可用，评论会加载失败。
- PWA Service Worker 缓存版本：`yunshi-v1.1.0`。

**已知限制**

- 发布评论可能被网易云风控、验证码或账号限制拦截。
- 歌词为逐行同步，不含逐字 YRC；在线播放不缓存音频。
- 评论暂不支持删除、回复与点赞。

**验证**

- 24 项 Node 测试通过；Edge + Playwright 完成桌面与移动端在线播放、歌词、评论加载、音质严格失败等流程验证。
- 使用真实账号发布评论未在自动化测试中执行。

**交付文件**：`dist/` 下的 `yunshi-pwa-1.1.0.zip`、`yunshi-fullstack-1.1.0.zip`、`yunshi-cloud-worker-1.1.0.js`、`yunshi-api-worker-1.1.0.js`、`yunshi-render-api-1.1.0.zip`。

## v1.0.4

**新增**

- 单文件 Cloudflare Worker 云端版（PWA + API 合一）。
- API-only Worker，配合 GitHub Pages 等静态托管。
- Render 免费 API 部署包与 `deploy/render/`。
- 可直接上传的 `dist/cloud-worker/worker.js`、`dist/api-worker/worker.js` 入口文件。
- 手机端与部署文档完善；Node.js 最低版本提升至 20。

**改进**

- 备用 CDN 节点与 API `/audio` 中转，解决部分 FLAC 节点缺少 CORS 头的问题。
- 下载队列支持并发、暂停、取消、重试与刷新后恢复。
