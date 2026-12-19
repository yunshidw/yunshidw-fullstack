# 为 yunshidw.github.io 部署 API 网关（Cloudflare Workers）

你的 PWA 已部署在 GitHub Pages：<https://yunshidw.github.io/>。GitHub Pages 只能提供静态文件，不能转发网易云接口请求（浏览器跨域限制 + 登录 Cookie），所以还需要一个 **HTTPS API 网关**。

本教程使用 **Cloudflare Workers 免费版** 部署云拾的 API-only 单文件版本。部署完成后：

```text
手机/电脑浏览器
   ├─ PWA 页面          → https://yunshidw.github.io/   （GitHub Pages，静态）
   └─ API 请求 /health  → https://yunshi-api.<你的子域>.workers.dev
                              ↓
                          网易云音乐接口
```

- API 文件：[dist/yunshi-api-worker-1.0.4.js](../dist/yunshi-api-worker-1.0.4.js)，约 26 KB，只包含 API 网关，不包含前端页面。
- 只需要一次部署，之后不需要电脑保持开机，也不需要再运行 Node 服务。
- API 网关不保存 Cookie、不保存任务、不保存音频。

> 下文的 `<你的子域>` 是 Cloudflare 分配给你的 workers.dev 子域，不是固定值。请以你在控制台看到的地址为准。

---

## 一、准备

1. 一个 Cloudflare 账号（免费注册）：<https://dash.cloudflare.com/sign-up>
2. 教程文件：[dist/yunshi-api-worker-1.0.4.js](../dist/yunshi-api-worker-1.0.4.js)。把它下载到电脑或手机，后面要复制其中的全部内容。
3. 你的 PWA 已能在浏览器打开：<https://yunshidw.github.io/>。

如果你打算在手机上操作，也可以完成：API-only 文件只有约 26 KB，复制粘贴很轻松。

---

## 二、方案 A：Cloudflare 控制台部署（推荐，无需 Node）

### 1. 登录控制台

打开 <https://dash.cloudflare.com/> 并登录。第一次使用 Workers 时，控制台可能会要求你先设置一个 **workers.dev 子域**，按提示设置即可（例如 `yunshidw`，最终地址会变成 `https://yunshidw.workers.dev` 下的某个名称）。

### 2. 创建 Worker

在左侧进入 **Workers & Pages**（中文界面可能是“Workers 和 Pages”）。

> **新版控制台没有单独的“Create Worker”入口是正常的。** Cloudflare 把 Workers 和 Pages 合并后，统一入口叫 **Create application / 创建应用程序**。进入后在选择模板页面里才会看到 **Create Worker / Start with Hello World!**。

点击 **Create application / 创建应用程序**，然后在模板选择页面：

- 选择 **Create Worker**（有的界面显示为 **Start with Hello World! / 从 Hello World 开始**），或
- 在模板列表里找到 Hello World 模板并部署。

给 Worker 起一个名字，例如：

```text
yunshi-api
```

然后点击 **Deploy / 部署**。此时会先部署一个默认的 Hello World 模板，不用管它，下一步会替换代码。

如果你找不到“Create application”，可以直接打开这个官方直达链接：

```text
https://dash.cloudflare.com/?to=/:account/workers-and-pages/create
```

登录并选择账号后，它会直接进入创建页面。也可以从 **Account Home（账户首页）→ Developer Platform（开发者平台）** 里找到同一个入口。

如果页面按钮是灰色的、完全看不到入口，先尝试：换用 Chrome/Edge、关闭浏览器插件或用无痕窗口、在手机上切换到“桌面版网站”、确认邮箱已完成验证，并确认当前选中的是正确的 Cloudflare 账号。

### 3. 粘贴 API 网关代码

1. 进入刚创建的 Worker。
2. 点击右上角的 **Edit code / 编辑代码**。
3. 在代码编辑器中按 `Ctrl+A` 全选，删除默认模板的全部内容。
4. 打开 `dist/yunshi-api-worker-1.0.4.js`，全选并复制，粘贴到编辑器中。
5. 确认文件名是 `worker.js`（或控制台默认的入口文件），点击 **Deploy / 部署**。

部署通常几秒内完成。如果控制台提示保存成功，继续下一步。

> 如果粘贴后部署时报语法错误，99% 是复制不完整。请重新全选源文件、重新复制并完全覆盖编辑器内容。文件开头的注释不需要删除。

### 4. 复制 Worker 地址

部署成功页面会给出类似地址：

```text
https://yunshi-api.<你的子域>.workers.dev
```

也可以在 Worker 概览页或 **Settings → Domains & Routes** 中找到。把它记下来。

注意：这里要填的是 **Worker 根地址，不要加 `/api`**。API-only 版本同时支持根路径和 `/api` 前缀，但填根地址最不容易出错。

### 5. 验证 API 是否正常

在浏览器中新开标签页，访问：

```text
https://yunshi-api.<你的子域>.workers.dev/health
```

正常情况下应看到类似 JSON：

```json
{"ok":true,"service":"yunshi-api","version":"1.0.4"}
```

如果能看到这个 JSON，说明 Worker 已经部署成功、CORS 正常，可以进入下一步。

也可以顺便验证：

```text
https://yunshi-api.<你的子域>.workers.dev/api/health
```

同样应返回上面的 JSON。

> **重要：API-only 版访问根路径 `/` 会返回 `{"code":404,"msg":"未知接口：/"}`，这是正常的，不是部署失败。** 该版本只为 PWA 提供 API，不提供网页，所以“运行地址”要看 `/health`，不是 `/`。Cloudflare 编辑器里的 Preview（预览）只代表编辑器中代码的运行结果；必须点击 **Deploy** 后，公共的 `https://<worker>.<子域>.workers.dev` 地址才会更新。请从 Worker 概览页复制这个公共地址，而不是编辑器里的预览链接。

### 6. 把 API 地址填到 PWA

1. 打开 <https://yunshidw.github.io/>。
2. 进入左侧（手机底部导航）的「设置」。
3. 找到「API 网关」输入框，填入 Worker 根地址，例如：

   ```text
   https://yunshi-api.<你的子域>.workers.dev
   ```

   不要填 `192.168.x.x`，不要填 `localhost`，也不要加 `/api`。
4. 点击 **测试并保存**。
5. 状态应变成 **已连接 · 云拾网关**。

如果显示“连接异常”，请对照本文最后的「常见问题」排查。

### 7. 首次使用确认

- 回到「搜索与解析」，搜索一个歌手或歌曲，确认能加载结果。
- 在「设置 → 账号与会员」中登录：
  - **扫码登录**：点击后截图二维码，在网易云音乐 App 的「扫一扫」右上角选择「相册」，选择截图并确认；手机自扫自屏用这个方法。
  - 或导入 Cookie：在电脑端登录后，点击「复制登录信息」，发送到手机后粘贴到「手动导入 Cookie」。
- 选择音质后下载一首歌，确认能进入下载队列并完成。
- 之后可以用浏览器菜单把 <https://yunshidw.github.io/> 安装为 PWA。

---

## 三、让 API 地址永久生效（可选但推荐）

在「设置」里保存的 API 地址只对当前浏览器有效。如果你希望**任何设备打开 GitHub Pages 后都自动使用同一个 API**，可以在 GitHub 仓库里修改：

```js
// config.js
window.YUNSHI_CONFIG = {
  apiBase: 'https://yunshi-api.<你的子域>.workers.dev',
  defaultQuality: 'lossless',
}
```

修改后提交，GitHub Pages 会自动重新发布，通常等 1–2 分钟。然后刷新 PWA。应用会读取这个地址；如果浏览器本地曾经保存过设置，会以本地设置优先，必要时到「设置」里重新点一次「测试并保存」。

> `config.js` 是公开文件，Worker 地址也不是密码。真正需要保密的是你的网易云 Cookie，它只保存在浏览器本地。

---

## 四、方案 B：Wrangler 命令行部署（可选）

如果你已经安装了 Node.js 20+，也可以用仓库自带的 Wrangler 配置部署 API-only Worker：

```powershell
# 在项目根目录
npm install -g wrangler
wrangler login
wrangler deploy -c wrangler.api.toml
```

- `wrangler.api.toml` 使用 `api/worker.js`，入口与单文件版等价。
- 部署后地址仍然是 `https://<name>.<子域>.workers.dev`。
- 以后更新代码后，再次执行 `wrangler deploy -c wrangler.api.toml` 即可，Worker 地址不变。

如果你希望从源码生成 API-only 单文件：

```powershell
node tools/build_api_worker.mjs
# 输出 dist/yunshi-api-worker-1.0.4.js
```

---

## 五、部署后检查清单

- [ ] `https://<worker>/health` 返回 `{"ok":true,"service":"yunshi-api",...}`
- [ ] PWA「设置 → API 网关」显示「已连接 · 云拾网关」
- [ ] 搜索能返回结果
- [ ] 个人账号登录成功，会员标识显示正确
- [ ] 音质选择正常；无损及以上若接口不返回 FLAC，会明确提示失败而不是生成假 flac
- [ ] 可以下载一首歌，队列显示完成
- [ ] 需要的话，在手机/电脑上安装为 PWA

---

## 如果 workers.dev 在你的网络打不开

这是一个常见情况：Worker 已经部署成功，Cloudflare 控制台里的预览也能看到 API 返回的 404 JSON，但浏览器访问 `https://<worker>.<子域>.workers.dev/health` 一直超时。原因通常是当前网络无法正常访问 `workers.dev`（该域名可能被 DNS 污染或网络屏蔽），与 Worker 代码无关。

判定方法：

- 浏览器访问 `workers.dev` 下的任何地址都超时；
- 在 Cloudflare 控制台的编辑器中预览代码时，API 路由能正常返回 JSON；
- 换一个网络后可能恢复，或者通过外部在线代理访问 `/health` 能看到 `{"ok":true,"service":"yunshi-api",...}`。

### 解决方法：给 Worker 绑定自定义域名

只要有一个能接入 Cloudflare 的域名，就可以完全绕开 `workers.dev`：

1. 把域名接入 Cloudflare：在 Cloudflare 控制台选择 **Add a domain / 添加域**，按提示把域名注册商处的 Nameserver 改成 Cloudflare 分配的两条 NS，等待域名状态变为 Active。
2. 进入你的 Worker → **Settings → Domains & Routes**。
3. 点击 **Add → Custom Domain**，填入例如 `api.example.com`。
4. 等待 Cloudflare 自动创建 DNS 记录并签发证书（通常几分钟内）。
5. 浏览器访问：

   ```text
   https://api.example.com/health
   ```

   能看到健康检查 JSON 后，把 PWA 的「设置 → API 网关」改为：

   ```text
   https://api.example.com
   ```

   仍然不要加 `/api`。

如果域名已经托管在 Cloudflare，直接从第 2 步开始即可。

> 没有域名时，可以购买一个便宜域名，或使用支持自定义 Nameserver 的免费域名（稳定性和审核政策需自行评估）。另一种选择是把 API 部署到当前网络可访问的其他平台。不要用公共反向代理转发带 Cookie 的 API 请求。

---

## 六、免费额度、安全与限制

- Cloudflare Workers 免费套餐每天有一定请求额度，个人使用通常足够；具体以 Cloudflare 当前套餐为准。
- API 网关是无状态的：**不会保存** Cookie、账号、下载任务或音频文件。
- 浏览器会把 Cookie 放在请求体里发给 Worker，Worker 再转发给网易云；Worker 不写日志、不落盘。
- 日志里也不应该打印 Cookie、账号或完整请求体。
- Worker 的 `/audio` 中转只允许网易云 CDN 域名，避免被当作任意代理。
- CORS 使用 `Access-Control-Allow-Origin: *`，这是为了让任意 GitHub Pages 源都能调用；API 地址本身不是秘密。
- 少数 FLAC 文件因 CDN 不返回 CORS 头会通过 Worker 的 `/audio` 中转；如果使用 Cloudflare 免费套餐，大文件/慢网络可能受 Worker 请求时长限制。

---

## 七、常见问题

### 填哪个 API 地址？

API-only 单文件版填 **Worker 根地址**：

```text
https://yunshi-api.<你的子域>.workers.dev
```

如果误填成 `.../api`，API-only 版虽然也支持 `/api/health`，但为了之后不乱，建议统一用根地址。

（只有用「PWA + API 合一的单文件云端版」时才填 `https://<worker>/api`，因为那个文件把根路径留给页面。本教程使用的是 API-only 版，不用加 `/api`。）

### 打开地址提示 `No workers bound to this worker`

这个提示表示访问的 `workers.dev` 主机名没有绑定到一个已部署的 Worker，不是页面或 API 代码本身出错。按顺序检查：

1. 进入该 Worker → **Deployments**，确认最新部署是成功状态；只在编辑器里保存或预览不会上线，需要点击 **Deploy**。
2. 进入 **Settings → Domains & Routes**，确认 `workers.dev` 路由存在并已启用；首次使用 Workers 的账号需要先设置 workers.dev 子域。
3. 从 Worker 概览页复制完整地址 `https://<worker>.<子域>.workers.dev`，不要使用编辑器 Preview 链接或自己拼接的子域。
4. 如果你在编辑器里上传的文件不是入口文件（默认通常为 `worker.js`），删除模板文件后重新上传项目里的 `dist/yunshi-api-worker-1.0.4.js` 内容到 `worker.js`，再点击 **Deploy**。
5. 如果该账号的 `workers.dev` 被当前网络屏蔽，也可能表现为打不开或超时；此时请改用自定义域名，或按照本项目的 Render 教程部署 API。

### 打开 Worker 地址超时 / 无法访问，但编辑器预览能看到 404 JSON

按顺序检查：

1. 你访问的是不是 **`/health`**？根路径 `/` 的 404 是 API-only 版的正常响应，不代表地址不可用。
2. 你是否已经点击 **Deploy**？只在编辑器里点 Preview 不会更新公共地址。
3. 复制的是不是 Worker 概览页的 `https://<worker>.<子域>.workers.dev` 地址，而不是编辑器里的预览链接？预览链接只适合在控制台内使用。
4. 进入 Worker → **Settings → Domains & Routes**，确认存在 `workers.dev` 路由；如果被关闭，启用它并保存。
5. 换用手机流量或其他 Wi-Fi 再试一次。`*.workers.dev` 在部分网络或地区可能无法访问或连接超时；如果 Dashboard 预览正常、公共地址超时，这通常不是你代码的问题。
6. 如果是网络无法访问 `workers.dev`，可以给 Worker 绑定一个自定义域名（在 Cloudflare 中接入域名后添加 Custom Domain），或者把 API 部署到当前网络可访问的其他 HTTPS 主机。不要使用来路不明的公共 API 网关。

### 提示“无法连接 API 网关”或 404

1. 在浏览器直接打开 `<API 地址>/health`，确认能看到 JSON。
2. 检查 PWA 里填的地址是否多了尾部斜杠、少了 `https://`、拼错 Worker 名称。
3. 刚部署完的 Worker 可能需要等几十秒生效，稍后重试。
4. 如果 `/health` 返回 404，检查是否把 PWA 地址和 Worker 地址填反了。

### 浏览器提示 CORS / “No Access-Control-Allow-Origin”

- 正确部署的 Worker 会对 `/health` 和所有 API 返回 `Access-Control-Allow-Origin: *`。
- 用浏览器开发者工具查看请求是否打到了 Worker，而不是 `yunshidw.github.io`。
- 确认粘贴的是完整的 `yunshi-api-worker-1.0.4.js` 并已重新 Deploy。

### Worker 报 1101 或其他脚本错误

代码粘贴不完整。重新打开 `dist/yunshi-api-worker-1.0.4.js`，全选复制，覆盖编辑器内容后重新 Deploy。

### API 正常但无损下载失败

先确认账号已登录、具备 SVIP 权益、歌曲本身有无损资源。应用对无损及以上会严格检查 FLAC 与试听标记；返回 MP3 或试听片段时会直接失败，这是预期行为，不是 API 部署问题。

### 部分音频提示“音频文件请求失败”

确认 Worker 是最新版本（包含 `/audio` 路由和备用 CDN 逻辑）。刷新 PWA 后重试；如果仍失败，检查 Worker 日志。正常情况下，多数 FLAC 会先尝试备用 CDN 节点，不一定经过 Worker。

### 更新 API 代码

打开 Cloudflare 控制台里的 Worker → **Edit code**，用新版文件覆盖全部内容 → **Deploy**。Worker 地址保持不变。之后刷新 PWA 即可，不需要重新填写 API 地址。

### 手机端看不到“安装应用”

- 必须通过 HTTPS 访问：你的 GitHub Pages 地址就是 HTTPS。
- Android Chrome / Edge：菜单 →「安装应用」或「添加到主屏幕」。
- iPhone Safari：分享 →「添加到主屏幕」。
- 如果之前装过旧版本，确认刷新后 Service Worker 已更新；必要时清除站点数据后重新打开。

---

## 八、相关文件

| 文件 | 用途 |
| --- | --- |
| `dist/yunshi-api-worker-1.0.4.js` | 本教程使用的 API-only 单文件 Worker |
| `dist/yunshi-cloud-worker-1.0.4.js` | PWA + API 合一的单文件 Worker（另一个方案，不需要 GitHub Pages） |
| `api/worker.js`、`api/core.js`、`api/crypto.js` | API 网关源码 |
| `wrangler.api.toml` | 命令行部署 API-only Worker 的配置 |
| `tools/build_api_worker.mjs` | 从源码生成 API-only 单文件 |
| `README.md` | 项目总说明与手机端使用说明 |

部署完成后，你的 PWA（<https://yunshidw.github.io/>）与 API（`https://yunshi-api.<你的子域>.workers.dev`）一起工作；日常使用不再依赖电脑。
