# 省际擂台

**游点灵分支**收录了《信不信你答不过我》的[完整 Phaser 工程](platforms/craft/game/README.md)和[联机、赛区及界面测试](platforms/craft/tests/README.md)。要运行游点灵版，先进入 `platforms/craft/game`，执行 `npm ci` 和 `npm run dev`。后文的根目录启动方式用于网页端。

一款能从聊天链接直接应战的中文像素答题格斗游戏。34 个省级地区各有一位原创角色。电脑和手机可以同场对战，服务器负责出题、抢答顺序、血量和积分。

## 立即试玩

建议使用 Node.js 24，最低 22.13。Windows 可双击 [启动游戏.cmd](启动游戏.cmd)。首次缺少运行依赖时会执行 npm 安装。也可以在项目根目录运行以下命令。

```powershell
npm.cmd ci
npm.cmd start
```

打开 [本机大厅](http://127.0.0.1:3288/)，保留服务窗口。直接双击 HTML 无法连接判题服务。Linux 和 macOS 把 `npm.cmd` 换成 `npm` 即可。

1. **好友约战**。选择题库，在「好友对战」中创建房间，发送邀请链接或 6 位码。对手点开链接可预览角色，点「立即应战」开打，也能把链接或码粘进加入框。预览不占位。房间保留 10 分钟，允许同省。房主切到聊天软件时，对方可以入房等待，双方回前台后自动开始。
2. **跨省排位**。选择同一题库后，系统从不同地区的在线真人中随机配对。不会用电脑填补排位。等待时切到后台暂停排队。公网按服务器识别的 IP 归属地区出战，切换好友角色不会修改排位归属。
3. **单人练习**。和电脑答题，双方都能作答，适合熟悉题库、角色和技能。练习与好友赛不改个人积分或省份积分。

两人本机试玩可分别用普通窗口和无痕窗口，同一浏览器身份只允许一个在线页面。排位测试时手选两个不同地区。`127.0.0.1` 只能本机打开，发给外地朋友需要公网 HTTPS 地址。

## 直接看终结演出

启动服务后可以[直接预览上海「册那超人！」](http://127.0.0.1:3288/finishers.html#sh)，或看[河南](http://127.0.0.1:3288/finishers.html#ha)、[辽宁](http://127.0.0.1:3288/finishers.html#ln)、[北京](http://127.0.0.1:3288/finishers.html#bj)。预览可切换 34 个地区、横竖屏、暂停和拖动进度，独立于战绩。详见[各地区台词和招式](docs/finishers.md)。

对局有正常胜者时，双方会看到同一名角色突进、命中、击飞对方。台词在横屏右侧、竖屏上方，置于所有特效之上。血量归零显示「终结一击」，五题后按血量获胜显示「胜负已分」。同省好友对战标明胜者是我方还是对手。平局、退出判负和旧版计分制战绩不播放。

演出持续 2.75 秒，点击或轻触可跳过，网页也支持 Escape。开启减少动态效果时网页显示定格。结算页和历史复盘可重看，返回时保留逐题复盘位置。演出由客户端根据已结算结果播放，不额外扣血或计分。最后一击后掉线且错过服务器结算的玩家，15 秒重连期内上线会补收一次结果。

## 真人抢答规则

| 服务器最先收到的有效选择 | 立即结算 |
| --- | --- |
| 甲答对 | 甲出招，乙扣 25 血 |
| 甲答错 | 乙自动反击，甲扣 25 血 |
| 两人几乎同时选 | 只认服务器先收到的一份，另一次无效 |
| 12 秒内都没有选择 | 双方不扣血 |

- 每人 100 血，最多 5 题。归零提前结束，否则血量高者胜，同血量为平局。答案、招式和伤害在同一条揭晓消息里发给两端。攻击动画期间不接收第二份答案。按键支持 A–D 和 1–4。
- 服务器只接受当前轮次、合法选项和时限内的提交，采用服务器单调时钟。网络延迟会影响先后顺序。真人对战不等待另一人作答。单人练习保留原来的双人答题节奏，双方答完或超时后按最快正确答案判定进攻。
- 普通题揭晓 1.55 秒，家乡梗 2.6 秒。复盘显示命中、反击、被反击、未抢到和双方超时，还可查看选择、判定用时、剩余血量和解释。新排位正确率用实际抢答次数作分母。
- 排位为个人和地区分别计算 Elo，初始 1500 分，K 为 32。两方同分时获胜加 16 分，失败扣 16 分，平局不变。主动退出判负。断线后有 15 秒重连期，答题计时继续，已经决定胜负的最后一击不会被退出改写。
- 个人战绩显示最近 20 局，旧计分制结果仍以答题得分展示。数据库启动时会补充缺少的结果字段。部署更新前应先备份 SQLite 文件。

## 原皮与资源开销

角色定义和试玩数值在 [public/roster.js](public/roster.js)。34 位角色各有名字、招式、动作和招式颜色。例如山东章丘大葱、辽宁月牙蒸饺、广东醒狮、黑龙江冰甲冻梨。当前版本只含原皮。

每位一张 512 × 384 的 PNG，含 12 帧 128 × 128 的像素动作。34 张合计 351,509 字节。网页大厅先请求两名角色的完整图集，选区和排行榜使用小头像图集。两名不同角色解码成 RGBA 约 1.5 MiB，加上 512 × 192 的舞台和 392 × 280 头像约 2.29 MiB。这个估算不包括画布缓冲、字体、运行时和浏览器缓存。双端共用 [public/arena.js](public/arena.js)，网页支持系统减少动态效果，小游戏按屏幕安全区适配并限制画布像素数。

34 张终结台词 PNG 合计 91,269 字节。对局只预载参赛角色的字图，两个地区解码成 RGBA 约增加 0.36 MiB。网页与小游戏共用 [public/finale.js](public/finale.js)，画布最多 180 万像素，单份 RGBA 像素缓冲上限约 6.87 MiB。以上为尺寸估算，设备的峰值内存还会受到缓存和多重缓冲影响。

## 题库和维护

固定快照包含 13,672 道不同题干。下表的局数按每场 5 题、从无历史开始、同一批玩家仅玩对应题库测算。综合题库包含所有专项，不再重复计入总量。

| 题库 | 不同题干 | 无重复完整局数 |
| --- | ---: | ---: |
| 综合 | 13,672 | 2,734 |
| 家乡梗 | 136 | 27 |
| 地理 | 2,289 | 457 |
| 百科 | 240 | 48 |
| 人文 | 165 | 33 |
| 诗词 | 1,421 | 284 |
| 成语 | 6,244 | 1,248 |
| 数学 | 3,177 | 635 |

- 家乡梗覆盖 34 个省级地区，每地 4 题。在 `scripts/hometown.js` 中维护情境、答案、三个干扰项和接梗解释。专项对战优先抽取双方家乡的新题，尽量让五道题来自五个不同地区。梗题揭晓停留 2.6 秒，也可在战绩中逐题回看。地域梗仅作娱乐。
- 综合模式尽量在同一局覆盖 5 类。家乡梗有新题时，随机留一题给它，优先抽取双方家乡。各类别优先常见题，再抽生僻题。双方所有模式共享历史，先抽两人都没见过的题，耗尽后按最近出现时间回收。对手更换和跨模式游玩会改变剩余题量。长期游玩后小类会先耗尽，剩余题型分布随之改变。
- 数学由 10 个算术、几何、数列及应用题模板生成。成语采用词频筛选，剔除词表内一空多解。诗词采用古诗上下句，提供作者和篇名。县级题标注区划年份。不同题干并不等于不同知识点。题库经过结构、去重及数学重算校验，尚未逐题人工审定，古籍异文和区划变化建议持续复核。
- 修改 `scripts/facts.js` 可扩充事实组。其他生成规则在 `scripts/build.js`。执行 `npm run bank` 重建 `data/questions.json`，再重启服务。每个条目的 `o[0]` 是正确选项，服务端随机洗牌，答题期间不发送答案。用题干摘要做历史记录键，调整选项不会清空该题历史。

## 网络部署与地区识别

本机默认监听 `127.0.0.1:3288`。局域网测试先停掉本地实例，在终端运行以下命令，双方浏览器用同一台电脑的局域网地址进入大厅。

```powershell
$env:HOST='0.0.0.0'
$env:PORT='3288'
node server.js
```

公网部署使用 Node.js 24 和 `npm ci --omit=dev`，也可用附带的 Dockerfile。下面以**一层可信 HTTPS 反向代理**为例。需把服务器端口限制为仅反代可访问。容器使用持久化卷。

```sh
docker build -t province-arena .
docker run -d --name province-arena --restart unless-stopped -p 127.0.0.1:3288:3288 -v province-storage:/storage -e ARENA_PROXY_HOPS=1 province-arena
```

反代要保留原始 Host、Origin、Authorization、Sec-WebSocket-Protocol 和 WebSocket 升级头，向后端传递真实客户端地址。单层 Nginx 可在已配置 HTTPS 的 server 块中使用以下片段。这里用连接到代理的真实对端覆盖外部提供的转发链。

```nginx
location / {
    proxy_pass http://127.0.0.1:3288;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 75s;
}
```

| 服务端环境变量 | 用途 |
| --- | --- |
| `HOST`、`PORT` | 默认仅监听本机，端口 3288 |
| `ARENA_DB` | 默认 `data/arena.sqlite`，Docker 内为 `/storage/arena.sqlite` |
| `ARENA_PROXY_HOPS` | 默认 0，只读 TCP 对端地址。已隔离源站且转发链可信时配置层数，从 X-Forwarded-For 右侧计数。上面的代理配置取 1 |
| `ARENA_LOCAL_PLAY` | 默认本机与局域网直连可选代表地区。公网建议设 0，容器默认 0 |
| `ARENA_CLIENT_ORIGINS` | 允许请求独立会话的页面来源，以逗号分隔完整来源，如 `https://game.example.com`。不填通配符、路径或来源为 null 的页面 |
| `ARENA_FRAME_ORIGINS` | 允许把 Node 主站网页直接装入 iframe 的父页面来源，默认只允许同源。单独托管的 H5 页面由其宿主设置嵌入策略 |

IP 识别在后端用随包的 ip2region IPv4 和 IPv6 数据离线完成。服务本身不把原始 IP 写入战绩，也不向外部定位服务发送 IP，代理日志需独立管理。网络出口、移动网络、代理和数据时效会影响结果。未识别到省级归属时可开好友房或练习，不能参加排位。排位开赛时锁定双方地区。

网页主站通过 HttpOnly Cookie 保存游客身份。独立 H5、嵌入页与抖音按各自存储环境保留游客身份。跨端可以互相挑战，但未绑定同一个账号。独立客户端向 `POST /client-session` 请求 30 秒内单次使用的票据，通过 WebSocket 子协议连接 `/client`。持久身份不会放进分享链接。清除 Cookie 或本地存储会失去该游客身份，禁用存储时刷新页面可能无法恢复。

队列、待战房间和对局在单进程内存中，重启会中断活动对局。SQLite 采用 WAL 模式持久化战绩、历史题和积分，需定期备份。这是单实例试玩版本。未接入正式平台账号、反刷分服务或多实例状态共享，未做公网压测。

## 平台构建

安装全部依赖后运行 `npm run build`。默认产物供本地联调使用。独立 H5 默认请求页面同源的对战服务。抖音默认指向本机 3288，留空 AppID，真机无法直接用电脑的回环地址。游点灵使用平台自己的联机通道。

| 产物 | 使用方式 | 已验证范围 |
| --- | --- | --- |
| `dist/finishers.html` | 终结展示离线单文件，双击打开，无需启动游戏或安装依赖 | Chromium 验证所有地区和播放控制，全程不联网 |
| `dist/h5.zip` | 供 TapTap 等支持 H5 的平台联调。入口 `index.html` 在压缩包根目录，支持子路径和 iframe | 本地 Chromium 跨源独立托管、会话重连和联机。尚未进入 TapTap 官方容器 |
| `dist/douyin.zip` | 解压到本地，用抖音开发者工具导入小游戏工程。竖屏、Canvas 2D、触摸、原生分享参数、复制链接和 6 位码。入口 `game.js` | 浏览器模拟 tt 接口，连接真实 Node 服务。没有做官方工具或真机认证 |
| `dist/craft.zip` | [游点灵](https://craft.qq.com/chat)移植材料。解压后按 [接入说明](platforms/craft/README.md) 分别使用图集、文本源码和裁判数据 | 本地运行打包后的裁判代码。平台内通道、身份、真实地区与排行需在平台实际接线，未验证与网页互通 |

外部 H5 与抖音可以使用同一套对战服务器。准备公网 HTTPS 地址后再构建，把以下示例地址与应用标识换成实际值。

```powershell
$env:ARENA_SERVER_URL='https://arena.example.com'
$env:ARENA_SHARE_URL='https://arena.example.com/'
$env:DOUYIN_APP_ID='ttREPLACEWITHAPPID'
npm.cmd run build
```

- `ARENA_SERVER_URL` 只接受站点源，不带路径、参数或密钥。`ARENA_SHARE_URL` 可指向能打开 `?room=123456` 的网页入口，支持子路径。未填时 H5 使用页面现有路径，抖音复制链接使用服务根路径。分享不带其他查询参数。
- 跨域部署在服务端把**游戏页面的真实来源**加入 `ARENA_CLIENT_ORIGINS`。若运行环境发送 Origin，请求和升级要一致。向抖音平台配置 HTTPS 请求域名及 WSS 通信域名，在对应开发后台核对分享能力。平台端还要检查登录、隐私、审核等要求。
- [游点灵多人联机文档](https://craft.qq.com/school?doc=多人联机)说明联机由平台转发。移植包只暴露项目内部接口，不指定外部通道。请勿把 `judge/questions.json` 作为公开客户端文件上传。平台无法提供可信地区时应保留好友赛，避免把服务器出口地区记入玩家省榜。
- 每个平台都只在本地构建，不注册、不上传、不发布。

## 自动检查与美术重建

```powershell
npm.cmd ci
npm.cmd run test:all
npm.cmd run build
```

- `npm test` 校验题库、抽题去重、地区、抢答、反击、超时、重连、旧库迁移与房间生命周期。数据库使用内存或一次性临时文件。
- `npm run test:browser` 验证桌面、移动端与 320 × 568 小屏，覆盖邀约、排位、反击、退出和复盘。
- `npm run test:platforms` 在临时目录构建 ZIP，加载内含的 H5 和小游戏包。用模拟 tt 环境与真实服务验证跨端对战，同时运行游点灵移植包内的裁判逻辑。
- `npm run test:finale` 验证 34 种台词图片和演出，按多种屏幕比例与安全区逐帧抽样比对遮挡，另测在线预览、同省获胜和平局。测试截图保存在 `test`。
- `npm run test:art` 检查 34 个角色共 408 帧是否空白或裁切，再双向绘制攻击和击倒。浏览器检查使用 Playwright，未安装 Chromium 时会尝试本机 Windows Chrome，也可指定 `ARENA_CHROMIUM` 或运行 `npx playwright install chromium`。测试截图输出到 `test`。
- 成品图片和 UI 字体已随项目提供，运行与打包无需 Python。若要重建，使用 Python 3.11 以上，安装 Pillow、PyMuPDF、ReportLab、fontTools 和 Brotli，依次运行 `python scripts/fighters.py`、`python scripts/stage.py`、`python scripts/mini-art.py`、`python scripts/title-font.py`、`python scripts/finish-art.py`。原画生成代码按角色表顺序绘制，调整角色顺序时同步调整绘制索引。

- 可选演示视频需要本机 `ffmpeg`。执行 `npm run build` 后运行 `npm run demo`，从离线预览按固定帧率录制上海、河南、辽宁和北京，得到 `dist/finishers-demo.mp4`。视频不随游戏加载。

## 数据来源

第三方许可文本保存在 licenses 目录。原始文件供离线重建，未作为网站静态文件对外提供。

- [chinese-xinhua](https://github.com/pwxcoo/chinese-xinhua) 提供成语词形。[jieba](https://github.com/fxsjy/jieba) 提供词频。
- [chinese-poetry](https://github.com/chinese-poetry/chinese-poetry) 提供《唐诗三百首》文本。[OpenCC-JS](https://github.com/nk2028/opencc-js) 用于转简体，部分句子改为通行版本。
- [china-area-data](https://www.npmjs.com/package/china-area-data) 5.0.1 提供 2019 年行政区划快照。
- [Noto Sans SC](https://fontsource.org/fonts/noto-sans-sc) 提供中文字体。[ws](https://github.com/websockets/ws) 提供实时连接。
- [ip2region](https://github.com/lionsoul2014/ip2region) 和同名 Node 包提供离线 IP 数据与查询，授权保存在 licenses。
- 角色、动作与山水擂台由本项目绘制脚本生成。旧版原图和原始字体保留作源材料，不随客户端加载。网页音效由浏览器合成。
- 平台联调参考[抖音小游戏类型定义](https://www.npmjs.com/package/@douyin-minigame/api-typings)、[TapTap 小游戏和 H5 开放工具](https://www.npmjs.com/package/@taptap/instant-games-open-mcp)及[游点灵创作指南](https://craft.qq.com/school)。
