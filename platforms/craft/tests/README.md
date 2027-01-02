# 游点灵回归测试

建议使用 Node.js 24。以下命令在仓库根目录执行。构建、测试与截图都在本地完成，无需游点灵账号。

```sh
npm ci
npm test
cd platforms/craft
npm ci
npm ci --prefix game
npm run build --prefix game
npm test
npm run test:layout
```

- 在根目录运行的测试覆盖原网页、题库和规则。进入 `platforms/craft` 后，`npm test` 运行游点灵房间、匹配及榜单测试，并核对 IP 边界和异常输入。
- 房间依赖装在测试和游戏的共同上级目录。联机测试用内存里的房间、计时器和云榜传输，复用正式的裁判逻辑及排行榜适配器。省榜覆盖 34 个赛区各 1500 分起步、个人从 0 开始、首胜、多人贡献、同分并列、重复刷新和计分去重。测试不会向真实榜单写入数据。
- 尺寸测试依赖根目录的 Playwright 以及可用的 Chromium 或 Chrome。必要时在根目录执行 `npx playwright install chromium`。常规页面使用本机构建包，覆盖横竖屏切换、正方形窗口和紧邻断点的尺寸。大厅不再显示品牌页头或匹配策略说明。省榜的初始和计分状态使用本机开发服务器和隔离的页面样例，检查本区、触控和最后一行。截图和几何检查结果写入 `tests/artifacts`。
- `npm run regions` 可从根目录锁定的 ip2region 4.0.1 快照重新生成游戏内的省级边界。脚本先比对 XDB 校验值，生成后再用 `npm test` 检查。
- 真实身份、房间分配、出口 IP 及榜单读写需要在游点灵固定版本中补测。请用不同网络的两个真实账号验证跨省计分，用同赛区和好友赛验证不计分。
