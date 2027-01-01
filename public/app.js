const $ = (s) => document.querySelector(s)
const main = $('main'),
  modal = $('dialog')
const icons = {
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m-5 0 5-5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .3-1 1-1 1.5M12 17v.1"/>',
  home: '<path d="m2 5 3-2h14l3 2v13l-2 2h-3l-3-4h-4l-3 4H4l-2-2zM6 10h4M8 8v4m7-1h.1m2.9-3h.1"/>',
  board: '<path d="M7 3h10v6q0 6-5 6T7 9zM7 5H3v2q0 5 4 5m10-7h4v2q0 5-4 5M12 15v5m-4 1h8"/>',
  stats: '<path d="M3 21V10h4v11zm7 0V3h4v18zm7 0V7h4v14z"/>',
  friends: '<circle cx="9" cy="8" r="4"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 4q6 3 0 7m2 3q4 1 4 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6l3 2"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  bot: '<rect x="3" y="7" rx="3" width="18" height="13"/><path d="M12 7V3m-1 0h2m-5 9v2m8-2v2M1 12v3m22-3v3"/>',
  pin: '<path d="M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13z"/><circle cx="12" cy="9" r="2.6"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M4 16V4h11"/>',
}
function ic(id) {
  return (
    '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">' +
    icons[id] +
    '</svg>'
  )
}
// Pixel sprites: each layer is a color followed by a silhouette.
const sprites = {
  综合: [
    '#211e2d M3 1h12v2h2v12h-2v2H3v-2H1V3h2z',
    '#a57afa M3 3h12v12H3z',
    '#7951cc M3 13h12v2H3z',
    '#ffffff M5 5h2v2H5zm6 0h2v2h-2zM8 8h2v2H8zm-3 3h2v2H5zm6 0h2v2h-2z',
  ],
  地理: [
    '#201e30 M6 1h6v1h2v2h2v2h1v6h-1v2h-2v2h-2v1H6v-1H4v-2H2v-2H1V6h1V4h2V2h2z',
    '#4abfff M6 3h6v1h2v2h1v6h-1v2h-2v1H6v-1H4v-2H3V6h1V4h2z',
    '#50cc66 M6 3h5v2H9v2H7v2H3V6h1V4h2zm4 6h5v3h-1v2h-2v1H9v-2H7v-3h3z',
  ],
  百科: [
    '#252234 M5 1h8v2h-1v4h1v2h2v2h1v2h1v3h-2v1H3v-1H1v-3h1v-2h1V9h2V7h1V3H5z',
    '#dfffff M8 3h2v5h1v2h2v2H5v-2h2V8h1z',
    '#25ceaa M5 10h8v2h1v1h1v2H3v-2h1v-1h1z',
    '#ffffff M6 12h2v2H6z',
  ],
  人文: [
    '#262131 M8 1h2v1h3v1h2v1h2v3H1V4h2V3h2V2h3zM2 8h3v6h2V8h4v6h2V8h3v6h1v3H1v-3h1z',
    '#ffa756 M7 4h4v1H7zM3 8h1v6H3zm5 0h2v6H8zm6 0h1v6h-1zM3 15h12v1H3z',
  ],
  诗词: [
    '#242033 M1 1h5v1h7V1h4v5h-1v6h1v5h-4v-1H5v1H1v-5h1V6H1z',
    '#ffce76 M4 4h10v10H4z',
    '#fff2c1 M5 4h8v10H5z',
    '#86432c M6 6h6v1H6zm0 3h5v1H6z',
    '#e95638 M11 11h2v2h-2z',
  ],
  成语: [
    '#231f34 M1 2h7v1h2V2h7v14h-7v1H8v-1H1z',
    '#ff7e65 M3 4h5v10H3zm7 0h5v10h-5z',
    '#fff5db M4 6h3v1H4zm7 0h3v1h-3zM4 9h3v1H4zm7 0h3v1h-3z',
  ],
  家乡梗: [
    '#241f2c M4 1h10v2h2v2h1v8h-2v2h-2v2H5v-2H3v-2H1V5h2V3h1z',
    '#ffcb28 M5 3h8v2h2v7h-2v2H5v-2H3V5h2z',
    '#24202c M5 6h3v2H5zm5 0h3v2h-3zM5 9h8v2h-2v2H7v-2H5z',
    '#ff6245 M7 11h4v2H7z',
  ],
  数学: [
    '#231f2e M3 1h12v1h1v14h-1v1H3v-1H2V2h1z',
    '#7ba2fd M4 3h10v12H4z',
    '#e5fffc M5 4h8v3H5zM5 9h2v2H5zm3 0h2v2H8zm-3 3h2v2H5zm3 0h2v2H8z',
    '#fe654a M11 9h2v5h-2z',
  ],
  cup: [
    '#231e2c M4 1h10v2h4v6h-2v2h-3v1h-2v2h3v3H4v-3h3v-2H5v-1H2V9H0V3h4z',
    '#ffb615 M5 3h8v6h-2v2H7V9H5zM2 5h2v4H3V8H2zm12 0h2v3h-1v1h-1zM8 11h2v4H8z',
    '#ffeb4e M5 3h7v5h-2v2H7V8H5z',
    '#ffffff M6 4h2v3H6z',
  ],
  star: [
    '#282130 M7 0h4v3h2v2h5v5h-2v2h-2v5h-4v-2H8v2H4v-5H2v-2H0V5h5V3h2z',
    '#ffbd19 M8 2h2v3h2v2h4v2h-2v2h-2v4h-1v-2H7v2H6v-4H4V9H2V7h4V5h2z',
    '#ffee59 M8 3h2v2h2v3H7v3H5V9H3V7h3V5h2z',
  ],
  chart: [
    '#211e2e M1 6h5v10H1zM7 1h5v15H7zm6 8h5v7h-5z',
    '#ff654f M2 8h3v6H2z',
    '#428bff M8 3h3v11H8z',
    '#ffca2f M14 11h3v3h-3z',
  ],
}
function pixel(id) {
  return (
    '<svg class="pixel" viewBox="0 0 18 18" shape-rendering="crispEdges" aria-hidden="true">' +
    sprites[id].map((row) => '<path fill="' + row.slice(0, 7) + '" d="' + row.slice(8) + '"/>').join('') +
    '</svg>'
  )
}
const sword =
  '<path d="M2 1h5v1h2v2h2v2h2v2h2v2h2v2h2v2h2v2h2v2h2v-2h2v-2h3v4h-2v2h-2v2h2v2h2v2h2v4h-2v2h-4v-2h-2v-2h-2v-2h-2v2h-2v2h-4v-3h2v-2h2v-2h-2v-2h-2v-2h-2v-2h-2v-2H8v-2H6v-2H4V9H2z" fill="#241e2b"/><path d="M4 3h3v1h2v2h2v2h2v2h2v2h2v2h2v2h2v2h2v2h-2v2h-1v-2h-2v-2h-2v-2h-2v-2h-2v-2h-2v-2H8V8H6V6H4z" fill="#fff"/><path d="M5 7l14 14 2-1L5 4z" fill="#8ad2fc"/><path d="M16 28l12-12 1 1-12 12z" fill="#fcbe29"/><path d="M23 25l2-2 5 5-2 2z" fill="#ef523b"/>'
const swords =
  '<svg class="swords" viewBox="0 0 34 34" shape-rendering="crispEdges"><g transform="translate(34 0) scale(-1 1)">' +
  sword +
  '</g>' +
  sword +
  '</svg>'
const vs =
  '<svg class="vs" aria-label="VS" viewBox="0 0 148 98"><defs><linearGradient id="gold" x2="0" y2="1"><stop stop-color="#fff78b"/><stop offset=".48" stop-color="#ffda29"/><stop offset=".49" stop-color="#ffb017"/><stop offset="1" stop-color="#ff7923"/></linearGradient><path id="letters" d="M13 19H35L40 60L60 19H82L49 78H24ZM94 19H140L135 34H99L97 41H127L134 49L126 70L116 78H67L73 62H109L111 55H82L75 48L84 27Z"/></defs><g stroke-linejoin="round"><use href="#letters" stroke="#211b2d" stroke-width="10" y="5"/><use href="#letters" stroke="#211b2d" stroke-width="10"/><use href="#letters" fill="url(#gold)" stroke="#fff7bb" stroke-width="2"/></g></svg>'
let me,
  board = [],
  counts = {},
  provinces = [],
  sock,
  screen = 'home',
  mode = '综合',
  game,
  receipt,
  started,
  room,
  toastTimer,
  connected = false
let sound = localStorage.sound !== 'off',
  ctx
const routes = { home: '对战大厅', board: '省份排行', stats: '我的战绩' }
const names = {
  综合: '综合',
  家乡梗: '家乡梗',
  地理: '地理',
  百科: '百科',
  人文: '人文',
  诗词: '诗词',
  成语: '成语',
  数学: '数学',
}
function beep(freq, ms = 80) {
  if (!sound || !ctx) return
  const osc = ctx.createOscillator(),
    vol = ctx.createGain()
  osc.type = 'square'
  osc.frequency.value = freq
  vol.gain.setValueAtTime(0.035, ctx.currentTime)
  vol.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ms / 1000)
  osc.connect(vol)
  vol.connect(ctx.destination)
  osc.start()
  osc.stop(ctx.currentTime + ms / 1000)
}
function tools() {
  const b = $('[data-a=sound]')
  b.innerHTML = ic(sound ? 'sound' : 'mute')
  b.title = sound ? '关闭音效' : '开启音效'
  b.setAttribute('aria-label', b.title)
  $('[data-a=help]').innerHTML = ic('help')
}
function toast(t) {
  ;(modal.open ? modal : document.body).append($('.toast'))
  $('.toast').textContent = t
  $('.toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => $('.toast').classList.remove('show'), 2500)
}
const button = (act, label, cls = '') =>
  '<button class="' + cls + '" data-a="' + act + '">' + label + '</button>'
function popup(title, body, extra = '') {
  if (modal.querySelector('.toast')) document.body.append($('.toast'))
  modal.className = extra
  modal.innerHTML = '<h2>' + title + button('close', ic('close'), 'icon') + '</h2>' + body
  modal.querySelector('[data-a=close]').ariaLabel = '关闭'
  if (!modal.open) modal.showModal()
}
function title(text) {
  return (
    '<h1 class="' +
    (text.endsWith('！') ? 'emphatic' : '') +
    '"><span class="wings">' +
    pixel('star') +
    '</span>' +
    text +
    '<span class="wings">' +
    pixel('star') +
    '</span></h1>'
  )
}
const signed = (n) => (n > 0 ? '+' + n : n)
const pct = (n, d) => (d ? Math.round((100 * n) / d) + '%' : '—')
const label = (s, v) => '<div><b>' + v + '</b><small>' + s + '</small></div>'
function metrics() {
  return (
    '<div class="metrics">' +
    label('个人积分', me.rating) +
    label('排位场次', me.games) +
    label('胜率', pct(me.wins, me.games)) +
    label('连胜', me.streak) +
    '</div>'
  )
}
function provinceName(p) {
  return (
    p +
    (['北京', '上海', '天津', '重庆'].includes(p)
      ? '市'
      : ['香港', '澳门', '广西', '宁夏', '西藏', '新疆', '内蒙古'].includes(p)
        ? ''
        : '省')
  )
}
function banner(home = me.province, away = '随机对手', change = false) {
  return (
    '<div class="arena">' +
    vs +
    '<div class="badges">' +
    (change
      ? button('choose', ic('pin') + provinceName(home) + ic('down'), 'badge red')
      : '<span class="badge red">' + provinceName(home) + '</span>') +
    '<span class="badge blue">' +
    (away === '随机对手' ? '<i>?</i> ' + away : provinceName(away)) +
    '</span></div></div>'
  )
}
function homePage() {
  const p = board.find((r) => r.province === me.province)
  const rank = board.indexOf(p) + 1
  return (
    title('为家乡而战！') +
    '<section class="card fight">' +
    banner(me.province, '随机对手', true) +
    '<div class="setup"><div class="topics">' +
    Object.keys(names)
      .filter((c) => counts[c])
      .map((c) => button('cat-' + c, pixel(c) + names[c], 'topic ' + (mode === c ? 'selected' : '')))
      .join('') +
    '</div>' +
    '<div class="actions">' +
    button('queue', swords + '开始匹配', 'btn primary') +
    button('friends', ic('friends') + '好友对战', 'btn') +
    '</div>' +
    '<div class="meta"><span>' +
    ic('time') +
    '每局 5 题 <em>·</em> 每题 12 秒</span><span>' +
    counts[mode].toLocaleString('en-US') +
    ' 道题</span>' +
    button('bot', ic('bot') + '单人练习' + ic('next'), 'link') +
    '</div></div></section>' +
    '<div class="dashboard"><section class="card mini"><h3>' +
    pixel('chart') +
    '我的战绩' +
    button('stats', '详情' + ic('next'), 'link') +
    '</h3>' +
    metrics() +
    '</section>' +
    '<section class="card mini"><h3>' +
    pixel('cup') +
    '省份排行' +
    button('board', '全部' + ic('next'), 'link') +
    '</h3><div class="region"><strong>' +
    (p.games ? '#' + rank : '—') +
    '</strong><b>' +
    provinceName(p.province) +
    '</b><span>' +
    (p.games ? p.rating + ' 分' : '暂未上榜') +
    '</span></div></section></div>'
  )
}
function rankings() {
  return (
    title('省份排行') +
    '<section class="card panel"><h3>' +
    pixel('cup') +
    '全国积分榜<small>仅计入跨省排位赛</small></h3>' +
    '<div class="rank head"><span>排名</span><span>省份</span><span>场次</span><span>胜率</span><span>积分</span></div>' +
    board
      .map(
        (r, i) =>
          '<div class="rank ' +
          (r.province === me.province ? 'mine' : '') +
          '"><b>' +
          (r.games ? i + 1 : '—') +
          '</b><strong>' +
          r.province +
          (r.province === me.province ? ' · 我' : '') +
          '</strong><span>' +
          r.games +
          '</span><span>' +
          pct(r.wins, r.games) +
          '</span><b>' +
          (r.games ? r.rating : '—') +
          '</b></div>',
      )
      .join('') +
    '</section>'
  )
}
const outcome = (n) => (n === 1 ? '胜利' : n === -1 ? '惜败' : '平局')
function stats() {
  return (
    title('我的战绩') +
    '<section class="card panel"><h3>' +
    pixel('chart') +
    '排位数据<small>正确率 ' +
    pct(me.correct, me.answers) +
    '</small></h3>' +
    metrics() +
    '<h3 class="recent">最近对局<small>保留最近 20 场复盘</small></h3>' +
    (me.history
      .map((r, i) =>
        button(
          'review-' + i,
          '<b class="o' +
            r.outcome +
            '">' +
            outcome(r.outcome) +
            '</b><div>' +
            r.home +
            ' vs ' +
            r.away +
            '<small>' +
            new Date(r.at).toLocaleDateString() +
            ' · ' +
            r.kind +
            ' · ' +
            r.mode +
            '</small></div><strong>' +
            r.score +
            ' : ' +
            r.other +
            '</strong>' +
            ic('next'),
          'row',
        ),
      )
      .join('') || '<div class="empty">还没有对局记录</div>') +
    button('home', '返回大厅', 'btn back') +
    '</section>'
  )
}
function waiting() {
  return (
    title('寻找对手中') +
    '<section class="card fight">' +
    banner() +
    '<div class="panel center"><h2><span class="spinner"></span>正在匹配异省玩家 · <span id="elapsed">0</span>s</h2><p>' +
    mode +
    '题库 · 仅匹配同题库的真人玩家</p><div class="actions">' +
    button('cancel', '取消匹配', 'btn') +
    button('practice', '改为单人练习', 'btn primary') +
    '</div></div></section>'
  )
}
function gamePage() {
  const g = game,
    end = g.phase === 'reveal'
  const cls = (i) =>
    end ? (i === g.key ? 'correct' : i === g.pick ? 'wrong' : '') : g.pick === i ? 'picked' : ''
  return (
    '<div class="playtop">' +
    button('leave', ic('back') + '退出', 'link') +
    '<b>' +
    g.kind +
    '对战 · ' +
    g.mode +
    '</b><span>' +
    (g.round + 1) +
    ' / 5 题</span></div>' +
    '<section class="card fight quiz">' +
    banner(g.home, g.away) +
    '<div class="score"><b>' +
    g.score[0] +
    '</b><small>我方</small><strong id="clock"></strong><small>' +
    (g.kind === '陪练' ? '电脑陪练' : '对手') +
    '</small><b>' +
    g.score[1] +
    '</b></div><div class="track"><div></div></div>' +
    '<div class="question' + (g.cat==='家乡梗'?' hometown':'') + '"><h2><small>' +
    g.cat +
    '</small>' +
    g.q +
    '</h2><div class="options">' +
    g.o
      .map(
        (o, i) =>
          '<button ' +
          (end || g.pick !== null ? 'disabled' : '') +
          ' class="option ' +
          cls(i) +
          '" data-a="pick-' +
          i +
          '"><i>' +
          'ABCD'[i] +
          '</i>' +
          o +
          (end && g.choices[1] === i ? '<small>对手</small>' : '') +
          '</button>',
      )
      .join('') +
    '</div>' +
    '<div class="msg">' +
    (end
      ? (g.pick === null ? '超时未答' : g.key === g.pick ? '回答正确 +' + g.bonus[0] : '回答错误') +
        (g.note ? ' · ' + g.note : '')
      : g.pick !== null
        ? '已锁定，等待对手作答…'
        : g.ready
          ? '对手已作答'
          : '答对得 100 分，抢答最高再加 50 分') +
    '</div></div></section>'
  )
}
function summary(r, archive = false) {
  return (
    title(
      archive ? '对局复盘' : r.outcome === 1 ? '本局胜利！' : r.outcome === -1 ? '本局惜败' : '势均力敌',
    ) +
    '<section class="card panel center"><small>' +
    [
      r.forfeit,
      r.kind + '对战',
      r.mode,
      '答对 ' + r.right + ' / ' + r.total + ' 题',
      r.kind === '排位' ? '个人积分 ' + signed(r.delta) : '不计积分',
    ]
      .filter(Boolean)
      .join(' · ') +
    '</small>' +
    '<div class="versus"><b>' +
    r.home +
    '</b><strong>' +
    r.score +
    ' : ' +
    r.other +
    '</strong><b>' +
    r.away +
    '</b></div>' +
    (archive
      ? button('stats', '返回战绩', 'btn back')
      : '<div class="actions">' +
        button('home', '返回大厅', 'btn') +
        button(
          r.kind === '陪练' ? 'bot' : r.kind === '好友' ? 'friends' : 'queue',
          '再来一局',
          'btn primary',
        ) +
        '</div>') +
    '<div class="reviews">' +
    (r.review
      .map(
        (q, i) =>
          '<details><summary><b class="o' +
          (q.points ? 1 : -1) +
          '">' +
          (q.points ? '✓' : '×') +
          '</b> ' +
          (i + 1) +
          '. ' +
          q.q +
          '<span>+' +
          q.points +
          '</span></summary><p>正确答案　<b>' +
          q.o[q.key] +
          '</b> ' +
          q.note +
          '</p><p>你的答案　' +
          (q.o[q.mine] ?? '未作答') +
          '　对手　' +
          (q.o[q.theirs] ?? '未作答') +
          '</p></details>',
      )
      .join('') || '<small class="center">对局提前结束，没有已完成的题目。</small>') +
    '</div></section>'
  )
}
function render() {
  if (!me) return
  $('nav').innerHTML = Object.keys(routes)
    .map((r) => button(r, ic(r) + routes[r], screen === r ? 'active' : ''))
    .join('')
  main.innerHTML = {
    home: homePage,
    stats,
    board: rankings,
    waiting,
    game: gamePage,
    end: () => summary(receipt),
    archive: () => summary(receipt, true),
  }[screen]()
  tick()
}
function go(next) {
  modal.close()
  screen = next
  render()
  window.scrollTo(0, 0)
}
function tick() {
  if ($('#elapsed')) $('#elapsed').textContent = Math.floor((Date.now() - started) / 1000)
  if (!$('#clock')) return
  const left = Math.max(0, game.until - Date.now())
  $('#clock').textContent = game.phase === 'reveal' ? 'VS' : Math.ceil(left / 1000) + 's'
  $('.track div').style.width = (game.phase === 'reveal' ? 100 : (100 * left) / game.duration) + '%'
  $('.track div').style.background = left < 3500 && game.phase === 'ask' ? '#f45b44' : '#ffcd37'
}
setInterval(tick, 80)
function send(type, extra = {}) {
  if (sock.readyState !== 1) return toast('连接已断开，请稍候')
  sock.send(JSON.stringify({ type, mode, ...extra }))
}
function connect() {
  sock = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host)
  sock.onclose = (e) => {
    connected = false
    $('.online').textContent = '已断开'
    $('.online').classList.remove('on')
    if (e.code === 4001) {
      popup(
        '已在其他页面打开',
        '<p>同一浏览器只支持一个在线身份。测试双人对战请使用独立浏览器或无痕窗口。</p>' +
          button('reload', '重新连接', 'btn primary'),
      )
      return
    }
    toast('连接中断，正在重连…')
    setTimeout(connect, 1500)
  }
  sock.onmessage = (e) => {
    const d = JSON.parse(e.data)
    switch (d.type) {
      case 'init':
        connected = true
        provinces = d.provinces
        counts = d.counts
        room = null
        screen = 'home'
        modal.close()
        break
      case 'online':
        $('.online').classList.add('on')
        $('.online').textContent = d.online + ' 人在线'
        break
      case 'lobby':
        me = d.me
        board = d.board
        if (screen === 'home') render()
        break
      case 'board':
        board = d.board
        if (['board', 'home'].includes(screen)) render()
        break
      case 'waiting':
        started = Date.now()
        go('waiting')
        break
      case 'room':
        room = d.code
        popup(
          '好友房间',
          '<div class="center"><p>分享房间码给好友 · ' +
            d.mode +
            '题库</p><strong class="code">' +
            room +
            '</strong><p>等待好友加入，房间码 10 分钟内有效</p>' +
            button('copy', ic('copy') + '复制房间码', 'btn primary') +
            '</div>',
        )
        break
      case 'game': {
        const fresh = screen !== 'game'
        room = null
        game = { ...d, until: Date.now() + d.remaining }
        if (game.phase === 'reveal') beep(game.bonus[0] ? 900 : 165, 240)
        if (fresh) go('game')
        else render()
        break
      }
      case 'end':
        receipt = d.receipt
        mode = receipt.mode
        go('end')
        beep(receipt.outcome === 1 ? 1100 : 350, 340)
        break
      case 'error':
        if (room) {
          room = null
          modal.close()
        }
        toast(d.message)
        break
    }
  }
}
function closeDialog() {
  if (room) {
    room = null
    send('cancel')
  }
  modal.close()
}
function leave() {
  popup(
    '退出对战？',
    '<p>提前退出将判负。' +
      (game.kind === '排位' ? '本场会计入个人和省份积分。' : '') +
      '</p><div class="actions">' +
      button('confirm', '确认退出', 'btn') +
      button('close', '继续答题', 'btn primary') +
      '</div>',
  )
}
function action(a) {
  if (a === 'reload') return location.reload()
  if (a === 'close') return closeDialog()
  if (a === 'sound') {
    sound = !sound
    localStorage.sound = sound ? 'on' : 'off'
    tools()
    beep(680)
    return
  }
  if (a === 'help')
    return popup(
      '玩法说明',
      '<p><b>代表家乡出战</b><br>点击熊猫下方的省份切换代表地区。开始匹配后，系统将寻找同题库、不同省份的真人对手。</p><p><b>5 题定胜负</b><br>每题 12 秒，选定后不能修改。答对得 100 分，按剩余时间最多再得 50 分。总分相同为平局。可按 A–D 或 1–4 作答。</p><p><b>省份排行</b><br>排位胜负按双方实力更新个人与省份积分，初始 1500 分。主动退出或掉线超过 15 秒判负。好友房和电脑陪练不计积分。</p>' +
        button('close', '知道了', 'btn primary'),
    )
  if (!connected || !me) return toast('等待服务器连接')
  if (a === 'confirm') {
    modal.close()
    send('leave')
    return
  }
  if (a.startsWith('pick-')) return send('answer', { n: +a.slice(5), round: game.round })
  if (screen === 'game') return leave()
  if (a === 'practice') {
    send('cancel')
    send('bot')
    return
  }
  if (screen === 'waiting') {
    send('cancel')
    go(a in routes ? a : 'home')
    return
  }
  if (a in routes) return go(a)
  if (a.startsWith('cat-')) {
    mode = a.slice(4)
    render()
    return
  }
  if (a === 'choose' || (a === 'queue' && !localStorage.chosenProvince)) {
    const queued = a === 'queue'
    return popup(
      queued ? '选择省份，开始匹配' : '选择代表省份',
      '<div class="provinces">' +
        provinces
          .map((p) => button((queued ? 'play-' : 'area-') + p, p, p === me.province ? 'selected' : ''))
          .join('') +
        '</div>',
    )
  }
  if (a.startsWith('area-') || a.startsWith('play-')) {
    const province = a.slice(5)
    send('province', { province })
    localStorage.chosenProvince = province
    modal.close()
    if (a.startsWith('play-')) send('queue')
    return
  }
  if (a.startsWith('review-')) {
    receipt = me.history[+a.slice(7)]
    go('archive')
    return
  }
  if (a === 'friends')
    return popup(
      '好友对战',
      '<p>创建房间，邀请好友来一场 ' +
        mode +
        ' 对决。好友对战不计积分。</p>' +
        button('create', '创建房间', 'btn primary') +
        '<div class="divider">或使用房间码加入</div><form><input type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required placeholder="输入 6 位房间码" aria-label="房间码"><button class="btn">加入</button></form>',
    )
  if (a === 'copy') {
    navigator.clipboard
      ?.writeText(room)
      .then(() => toast('房间码已复制'))
      .catch(() => toast('请手动复制房间码'))
    if (!navigator.clipboard) toast('请手动复制房间码')
    return
  }
  if (['bot', 'queue', 'create'].includes(a)) send(a)
}
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-a]')
  if (!target) return
  if (!ctx && window.AudioContext) ctx = new AudioContext()
  beep(490, 45)
  action(target.dataset.a)
})
modal.oncancel = (e) => {
  e.preventDefault()
  closeDialog()
}
modal.onsubmit = (e) => {
  e.preventDefault()
  send('join', { code: $('input').value })
}
document.addEventListener('keydown', (e) => {
  if (modal.open || e.repeat || screen !== 'game' || game.pick !== null || game.phase !== 'ask') return
  const k = '1234abcd'.indexOf(e.key.toLowerCase())
  if (k >= 0) action('pick-' + (k % 4))
})
tools()
connect()
