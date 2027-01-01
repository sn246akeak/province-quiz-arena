import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import WebSocket from 'ws'
import { bank } from '../bank.js'
import { createRoomService } from '../rooms.js'
import { clientSession, socketOrigin } from '../public/client.js'
import { startArena } from './support.js'

const correct = new Map(bank.map((q) => [q.q, q.o[0]]))
const embedded = 'https://client.example'

async function setup(t, env = {}) {
  const service = await startArena({ REVEAL_MS: '45', ...env })
  const { origin } = service
  const sockets = []
  t.after(async () => {
    for (const socket of sockets) socket.terminate()
    await service.stop()
  })
  async function player({ ip, cookie, hidden, session, source } = {}) {
    const headers = {}
    if (ip) headers['X-Forwarded-For'] = ip
    if (!session) {
      cookie ??= (await fetch(origin)).headers.get('set-cookie').split(';')[0]
      headers.Cookie = cookie
      source = origin
    }
    const url = (session?.url || socketOrigin(origin) + '/') + (hidden ? '?hidden=1' : '')
    const socket = new WebSocket(url, session?.protocols || [], { origin: source, headers })
    sockets.push(socket)
    const messages = []
    let failure
    socket.on('error', (error) => {
      failure = error
    })
    socket.on('message', (bytes) => messages.push(JSON.parse(bytes.toString())))
    const send = (type, data = {}) => socket.send(JSON.stringify({ type, ...data }))
    async function take(type, filter = () => true) {
      for (let i = 0; i < 400; i++) {
        if (failure) throw failure
        const n = messages.findIndex((m) => m.type === type && filter(m))
        if (n >= 0) return messages.splice(n, 1)[0]
        await delay(8)
      }
      throw Error('Missing ' + type + ', received ' + messages.map((m) => m.type).join(', '))
    }
    const init = await take('init')
    const lobby = await take('lobby')
    return { init, lobby, cookie, socket, send, take, messages }
  }
  return { origin, player }
}

test('IP determines ranked teams independently of friendly selection, with a four-hit KO and mirrored history', async (t) => {
  const { player } = await setup(t, { ARENA_PROXY_HOPS: '1' })
  const a = await player({ ip: '120.24.78.68' })
  const b = await player({ ip: '120.24.78.68' })
  const c = await player({ ip: '202.106.0.20' })
  assert.deepEqual(a.lobby.me.region, { source: 'ip', province: '广东' })
  a.send('province', { province: '山东' })
  const changed = await a.take('lobby')
  assert.equal(changed.me.province, '山东')
  assert.equal(changed.me.region.province, '广东')
  a.send('queue')
  await a.take('waiting')
  b.send('queue')
  await b.take('waiting')
  b.send('presence', { visible: false })
  await b.take('cancelled')
  c.send('queue')
  for (let round = 0; round < 4; round++) {
    const ask = (m) => m.phase === 'ask' && m.round === round
    const q = await a.take('game', ask)
    const opp = await c.take('game', ask)
    assert.equal(q.home, '广东')
    assert.equal(q.away, '北京')
    assert.equal(q.q, opp.q)
    assert.equal(q.key, undefined)
    const n = q.o.indexOf(correct.get(q.q))
    a.send('answer', { round, n })
    const hit = await a.take('game', (m) => m.phase === 'reveal')
    assert.equal(hit.attacker, 0)
    assert.deepEqual(hit.choices, [n, null])
    assert.equal(hit.counter, false)
    c.send('answer', { round, n })
    assert.equal(hit.damage, 25)
    assert.deepEqual(hit.hp, [100, 75 - 25 * round])
  }
  const r = (await a.take('end')).receipt
  const loss = (await c.take('end')).receipt
  assert.equal(r.total, 4)
  assert.equal(r.outcome, 1)
  assert.equal(loss.outcome, -1)
  assert.equal(loss.right, 0)
  assert.equal(loss.attempts, 0)
  assert.equal(r.regionDelta, 16)
  assert.equal(loss.delta, -16)
  assert.deepEqual(
    loss.review.map((row) => row.attacker),
    [1, 1, 1, 1],
  )
  const top = (await b.take('board')).board
  assert.equal(top[0].province, '广东')
  assert.equal(top[0].rating, 1516)
  assert.equal(top.find((r) => r.province === '山东').games, 0)
  const after = (await a.take('lobby')).me
  assert.equal(after.province, '山东')
  assert.deepEqual(after.history[0].review, r.review)
  a.send('create')
  const { code } = await a.take('room')
  c.send('join', { code })
  const friendly = await a.take('game', (m) => m.kind === '好友')
  assert.equal(friendly.home, '山东')
  c.send('leave')
  assert.equal((await a.take('end')).receipt.regionDelta, 0)
  const unknown = await player({ ip: '1.1.1.1' })
  unknown.send('queue')
  assert.match((await unknown.take('error')).message, /识别/)
  unknown.send('bot')
  assert.equal((await unknown.take('game')).kind, '陪练')
})

test('Invitation previews are read-only, the reserved pair must both be present, and host cancellation releases both', async (t) => {
  const { player } = await setup(t)
  let a = await player()
  let b = await player()
  const c = await player()
  a.send('create', { mode: '诗词' })
  const { code } = await a.take('room')
  assert.match(code, /^[1-9]\d{5}$/)
  a.send('presence', { visible: false })
  await a.take('room')
  for (const p of [c, b]) {
    p.send('preview', { code })
    const invite = await p.take('invite')
    assert.equal(invite.connected, false)
    assert.equal(invite.mode, '诗词')
  }
  b.send('join', { code })
  assert.equal((await b.take('room')).host, false)
  await a.take('room', (d) => !!d.opponent)
  b.socket.terminate()
  await a.take('room', (d) => !d.connected)
  c.send('join', { code })
  assert.match((await c.take('error')).message, /重连/)
  b = await player({ cookie: b.cookie })
  assert.equal((await b.take('room')).code, code)
  a.socket.terminate()
  await b.take('room', (d) => !d.connected)
  a = await player({ cookie: a.cookie, hidden: true })
  assert.equal((await a.take('room')).code, code)
  assert(!b.messages.some((d) => d.type === 'game'))
  a.send('presence', { visible: true })
  assert.equal((await b.take('game')).mode, '诗词')
  a.send('leave')
  await b.take('end')
  a.send('create')
  const next = (await a.take('room')).code
  a.send('presence', { visible: false })
  await a.take('room')
  b.send('join', { code: next })
  await b.take('room')
  b.send('cancel')
  await a.take('room', (d) => !d.opponent)
  c.send('join', { code: next })
  await c.take('room')
  a.send('cancel')
  assert.match((await c.take('error')).message, /取消/)
  c.send('create')
  assert.equal((await c.take('room')).host, true)
  b.send('join', { code: next })
  assert.match((await b.take('error')).message, /不存在/)
})

test('An unattended invitation expires exactly once after ten minutes', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1_000_000 })
  const errors = [],
    dropped = []
  const rooms = createRoomService({
    send() {},
    start() {
      assert.fail('premature start')
    },
    lobby() {},
    fail: (p, message) => errors.push([p, message]),
    drop: (p) => dropped.push(p),
  })
  const a = {},
    b = {}
  rooms.create(a, '综合')
  const { code } = a.room
  rooms.join(b, code)
  t.mock.timers.tick(599_999)
  assert.equal(a.room, b.room)
  assert.ok(a.room)
  t.mock.timers.tick(1)
  assert.equal(a.room, null)
  assert.equal(b.room, null)
  assert.deepEqual(dropped, [a, b])
  assert.equal(errors.length, 2)
  rooms.preview({}, code)
  assert.match(errors.at(-1)[1], /过期/)
})

test('Embedded and native clients can resume separately and join the same match as the website', async (t) => {
  const { player, origin } = await setup(t, { ARENA_CLIENT_ORIGINS: embedded, ARENA_FRAME_ORIGINS: embedded })
  const url = origin + '/client-session'
  const page = await fetch(origin)
  assert(page.headers.get('content-security-policy').includes("frame-ancestors 'self' " + embedded))
  const cors = await fetch(url, { method: 'OPTIONS', headers: { Origin: embedded } })
  assert.equal(cors.status, 204)
  assert.equal(cors.headers.get('access-control-allow-origin'), embedded)
  assert.equal(
    (await fetch(url, { method: 'POST', headers: { Origin: 'https://other.example' } })).status,
    403,
  )
  const guest = (source) => {
    const store = new Map()
    return clientSession({
      server: origin,
      read: (key) => store.get(key),
      write: (key, v) => store.set(key, v),
      post: async (url, headers) => {
        if (source) headers.Origin = source
        return (await fetch(url, { method: 'POST', headers })).json()
      },
    })
  }
  const connect = guest(embedded)
  const session = await connect()
  assert.equal(session.url, socketOrigin(origin) + '/client')
  const a = await player({ session, source: embedded })
  const b = await player({ session: await guest()() })
  const c = await player()
  a.send('province', { province: '宁夏' })
  await a.take('lobby')
  a.send('create')
  const { code } = await a.take('room')
  a.socket.terminate()
  await once(a.socket, 'close')
  const back = await player({ session: await connect(), source: embedded })
  assert.equal(back.lobby.me.province, '宁夏')
  assert.equal((await back.take('room')).code, code)
  b.send('join', { code })
  assert.equal((await b.take('game')).q, (await back.take('game')).q)
  b.send('leave')
  await b.take('end')
  b.send('create')
  c.send('join', { code: (await b.take('room')).code })
  assert.equal((await c.take('game')).q, (await b.take('game')).q)
})

test('A pre-HP database retains old scoring, history and ratings after opening', async (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'arena-migration-'))
  const file = join(temp, 'old.sqlite')
  const id = '9'.repeat(48)
  const db = new DatabaseSync(file)
  db.exec(
    'CREATE TABLE users(id TEXT PRIMARY KEY, province TEXT, rating INTEGER DEFAULT 1500, streak INTEGER DEFAULT 0)',
  )
  db.exec(
    'CREATE TABLE results(id TEXT, at INTEGER, mode TEXT, kind TEXT, home TEXT, away TEXT, score INTEGER, other INTEGER, outcome INTEGER, delta INTEGER, right INTEGER, total INTEGER, review TEXT)',
  )
  db.prepare('INSERT INTO users VALUES (?,?,?,?)').run(id, '吉林', 1534, 2)
  db.prepare('INSERT INTO results VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
    id,
    1,
    '地理',
    '排位',
    '吉林',
    '西藏',
    690,
    565,
    1,
    12,
    5,
    5,
    '[{"points":150}]',
  )
  db.close()
  const { origin, stop } = await startArena({ NODE_ENV: 'production', ARENA_DB: file })
  t.after(async () => {
    await stop()
    rmSync(temp, { recursive: true, force: true })
  })
  const socket = new WebSocket(socketOrigin(origin), { origin, headers: { Cookie: 'arena=' + id } })
  const profile = await new Promise((resolve, reject) => {
    socket.on('message', (data) => {
      const d = JSON.parse(data)
      if (d.type === 'lobby') resolve(d.me)
    })
    socket.on('error', reject)
  })
  socket.terminate()
  assert.equal(profile.rating, 1534)
  assert.equal(profile.streak, 2)
  assert.equal(profile.history[0].ruleset, 'points')
  assert.equal(profile.history[0].score, 690)
  assert.equal(profile.history[0].review[0].points, 150)
})

test('First valid selection settles immediately, a wrong buzz counters once, and a timeout cannot trigger a hit', async (t) => {
  const { player } = await setup(t, { ROUND_MS: '1300', REVEAL_MS: '230' })
  const a = await player()
  let b = await player()
  a.send('create')
  b.send('join', { code: (await a.take('room')).code })
  const x = await a.take('game')
  await b.take('game')
  assert.equal(x.instant, true)
  const right = x.o.indexOf(correct.get(x.q))
  a.send('answer', { round: 1, n: right })
  a.send('answer', { round: 0, n: 4 })
  const wrong = (right + 2) % 4
  b.send('answer', { round: 0, n: wrong })
  const revealed = await a.take('game', (m) => m.phase === 'reveal')
  assert.deepEqual(revealed.hp, [100, 75])
  assert.equal(revealed.first, 1)
  assert.equal(revealed.counter, true)
  assert.equal(revealed.attacker, 0)
  assert.deepEqual(revealed.choices, [null, wrong])
  assert.equal(revealed.elapsed[0], null)
  a.send('answer', { round: 0, n: right })
  b.send('answer', { round: 0, n: right })
  b.socket.terminate()
  b = await player({ cookie: b.cookie })
  const resume = await b.take('game')
  assert.equal(resume.phase, 'reveal')
  assert.deepEqual(resume.hp, [75, 100])
  assert.equal(resume.first, 0)
  assert.equal(resume.attacker, 1)
  const q2 = await a.take('game', (m) => m.round === 1)
  a.send('answer', { round: 0, n: q2.o.indexOf(correct.get(q2.q)) })
  const deadline = await a.take('game', (m) => m.phase === 'reveal' && m.round === 1)
  assert.deepEqual(deadline.hp, [100, 75])
  assert.deepEqual(deadline.choices, [null, null])
  assert.equal(deadline.first, null)
  assert.equal(deadline.damage, 0)
  assert.equal(deadline.attacker, null)
  const q3 = await a.take('game', (m) => m.round === 2)
  const n = q3.o.indexOf(correct.get(q3.q))
  a.send('answer', { round: 2, n })
  b.send('answer', { round: 2, n })
  const simultaneous = await a.take('game', (m) => m.phase === 'reveal' && m.round === 2)
  assert.equal(simultaneous.choices.filter((c) => c !== null).length, 1)
  assert.equal(simultaneous.first, simultaneous.attacker)
  assert.equal(
    simultaneous.hp.reduce((x, y) => x + y),
    150,
  )
  assert.equal(simultaneous.damage, 25)
  a.send('leave')
  const r = (await a.take('end')).receipt
  assert.equal(r.review.length, 3)
  assert.equal(r.review[0].counter, true)
  assert.equal(r.review[1].first, null)
  assert.equal(r.delta, 0)
})

test('A result missed during a final reveal is delivered once on reconnect, without settling twice', async (t) => {
  const { player } = await setup(t, { REVEAL_MS: '275' })
  const a = await player()
  let b = await player()
  b.send('province', { province: '上海' })
  await b.take('lobby')
  a.send('queue')
  await a.take('waiting')
  b.send('queue')
  for (let i = 0; i < 4; i++) {
    const q = await a.take('game', (m) => m.phase === 'ask' && m.round === i)
    a.send('answer', { round: i, n: (q.o.indexOf(correct.get(q.q)) + 1) % 4 })
    const r = await b.take('game', (m) => m.phase === 'reveal' && m.round === i)
    assert.equal(r.counter, true)
    assert.deepEqual(r.hp, [100, 75 - 25 * i])
  }
  b.socket.close()
  await once(b.socket, 'close')
  const loss = (await a.take('end')).receipt
  assert.equal(loss.outcome, -1)
  b = await player({ cookie: b.cookie })
  const win = (await b.take('end')).receipt
  assert.equal(win.home, '上海')
  assert.equal(win.outcome, 1)
  assert.deepEqual([win.score, win.other], [loss.other, loss.score])
  assert.equal(win.delta, 16)
  assert.equal(b.lobby.me.history.length, 1)
  b.socket.close()
  await once(b.socket, 'close')
  b = await player({ cookie: b.cookie })
  b.send('create')
  await b.take('room')
  assert.equal(b.lobby.me.games, 1)
  assert.equal(b.lobby.me.rating, 1516)
  assert(!b.messages.some((m) => m.type === 'end'))
})
