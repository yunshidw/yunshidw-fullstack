# 为 yunshidw.github.io 部署 API：Render 免费版（不依赖 workers.dev）

> **注意：Render 官方说明免费套餐无需信用卡，但部分账号/地区在注册或创建 Web Service 时仍可能被要求绑定支付方式。** 如果你没有信用卡或不想绑定，请改用不需要信用卡的方案：[给已有 Cloudflare Worker 绑定免费域名](free-domain-worker.md)。Worker 本身已经部署成功，只是 `workers.dev` 在当前网络不可达。

你的 PWA 已经在 GitHub Pages：<https://yunshidw.github.io/>。Cloudflare Worker 实际已经部署成功，但 `*.workers.dev` 在当前网络无法访问，所以这里提供 Render 作为备选平台。

本教程使用 **Render 的免费 Web Service**：

- 免费、无需信用卡；
- 自动分配 `https://<服务名>.onrender.com` 的 HTTPS 地址；
- 可直接从 GitHub 仓库部署，不需要命令行；
- 我们实测 `onrender.com` 在当前网络可以访问。

代价是：免费服务 **15 分钟无访问会休眠**，再次访问需要约 30–60 秒唤醒。第一次打开较慢是正常现象，不是部署失败；后面会给出处理办法。

最终结构：

```text
浏览器 / 手机
  ├─ PWA 页面       → https://yunshidw.github.io/
  └─ API 请求       → https://yunshi-api.onrender.com/health 等
                         ↓
                     网易云音乐接口
```

部署包只有两个文件：

| 文件 | 用途 |
| --- | --- |
| [`deploy/render/server.mjs`](../deploy/render/server.mjs) | 单文件 Node API 服务（已内嵌网关代码） |
| [`deploy/render/package.json`](../deploy/render/package.json) | 告诉 Render 用 `npm start` 启动 |

也提供了压缩包：[`dist/yunshi-render-api-1.0.4.zip`](../dist/yunshi-render-api-1.0.4.zip)。

---

## 一、准备 GitHub 仓库

1. 登录 GitHub，点击右上角 **+ → New repository**。
2. 仓库名填：

   ```text
   yunshi-api
   ```

3. 可以选择 Public（公开）或 Private（私有）；公开仓库的免费 GitHub Actions 分钟数更宽裕。这里不要求必须公开。
4. 点击 **Create repository**。
5. 在空仓库页面点击 **Add file → Upload files**，上传下面两个文件（在项目根目录的 `deploy/render/` 里）：

   - `server.mjs`
   - `package.json`

   确保它们位于仓库**根目录**，不是子文件夹里。
6. 点击 **Commit changes** 提交。

> 如果用手机不方便上传文件，也可以在 GitHub 里点 **Add file → Create new file**，文件名填 `server.mjs`，打开本地文件内容全选复制粘贴进去；同样再创建 `package.json`。文件约 28 KB。

---

## 二、在 Render 创建免费 Web Service

1. 打开 <https://dashboard.render.com/>，使用 GitHub 账号登录或注册（不需要信用卡）。
2. 点击右上角 **New + → Web Service**。
3. 按提示连接 GitHub，授权 Render 访问你的 GitHub 仓库。
4. 选择刚才创建的仓库 **yunshi-api**。
5. 按下面填写：

   | 设置项 | 值 |
   | --- | --- |
   | Name | `yunshi-api`（如果被占用，可加后缀） |
   | Region | **Singapore**（离国内较近） |
   | Branch | `main` |
   | Runtime | **Node** |
   | Build Command | `npm install` |
   | Start Command | `npm start` |
   | Instance Type | **Free** |

6. 展开 **Advanced**（如果界面有这个按钮），把 **Health Check Path** 填成：

   ```text
   /health
   ```

   这一步很重要：API-only 服务的根路径 `/` 会返回 404，只有 `/health` 才是健康检查地址。

7. 点击 **Create Web Service**，等待构建和部署完成。
8. 部署日志中应出现类似：

   ```text
   Yunshi API listening on http://0.0.0.0:10000
   ```

9. 在服务页面找到访问地址，类似：

   ```text
   https://yunshi-api.onrender.com
   ```

   实际地址以 Render 页面显示的为准（名称重复时后面会带随机后缀）。

---

## 三、验证 API

在浏览器打开：

```text
https://yunshi-api.onrender.com/health
```

（换成你实际的服务地址。）

第一次访问如果服务在休眠，可能需要等待 30–60 秒；页面一直转圈属于正常唤醒过程。唤醒后应显示：

```json
{"ok":true,"service":"yunshi-api","version":"1.0.4"}
```

也可以访问：

```text
https://yunshi-api.onrender.com/api/health
```

返回同样的 JSON。

> 同样提醒：打开根路径 `https://yunshi-api.onrender.com/` 会返回 `{"code":404,"msg":"未知接口：/"}`，这是 API-only 服务的正常行为，不是部署失败。

---

## 四、把 API 接到 GitHub Pages 的 PWA

1. 打开 <https://yunshidw.github.io/>。
2. 进入「设置 → API 网关」。
3. 填写 Render 服务的根地址（不要加 `/api`）：

   ```text
   https://yunshi-api.onrender.com
   ```

4. 点击 **测试并保存**。
5. 状态应变为 **已连接 · 云拾网关**。

如果提示“连接异常”，通常只是服务正在从休眠中唤醒：

- 先在浏览器直接打开 `https://yunshi-api.onrender.com/health`；
- 等到出现 `{"ok":true,...}`；
- 回到 PWA 再点一次「测试并保存」。

之后搜索、解析、登录和下载都会使用这个 API。登录仍推荐：点击「扫码登录」后截图二维码，在网易云音乐 App 的「扫一扫 → 相册」中选择截图并确认；或者从电脑端导入登录信息。

---

## 五、免费休眠与保持唤醒（可选）

Render 免费 Web Service 的规则：

- 连续 15 分钟没有访问会休眠；
- 下一次请求会自动唤醒，通常需要约 30–60 秒；
- 每个工作区每月有 750 个免费实例小时。

如果你觉得“每次隔一段时间用都要等一分钟”不方便，可以选择：

1. **接受冷启动**：每次使用前先打开一次 `/health` 等它唤醒，再打开 PWA。最省事，不需要额外服务。
2. **升级到付费实例**：Render 的付费实例不会休眠，但需要付费。
3. **定时 ping 保持唤醒**：用一个定时任务每 10 分钟访问一次 `/health`。如果你有 GitHub 仓库，可以添加一个免费的 GitHub Actions 定时工作流，例如在 API 仓库创建 `.github/workflows/keepalive.yml`：

   ```yaml
   name: keep-yunshi-api-awake
   on:
     schedule:
       - cron: "*/10 * * * *"
     workflow_dispatch:
   jobs:
     ping:
       runs-on: ubuntu-latest
       steps:
         - name: Ping Render API
           run: curl -fsS --max-time 120 https://yunshi-api.onrender.com/health
   ```

   把 URL 换成你的实际地址。公开仓库使用 GitHub Actions 免费；定时任务偶尔会有几分钟延迟，属于正常情况。Render 免费实例的 750 小时大约刚好覆盖整月，若担心超出可以降低 ping 频率，或只在使用时段保持唤醒。

---

## 六、常见问题

### 页面一直转圈 / 提示超时

先确认是不是 Render 在休眠唤醒。直接访问 `/health` 等一分钟。如果一分钟后仍无响应，进入 Render 服务页面的 **Logs** 查看是否有启动错误。

### Render 显示 Health check failed

检查 **Health Check Path** 是否填成了 `/health`，而不是 `/`。API-only 服务的 `/` 是 404。

### PWA 连接失败，但 `/health` 能打开

1. 确认 PWA 里填的是 `https://<服务名>.onrender.com`，不带 `/api`、不带尾部斜杠。
2. 确认页面是 HTTPS。
3. 在 PWA 中重新点「测试并保存」；之前保存的是 Cloudflare 的旧地址时，一定要改成新地址。

### 部署失败，日志里 Node 版本或启动命令错误

确认仓库根目录有 `package.json` 和 `server.mjs`，且 Start Command 是 `npm start`、Build Command 是 `npm install`。

### 部分无损歌曲提示音频请求失败

确保 Render 使用的是本教程提供的最新 `server.mjs`。它包含备用 CDN 节点和 `/audio` 中转逻辑。Render 免费实例带宽和冷启动可能影响大文件下载；如果失败可以重试。

### 以后更新 API

在 GitHub 上替换 `server.mjs` 并提交，Render 会自动重新部署。地址一般保持不变。若换成了新的 Render 服务地址，记得在 PWA 设置里更新。

---

## 七、为什么不继续用 workers.dev

Cloudflare Worker 本身已经部署成功；通过外部中转访问 `/health` 能拿到 `{"ok":true,"service":"yunshi-api","version":"1.0.4"}`。但在当前网络，`workers.dev` 域名本身无法正常解析/访问，所以 PWA 和浏览器都会超时。Render 的 `onrender.com` 地址在当前网络可访问，因此这里用 Render 作为 API 托管。

如果以后你购买了域名，也可以给 Render 或 Cloudflare Worker 绑定自定义域名；但使用 Render 时不需要域名也能先跑起来。
