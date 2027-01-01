import http from 'node:http'
import { readFileSync } from 'node:fs'
import { randomInt } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { WebSocketServer } from 'ws'
import { draw, counts } from './bank.js'

import { fighters, provinces, rules } from './public/roster.js'
import { identifyRegion } from './region.js'
import { Duel } from './duel.js'
import { createRoomService } from './rooms.js'
import { clientSessions, setGuestCookie } from './sessions.js'

const testing = process.env.NODE_ENV === 'test'
const duration = testing ? Number(process.env.ROUND_MS || 600) : rules.seconds * 1000,
  revealMs = testing ? Number(process.env.REVEAL_MS || 60) : 1550
const db = new DatabaseSync(testing ? ':memory:' : process.env.ARENA_DB || 'data/arena.sqlite')
db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, province TEXT, rating INTEGER DEFAULT 1500, streak INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS ranks (province TEXT PRIMARY KEY,rating INTEGER DEFAULT 1500,games INTEGER DEFAULT 0,wins INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS results (id TEXT, at INTEGER, mode TEXT, kind TEXT, home TEXT, away TEXT, score INTEGER, other INTEGER, outcome INTEGER, delta INTEGER, right INTEGER, total INTEGER, review TEXT);
 CREATE INDEX IF NOT EXISTS timeline ON results(id,at DESC);
 CREATE TABLE IF NOT EXISTS seen(id TEXT,q TEXT,at INTEGER,PRIMARY KEY(id,q));`)
const sql = (s) => db.prepare(s)
// Previous games were scored by points. Never relabel those results as health.
const columns = new Set(
  sql('PRAGMA table_info(results)')
    .all()
    .map((r) => r.name),
)
if (!columns.has('ruleset')) db.exec("ALTER TABLE results ADD COLUMN ruleset TEXT DEFAULT 'points'")
if (!columns.has('regionDelta')) db.exec('ALTER TABLE results ADD COLUMN regionDelta INTEGER DEFAULT 0')
if (!columns.has('attempts')) db.exec('ALTER TABLE results ADD COLUMN attempts INTEGER')
if (!columns.has('forfeit')) db.exec("ALTER TABLE results ADD COLUMN forfeit TEXT DEFAULT ''")
for (const p of provinces) sql('INSERT OR IGNORE INTO ranks(province) VALUES (?)').run(p)
const rank = (p) => sql('SELECT * FROM ranks WHERE province=?').get(p)
const profile = (id) => sql('SELECT province,rating,streak FROM users WHERE id=?').get(id)
const board = () =>
  sql('SELECT * FROM ranks ORDER BY games>0 DESC,rating DESC,wins DESC,games DESC,rowid').all()
const record = (id) => ({
  ...profile(id),
  ...sql(
    `SELECT count(*) games,coalesce(sum(outcome=1),0) wins,coalesce(sum(right),0) correct,coalesce(sum(coalesce(attempts,total)),0) answers FROM results WHERE id=? AND kind='排位'`,
  ).get(id),
  history: sql('SELECT * FROM results WHERE id=? ORDER BY at DESC LIMIT 20')
    .all(id)
    .map(({ id, review, ...r }) => ({ ...r, review: JSON.parse(review) })),
})
const files = {
  '/': 'text/html',
  '/app.js': 'text/javascript',
  '/client.js': 'text/javascript',
  '/config.js': 'text/javascript',
  '/style.css': 'text/css',
  '/stage.webp': 'image/webp',
  '/roster.js': 'text/javascript',
  '/arena.js': 'text/javascript',
  '/finishers.js': 'text/javascript',
  '/finishers.html': 'text/html',
  '/preview.js': 'text/javascript',
  '/finale.js': 'text/javascript',
  ...Object.fromEntries(Object.values(fighters).map(({ id }) => ['/finish/' + id + '.png', 'image/png'])),
  '/portraits.png': 'image/png',
  ...Object.fromEntries(Object.values(fighters).map(({ id }) => ['/fighters/' + id + '.png', 'image/png'])),
  '/arena-ui.woff2': 'font/woff2',
  '/logo.svg': 'image/svg+xml',
}
const sessions = clientSessions((id) => !!profile(id))
const server = http.createServer((req, res) => {
  const path = req.url.split('?')[0]
  if (path === '/client-session') return sessions.issue(req, res)
  if (!Object.hasOwn(files, path)) {
    res.writeHead(404).end()
    return
  }
  if (path === '/') setGuestCookie(req, res)
  try {
    const bytes = readFileSync('public' + (path === '/' ? '/index.html' : path))
    res
      .writeHead(200, {
        'Content-Type': files[path] + (files[path].startsWith('text/') ? '; charset=utf-8' : ''),
        'Cache-Control': path.match(/woff2|webp|png/) ? 'public,max-age=3600' : 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-ancestors " +
          sessions.frameAncestors,
      })
      .end(bytes)
  } catch {
    res.writeHead(404).end()
  }
})
const peers = new Map(),
  queue = new Set(),
  rooms = createRoomService({
    send,
    fail: (p, text) => fail(p, text),
    start,
    lobby,
    drop: (p) => {
      if (!p.sock && !p.match && !p.room) peers.delete(p.id)
    },
  })
const ws = new WebSocketServer({
  server,
  maxPayload: 2048,
  verifyClient: ({ req }) => {
    req.arenaId = sessions.identify(req)
    return !!req.arenaId
  },
})
function send(p, type, data = {}) {
  if (p?.sock?.readyState === 1) p.sock.send(JSON.stringify({ type, ...data }))
}
const fail = (p, message) => send(p, 'error', { message })
function lobby(p) {
  send(p, 'lobby', { me: { ...record(p.id), region: p.region }, busy: !!(p.match || p.room), board: board() })
}
function population() {
  const online = [...peers.values()].filter((p) => p.sock).length
  for (const p of peers.values()) send(p, 'online', { online })
}
function cancel(p) {
  queue.delete(p)
  rooms.leave(p)
}
const rankedArea = (p) => (p.region.source === 'local' ? p.province : p.region.province)
const ratingChange = (a, b, outcome) => Math.round(32 * ((1 + outcome) / 2 - 1 / (1 + 10 ** ((b - a) / 400))))
function start(a, b, kind, mode) {
  cancel(a)
  if (b.id) cancel(b)
  const history = new Map(
    sql('SELECT q,MAX(at) AS t FROM seen WHERE id IN (?,?) GROUP BY q')
      .all(a.id, b.id || '')
      .map((r) => [r.q, r.t]),
  )
  const areas = [a, b].map((p) => (kind === '排位' ? rankedArea(p) : p.province))
  const players = [a, b]
  let botTimer
  const match = new Duel({
    areas,
    kind,
    mode,
    questions: draw(mode, history, areas),
    duration,
    pause: testing ? () => revealMs : undefined,
    onQuestion(item, duel) {
      for (const p of players)
        if (p.id) sql('INSERT OR REPLACE INTO seen VALUES(?,?,?)').run(p.id, item.id, Date.now())
      if (kind !== '陪练') return
      const wrong = [0, 1, 2, 3].filter((n) => n !== item.key)
      const pick = Math.random() < [0.64, 0.48, 0.34][item.tier] ? item.key : wrong[randomInt(3)]
      const round = duel.round
      botTimer = setTimeout(() => duel.select(1, round, pick), testing ? 50 : randomInt(2200, 8000))
    },
    onUpdate(duel) {
      players.forEach((p, i) => send(p, 'game', duel.snapshot(i)))
    },
    onEnd(duel) {
      clearTimeout(botTimer)
      settle(duel)
    },
  })
  match.players = players
  a.match = b.match = match
  match.start()
}

function settle(m) {
  const { players, kind, mode, hp, result, areas } = m
  const rated = kind === '排位'
  const diff = rated ? ratingChange(...players.map((p) => profile(p.id).rating), result) : 0
  const regional = rated ? ratingChange(...areas.map((area) => rank(area).rating), result) : 0
  const at = Date.now()
  db.exec('BEGIN IMMEDIATE')
  const receipts = players.map((p, i) => {
    if (!p.id) return
    const sign = i === 0 ? 1 : -1,
      outcome = sign * result,
      delta = sign * diff
    const home = areas[i],
      away = areas[1 - i],
      regionDelta = sign * regional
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
    const receipt = m.receipt(i)
    const { right, attempts, forfeit, review: rows } = receipt
    sql(`INSERT INTO results
       (id,at,mode,kind,home,away,score,other,outcome,delta,right,total,review,ruleset,regionDelta,attempts,forfeit)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'hp',?,?,?)`).run(
      p.id,
      at,
      mode,
      kind,
      home,
      away,
      hp[i],
      hp[1 - i],
      outcome,
      delta,
      right,
      rows.length,
      JSON.stringify(rows),
      regionDelta,
      attempts,
      forfeit,
    )
    return { ...receipt, regionDelta, delta }
  })
  db.exec('COMMIT')
  players.forEach((p, i) => {
    if (!p.id) return
    p.match = null
    // A phone can lose its socket after the KO but before the end packet.
    // Keep only the undelivered result until the original reconnect window ends.
    if (!p.sock && !receipts[i].forfeit && p.reconnectUntil > Date.now()) {
      p.missedEnd = receipts[i]
      return
    }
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
  if (type === 'presence') {
    p.visible = data.visible !== false
    if (p.room) rooms.sync(p.room)
    else if (!p.visible && queue.delete(p)) send(p, 'cancelled')
    return
  }
  if (p.match) {
    const m = p.match,
      i = m.players.indexOf(p)
    if (type === 'answer') m.select(i, data.round, data.n)
    if (type === 'leave' && !m.terminal()) m.finish(i)
    return
  }
  if (type === 'cancel') {
    cancel(p)
    lobby(p)
    return
  }
  if (queue.has(p) || p.room) return
  if (type === 'preview') return rooms.preview(p, code)
  if (type === 'province' && provinces.includes(province)) {
    p.province = province
    sql('UPDATE users SET province=? WHERE id=?').run(province, p.id)
    lobby(p)
    return
  }
  if (typeof mode !== 'string' || !Object.hasOwn(counts, mode)) return
  p.mode = mode
  if (type === 'queue') {
    const area = rankedArea(p)
    if (!area) return fail(p, '暂时无法识别所在地区，可以先玩好友对战或单人练习')
    if (!p.visible) return send(p, 'cancelled')
    const opponents = [...queue].filter(
      (o) => rankedArea(o) !== area && o.mode === mode && o.sock?.readyState === 1 && o.visible,
    )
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
  if (type === 'create') rooms.create(p, mode)
  if (type === 'join') rooms.join(p, code)
}
ws.on('connection', (sock, req) => {
  const id = req.arenaId
  const p = peers.get(id) || { id }
  if (p.sock) {
    p.sock.close(4001, 'another tab')
    queue.delete(p)
  }
  clearTimeout(p.grace)
  peers.set(id, p)
  p.sock = sock
  p.visible = !req.url.includes('?hidden=1')
  p.region = identifyRegion(req)
  const firstProvince = p.region.province || '广东'
  sql('INSERT OR IGNORE INTO users(id,province) VALUES(?,?)').run(id, firstProvince)
  sql('UPDATE users SET province=? WHERE id=? AND province IS NULL').run(firstProvince, id)
  p.province = profile(id).province
  send(p, 'init', { provinces, counts, rules })
  lobby(p)
  population()
  if (p.match) send(p, 'game', p.match.snapshot(p.match.players.indexOf(p)))
  else if (p.room) rooms.sync(p.room)
  else if (p.missedEnd) {
    if (p.reconnectUntil > Date.now()) send(p, 'end', { receipt: p.missedEnd })
    p.missedEnd = null
  }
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
    queue.delete(p)
    if (p.room) rooms.sync(p.room)
    else if (p.match) {
      p.reconnectUntil = Date.now() + 15000
      p.grace = setTimeout(() => {
        if (p.sock) return
        if (p.match) p.match.finish(p.match.players.indexOf(p))
        else if (p.missedEnd) peers.delete(id)
      }, 15000)
    } else peers.delete(id)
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
