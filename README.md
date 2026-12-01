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
