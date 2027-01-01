# 省际擂台 · 游点灵移植材料

用于[游点灵创作](https://craft.qq.com/chat)。这是可拆分的创作参考与真实代码，尚未做游点灵官方联调。公开文档说明联机必须经平台转发，未说明可把外部 Node.js 游戏整包直接发布。这里没有指定外部服务器，也没有虚构平台接口。

## 在创作项目中使用

1. 在电脑上解压。把 `assets` 内的图片拖入「项目资源库」，保留 `fighters` 和 `finish` 子目录。素材共 71 张，包括 34 位原皮角色、34 张胜利台词、头像、擂台和界面图标。
2. 「聊天与会话」支持 Markdown、JSON 和纯文本。将本说明、`roster.json` 和 `canvas-client.txt` 作为参考，分批附给项目。按项目实际运行环境移植下方接口。
3. `judge` 中的房间裁判和题库只给可信的联机裁判环境使用。若项目没有可信的房间逻辑执行能力，应先做不计分的好友试玩。不要把完整题库或选项答案同步到参赛客户端。附件受大小限制时，可先取题库中 5 道题验证，再分批接入。随资料保留 `licenses`。
4. 预览选择「联机测试」，增加一个客户端，进入同一个版本。验证下方验收场景。未完成平台接入和验收前，不要把游点灵房间号当作网页版的房间号。

## 可直接交给创作助手的说明

> 在本项目使用平台提供的联机通道，做一款两人抢答格斗。复用所附 34 位原皮、动作图集、舞台与裁判逻辑，保留大厅、选择题库、创建或加入好友房、出题、重连和复盘。以 375 逻辑像素宽的竖屏为主，顶部避开系统按钮。格斗区在上，题目和 A、B、C、D 在下。第一份合法答案立即结算，正确则抢答者出招，错误则另一方反击，不等第二个人作答。每击扣 25 点血，双方各 100 血，每题 12 秒，无人选不伤血，最多 5 题，归零即败，血多者胜，同血判平。正常胜负播放 2.75 秒全屏渐变像素终结画面，显示同一位胜者和地区台词，点击可跳过，平局和退出直接结算。只在平台提供可信地区与统一计分能力后开放省际排位。先做同版本双人好友赛，在联机测试中验证，不创建外部直连通道。

## 客户端绑定

`canvas-client.txt` 是打包后的 JavaScript 源码。`ArenaClient.attachArena(host)` 接收本项目定义的适配器，以下名称只在本项目中使用。请按平台真实能力绑定。

- `canvas` 是屏幕 Canvas。`info()` 返回 windowWidth、windowHeight、pixelRatio 和可选的 safeArea。`menu()` 可返回系统按钮的 bottom。`createImage()` 返回图片对象，路径相对 `assets`。`nextFrame(fn)` 和 `cancelFrame(id)` 控制动画。
- `send(packet)` 把小消息送往平台房间。`reconnect()` 恢复连接。`share(info, fail)` 绑定平台邀约。`copy(text, ok, fail)`、`paste(ok, fail)` 按实际可用性接入。没有剪贴板时可以手填房码。
- 返回对象的 `message(packet)` 接收平台事件，`touch(x, y)` 接收逻辑屏幕触点。`enter({room})` 做邀请预览，`show(query)`、`hide()`、`resize()`、`disconnect()` 接生命周期。画面只保留当前两名角色的大图。
- 角色图片为 512 × 384，4 列 3 行，每帧 128 × 128。从 0 开始依次为待机三帧、蓄力、出手、命中、回身、受击、恢复、胜利两帧、倒地。右侧镜像。动作配色和名称见 `roster.json`。
- `finish/<角色 ID>.png` 是 272 × 172 的双行透明字图，每行 86 像素高。`roster.json` 的 `finishers` 按地区记录两行原文、字色及背景配色。客户端根据 `end.receipt` 本地播放，画面以安全区排版，大字在所有特效之后绘制。`host.reduced` 为真时显示定格。重看不会发送判题或结算请求。

## 房间和消息

- 在平台侧映射玩家身份与座位。房主选题库，房间上限两人。六位码保留 10 分钟，分享给好友后回前台再开始。平台若只能使用自己的邀请标识，使用官方标识并同步调整房码界面。退出或断线处理只认该座位本人的操作。
- 初始向客户端发 `{type:"init",counts}` 和 `{type:"lobby",me,board,busy:false}`。me 包含 province、region、rating、games、wins、correct、answers、streak、history。region 为 `{source:"unknown",province:null}` 时禁止排位。board 是 34 个地区的 province、rating、games、wins 数组。题库顺序为综合、家乡梗、地理、百科、人文、诗词、成语、数学。
- 客户端发 `create`、`preview`、`join`、`cancel`、`presence`、`province`。房间消息为 `{type:"room",code,mode,remaining,host,opponent,connected}`，邀请预览为 `{type:"invite",code,mode,province,remaining,connected}`。remaining 单位为毫秒。仅预览不占位。
- `judge/room-authority.txt` 的 `ArenaJudge.prepare(rows)` 由可信端对 5 道题统一洗牌。原始 JSON 中 o[0] 正确。`ArenaJudge.openDuel({areas,mode,questions,send,settle})` 创建对局。send(side,packet) 单独发给对应客户端，双方视角都是自己在左。用同一房间内的时钟计时，裁判需要 setTimeout 和 clearTimeout。
- `{type:"answer",round,n}` 交给 `duel.answer(side,round,n)`，题号和选项均从 0 起。side 来自房间成员绑定。恢复时调用 `duel.resume(side)`，主动退出或掉线 15 秒仍未恢复时调用 `duel.leave(side)`。`settle(receipts)` 对每位玩家发 `{type:"end",receipt}`，用户本局和省份积分变化字段 delta、regionDelta 在好友赛取 0。超出平台单包限制的复盘要分页传输，在适配器内重组。
- 平台公开材料未保证可取得真实玩家 IP、可信地区或跨平台房间互通。不要把转发节点归属地当玩家地区，不要把自选角色成绩写入真实 IP 排行榜。

## 验收

同房同题同选项。甲先选正确，乙不点击也会扣血。乙先选错误，甲立即反击。双端同时按只允许一次攻击。12 秒无人应答双方不扣血。重连刷新不能再次扣血。四次同方向命中提前结束。检查双方的终结台词、出招者相同，跳过和重看不产生额外伤害。复盘中没抢到的人显示「未抢到」。

[官方联机说明](https://craft.qq.com/school?doc=多人联机) · [素材导入](https://craft.qq.com/school?doc=项目资源库) · [聊天附件](https://craft.qq.com/school?doc=聊天与会话)
