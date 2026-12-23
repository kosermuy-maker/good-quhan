# QUHAN · 邪恶驱寒净化书房

一个把日常自律、防通宵打卡、番茄专注、积分抽卡与 3D 立体闪卡融进 **3D 微缩书房** 的互动手账网站。

- **线上预览**：https://kosermuy-maker.github.io/good-quhan/
- **仓库地址**：https://github.com/kosermuy-maker/good-quhan
- [双人书房后续路线图](docs/shared-study-roadmap.md)

## 本地开发

```bash
npm install
npm run dev
```

构建生产版本：

```bash
npm run build
```

## 积分与兑换

奶茶券售价 200 分。签到、晚十点前动笔、凌晨 2 点前入睡和 60 分钟专注合计 44 分。新开的专注计时只提供 60 / 90 分钟，对应 20 / 25 分，按当天最高档补差，10 秒体验不计分。已开始的计时沿用开始时的档位，已入账积分不追扣。

运行积分规则测试：

```bash
npm test
```

## 自动部署

`main` 是 2.0 唯一开发主线。合入后由 [Ohio 工作流](.github/workflows/ohio.yml) 测试和构建，AWS 拉取校验通过的代码包。旧 Pages 和 Worker 不随主线更新。详见 [运维说明](ops/aws/README.md)。

## 双账号共享书房

共享版由 Cloudflare Workers 提供 API，用 D1 保存书房、绑定和红包。书房账号可签到、专注、抽卡、核销和拆红包。后台账号可加减积分、发红包和上架定制礼券。固定和随机红包每封为 1～10000 分，随机区间包含两端。领取使用 D1 事务提交红包结果、余额、积分流水和请求回执。并发和重试会读取已保存的结果。

首次创建数据库时，积分为 0，卡册里有一张奶茶券和一张吧唧券。书房账号首次完成入场会再收到一张奶茶券。换设备仍使用同一份云端进度。共享版使用单独的浏览器绑定键，原版手账继续留在原浏览器里。

### 本地运行

使用 Node.js 24.22 或更新的 24.x LTS 和两个终端。安装依赖后，为本地测试分别生成两条邀请链接。命令会在本地终端显示含私密凭证的链接，请将它们保留在可信位置。

```bash
npm ci
node server/create-invite.js owner http://127.0.0.1:5173/good-quhan/
node server/create-invite.js admin http://127.0.0.1:5173/good-quhan/
```

创建忽略版本控制的 `.env.local`，把两个占位值替换为命令生成的 SHA-256 摘要。前端设置只包含 API 地址。

```dotenv
QUHAN_FRONTEND_ORIGIN=http://127.0.0.1:5173
QUHAN_D1_LOCAL_PATH=.quhan/d1
QUHAN_OWNER_INVITE_SHA256=<书房邀请摘要>
QUHAN_ADMIN_INVITE_SHA256=<后台邀请摘要>
QUHAN_OWNER_ENTRY_CODE=<本地书房入口码>
QUHAN_ADMIN_ENTRY_CODE=<本地后台入口码>
VITE_QUHAN_API_URL=http://127.0.0.1:8787
QUHAN_TIME_ZONE=Asia/Shanghai
```

分别启动：

```bash
npm run dev:worker
npm run dev -- --host 127.0.0.1 --base /good-quhan/
```

用两个浏览器配置或独立窗口分别打开对应邀请链接。书房入口码为 `520`，后台入口码为 `1314`。每个浏览器保存一个绑定，刷新后用入口码解锁，换设备用自己的邀请链接重新绑定。链接里的私密部分位于 URL fragment，页面读到后会从地址栏清理。入口码只能与本角色的邀请或已绑定的浏览器凭证一同使用。

`npm run dev:worker` 会启动 Miniflare 的 Workers 运行时并应用 D1 表结构，数据库保存在 `.quhan/d1`。 `npm test` 使用各自独立的临时 D1 数据库，覆盖身份隔离、跨设备首次发券、领取并发和重启后的记录。

### 旧站归档说明（2.0 发布时不要执行）

1. 在 Cloudflare 的 **Workers & Pages** 页面确认账户使用 **Workers Free**，完成 `workers.dev` 子域设置。创建独立 D1 数据库，例如 `quhan-study`。测试与正式环境各用自己的 Worker、数据库和邀请摘要。参见 [Workers 价格](https://developers.cloudflare.com/workers/platform/pricing/) 和 [D1 价格](https://developers.cloudflare.com/d1/platform/pricing/)。
2. 在 `server/` 目录中用 `npm exec -- cf auth login` 登录 CLI，或通过受控环境提供具有 Workers Scripts 和 D1 写权限的 API token。设置以下部署环境变量，再应用数据库迁移。`QUHAN_FRONTEND_ORIGIN` 使用精确的前端 origin，不带路径或尾斜杠。

   ```bash
   cd server
   export QUHAN_WORKER_NAME=quhan-study-api
   export QUHAN_D1_DATABASE_ID='填入准备好的数据库 ID'
   export QUHAN_FRONTEND_ORIGIN=https://kosermuy-maker.github.io
   export QUHAN_TIME_ZONE=Asia/Shanghai
   npm exec -- cf d1 migrations apply "$QUHAN_D1_DATABASE_ID" --dir migrations
   ```

3. 用 `node create-invite.js owner https://kosermuy-maker.github.io/good-quhan/` 和对应的 `admin` 命令生成两条链接。把两个摘要写入仓库忽略的 `.env.cloudflare-secrets` 文件，使用 `QUHAN_OWNER_INVITE_SHA256` 和 `QUHAN_ADMIN_INVITE_SHA256` 保存摘要。再把各自的入口码写入 `QUHAN_OWNER_ENTRY_CODE` 和 `QUHAN_ADMIN_ENTRY_CODE`。部署时将它们作为 Worker Secrets 上传。私下保存两条原始链接供各自绑定。在 `server/` 里验证配置和部署。

   ```bash
   npm exec -- cf deploy --dry-run --no-provision
   npm exec -- cf deploy --no-provision --secrets-file .env.cloudflare-secrets
   ```

4. 验证 Worker 的 `/health` 返回 `{"ready":true}`。经授权接入正式前端时，通过 PR 将 [`config/production.json`](config/production.json) 的 `apiUrl` 设置为已验证的 Worker HTTPS 根地址。该文件会进入公开仓库，只填写地址的 origin，凭证和邀请链接由专用配置保管。也可在 GitHub Actions 中设置 `QUHAN_API_URL`，非空变量优先于仓库配置。
5. 回退到本地手账时，将 `apiUrl` 恢复为 `""`，同时清除可能存在的 `QUHAN_API_URL` 覆盖，然后重新发布 GitHub Pages。D1 会保留共享进度。默认空配置在没有覆盖时运行本地手账。

轮换邀请时，为该角色生成新的摘要并更新对应 Worker Secret。已有浏览器绑定和会话会因摘要不再匹配而失效，另一个角色可以继续使用自己的链接。请使用全新的邀请，避免复用已撤销的值。
