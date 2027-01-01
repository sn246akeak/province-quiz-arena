import { fighters, provinces, rules } from '../../public/roster.js'
import { feedback, unanswered, reviewLabel } from '../../public/client.js'
import { paintArena } from '../../public/arena.js'

const ink = '#242034',
  paper = '#fffdf6',
  gold = '#ffcf35',
  cream = '#fff5dd'
const red = '#ee4736',
  blue = '#3869df',
  grey = '#685e61',
  pale = '#f1e8d9',
  green = '#9ce8af'
const categories = ['综合', '家乡梗', '地理', '百科', '人文', '诗词', '成语', '数学']
const signed = (n) => (n > 0 ? '+' + n : String(n))
const outcome = (n) => (n > 0 ? '胜利' : n < 0 ? '惜败' : '平局')
const pct = (n, total) => (total ? Math.round((n * 100) / total) + '%' : '—')
const clock = (ms) => Math.max(0, Math.ceil(ms / 1000))
const leading = (n) => String(n).padStart(2, '0')

// Logical width is 375. The host transforms touch coordinates using the same safe-area scale.
export function drawScreen(ctx, s, assets, h, now, reduced = false) {
  const targets = []
  const mid = 187.5
  const me = s.me
  const area = me && (me.region.province || me.province)
  function target(action, x, y, w, height) {
    if (action) targets.push({ action, x, y, w, h: height })
  }
  function box(x, y, w, height, fill, radius = 9, stroke = ink, line = 2, shadow = 0) {
    if (shadow) box(x + 1, y + shadow, w, height, ink, radius, ink, line)
    const r = Math.min(radius, w / 2, height / 2)
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.lineTo(x + w - r, y)
    ctx.quadraticCurveTo(x + w, y, x + w, y + r)
    ctx.lineTo(x + w, y + height - r)
    ctx.quadraticCurveTo(x + w, y + height, x + w - r, y + height)
    ctx.lineTo(x + r, y + height)
    ctx.quadraticCurveTo(x, y + height, x, y + height - r)
    ctx.lineTo(x, y + r)
    ctx.quadraticCurveTo(x, y, x + r, y)
    ctx.closePath()
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = line
      ctx.stroke()
    }
  }
  function font(size, weight) {
    ctx.font = (weight ? 'bold ' : '') + size + 'px sans-serif'
  }
  function text(value, x, y, size = 16, color = ink, max = 340, align = 'center', weight = true, outline) {
    const str = String(value)
    font(size, weight)
    const width = ctx.measureText(str).width
    if (width > max) font(Math.max(9, Math.floor((size * max) / width)), weight)
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    if (outline) {
      ctx.strokeStyle = outline
      ctx.lineWidth = Math.max(3, size * 0.19)
      ctx.lineJoin = 'round'
      ctx.strokeText(str, x, y, max)
    }
    ctx.fillStyle = color
    ctx.fillText(str, x, y, max)
  }
  function lines(value, y, size, max, color = ink, limit = 3, weight = true) {
    font(size, weight)
    const rows = []
    let row = ''
    for (const ch of value) {
      if (ctx.measureText(row + ch).width > max) {
        rows.push(row)
        row = ''
      }
      row += ch
    }
    if (row) rows.push(row)
    if (rows.length > limit) {
      rows.length = limit
      rows[limit - 1] = rows[limit - 1].slice(0, -1) + '…'
    }
    rows.forEach((r, i) =>
      text(r, mid, y + (i - (rows.length - 1) / 2) * (size + 5), size, color, max, 'center', weight),
    )
  }
  function icon(i, x, y, size = 22) {
    if (assets.icons) ctx.drawImage(assets.icons, 36 * i, 0, 36, 36, x - size / 2, y - size / 2, size, size)
  }
  function portrait(province, x, y, size) {
    const i = provinces.indexOf(province)
    if (assets.portraits)
      ctx.drawImage(
        assets.portraits,
        56 * (i % 7),
        56 * Math.floor(i / 7),
        56,
        56,
        x - size / 2,
        y - size / 2,
        size,
        size,
      )
  }
  function button(action, label, x, y, w, height = 46, fill = '#ffffff', size = 17) {
    box(x, y, w, height, fill, 9, ink, 2, 3)
    text(label, x + w / 2, y + height / 2 + 1, size, ink, w - 10)
    target(action, x, y, w, height + 3)
  }
  function link(action, label, x, y, w = 85, color = ink, size = 15) {
    text(label, x, y, size, color, w - 4)
    target(action, x - w / 2, y - 20, w, 40)
  }
  function title(value, y = 28) {
    const delta = Math.min(144, value.length * 13 + 26)
    icon(9, mid - delta, y, 23)
    text(value, mid + 1, y + 2, 25, '#ffb331', 246)
    text(value, mid, y, 25, ink, 246)
    icon(9, mid + delta, y, 23)
  }
  function head(label, back = 'home', tail = '') {
    link(back, '‹ 返回', 45, 24, 80, grey)
    text(label, mid, 24, 21, ink, 188)
    if (tail) text(tail, 332, 24, 14, grey, 70)
  }
  function pager(total, count) {
    const pages = Math.ceil(total / count)
    if (pages <= 1) return
    if (s.page > 0) button('prev', '上一页', 27, h - 65, 103, 43)
    text(s.page + 1 + ' / ' + pages, mid, h - 43, 16, grey)
    if (s.page + 1 < pages) button('next', '下一页', 245, h - 65, 103, 43, gold)
  }
  function stage(home, away, top, height, game = null, result = null, choose = false) {
    const x = 16,
      w = 343
    box(x, top, w, height, '#8ddfe9', 13, ink, 2.5, 3)
    ctx.save()
    ctx.clip()
    ctx.translate(x, top)
    const scene = { home, away, lobby: !game, result }
    if (game) Object.assign(scene, { hp: game.hp, attacker: game.attacker, impactAt: game.impactAt })
    paintArena(ctx, w, height, scene, assets, now, reduced)
    ctx.restore()
    box(x, top, w, height, null, 13, ink, 2.5)
    if (game) return
    text('VS', mid, top + height * 0.44 + 3, 34, ink, 72, 'center', true, ink)
    text('VS', mid, top + height * 0.44, 34, gold, 72, 'center', true, ink)
    for (const [i, p] of [home, away].entries()) {
      const left = i ? 207 : 25,
        y = top + height - 36
      box(left, y, 143, 29, i ? blue : red, 7, ink, 2, 2)
      const name = p + ' · ' + fighters[p].name
      const label = i && choose ? '?  随机对手' : name + (!i && choose ? ' ▾' : '')
      text(label, left + 71, y + 15, 14, '#fff', 132)
      if (!i && choose) target('area', left - 4, y - 12, 150, 49)
    }
  }
  function region() {
    if (me.region.source === 'ip') return 'IP 排位代表' + area + '   ·   好友对战和练习可自选'
    if (me.region.source === 'unknown') return '未识别排位地区，可先玩好友赛或练习'
    return '本地试玩   ·   点角色名可选择代表地区'
  }

  function home() {
    icon(11, 30, 23, 30)
    text('省际擂台', 54, 24, 21, ink, 135, 'left')
    box(228, 20, 8, 8, '#37c989', 4, ink, 1.3)
    text(s.online + ' 人在线', 245, 24, 13, grey, 68, 'left')
    box(325, 10, 26, 26, paper, 13)
    link('help', '?', 338, 24, 45, ink, 18)
    const extra = h - 590
    title('为家乡而战！', 66 + extra * 0.07)
    const top = 94 + extra * 0.13,
      height = 153 + extra * 0.28
    const bottom = h - 115
    box(16, top + 12, 343, bottom - top - 12, paper, 13, ink, 2.5, 4)
    stage(me.province, me.province === '辽宁' ? '广东' : '辽宁', top, height, null, null, true)
    const y = top + height + 15
    const span = bottom - y
    const th = 35 + extra * 0.04
    categories.forEach((topic, i) => {
      const x = 27 + (i % 4) * 81,
        yy = y + Math.floor(i / 4) * (th + 7)
      const chosen = s.mode === topic
      box(
        x,
        yy,
        76,
        th,
        chosen ? '#ffeca3' : '#fff',
        7,
        chosen ? ink : '#d9d0be',
        chosen ? 2 : 1,
        chosen ? 2 : 0,
      )
      icon(i, x + 15, yy + th / 2, 18)
      text(topic, x + 48, yy + th / 2 + 1, 14, ink, 43)
      target('topic:' + topic, x, yy, 76, th + 3)
    })
    const by = y + 2 * th + 20 + extra * 0.06
    const bh = 45 + extra * 0.08
    button('queue', '开始匹配', 28, by, 162, bh, gold, 20)
    button('friends', '好友对战', 201, by, 146, bh, paper, 18)
    text(
      '最多 ' + rules.rounds + ' 题  ·  ' + rules.seconds + ' 秒 / 题',
      32,
      by + bh + 23 + extra * 0.04,
      13,
      grey,
      192,
      'left',
    )
    link('bot', '单人练习  ›', 288, by + bh + 23 + extra * 0.04, 120, ink, 15)
    text(region(), mid, y + span - 16 - extra * 0.05, 12, grey, 318, 'center', false)
    const cards = bottom + 17
    for (const [i, label] of ['我的战绩', '省份排行'].entries()) {
      const x = 16 + 177 * i
      box(x, cards, 166, 78, paper, 12, ink, 2.3, 3)
      icon(i ? 8 : 10, x + 22, cards + 23, 22)
      text(label, x + 40, cards + 23, 16, ink, 112, 'left')
      text('›', x + 150, cards + 22, 22, grey)
      target(i ? 'board' : 'stats', x, cards, 166, 80)
    }
    text(me.rating + ' 分', 32, cards + 54, 17, ink, 86, 'left')
    text('胜率 ' + pct(me.wins, me.games), 165, cards + 54, 13, grey, 70, 'right')
    const rank = s.board.findIndex((r) => r.province === area)
    portrait(area, 218, cards + 52, 31)
    text(area, 240, cards + 54, 15, ink, 54, 'left')
    text(s.board[rank]?.games ? '#' + (rank + 1) : '待上榜', 345, cards + 54, 13, grey, 54, 'right')
  }

  function duel(g) {
    const end = g.phase === 'reveal',
      left = Math.max(0, g.until - now)
    const age = now - g.impactAt
    const top = 50,
      stageHeight = 172 + (h - 590) * 0.28
    const under = top + stageHeight
    link('leave', '‹ 退出', 46, 25, 72, grey)
    text(g.kind + '对战 · ' + g.mode, mid, 25, 18, ink, 204)
    text(g.round + 1 + ' / ' + g.rounds + ' 题', 323, 25, 14)
    box(16, top + 20, 343, h - top - 37, paper, 14, ink, 2.5, 4)
    stage(g.home, g.away, top, stageHeight, g)
    for (const [i, p] of [g.home, g.away].entries()) {
      const x = i ? 211 : 24
      text(
        (i ? (g.kind === '陪练' ? '陪练' : '对手') : '我方') + '  ' + p + ' · ' + fighters[p].name,
        x + 70,
        top + 17,
        13,
        '#fff',
        137,
        'center',
        true,
        ink,
      )
      const struck = end && g.attacker === 1 - i
      const hp = struck && age < 410 && !reduced ? g.hp[i] + g.damage : g.hp[i]
      box(x, top + 30, 140, 18, ink, 4, ink, 2)
      ctx.fillStyle = i ? blue : red
      const w = Math.round((138 * hp) / rules.hp)
      ctx.fillRect(x + 1 + (i ? 138 - w : 0), top + 31, w, 16)
      ctx.fillStyle = '#ffffff58'
      ctx.fillRect(x + 1 + (i ? 138 - w : 0), top + 31, w, 5)
      ctx.fillStyle = '#2c264580'
      for (let n = 1; n < 4; n++) ctx.fillRect(x + 35 * n, top + 31, 1, 16)
      text(hp, x + (i ? 120 : 19), top + 40, 14, '#fff', 35, 'center', true, ink)
    }
    box(mid - 18, top + 9, 36, 41, left < 3500 && !end ? red : gold, 8, ink, 2, 2)
    text(end ? 'VS' : clock(left), mid, top + 30, 19, !end && left < 3500 ? '#fff' : ink)
    if (end) {
      const action =
        g.attacker == null
          ? g.instant
            ? '无人抢答'
            : g.tied
              ? '同时答对'
              : '双方未命中'
          : (g.counter ? '反击 · ' : '') + fighters[g.attacker ? g.away : g.home].move
      box(mid - 58, top + 58, 116, 26, ink, 6, null)
      text(action, mid, top + 72, 16, gold, 111)
      if (g.attacker != null && (age >= 410 || reduced)) {
        const ko = g.hp.includes(0)
        text(
          ko ? 'K.O.' : '−' + g.damage,
          g.attacker ? 100 : 275,
          under * 0.72 - Math.min(24, Math.max(0, age - 410) * 0.05),
          ko ? 32 : 27,
          gold,
          90,
          'center',
          true,
          ink,
        )
      }
    }
    ctx.fillStyle = ink
    ctx.fillRect(17, under - 5, 341, 6)
    ctx.fillStyle = left < 3500 && !end ? red : gold
    ctx.fillRect(18, under - 4, 339 * (end ? 1 : Math.min(1, left / g.duration)), 4)
    const space = h - under - 18
    const qHeight = Math.min(132, space * 0.29)
    box(mid - 34, under + 12, 68, 23, '#ffedab', 7, null)
    text(g.cat, mid, under + 24, 13, '#86531d')
    lines(g.q, under + qHeight / 2 + 18, g.q.length > 30 ? 18 : 20, 310, ink, 3)
    const gap = 9,
      footer = 57 + (h - 590) * 0.05,
      row = (space - qHeight - footer - 3 * gap - 4) / 4
    g.o.forEach((o, i) => {
      const y = under + qHeight + i * (row + gap)
      const selected = g.pick === i || g.provisional === i
      const marked = end && g.choices[1] === i
      const fill = end ? (g.key === i ? green : selected ? '#ffbbb1' : '#fff') : selected ? '#ffe797' : '#fff'
      box(30, y, 315, row, fill, 9, ink, 2, 2.5)
      box(40, y + row / 2 - 13, 26, 26, pale, 6, null)
      text('ABCD'[i], 53, y + row / 2 + 1, 16)
      text(o, 77, y + row / 2 + 1, 17, ink, marked ? 211 : 254, 'left')
      if (marked) text('对手', 318, y + row / 2 + 1, 13, grey)
      if (!end && g.pick == null && !g.pending) target('pick:' + i, 30, y, 315, row + 3)
    })
    const msg = end
      ? feedback(g)
      : g.instant && g.pending
        ? '正在判定抢答…'
        : g.pick != null || g.pending
          ? '已锁定，等待对手作答…'
          : g.ready
            ? '对手已作答'
            : g.instant
              ? '先选即定胜负，答对进攻，答错被反击'
              : '抢先答对，打掉对手 ' + rules.hit + ' 点血'
    text(msg, mid, h - 17 - footer / 2 - (end && g.note ? 13 : 0), 14, ink, 309)
    if (end && g.note) lines(g.note, h - 17 - footer / 2 + 10, 11, 310, grey, 2, false)
  }
  function room() {
    const r = s.room
    head(r.host ? '好友房间' : '已接受挑战')
    const stageTop = 67
    const stageH = 148 + (h - 590) * 0.22
    stage(
      me.province,
      r.opponent || (me.province === '辽宁' ? '广东' : '辽宁'),
      stageTop,
      stageH,
      null,
      null,
      false,
    )
    if (!r.opponent) {
      box(207, stageTop + stageH - 36, 143, 29, blue, 7, ink, 2, 2)
      text('等待好友', 279, stageTop + stageH - 21, 14, '#fff')
    }
    const y = stageTop + stageH + 19
    box(16, y, 343, h - y - 27, paper, 14, ink, 2.5, 4)
    const t = clock(r.expires - now)
    text(r.mode + '题库   ·   ' + (r.opponent ? '等待双方回到游戏' : '等待好友应战'), mid, y + 34, 17)
    text(r.code.split('').join(' '), mid, y + 89, 42, ink, 290)
    text('房间码还剩 ' + Math.floor(t / 60) + ' 分 ' + leading(t % 60) + ' 秒', mid, y + 134, 15, grey)
    if (r.host) {
      button('share', '邀请好友应战', 36, h - 195, 303, 52, gold, 19)
      if (s.webShare) button('copy:link', '复制网页链接', 36, h - 125, 145, 43, paper, 15)
      button('copy:code', '复制房间码', s.webShare ? 194 : 36, h - 125, s.webShare ? 145 : 303, 43, paper, 15)
    } else {
      lines('房主返回后自动开赛，请保持页面打开。', h - 139, 16, 281, ink, 2)
    }
    link('home', r.host ? '取消约战' : '离开房间', mid, h - 50, 142, grey)
  }
  function friends() {
    head('好友对战')
    box(16, 63, 343, h - 86, paper, 14, ink, 2.5, 4)
    text(s.mode + '题库   ·   同省好友也能对战', mid, 93, 15, grey)
    button('create', '创建房间', 35, 118, 305, 52, gold, 20)
    const y = 205 + (h - 590) * 0.22
    text('或用 6 位房间码加入', mid, y, 16)
    for (let i = 0; i < 6; i++) {
      box(40 + i * 50, y + 25, 44, 49, i === s.code.length ? '#ffeda1' : '#fff', 7, ink, 1.7)
      text(s.code[i] || ' ', 62 + i * 50, y + 51, 26)
    }
    const gap = 10
    const row = (h - y - 185 - 3 * gap) / 4
    for (let i = 0; i < 12; i++) {
      const n = i === 10 ? 0 : i + 1
      button(
        i === 9 ? 'paste' : i === 11 ? 'delete' : 'digit:' + n,
        i === 9 ? '粘贴' : i === 11 ? '删除' : n,
        38 + (i % 3) * 103,
        y + 95 + Math.floor(i / 3) * (row + gap),
        94,
        row,
        i === 9 || i === 11 ? pale : '#fff',
        i === 9 || i === 11 ? 15 : 20,
      )
    }
    button('join', '加入房间', 38, h - 75, 300, 41, s.code.length === 6 ? gold : pale, 17)
  }
  function areaPicker() {
    head('选择代表地区', 'back')
    text(region(), mid, 61, 13, grey)
    const dy = (h - 174) / 4
    provinces.slice(s.page * 12, s.page * 12 + 12).forEach((p, i) => {
      const x = 16 + (i % 3) * 117,
        y = 84 + Math.floor(i / 3) * dy
      box(x, y, 108, dy - 11, me.province === p ? '#ffec9f' : paper, 10, ink, 2, 2)
      portrait(p, x + 54, y + (dy - 47) / 2, Math.min(dy - 49, 75))
      text(p, x + 54, y + dy - 40, 15)
      text(fighters[p].name, x + 54, y + dy - 23, 12, grey)
      target('choose:' + p, x, y, 108, dy - 11)
    })
    pager(34, 12)
  }

  function board() {
    head('省份排行')
    box(16, 56, 343, h - 144, paper, 12, ink, 2, 3)
    text('仅计入跨省真人排位', mid, 81, 14, grey)
    const columns = [46, 129, 209, 265, 323]
    ;['排名', '地区', '场次', '胜率', '积分'].forEach((label, i) => text(label, columns[i], 119, 13, grey))
    const dy = (h - 239) / 8
    s.board.slice(s.page * 8, s.page * 8 + 8).forEach((r, i) => {
      const y = 138 + (i + 0.5) * dy
      const n = s.page * 8 + i + 1
      if (r.province === area) box(24, y - dy / 2, 327, dy - 2, '#fff0b1', 6, null)
      text(r.games ? n : '—', 46, y, 16, r.games && n <= 3 ? red : ink)
      portrait(r.province, 87, y, 34)
      text(r.province, 111, y, 15, ink, 64, 'left')
      text(r.games, 209, y, 14, grey, 46)
      text(pct(r.wins, r.games), 265, y, 14, grey, 48)
      text(r.games ? r.rating : '—', 323, y, 15, ink, 48)
    })
    pager(s.board.length, 8)
  }
  function stats() {
    head('我的战绩')
    box(16, 58, 343, 86, paper, 12, ink, 2, 3)
    ;[me.rating, me.games, pct(me.wins, me.games), me.streak].forEach((v, i) => {
      const x = 60 + 85 * i
      text(v, x, 91, 21, ink, 75)
      text(['个人积分', '排位场次', '胜率', '连胜'][i], x, 122, 13, grey)
    })
    text('最近对局', 20, 178, 17, ink, 145, 'left')
    text('点击查看逐题复盘', 354, 178, 13, grey, 166, 'right')
    const dy = (h - 285) / 5
    if (!me.history.length) text('还没有对局记录', mid, h * 0.53, 16, grey)
    me.history.slice(s.page * 5, s.page * 5 + 5).forEach((r, i) => {
      const y = 202 + i * dy
      box(16, y, 343, dy - 11, paper, 9, ink, 1.7, 2)
      text(
        outcome(r.outcome),
        51,
        y + (dy - 11) / 2,
        16,
        r.outcome > 0 ? '#138254' : r.outcome < 0 ? red : grey,
      )
      text(r.home + ' vs ' + r.away, 88, y + (dy - 11) / 2 - 8, 15, ink, 145, 'left')
      text(r.kind + ' · ' + r.mode, 88, y + (dy - 11) / 2 + 11, 12, grey, 145, 'left')
      text(r.score + ' : ' + r.other + '  ›', 339, y + (dy - 11) / 2, 16, ink, 106, 'right')
      target('review:' + (s.page * 5 + i), 16, y, 343, dy - 11)
    })
    pager(me.history.length, 5)
  }
  function detail() {
    const r = s.detail,
      q = r.review[s.page]
    head('对局复盘', 'return')
    if (s.finale) link('replay', '重看终结', 323, 24, 92, blue, 15)
    box(16, 59, 343, h - 146, paper, 12, ink, 2, 3)
    text(r.home + '   ' + r.score + ' : ' + r.other + '   ' + r.away, mid, 99, 22)
    text(
      r.kind +
        ' · ' +
        r.mode +
        '   ' +
        outcome(r.outcome) +
        '   ' +
        (r.ruleset === 'hp' ? '剩余血量' : '答题得分'),
      mid,
      137,
      14,
      grey,
    )
    if (!q) return text('对局提前结束，没有已完成的题目', mid, h / 2, 15, grey)
    lines(q.q, 212, 19, 301)
    box(30, 269, 315, 41, green, 7, null)
    text('正确答案   ' + q.o[q.key], mid, 290, 15)
    text('我方   ' + (q.o[q.mine] ?? unanswered(q)), mid, 346, 15)
    text('对手   ' + (q.o[q.theirs] ?? unanswered(q)), mid, 378, 15)
    if (q.elapsed) {
      text(
        '用时   ' +
          q.elapsed.map((v) => (v == null ? unanswered(q) : (v / 1000).toFixed(3) + ' 秒')).join(' / '),
        mid,
        409,
        14,
        grey,
      )
      text(reviewLabel(q) + '   ·   剩余血量   ' + q.hp.join(' : '), mid, 434, 14, grey)
    }
    if (q.note) lines(q.note, h - 125, 12, 302, grey, 3, false)
    pager(r.review.length, 1)
  }
  function end() {
    const r = s.receipt
    title(r.outcome > 0 ? '本局胜利！' : r.outcome < 0 ? '本局惜败' : '势均力敌', 42)
    stage(r.home, r.away, 81, 157 + (h - 590) * 0.29, null, r.outcome)
    const y = 259 + (h - 590) * 0.29
    box(16, y, 343, h - y - 27, paper, 13, ink, 2, 3)
    text(
      [
        r.forfeit,
        r.kind + ' · ' + r.mode,
        r.attempts != null && r.kind !== '陪练'
          ? '抢答 ' + r.attempts + ' 次，答对 ' + r.right + ' 次'
          : '答对 ' + r.right + ' / ' + r.total + ' 题',
      ]
        .filter(Boolean)
        .join('   '),
      mid,
      y + 32,
      15,
      grey,
    )
    text('剩余血量', mid, y + 69, 14, grey)
    text(r.score + ' : ' + r.other, mid, y + 107, 37)
    text(
      r.kind === '排位'
        ? '个人积分 ' + signed(r.delta) + '   ' + r.home + '积分 ' + signed(r.regionDelta)
        : '本局不计入积分',
      mid,
      y + 153,
      15,
    )
    if (s.finale) link('replay', '重看终结动画', 105, h - 138, 142, blue, 15)
    link('review:end', '查看逐题复盘  ›', s.finale ? 268 : mid, h - 138, 152, blue, 15)
    button('home', '返回大厅', 31, h - 103, 148)
    button(
      r.kind === '好友' ? 'friends' : r.kind === '排位' ? 'queue' : 'bot',
      '再来一局',
      193,
      h - 103,
      150,
      46,
      gold,
    )
  }
  function help() {
    head('玩法说明')
    box(16, 57, 343, h - 85, paper, 12, ink, 2, 3)
    const sections = [
      [
        '比知识，拼手速',
        '每题 12 秒，真人赛先选即结算。抢答正确马上攻击，答错被反击。以服务器收到的顺序为准。',
      ],
      [
        '每人 100 血，每击 25 点',
        '无人抢答不扣血。最多 5 题，零血即败，同血量平局。练习等双方答完或到时，最快答对者进攻。',
      ],
      ['好友对战', '分享邀请或 6 位房间码，10 分钟内可加入。好友赛和练习不计积分。'],
      ['跨省真人排位', 'IP 估计地区，同题库匹配。网络出口可能与所在地不同。主动退出或掉线超过 15 秒判负。'],
    ]
    sections.forEach(([label, body], i) => {
      const y = 90 + (i * (h - 155)) / 4
      text(label, mid, y, 17)
      lines(body, y + 49, 14, 302, grey, 3, false)
    })
    link('home', '返回大厅', mid, h - 56, 180, blue)
  }

  if (!me || s.screen === 'loading' || s.screen === 'replaced') {
    icon(11, mid, h * 0.35, 52)
    title('省际擂台', h * 0.35 + 70)
    if (s.screen === 'replaced') {
      text('已在其他页面打开', mid, h * 0.35 + 129, 16, grey)
      button('reconnect', '重新连接', 76, h * 0.35 + 169, 223, 48, gold)
    } else text(s.toast || '正在进入擂台…', mid, h * 0.35 + 126, 16, grey)
    return targets
  }
  switch (s.screen) {
    case 'home':
      home()
      break
    case 'friends':
      friends()
      break
    case 'room':
      room()
      break
    case 'area':
      areaPicker()
      break
    case 'game':
      duel(s.game)
      break
    case 'stats':
      stats()
      break
    case 'board':
      board()
      break
    case 'help':
      help()
      break
    case 'end':
      end()
      break
    case 'review':
      detail()
      break
    case 'invite': {
      const d = s.invite
      title('收到好友挑战', 58)
      box(16, 105, 343, h - 153, paper, 13, ink, 2, 3)
      portrait(d.province, mid, 188, 120)
      text(d.province + ' · ' + fighters[d.province].name, mid, 272, 23)
      text(d.mode + '题库   ·   房间码 ' + d.code, mid, 314, 16, grey)
      text('最多 5 题，答对出招，答错被反击', mid, 350, 15, grey)
      link(
        'area',
        '我方 · ' + me.province + ' ' + fighters[me.province].name + '  ▾',
        mid,
        h - 185,
        276,
        blue,
        16,
      )
      button('accept', '立即应战', 38, h - 153, 299, 47, gold, 19)
      link('home', '返回大厅', mid, h - 75, 170, grey)
      break
    }
    case 'waiting': {
      title('寻找对手中', 67)
      stage(area, area === '辽宁' ? '广东' : '辽宁', 127, 180)
      box(207, 271, 143, 29, blue, 7, ink, 2, 2)
      text('随机对手', 279, 286, 14, '#fff')
      text('正在匹配异省玩家   ' + Math.floor((now - s.started) / 1000) + ' 秒', mid, 361, 20)
      text(s.mode + '题库   ·   仅匹配同题库的真人玩家', mid, 404, 15, grey)
      button('home', '取消匹配', 22, h - 114, 154)
      button('bot', '单人练习', 197, h - 114, 154, 46, gold)
      break
    }
    case 'leave':
      title('退出对战？', h * 0.3)
      text('提前退出将判负', mid, h * 0.3 + 65, 18)
      text(
        s.game.kind === '排位' ? '本局会计入个人和省份积分' : '本局不计入积分',
        mid,
        h * 0.3 + 103,
        15,
        grey,
      )
      button('confirm', '确认退出', 23, h * 0.3 + 172, 153)
      button('game', '继续答题', 197, h * 0.3 + 172, 153, 46, gold)
      break
  }
  if (!s.connected || s.until > now) {
    box(22, h / 2 - 26, 331, 52, ink, 9, null)
    lines(s.connected ? s.toast : '正在重连…', h / 2, 15, 302, '#fff', 2)
    if (!s.connected) return []
  }
  return targets
}

export function background(ctx, width, height) {
  ctx.fillStyle = cream
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#f7d59a'
  for (let y = 5; y < height; y += 16) for (let x = 6; x < width; x += 16) ctx.fillRect(x, y, 1.5, 1.5)
}
