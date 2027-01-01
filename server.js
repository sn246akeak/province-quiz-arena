import http from 'node:http'
import { readFileSync } from 'node:fs'
import { randomBytes, randomInt } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { WebSocketServer } from 'ws'
import { draw, counts } from './bank.js'

const provinces =
  '北京 天津 河北 山西 内蒙古 辽宁 吉林 黑龙江 上海 江苏 浙江 安徽 福建 江西 山东 河南 湖北 湖南 广东 广西 海南 重庆 四川 贵州 云南 西藏 陕西 甘肃 青海 宁夏 新疆 台湾 香港 澳门'.split(
    ' ',
  )
const testing = process.env.NODE_ENV === 'test'
const duration = testing ? Number(process.env.ROUND_MS || 600) : 12000,
  revealMs = testing ? Number(process.env.REVEAL_MS || 60) : 1950
const db = new DatabaseSync(testing ? ':memory:' : process.env.ARENA_DB || 'data/arena.sqlite')
db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, province TEXT, rating INTEGER DEFAULT 1500, streak INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS ranks (province TEXT PRIMARY KEY,rating INTEGER DEFAULT 1500,games INTEGER DEFAULT 0,wins INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS results (id TEXT, at INTEGER, mode TEXT, kind TEXT, home TEXT, away TEXT, score INTEGER, other INTEGER, outcome INTEGER, delta INTEGER, right INTEGER, total INTEGER, review TEXT);
 CREATE INDEX IF NOT EXISTS timeline ON results(id,at DESC);
 CREATE TABLE IF NOT EXISTS seen(id TEXT,q TEXT,at INTEGER,PRIMARY KEY(id,q));`)
const sql = (s) => db.prepare(s)
for (const p of provinces) sql('INSERT OR IGNORE INTO ranks(province) VALUES (?)').run(p)
const rank = (p) => sql('SELECT * FROM ranks WHERE province=?').get(p)
const profile = (id) => sql('SELECT province,rating,streak FROM users WHERE id=?').get(id)
const board = () =>
  sql('SELECT * FROM ranks ORDER BY games>0 DESC,rating DESC,wins DESC,games DESC,rowid').all()
const record = (id) => ({
  ...profile(id),
  ...sql(
    `SELECT count(*) games,coalesce(sum(outcome=1),0) wins,coalesce(sum(right),0) correct,coalesce(sum(total),0) answers FROM results WHERE id=? AND kind='排位'`,
  ).get(id),
  history: sql('SELECT * FROM results WHERE id=? ORDER BY at DESC LIMIT 20')
    .all(id)
    .map(({ id, review, ...r }) => ({ ...r, review: JSON.parse(review) })),
})
const files = {
  '/': 'text/html',
  '/app.js': 'text/javascript',
  '/style.css': 'text/css',
  '/arena.webp': 'image/webp',
  '/strong.woff2': 'font/woff2',
  '/logo.svg': 'image/svg+xml',
}
const token = (req) => req.headers.cookie?.match(/(?:^|;\s*)arena=([0-9a-f]{48})(?:;|$)/)?.[1]
const server = http.createServer((req, res) => {
  const path = req.url.split('?')[0]
  if (!Object.hasOwn(files, path)) {
    res.writeHead(404).end()
    return
  }
  if (path === '/' && !token(req))
    res.setHeader(
      'Set-Cookie',
      'arena=' +
        randomBytes(24).toString('hex') +
        '; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000' +
        (req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''),
    )
  try {
    const bytes = readFileSync('public' + (path === '/' ? '/index.html' : path))
    res
      .writeHead(200, {
        'Content-Type': files[path] + '; charset=utf-8',
        'Cache-Control': path.match(/woff2|webp/) ? 'public,max-age=86400' : 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-ancestors 'self'",
      })
      .end(bytes)
  } catch {
    res.writeHead(404).end()
  }
})
const peers = new Map(),
  queue = new Set(),
  rooms = new Map()
const ws = new WebSocketServer({
  server,
  maxPayload: 2048,
  verifyClient: ({ req, origin }) => {
    try {
      return !!token(req) && new URL(origin).host === req.headers.host
    } catch {
      return false
    }
  },
})
function send(p, type, data = {}) {
  if (p?.sock?.readyState === 1) p.sock.send(JSON.stringify({ type, ...data }))
}
const fail = (p, message) => send(p, 'error', { message })
function lobby(p) {
  send(p, 'lobby', { me: record(p.id), board: board() })
}
function population() {
  const online = [...peers.values()].filter((p) => p.sock).length
  for (const p of peers.values()) send(p, 'online', { online })
}
function cancel(p) {
  queue.delete(p)
  if (p.code) rooms.delete(p.code)
  clearTimeout(p.expiry)
  p.code = null
}
const ratingChange = (a, b, outcome) => Math.round(32 * ((1 + outcome) / 2 - 1 / (1 + 10 ** ((b - a) / 400))))
function relative(match, i) {
  const order = (a) => [a[i], a[1 - i]]
  const { kind, mode, players, score, round, phase, deadline, questions, choices, review } = match
  const item = questions[round]
  return {
    kind,
    mode,
    home: players[i].province,
    away: players[1 - i].province,
    score: order(score),
    round,
    phase,
    remaining: deadline - Date.now(),
    duration,
    q: item.q,
    o: item.o,
    cat: item.cat,
    pick: choices[i],
    ready: choices[1 - i] !== null,
    ...(phase === 'reveal'
      ? { key: item.key, note: item.note, choices: order(choices), bonus: order(review.at(-1).bonus) }
      : {}),
  }
}
function sync(m) {
  m.players.forEach((p, i) => send(p, 'game', relative(m, i)))
}
function start(a, b, kind, mode) {
  cancel(a)
  if (b.id) cancel(b)
  const history = new Map(
    sql('SELECT q,MAX(at) AS t FROM seen WHERE id IN (?,?) GROUP BY q')
      .all(a.id, b.id || '')
      .map((r) => [r.q, r.t]),
  )
  const m = {
    players: [a, b],
    questions: draw(mode, history, [a.province, b.province]),
    round: 0,
    score: [0, 0],
    review: [],
    kind,
    mode,
  }
  a.match = b.match = m
  ask(m)
}
function ask(m) {
  m.phase = 'ask'
  m.deadline = Date.now() + duration
  m.choices = [null, null]
  m.bonus = [0, 0]
  const item = m.questions[m.round]
  for (const p of m.players)
    if (p.id) sql('INSERT OR REPLACE INTO seen VALUES(?,?,?)').run(p.id, item.id, Date.now())
  sync(m)
  m.timer = setTimeout(() => reveal(m), duration)
  if (!m.players[1].id) {
    const wrong = [0, 1, 2, 3].filter((n) => n !== item.key)
    const pick = Math.random() < [0.64, 0.48, 0.34][item.tier] ? item.key : wrong[randomInt(3)]
    m.botTimer = setTimeout(() => answer(m, 1, pick), testing ? 50 : randomInt(2200, 8000))
  }
}
function answer(m, i, n) {
  if (
    m.phase !== 'ask' ||
    m.choices[i] !== null ||
    Date.now() >= m.deadline ||
    !Number.isInteger(n) ||
    n < 0 ||
    n > 3
  )
    return
  m.choices[i] = n
  if (m.questions[m.round].key === n)
    m.bonus[i] = 100 + Math.ceil((50 * (m.deadline - Date.now())) / duration)
  if (m.choices.every((x) => x !== null)) reveal(m)
  else sync(m)
}
function stop(m) {
  clearTimeout(m.timer)
  clearTimeout(m.botTimer)
}
function reveal(m) {
  stop(m)
  m.phase = 'reveal'
  const { q, o, note, key, cat } = m.questions[m.round]
  m.review.push({ q, o, note, key, cat, choices: m.choices, bonus: m.bonus })
  m.score = m.score.map((s, i) => s + m.bonus[i])
  const pause = !testing && cat === '家乡梗' ? 3500 : revealMs
  m.deadline = Date.now() + pause
  sync(m)
  m.timer = setTimeout(() => {
    if (m.round === 4) finish(m)
    else {
      m.round++
      ask(m)
    }
  }, pause)
}
function finish(m, quit = -1) {
  if (m.phase === 'end') return
  stop(m)
  m.phase = 'end'
  const { players, kind, mode, score, review } = m
  const result = quit < 0 ? Math.sign(score[0] - score[1]) : quit === 0 ? -1 : 1
  const rated = kind === '排位'
  const diff = rated ? ratingChange(...players.map((p) => profile(p.id).rating), result) : 0
  const regional = rated ? ratingChange(...players.map((p) => rank(p.province).rating), result) : 0
  const at = Date.now()
  db.exec('BEGIN IMMEDIATE')
  const receipts = players.map((p, i) => {
    if (!p.id) return
    const sign = i === 0 ? 1 : -1,
      outcome = sign * result,
      delta = sign * diff
    const home = p.province,
      away = players[1 - i].province
    if (rated) {
      sql('UPDATE users SET rating=rating+?,streak=CASE WHEN ?=1 THEN streak+1 ELSE 0 END WHERE id=?').run(
        delta,
        outcome,
        p.id,
      )
      sql('UPDATE ranks SET rating=rating+?, games=games+1,wins=wins+? WHERE province=?').run(
        sign * regional,
        Number(outcome === 1),
        home,
      )
    }
    const rows = review.map(({ choices, bonus, ...r }) => ({
      ...r,
      mine: choices[i],
      theirs: choices[1 - i],
      points: bonus[i],
    }))
    const right = rows.filter((r) => r.mine === r.key).length
    sql('INSERT INTO results VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
      p.id,
      at,
      mode,
      kind,
      home,
      away,
      score[i],
      score[1 - i],
      outcome,
      delta,
      right,
      rows.length,
      JSON.stringify(rows),
    )
    return {
      kind,
      mode,
      home,
      away,
      score: score[i],
      other: score[1 - i],
      outcome,
      delta,
      right,
      total: rows.length,
      review: rows,
      forfeit: quit < 0 ? '' : i === quit ? '你已退出' : '对手已退出',
    }
  })
  db.exec('COMMIT')
  players.forEach((p, i) => {
    if (!p.id) return
    p.match = null
    clearTimeout(p.grace)
    if (!p.sock) peers.delete(p.id)
    else {
      lobby(p)
      send(p, 'end', { receipt: receipts[i] })
    }
  })
  if (rated) {
    const list = board()
    for (const p of peers.values()) send(p, 'board', { board: list })
  }
}
function handle(p, data) {
  const { type, mode = '综合', province, code } = data
  if (p.match) {
    const m = p.match,
      i = m.players.indexOf(p)
    if (type === 'answer' && data.round === m.round) answer(m, i, data.n)
    if (type === 'leave') finish(m, i)
    return
  }
  if (type === 'cancel') {
    cancel(p)
    lobby(p)
    return
  }
  if (queue.has(p) || p.code) return
  if (type === 'province' && provinces.includes(province)) {
    p.province = province
    sql('UPDATE users SET province=? WHERE id=?').run(province, p.id)
    lobby(p)
    return
  }
  if (typeof mode !== 'string' || !Object.hasOwn(counts, mode)) return
  p.mode = mode
  if (type === 'queue') {
    const opponents = [...queue].filter((o) => o.province !== p.province && o.mode === mode && o.sock)
    if (opponents.length) start(opponents[randomInt(opponents.length)], p, '排位', mode)
    else {
      queue.add(p)
      send(p, 'waiting', { mode })
    }
  }
  if (type === 'bot') {
    const others = provinces.filter((s) => s !== p.province)
    start(p, { province: others[randomInt(others.length)] }, '陪练', mode)
  }
  if (type === 'create') {
    if (rooms.size > 10000) return fail(p, '房间已满，请稍后重试')
    do {
      p.code = String(randomInt(100000, 1000000))
    } while (rooms.has(p.code))
    rooms.set(p.code, p)
    send(p, 'room', { code: p.code, mode })
    p.expiry = setTimeout(() => {
      cancel(p)
      fail(p, '房间已过期，请重新创建')
    }, 600000)
  }
  if (type === 'join') {
    const host = rooms.get(code)
    if (!host || host === p) return fail(p, '房间不存在或已开赛')
    start(host, p, '好友', host.mode)
  }
}
ws.on('connection', (sock, req) => {
  const id = token(req)
  const p = peers.get(id) || { id }
  if (p.sock) {
    p.sock.close(4001, 'another tab')
    cancel(p)
  }
  clearTimeout(p.grace)
  peers.set(id, p)
  p.sock = sock
  sql("INSERT OR IGNORE INTO users(id,province) VALUES(?,'广东')").run(id)
  p.province = profile(id).province
  send(p, 'init', { provinces, counts })
  lobby(p)
  population()
  if (p.match) send(p, 'game', relative(p.match, p.match.players.indexOf(p)))
  sock.alive = true
  sock.on('pong', () => (sock.alive = true))
  sock.on('error', () => sock.terminate())
  let last = 0,
    rate = 0
  sock.on('message', (buf) => {
    if (p.sock !== sock) return
    if (Date.now() - last > 1000) {
      rate = 0
      last = Date.now()
    }
    if (++rate > 25) return
    let data
    try {
      data = JSON.parse(buf.toString())
    } catch {
      return
    }
    if (data && typeof data.type === 'string') handle(p, data)
  })
  sock.on('close', () => {
    if (p.sock !== sock) return
    p.sock = null
    cancel(p)
    if (p.match)
      p.grace = setTimeout(() => {
        if (!p.sock && p.match) finish(p.match, p.match.players.indexOf(p))
      }, 15000)
    else peers.delete(id)
    population()
  })
})
setInterval(() => {
  for (const s of ws.clients) {
    if (!s.alive) s.terminate()
    else {
      s.alive = false
      s.ping()
    }
  }
}, 15000).unref()
server.listen(Number(process.env.PORT || 3288), process.env.HOST || '127.0.0.1', () =>
  console.log('Arena ready on ' + server.address().port),
)
