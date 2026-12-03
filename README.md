# QUHAN · 邪恶驱寒净化书房

一个把日常自律、防通宵打卡、番茄专注、积分抽卡与 3D 立体闪卡融进 **3D 微缩书房** 的互动手账网站。

- **线上预览**：https://kosermuy-maker.github.io/good-quhan/
- **仓库地址**：https://github.com/kosermuy-maker/good-quhan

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

奶茶券售价 100 分。签到、晚十点前动笔、凌晨 2 点前入睡和 25 分钟专注合计 34 分，从零开始三个达标日就能兑换。专注奖励按当天最高档补差，10 秒体验只演示计时。卡册与积分保存在当前浏览器。

运行积分规则测试：

```bash
npm test
```

## 自动部署

每次推送到 `main` 分支都会触发 `.github/workflows/deploy.yml` 自动构建并发布到 GitHub Pages。

## 双账号共享书房

共享版使用独立的 Node.js API 与 SQLite。书房账号可签到、专注、抽卡、核销和拆红包。后台账号可加减积分、发红包和上架定制礼券。固定和随机红包每封为 1～10000 分，随机区间包含两端。领取事务会保存实际积分，并同时更新余额和积分流水。

首次创建数据库时，积分为 0，卡册里有一张奶茶券和一张吧唧券。书房账号首次完成入场会再收到一张奶茶券。换设备仍使用同一份云端进度。共享版使用单独的浏览器绑定键，原版手账继续留在原浏览器里。

### 本地运行

使用 Node.js 22.13+（或更新的 LTS）和两个终端。安装依赖后，为本地测试分别生成两条邀请链接。命令会在本地终端显示含私密凭证的链接，请将它们保留在可信位置。

```bash
npm ci
node server/create-invite.js owner http://127.0.0.1:5173/good-quhan/
node server/create-invite.js admin http://127.0.0.1:5173/good-quhan/
```

创建忽略版本控制的 `.env.local`，把两个占位值替换为命令生成的 SHA-256 摘要。前端设置只包含 API 地址。

```dotenv
QUHAN_FRONTEND_ORIGIN=http://127.0.0.1:5173
QUHAN_DB_PATH=.quhan/local.sqlite
QUHAN_OWNER_INVITE_SHA256=<书房邀请摘要>
QUHAN_ADMIN_INVITE_SHA256=<后台邀请摘要>
VITE_QUHAN_API_URL=http://127.0.0.1:8787
TZ=Asia/Shanghai
```

分别启动：

```bash
node --env-file=.env.local server/start.js
npm run dev -- --host 127.0.0.1 --base /good-quhan/
```

用两个浏览器配置或独立窗口分别打开对应邀请链接。书房入口码为 `520`，后台入口码为 `1314`。每个浏览器保存一个绑定，刷新后用入口码解锁，换设备用自己的邀请链接重新绑定。链接里的私密部分位于 URL fragment，页面读到后会从地址栏清理。入口码只能与本角色的邀请或已绑定的浏览器凭证一同使用。

`npm test` 会用临时 SQLite 数据库检查身份隔离、首次发券、重启后的数据以及并发领取。测试用的凭证与部署凭证相互独立。

### 接入正式站

1. 选用可运行 Node.js 且有持久磁盘的主机，运行单个 API 实例。用非 root 服务账号启动 `node --env-file=/path/to/quhan.env server/start.js`，把 `QUHAN_DB_PATH` 指向持久目录里的新 SQLite 文件。为该文件安排 SQLite 在线备份，并限制数据目录、配置和备份的访问权限。
2. 在 API 前配置 HTTPS 反向代理，例如让 Caddy 把你的 API 域名转发到 `127.0.0.1:8787`。后端配置 `QUHAN_FRONTEND_ORIGIN=https://kosermuy-maker.github.io`，使用无路径、无末尾斜杠的完整 origin。确认 API 的 `/health` 返回 `{"ready":true}`。使用与你们打卡所在地一致的时区。
3. 以正式站的 `https://kosermuy-maker.github.io/good-quhan/` 重新生成两条生产邀请，把各自的 SHA-256 摘要写入服务器配置。保存原始链接供各自绑定使用。替换或移除某个角色的摘要并重启 API，会注销该角色已有的绑定和会话，另一角色继续有效。
4. 在仓库添加 Actions 变量 `QUHAN_API_URL`，值为 HTTPS API 根地址。经授权部署后，GitHub Pages 构建会启用双账号界面。未配置变量时，现有静态手账模式照常运行。

前端发布时只注入 API 地址。邀请链接、浏览器绑定凭证、API 会话凭证和数据库均留在各自的私有环境中。
