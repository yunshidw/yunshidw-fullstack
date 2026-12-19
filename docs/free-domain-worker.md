# 不绑定信用卡的可行方案：免费域名 + 已有 Cloudflare Worker

Rend‌er 虽然官网写着免费 Web Service 无需信用卡，但部分账号/地区在注册或创建服务时仍会被要求绑定支付方式。如果你不想绑定信用卡，可以继续使用**已经部署成功的 Cloudflare Worker**，只给它换一个能在当前网络访问的域名。

Worker 本身已经验证正常：通过外部中转访问 `https://yunshi-api.lrldxb.workers.dev/health` 返回 `{"ok":true,"service":"yunshi-api","version":"1.0.4"}`。问题只是 `*.workers.dev` 在当前网络无法访问，所以给它绑定一个自定义域名即可绕过。

本教程使用 [DigitalPlat FreeDomain](https://domain.digitalplat.org/) 提供的免费域名（`.dpdns.org`、`.qzz.io`、`.us.kg` 等），它支持设置自定义 Nameserver，可以接入 Cloudflare，不需要信用卡。

> 免费域名属于第三方免费服务，稳定性和审核政策可能变化，不适合关键业务。如果之后有条件，可以随时换成自己购买的域名，Worker 配置不受影响。

整体流程：

```text
DigitalPlat 免费域名
        ↓ 修改 NS
Cloudflare 托管该域名（Free 计划）
        ↓ 添加 Custom Domain
已有 Worker：yunshi-api
        ↓
https://api.你的免费域名/health
```

---

## 第 1 步：准备想要的域名

先想好一个完整域名，例如：

```text
yunshidw.dpdns.org
```

下面的示例统一使用 `yunshidw.dpdns.org`，你注册时把前缀换成自己喜欢的名字，并选择页面上实际可用的后缀（`.dpdns.org`、`.qzz.io`、`.us.kg` 等）。

注意：

- 只需要注册这一个完整子域名，不要把整个 `dpdns.org` 加进 Cloudflare。
- 如果某个后缀提示不可用或无法添加，换一个后缀再试。

---

## 第 2 步：先在 Cloudflare 添加域名，拿到 Nameserver

1. 打开 <https://dash.cloudflare.com/> 并登录你已有的 Cloudflare 账号。
2. 在首页点击 **Add a domain / 添加站点**。
3. 输入完整域名：

   ```text
   yunshidw.dpdns.org
   ```

4. 选择 **Free / 免费** 计划。
5. Cloudflare 会给出两条 Nameserver，形如：

   ```text
   alex.ns.cloudflare.com
   maya.ns.cloudflare.com
   ```

   把它们记录下来。不同账号分配的名字不同，以你页面显示的为准。
6. 先不要关掉这个页面。此时 Cloudflare 会等待你把域名的 NS 指向它。

---

## 第 3 步：在 DigitalPlat 注册域名并填写 Cloudflare 的 NS

1. 打开 <https://dash.domain.digitalplat.org/>。
2. 注册或登录。它可能要求：

   - 邮箱验证；
   - 绑定 GitHub 账号完成身份验证（KYC）；
   - 如果注册页还要求填写 Nameserver，就先填 Cloudflare 给出的两条；没有的话留空，之后再改。

3. 在域名搜索/注册页面输入 `yunshidw.dpdns.org` 或相同前缀加其他后缀，选择一个可用的域名注册。
4. 注册完成后，进入该域名的管理页面，找到 **Nameserver / DNS Servers / NS** 设置。
5. 把 Nameserver 改成 Cloudflare 给出的两条并保存。

> 如果 DigitalPlat 的注册流程要求你先填 NS，就先把第 2 步得到的两条 Cloudflare NS 填进去；如果注册后再改也可以，最终一定要指向 Cloudflare 的 NS。

---

## 第 4 步：等待 Cloudflare 域名生效

回到 Cloudflare 的域名页面，等待状态变为 **Active / 活动**。

- 通常几分钟到几十分钟；
- 有时可能需要几小时，最多不超过 24 小时；
- 如果较长时间没有生效，回到 DigitalPlat 检查 NS 是否填写正确、是否已经保存。

域名变为 Active 后，Cloudflare 会自动为该域名提供 DNS 解析和证书管理。

---

## 第 5 步：给已有 Worker 绑定自定义域名

1. 进入 **Workers & Pages**，打开之前创建的 Worker：`yunshi-api`。
2. 进入 **Settings → Domains & Routes**。
3. 点击 **Add → Custom Domain**。
4. 输入一个子域名，例如：

   ```text
   api.yunshidw.dpdns.org
   ```

   前面是 `api`，后面是你注册并接入 Cloudflare 的完整域名。
5. 点击添加，等待 Cloudflare 自动创建 DNS 记录和证书，状态变为 Active。
6. 在浏览器中打开：

   ```text
   https://api.yunshidw.dpdns.org/health
   ```

   如果看到：

   ```json
   {"ok":true,"service":"yunshi-api","version":"1.0.4"}
   ```

   就说明域名和 Worker 已经打通。

> 不需要重新部署 Worker，API-only Worker 支持根路径和 `/api` 前缀；但这个地址要填 Worker 的根地址，不要加 `/api`。

---

## 第 6 步：修改 PWA 的 API 地址

1. 打开 <https://yunshidw.github.io/>。
2. 进入「设置 → API 网关」。
3. 填：

   ```text
   https://api.yunshidw.dpdns.org
   ```

4. 点击 **测试并保存**。
5. 状态变为「已连接 · 云拾网关」后，搜索、解析、下载、歌词和封面即可正常使用。

之前填的 `yunshi-api.lrldxb.workers.dev` 可以不再使用。登录方式不变：扫码登录后截图二维码，用网易云音乐 App 的「扫一扫 → 相册」识别；或复制登录信息后粘贴导入。

---

## 常见问题

### Cloudflare 添加域名提示不支持或一直不生效

- 确认注册的是 DigitalPlat 提供的免费域名，而不是不存在的名字；
- 确认 Cloudflare 中添加的是**完整子域名**（例如 `yunshidw.dpdns.org`），不是根域 `dpdns.org`；
- 确认 DigitalPlat 里的 NS 和 Cloudflare 给出的两条完全一致；
- 换一个后缀（例如从 `.us.kg` 换成 `.dpdns.org`）再试；
- 免费域名服务可能会限制新注册，遇到不可用可以换时间或其他免费域名服务商。

### Custom Domain 添加失败

- 必须等 Cloudflare 域名状态先变成 Active；
- 添加的 `api.yunshidw.dpdns.org` 必须位于已接入 Cloudflare 的 `yunshidw.dpdns.org` 区域内；
- 如果已经手动创建过同名 DNS 记录，先删除冲突记录再添加 Custom Domain。

### 域名生效了，但 PWA 还是连不上

1. 先在浏览器直接打开 `https://api.yunshidw.dpdns.org/health`，必须能看到 JSON。
2. 确认 PWA 里填的是同一个地址，`https://` 开头、没有 `/api`、没有尾部斜杠。
3. 如果浏览器能打开而 PWA 不行，检查 PWA 是否仍在使用旧缓存或仍保存着旧设置；重新进入「设置 → API 网关」保存一次。
4. 如果 `workers.dev` 地址能通过外部代理访问，但自定义域名始终超时，可能是当前网络对 Cloudflare 自定义域名也不可用；这种极少数情况需要换其他可访问的 API 托管平台。

### 免费域名有什么风险

免费域名可能被服务商回收、审核政策可能变化，也不能保证长期稳定。它适合个人临时/轻度使用；如果需要长期稳定，建议后续购买一个自己的域名并绑定到 Cloudflare。免费域名不需要信用卡，但如果未来平台要求额外验证，请以平台最新规则为准。
