import { fighters, rules } from './roster.js'
import { paintArena } from './arena.js'
import { sharedCode, feedback, reviewLabel, unanswered, clientSession, socketOrigin } from './client.js'
import { config } from './config.js'
import { finishDuration, victory } from './finishers.js'
import { paintFinale } from './finale.js'

const $ = (s) => document.querySelector(s)
const main = $('main'),
  modal = $('dialog')
if (!modal.showModal) {
  modal.dataset.fallback = ''
  modal.showModal = () => {
    modal.open = true
    modal.setAttribute('open', '')
  }
  modal.close = () => {
    modal.open = false
    modal.removeAttribute('open')
  }
}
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
  share:
    '<circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><circle cx="5" cy="12" r="3"/><path d="m8 10 7-4m-7 8 7 4"/>',
  chain: '<path d="m9 15 6-6m-3-3 2-2a5 5 0 1 1 7 7l-3 3m-6 4-2 2a5 5 0 0 1-7-7l3-3"/>',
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
const readSetting = (key) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const saveSetting = (key, value) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* embedded browsers may disable storage */
  }
}
let sound = readSetting('sound') !== 'off',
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
const rankedArea = () => me.region.province || me.province
const portrait = (p) => {
  const n = provinces.indexOf(p)
  return (
    '<span class="portrait" aria-hidden="true" style="--ix:' +
    (n % 7) +
    ';--iy:' +
    Math.floor(n / 7) +
    '"></span>'
  )
}

const images = {}
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
let stage,
  nextFrame,
  lastPaint = 0,
  scene
let finale, finaleAt, finaleTimer, afterFinale
let insets = {}
function readInsets() {
  if (screen !== 'finale' || !stage) return
  const layout = getComputedStyle(stage)
  insets = Object.fromEntries(
    ['top', 'right', 'bottom', 'left'].map((side) => [
      side,
      parseFloat(layout.getPropertyValue('--safe-' + side)) || 0,
    ]),
  )
}
function imageUrl(key) {
  if (key === 'stage') return './stage.webp'
  if (key.startsWith('finish-')) return './finish/' + key.slice(7) + '.png'
  return './fighters/' + key + '.png'
}
function startStage() {
  cancelAnimationFrame(nextFrame)
  stage = $('canvas[data-home]')
  if (!stage) return
  readInsets()
  const fighting = screen === 'game'
  const [home, away] = [stage.dataset.home, stage.dataset.away]
  scene = { home, away, lobby: !fighting, result: stage.dataset.result ? Number(stage.dataset.result) : null }
  if (fighting) Object.assign(scene, { hp: game.hp, attacker: game.attacker, impactAt: game.impactAt })
  const keys = ['stage', fighters[home].id, fighters[away].id]
  if (fighting) keys.push('finish-' + fighters[home].id, 'finish-' + fighters[away].id)
  if (screen === 'finale' || (screen === 'end' && finale)) keys.push('finish-' + fighters[finale.winner].id)
  for (const key in images) if (!keys.includes(key)) delete images[key]
  for (const key of keys) {
    if (images[key]) continue
    const img = new Image()
    img.onload = drawNow
    img.onerror = () => {
      delete images[key]
    }
    img.src = imageUrl(key)
    images[key] = img
  }
  drawNow()
}
function drawNow() {
  cancelAnimationFrame(nextFrame)
  lastPaint = 0
  draw(performance.now())
}
function draw(now) {
  if (!stage || document.hidden) return
  const reduced = reduceMotion.matches
  const frameTime = screen === 'finale' || (scene.attacker != null && now - scene.impactAt < 1100) ? 16 : 49
  if (!lastPaint || now - lastPaint >= frameTime) {
    lastPaint = now
    const cssWidth = stage.clientWidth,
      cssHeight = stage.clientHeight
    const factor = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1800000 / (cssWidth * cssHeight)))
    const width = Math.floor(cssWidth * factor)
    const height = Math.floor(cssHeight * factor)
    if (height && width) {
      if (width !== stage.width || height !== stage.height) {
        stage.width = width
        stage.height = height
      }
      const loaded = {}
      for (const key in images) if (images[key].naturalWidth) loaded[key] = images[key]
      if (screen === 'finale') {
        const ctx = stage.getContext('2d')
        ctx.save()
        ctx.scale(width / cssWidth, height / cssHeight)
        paintFinale(ctx, cssWidth, cssHeight, finale, loaded, now - finaleAt, reduced, insets)
        ctx.restore()
      } else if (loaded.stage) paintArena(stage.getContext('2d'), width, height, scene, loaded, now, reduced)
    }
  }
  if (!reduced) nextFrame = requestAnimationFrame(draw)
}
window.addEventListener('resize', () => {
  readInsets()
  drawNow()
})
reduceMotion.addEventListener?.('change', drawNow)

function arenaCanvas(home, away, result) {
  return (
    '<canvas aria-hidden="true" data-home="' +
    home +
    '" data-away="' +
    away +
    '"' +
    (result != null ? ' data-result="' + result + '"' : '') +
    '></canvas>'
  )
}
function banner(home = me.province, away, change = false, result) {
  const opponent = away || (home === '辽宁' ? '广东' : '辽宁')
  return (
    '<div class="arena showcase">' +
    arenaCanvas(home, opponent, result) +
    vs +
    '<div class="badges">' +
    (change
      ? button('choose', ic('pin') + home + ' · ' + fighters[home].name + ic('down'), 'badge red')
      : '<span class="badge red">' + home + ' · ' + fighters[home].name + '</span>') +
    '<span class="badge blue">' +
    (away ? away + ' · ' + fighters[away].name : '<i>?</i> 随机对手') +
    '</span></div></div>'
  )
}
function fightScene(g) {
  const reveal = g.phase === 'reveal'
  const attack = reveal && g.attacker != null
  const age = attack ? Math.max(0, performance.now() - g.impactAt) : 0
  const hurt = attack ? 1 - g.attacker : null
  const player = (side, p) => {
    const hp = g.hp[side]
    const before = hp + (side === hurt ? g.damage : 0)
    return (
      '<div class="side ' +
      (side ? 'away' : 'mine') +
      '">' +
      '<div class="idline"><span>' +
      (side ? (g.kind === '陪练' ? '陪练' : '对手') : '我方') +
      '</span><b>' +
      p +
      '</b><small>' +
      fighters[p].name +
      '</small></div>' +
      '<div class="health" role="meter" aria-label="' +
      p +
      '血量" aria-valuemin="0" aria-valuemax="' +
      rules.hp +
      '" aria-valuenow="' +
      hp +
      '" style="--hp:' +
      hp +
      '%;--before:' +
      before +
      '%">' +
      '<div class="drain"></div><div class="life"></div><strong>' +
      hp +
      '</strong></div></div>'
    )
  }
  let effect = ''
  if (attack) {
    const winner = g.attacker === 0 ? g.home : g.away
    effect =
      '<div class="move ' +
      (g.attacker ? 'is-blue' : '') +
      '">' +
      (g.counter ? '反击 · ' : '') +
      fighters[winner].move +
      '</div>' +
      '<span class="damage ' +
      (hurt ? 'to-right' : '') +
      '">−' +
      g.damage +
      '</span>' +
      (g.hp[hurt] === 0 ? '<strong class="ko">K.O.</strong>' : '')
  } else if (reveal)
    effect = '<div class="block">' + (g.instant ? '无人抢答' : g.tied ? '同时答对' : '双方未命中') + '</div>'
  return (
    '<div class="arena duel ' +
    (attack ? 'hit' : '') +
    '" style="--age:' +
    age +
    'ms">' +
    arenaCanvas(g.home, g.away) +
    '<div class="hud">' +
    player(0, g.home) +
    '<div id="clock" class="timer"></div>' +
    player(1, g.away) +
    '</div>' +
    effect +
    '<div class="track"><div></div></div></div>'
  )
}
function homePage() {
  const p = board.find((r) => r.province === rankedArea())
  const rank = board.indexOf(p) + 1
  return (
    title('为家乡而战！') +
    '<section class="card fight">' +
    banner(me.province, null, true) +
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
    '最多 ' +
    rules.rounds +
    ' 题 <em>·</em> 每题 ' +
    rules.seconds +
    ' 秒</span><span>' +
    counts[mode].toLocaleString('en-US') +
    ' 道题</span>' +
    button('bot', ic('bot') + '单人练习' + ic('next'), 'link') +
    '</div><div class="geo-note">' +
    regionLine() +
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
          (r.province === rankedArea() ? 'mine' : '') +
          '"><b>' +
          (r.games ? i + 1 : '—') +
          '</b><strong>' +
          portrait(r.province) +
          r.province +
          (r.province === rankedArea() ? ' · 我' : '') +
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
            (r.ruleset === 'hp' ? '血量 ' : '') +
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
    banner(rankedArea()) +
    '<div class="panel center"><h2><span class="spinner"></span>正在匹配异省玩家 · <span id="elapsed">0</span>s</h2><p>' +
    mode +
    '题库 · 仅匹配同题库的真人玩家</p><div class="actions">' +
    button('cancel', '取消匹配', 'btn') +
    button('practice', '改为单人练习', 'btn primary') +
    '</div></div></section>'
  )
}
function regionLine() {
  if (me.region.source === 'ip')
    return ic('pin') + '排位代表' + me.region.province + '（IP 归属） · 好友和练习可自选'
  if (me.region.source === 'local') return ic('pin') + '本地试玩 · 可自选代表地区'
  return ic('pin') + '未识别到所在地区，可先玩好友对战或练习'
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
    ' / ' +
    g.rounds +
    ' 题</span></div>' +
    '<section class="card fight quiz">' +
    fightScene(g) +
    '<div class="question' +
    (g.cat === '家乡梗' ? ' hometown' : '') +
    '"><h2><small>' +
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
    '<div class="msg" role="status">' +
    (end
      ? feedback(g) + (g.note ? ' · ' + g.note : '')
      : g.pick !== null
        ? '已锁定，等待对手作答…'
        : g.ready
          ? '对手已作答'
          : g.instant
            ? '先选即定胜负，答对进攻，答错被反击'
            : '抢先答对，打掉对手 ' + rules.hit + ' 点血') +
    '</div></div></section>'
  )
}
function showFinale(destination) {
  finale = victory(receipt)
  if (!finale) return go(destination)
  const replay = screen === destination
  const expanded = Array.from(document.querySelectorAll('.reviews details'), (el) => el.open)
  const priorScroll = window.scrollY
  afterFinale = () => {
    if (screen !== 'finale') return
    go(destination)
    if (!replay) return
    document.querySelectorAll('.reviews details').forEach((el, i) => {
      el.open = !!expanded[i]
    })
    $('.finale-replay')?.focus({ preventScroll: true })
    window.scrollTo(0, priorScroll)
  }
  finaleAt = performance.now()
  go('finale')
  $('.finisher').focus({ preventScroll: true })
  finaleTimer = setTimeout(afterFinale, finishDuration)
}
function finalePage() {
  const side = finale.winner === finale.loser ? (finale.won ? '我方' : '对手') : ''
  const label = side + finale.winner + ' · ' + fighters[finale.winner].name + ' 胜！' + finale.line
  return (
    '<button class="finisher" data-a="skip" aria-label="' +
    label +
    '，点击继续">' +
    arenaCanvas(finale.winner, finale.loser) +
    '</button>'
  )
}
function summary(r, archive = false) {
  return (
    title(
      archive ? '对局复盘' : r.outcome === 1 ? '本局胜利！' : r.outcome === -1 ? '本局惜败' : '势均力敌',
    ) +
    '<section class="card recap">' +
    (!archive && r.ruleset === 'hp' ? banner(r.home, r.away, false, r.outcome) : '') +
    '<div class="panel center"><small>' +
    [
      r.forfeit,
      r.kind + '对战',
      r.mode,
      r.attempts != null && r.kind !== '陪练'
        ? '抢答 ' + r.attempts + ' 次，答对 ' + r.right + ' 次'
        : '答对 ' + r.right + ' / ' + r.total + ' 题',
      r.kind === '排位' ? '个人积分 ' + signed(r.delta) : '不计积分',
      r.kind === '排位' && r.ruleset === 'hp' ? r.home + ' ' + signed(r.regionDelta) : '',
    ]
      .filter(Boolean)
      .join(' · ') +
    '</small>' +
    '<div class="versus"><b>' +
    r.home +
    '</b><strong><small>' +
    (r.ruleset === 'hp' ? '剩余血量' : '答题得分') +
    '</small>' +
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
    (victory(r) ? button('replay', '重看终结动画', 'link finale-replay') : '') +
    '<div class="reviews">' +
    (r.review
      .map(
        (q, i) =>
          '<details><summary><b class="o' +
          (q.mine === null ? 0 : q.mine === q.key ? 1 : -1) +
          '">' +
          (q.mine === null ? '–' : q.mine === q.key ? '✓' : '×') +
          '</b> ' +
          (i + 1) +
          '. ' +
          q.q +
          '<span>' +
          (r.ruleset !== 'hp' ? '+' + q.points : reviewLabel(q)) +
          '</span></summary><p>正确答案　<b>' +
          q.o[q.key] +
          '</b> ' +
          q.note +
          '</p><p>你的答案　' +
          (q.o[q.mine] ?? unanswered(q)) +
          '　对手　' +
          (q.o[q.theirs] ?? unanswered(q)) +
          '</p>' +
          (r.ruleset === 'hp'
            ? '<p>抢答用时　' +
              q.elapsed.map((t) => (t === null ? unanswered(q) : displayTime(t))).join(' / ') +
              '　血量 ' +
              q.hp.join(' : ') +
              '</p>'
            : '') +
          '</details>',
      )
      .join('') || '<small class="center">对局提前结束，没有已完成的题目。</small>') +
    '</div></div></section>'
  )
}
const displayTime = (value) => (value === null ? '超时' : (value / 1000).toFixed(3) + ' 秒')
function render() {
  if (!me) return
  document.body.classList.toggle('playing', screen === 'game')
  document.body.classList.toggle('finishing', screen === 'finale')
  $('nav').innerHTML = Object.keys(routes)
    .map((r) => button(r, ic(r) + routes[r], screen === r ? 'active' : ''))
    .join('')
  main.innerHTML = {
    home: homePage,
    stats,
    board: rankings,
    waiting,
    game: gamePage,
    finale: finalePage,
    end: () => summary(receipt),
    archive: () => summary(receipt, true),
  }[screen]()
  startStage()
  tick()
}
function go(next) {
  clearTimeout(finaleTimer)
  modal.close()
  screen = next
  render()
  window.scrollTo(0, 0)
}
function tick() {
  if ($('#elapsed')) $('#elapsed').textContent = Math.floor((Date.now() - started) / 1000)
  const expiry = $('#expiry')
  if (expiry && room) {
    const t = Math.ceil(Math.max(0, room.expires - Date.now()) / 1000)
    expiry.textContent = Math.floor(t / 60) + ' 分 ' + (t % 60) + ' 秒'
  }
  if (!$('#clock')) return
  const left = Math.max(0, game.until - Date.now())
  $('#clock').textContent = game.phase === 'reveal' ? 'VS' : Math.ceil(left / 1000)
  $('#clock').classList.toggle('urgent', left < 3500 && game.phase === 'ask')
  $('.track div').style.width = (game.phase === 'reveal' ? 100 : (100 * left) / game.duration) + '%'
  $('.track div').style.background = left < 3500 && game.phase === 'ask' ? '#f45b44' : '#ffcd37'
}
setInterval(tick, 80)
function send(type, extra = {}) {
  if (sock?.readyState !== 1) return toast('连接已断开，请稍候')
  sock.send(JSON.stringify({ type, mode, ...extra }))
}
const launch = new URL(location.href)
let requestedCode = launch.searchParams.get('room') || new URLSearchParams(launch.hash.slice(1)).get('room')
let invite = null
let checkingCode = false
function clearInvite() {
  requestedCode = null
  invite = null
  checkingCode = false
  const url = new URL(location.href)
  if (url.searchParams.has('room') || url.hash.startsWith('#room=')) {
    url.searchParams.delete('room')
    if (url.hash.startsWith('#room=')) url.hash = ''
    try {
      history.replaceState(null, '', url)
    } catch {}
  }
}
function linkFor(code) {
  const url = new URL(config.share || location.href)
  url.search = ''
  url.hash = ''
  url.searchParams.set('room', code)
  return url.href
}
async function copy(value, success) {
  try {
    await navigator.clipboard.writeText(value)
    toast(success)
  } catch {
    const input = $('#share-link')
    if (!input) return
    const link = input.value
    input.value = value
    input.focus()
    input.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {}
    if (ok) input.value = link
    toast(ok ? success : '已选中，请长按复制')
  }
}
async function share() {
  const url = linkFor(room.code)
  try {
    await navigator.share({
      title: '省际擂台',
      text:
        me.province +
        fighters[me.province].name +
        '发来挑战，' +
        room.mode +
        '五题见胜负！房间码 ' +
        room.code,
      url,
    })
  } catch (e) {
    if (e.name !== 'AbortError') copy(url, '邀请链接已复制')
  }
}
function showRoom(d) {
  room = { ...d, expires: Date.now() + d.remaining }
  const holding = d.opponent ? '对手已入房，等待双方回到游戏' : '等待好友应战'
  popup(
    d.host ? '好友房间' : '已接受挑战',
    '<div class="center"><div class="inviting">' +
      portrait(me.province) +
      '<span>' +
      me.province +
      ' · ' +
      fighters[me.province].name +
      '</span></div><p>' +
      d.mode +
      ' · ' +
      holding +
      '</p>' +
      '<strong class="code">' +
      d.code +
      '</strong>' +
      '<p class="expiry">有效时间还剩 <span id="expiry"></span></p>' +
      (d.host
        ? '<input readonly id="share-link" aria-label="邀请链接" value="' +
          linkFor(d.code) +
          '">' +
          button('copy-link', ic('chain') + '复制邀请链接', 'btn primary') +
          '<div class="room-tools">' +
          button('copy', ic('copy') + '复制房间码', 'link') +
          (typeof navigator.share === 'function' ? button('share', ic('share') + '分享给好友', 'link') : '') +
          '</div>' +
          (['localhost', '127.0.0.1', '[::1]'].includes(new URL(linkFor(d.code)).hostname)
            ? '<small>本机地址仅供本机试玩。跨设备请从局域网或公网地址进入。</small>'
            : '')
        : '<p>房主返回后自动开赛，请保持页面打开。</p>') +
      '</div>',
    'room',
  )
  tick()
}
function showInvite(d) {
  invite = d
  popup(
    '收到好友挑战',
    '<div class="center challenge">' +
      portrait(d.province) +
      '<h3>' +
      d.province +
      ' · ' +
      fighters[d.province].name +
      '</h3>' +
      '<p>' +
      d.mode +
      '题库 · 房间码 ' +
      d.code +
      '<br>最多 5 题，抢答正确出招，答错被反击</p>' +
      button(
        'choose',
        portrait(me.province) + '我方 · ' + me.province + ' ' + fighters[me.province].name + ic('down'),
        'link invite-area',
      ) +
      button('accept', swords + '立即应战', 'btn primary') +
      button('decline', '返回大厅', 'link') +
      '</div>',
  )
}
document.addEventListener('visibilitychange', () => {
  if (connected) send('presence', { visible: !document.hidden })
  if (!document.hidden) drawNow()
})
window.addEventListener('pageshow', (event) => {
  if (event.persisted && sock?.readyState === 1) send('presence', { visible: true })
})
const server = config.server || location.origin
const standalone = config.standalone || window.top !== window.self
const getConnection =
  standalone &&
  clientSession({
    server,
    read: readSetting,
    write: saveSetting,
    async post(url, headers) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 9000)
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers,
          credentials: 'omit',
          signal: controller.signal,
        })
        if (!res.ok) throw Error('无法获取会话')
        return await res.json()
      } finally {
        clearTimeout(timer)
      }
    },
  })
let retries = 0
function retry() {
  connected = false
  $('.online').textContent = '正在重连'
  $('.online').classList.remove('on')
  if (!me) $('.loading').textContent = '暂时连不上对战服务，正在重试…'
  else toast('连接中断，正在重连…')
  setTimeout(connect, Math.min(1000 * 2 ** retries++, 8000))
}
async function connect() {
  try {
    const target = standalone ? await getConnection() : { url: socketOrigin(server) + '/', protocols: [] }
    sock = new WebSocket(target.url + (document.hidden ? '?hidden=1' : ''), target.protocols)
  } catch {
    retry()
    return
  }
  sock.onclose = (e) => {
    connected = false
    $('.online').textContent = '已断开'
    $('.online').classList.remove('on')
    if (e.code === 4001) {
      if (screen === 'finale') afterFinale()
      popup(
        '已在其他页面打开',
        '<p>同一浏览器只支持一个在线身份。测试双人对战请使用独立浏览器或无痕窗口。</p>' +
          button('reload', '重新连接', 'btn primary'),
      )
      return
    }
    retry()
  }
  sock.onmessage = (e) => {
    const d = JSON.parse(e.data)
    switch (d.type) {
      case 'init':
        connected = true
        retries = 0
        checkingCode = false
        if (invite) requestedCode = invite.code
        invite = null
        provinces = d.provinces
        counts = d.counts
        room = null
        if (!['finale', 'end', 'archive'].includes(screen)) {
          clearTimeout(finaleTimer)
          screen = 'home'
        }
        modal.close()
        if (document.hidden) send('presence', { visible: false })
        break
      case 'online':
        $('.online').classList.add('on')
        $('.online').textContent = d.online + ' 人在线'
        break
      case 'lobby':
        me = d.me
        board = d.board
        if (screen === 'home') render()
        if (requestedCode && !checkingCode && !d.busy) {
          checkingCode = true
          if (/^[1-9]\d{5}$/.test(requestedCode)) send('preview', { code: requestedCode })
          else {
            clearInvite()
            toast('邀请链接中的房间码无效')
          }
        }
        break
      case 'board':
        board = d.board
        if (['board', 'home'].includes(screen)) render()
        break
      case 'cancelled':
        if (screen === 'waiting') go('home')
        toast('已暂停匹配，请回到大厅重新匹配')
        break
      case 'waiting':
        started = Date.now()
        go('waiting')
        break
      case 'invite':
        checkingCode = false
        requestedCode = null
        showInvite(d)
        break
      case 'room':
        clearInvite()
        showRoom(d)
        break
      case 'game': {
        mode = d.mode
        const fresh = screen !== 'game'
        // Keep answer buttons mounted if the opponent taps during a local pointer gesture.
        if (!fresh && game.round === d.round && d.phase === 'ask' && game.phase === 'ask') {
          game = { ...d, until: Math.min(game.until, Date.now() + d.remaining), pending: game.pending }
          if (d.pick !== null) {
            document.querySelectorAll('.option').forEach((el, i) => {
              el.disabled = true
              el.classList.toggle('picked', i === d.pick)
            })
          }
          $('.msg').textContent = d.pick !== null ? '已锁定，等待对手作答…' : '对手已作答'
          tick()
          break
        }
        if (invite || requestedCode || room) clearInvite()
        room = null
        const reveal = d.phase === 'reveal'
        const age = reveal ? Math.max(0, d.revealDuration - d.remaining) : 0
        game = { ...d, until: Date.now() + Math.max(0, d.remaining), impactAt: performance.now() - age }
        if (
          reveal &&
          modal.open &&
          modal.querySelector('[data-a=confirm]') &&
          (game.hp.includes(0) || game.round + 1 === game.rounds)
        )
          modal.close()
        if (reveal && age < 380) {
          const current = game
          if (game.attacker != null) {
            beep(330, 80)
            setTimeout(() => {
              if (current === game && screen === 'game') beep(current.attacker === 0 ? 820 : 128, 155)
            }, 410 - age)
          } else beep(175, 85)
        }
        if (fresh) go('game')
        else render()
        break
      }
      case 'end':
        receipt = d.receipt
        mode = receipt.mode
        showFinale('end')
        beep(receipt.outcome === 1 ? 1100 : 350, 340)
        break
      case 'error':
        if (checkingCode || invite) {
          clearInvite()
          popup(
            '挑战已失效',
            '<p>' +
              d.message +
              '。请让好友重新发起挑战。</p>' +
              button('friends', '用房间码加入', 'btn primary'),
          )
          break
        }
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
  if (invite && modal.classList.contains('area-picker')) return showInvite(invite)
  if (invite) clearInvite()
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
  if (a === 'skip' && screen === 'finale') return afterFinale()
  if (a === 'replay' && (screen === 'archive' || screen === 'end')) return showFinale(screen)
  if (screen === 'finale' && a !== 'reload') return
  if (a === 'reload') return location.reload()
  if (a === 'close') return closeDialog()
  if (a === 'sound') {
    sound = !sound
    saveSetting('sound', sound ? 'on' : 'off')
    tools()
    beep(680)
    return
  }
  if (a === 'help')
    return popup(
      '玩法说明',
      '<p><b>比知识，拼手速</b><br>每题 12 秒，选 A–D 或按 1–4。真人对战中，服务器收到的第一个选择立即定胜负。答对就出招，答错则由对手反击。无人抢答不扣血。单人练习会等双方作答或超时，最快答对者进攻。</p>' +
        '<p><b>每人 100 血，每击 25 点</b><br>血量归零即败。最多 5 题，剩余血量多的一方获胜，同血量平局。</p>' +
        '<p><b>好友对战</b><br>创建房间后发送链接或 6 位码，10 分钟内可加入。同省也能打，好友赛和陪练不计榜。</p>' +
        '<p><b>跨省真人排位</b><br>匹配同题库、不同地区的在线玩家。系统在服务器本地根据 IP 估计省份，仅展示地区。网络出口可能与实际所在地不同。本地试玩可手选省份。排位胜负更新个人和省份积分，主动退出或掉线超过 15 秒判负。</p>' +
        button('close', '知道了', 'btn primary'),
    )
  if (!connected || !me) return toast('等待服务器连接')
  if (a === 'confirm') {
    modal.close()
    send('leave')
    return
  }
  if (a.startsWith('pick-')) {
    if (screen !== 'game' || game.pick !== null || game.phase !== 'ask' || game.pending) return
    game.pending = true
    document.querySelectorAll('.option').forEach((el, i) => {
      el.disabled = true
      el.classList.toggle('picked', i === +a.slice(5))
    })
    $('.msg').textContent = game.instant ? '正在判定抢答…' : '已提交，等待结果…'
    send('answer', { n: +a.slice(5), round: game.round })
    return
  }
  if (screen === 'game') {
    if (game.phase === 'reveal' && (game.round + 1 === game.rounds || game.hp.includes(0))) return
    return leave()
  }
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
  if (a === 'queue' && me.region.source === 'unknown')
    return popup(
      '无法确认排位地区',
      '<p>当前网络未识别到省级归属。可以换一个网络重新进入，或先邀请好友、单人练习。</p>' +
        button('friends', '好友对战', 'btn primary'),
    )
  if (a === 'choose' || (a === 'queue' && me.region.source === 'local' && !readSetting('chosenProvince'))) {
    const queued = a === 'queue'
    return popup(
      queued ? '选择省份，开始匹配' : '选择代表省份',
      '<p class="area-hint">' +
        regionLine() +
        '</p><div class="provinces">' +
        provinces
          .map((p) =>
            button(
              (queued ? 'play-' : 'area-') + p,
              portrait(p) + '<span>' + p + '</span><small>' + fighters[p].name + '</small>',
              p === me.province ? 'selected' : '',
            ),
          )
          .join('') +
        '</div>',
      'area-picker',
    )
  }
  if (a.startsWith('area-') || a.startsWith('play-')) {
    const province = a.slice(5)
    send('province', { province })
    saveSetting('chosenProvince', province)
    if (invite) {
      me.province = province
      return showInvite(invite)
    }
    modal.close()
    if (a.startsWith('play-')) send('queue')
    return
  }
  if (a.startsWith('review-')) {
    receipt = me.history[+a.slice(7)]
    go('archive')
    return
  }
  if (a === 'decline') return closeDialog()
  if (a === 'accept' && invite) return send('join', { code: invite.code })
  if (a === 'friends')
    return popup(
      '好友对战',
      '<p>发起一场' +
        mode +
        '对决。好友点开邀请链接即可应战，也能用 6 位房间码加入。</p>' +
        button('create', ic('chain') + '创建房间', 'btn primary') +
        '<div class="divider">或加入好友的房间</div><form><input type="text" inputmode="numeric" maxlength="512" autocomplete="off" required placeholder="6 位房间码或邀请链接" aria-label="房间码"><button class="btn">加入</button></form>',
    )
  if (a === 'copy-link' && room) return copy(linkFor(room.code), '邀请链接已复制')
  if (a === 'copy' && room) return copy(room.code, '房间码已复制')
  if (a === 'share' && room) return share()
  if (['bot', 'queue', 'create'].includes(a)) send(a)
}
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-a]')
  if (!target) return
  if (!ctx && window.AudioContext) {
    try {
      ctx = new AudioContext()
    } catch {
      /* audio is optional */
    }
  }
  beep(490, 45)
  action(target.dataset.a)
})
modal.oncancel = (e) => {
  e.preventDefault()
  closeDialog()
}
modal.onsubmit = (e) => {
  e.preventDefault()
  const code = sharedCode(modal.querySelector('form input').value)
  if (!code) return toast('请填入 6 位房间码或邀请链接')
  send('join', { code })
}
document.addEventListener('keydown', (e) => {
  if (screen === 'finale' && e.key === 'Escape') return afterFinale()
  if (modal.open || e.repeat || screen !== 'game' || game.pick !== null || game.phase !== 'ask') return
  const k = '1234abcd'.indexOf(e.key.toLowerCase())
  if (k >= 0) action('pick-' + (k % 4))
})
tools()
connect()
