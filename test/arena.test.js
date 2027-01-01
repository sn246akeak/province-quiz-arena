import test from 'node:test'
import assert from 'node:assert/strict'
import { bank, counts, draw } from '../bank.js'
import { startArena } from './support.js'
import WebSocket from 'ws'
const lookup = new Map(bank.map((q) => [q.q, q.o[0]]))
test('Distinct questions, four valid options and unambiguous generated answers', () => {
  assert.equal(bank.length, lookup.size)
  assert.equal(new Set(bank.map((q) => q.id)).size, bank.length)
  for (const { cat, q, o, note } of bank) {
    assert.equal(o.length, 4)
    assert.equal(new Set(o).size, 4)
    assert(o.every((s) => typeof s === 'string' && s.trim()))
    if (cat === '成语') assert.equal(q.slice(5, -1).replace('□', o[0]), note)
    if (cat === '数学') {
      const [a, b, c] = q.match(/\d+/g).map(Number)
      const expected = q.startsWith('若')
        ? (c - b) / a
        : q.startsWith('长')
          ? 2 * (a + b)
          : q.startsWith('等')
            ? 4 * b - 3 * a
            : q.startsWith('买')
              ? (b * c) / a
              : q.startsWith('三')
                ? 180 - a - b
                : q.includes('%')
                  ? (a * b) / 100
                  : q.includes('÷')
                    ? a / b
                    : q.includes('+')
                      ? a + b * c
                      : q.includes('−')
                        ? (a - b) * c
                        : a * b
      assert.equal(+o[0], expected, q)
    }
  }
})
test('Regional scenes cover all 34 teams, rotate and prioritize both players', () => {
  const byRegion = Object.groupBy(
    bank.filter((q) => q.cat === '家乡梗'),
    (q) => q.province,
  )
  assert.equal(Object.keys(byRegion).length, 34)
  for (const [province, rows] of Object.entries(byRegion)) {
    assert.equal(rows.length, 4)
    assert(rows.every((q) => q.note && q.o.every((x) => x.trim())))
    const teams = [province, province === '安徽' ? '澳门' : '安徽']
    const duel = draw('家乡梗', new Map(), teams)
    assert.equal(new Set(duel.map((q) => q.province)).size, 5)
    for (const t of teams) assert(duel.some((q) => q.province === t))
    const mixed = draw('综合', new Map(), teams)
    const jokes = mixed.filter((q) => q.cat === '家乡梗')
    assert.equal(jokes.length, 1)
    assert(teams.includes(jokes[0].province))
  }
  const seen = new Map()
  for (let i = 0; i <= counts.家乡梗; i++) {
    const match = draw('综合', seen, ['四川', '福建'])
    assert.equal(match.filter((q) => q.cat === '家乡梗').length, i < counts.家乡梗 ? 1 : 0)
    for (const q of match) seen.set(q.id, i)
  }
})
test('Complete mixed pool before repeating any question, and long runs for every category', () => {
  for (const [cat, n] of Object.entries(counts)) {
    const seen = new Map()
    for (let i = 0; i < Math.ceil(n / 5) + 2; i++) {
      const match = draw(cat, seen)
      assert.equal(new Set(match.map((q) => q.q)).size, 5)
      if (cat === '综合' && i < 100) assert.equal(new Set(match.map((q) => q.cat)).size, 5)
      for (const item of match) {
        if (seen.size < n) assert(!seen.has(item.id))
        if (cat !== '综合') assert.equal(item.cat, cat)
        assert.equal(item.o[item.key], lookup.get(item.q))
        seen.set(item.id, i + 1)
      }
    }
    assert.equal(seen.size, n)
    console.log(cat, n, Math.floor(n / 5), 'complete games without repeats')
  }
})
test('Server enforces province, category, synchronized choices, reconnect, result isolation and timeout', async (t) => {
  const { origin, stop } = await startArena({ ROUND_MS: '800', REVEAL_MS: '60' })
  t.after(stop)
  assert.equal((await fetch(origin + '/data/questions.json')).status, 404)
  async function client(cookie) {
    cookie ??= (await fetch(origin)).headers.get('set-cookie').split(';')[0]
    const socket = new WebSocket(origin.replace('http', 'ws'), { origin, headers: { Cookie: cookie } })
    t.after(() => socket.terminate())
    const messages = []
    socket.on('message', (data) => messages.push(JSON.parse(data)))
    const get = async (type, extra = () => true) => {
      for (let tries = 0; tries < 400; tries++) {
        const i = messages.findIndex((m) => m.type === type && extra(m))
        if (i >= 0) return messages.splice(i, 1)[0]
        await new Promise((r) => setTimeout(r, 8))
      }
      throw Error('Timed out on ' + type + ' ' + JSON.stringify(messages.slice(-2)).slice(0, 240))
    }
    const send = (type, data = {}) => socket.send(JSON.stringify({ type, ...data }))
    assert.equal((await get('init')).provinces.length, 34)
    const init = await get('lobby')
    return { socket, send, get, cookie, init, messages }
  }
  const a = await client()
  let b = await client()
  a.send('queue')
  b.send('queue')
  await a.get('waiting')
  await b.get('waiting')
  b.send('cancel')
  b.send('province', { province: '河北' })
  b.send('queue', { mode: '地理' })
  await b.get('waiting')
  b.send('cancel')
  b.send('queue')
  const used = []
  for (let round = 0; round < 5; round++) {
    const question = (m) => m.phase === 'ask' && m.round === round
    const x = await a.get('game', question),
      y = await b.get('game', question)
    assert.equal(x.q, y.q)
    assert.deepEqual(x.o, y.o)
    assert.equal(x.away, '河北')
    assert.equal(y.away, '广东')
    assert(!('key' in x))
    used.push(x.q)
    const n = x.o.indexOf(lookup.get(x.q))
    assert.equal(x.instant, true)
    if (round === 1) {
      b.socket.terminate()
      b = await client(b.cookie)
      assert.equal((await b.get('game', question)).q, x.q)
    }
    a.send('answer', { round, n: round === 1 ? (n + 1) % 4 : n })
    a.send('answer', { round, n: round === 1 ? n : (n + 1) % 4 })
    const revealed = await a.get('game', (m) => m.phase === 'reveal' && m.round === round)
    assert.equal(revealed.key, n)
    const opposite = await b.get('game', (m) => m.phase === 'reveal' && m.round === round)
    assert.equal(revealed.choices[0], round === 1 ? (n + 1) % 4 : n)
    assert.equal(revealed.attacker, round === 1 ? 1 : 0)
    assert.equal(revealed.damage, 25)
    assert.equal(opposite.attacker, 1 - revealed.attacker)
    assert.deepEqual(opposite.hp, [...revealed.hp].reverse())
    assert.deepEqual(opposite.elapsed, [...revealed.elapsed].reverse())
    assert.equal(revealed.first, 0)
    assert.equal(revealed.choices[1], null)
    assert.equal(revealed.elapsed[1], null)
    assert.equal(revealed.counter, round === 1)
    assert.equal(opposite.first, 1)
    b.send('answer', { round, n })
    assert.deepEqual(
      revealed.hp,
      [
        [100, 75],
        [75, 75],
        [75, 50],
        [75, 25],
        [75, 0],
      ][round],
    )
  }
  const r = (await a.get('end')).receipt
  assert.equal(r.right, 4)
  assert.equal(r.attempts, 5)
  assert.equal(r.review[1].counter, true)
  assert.equal(r.ruleset, 'hp')
  assert.equal(r.score, 75)
  assert.equal(r.other, 0)
  assert.equal(r.review[0].attacker, 0)
  assert.equal(r.regionDelta, 16)
  assert.equal(r.delta, 16)
  assert.equal((await b.get('end')).receipt.delta, -16)
  assert.equal((await a.get('board')).board[0].province, '广东')
  a.send('create')
  b.send('join', { code: (await a.get('room')).code })
  const next = await a.get('game', (m) => m.kind === '好友')
  assert(!used.includes(next.q))
  a.send('leave')
  assert.equal((await b.get('end')).receipt.delta, 0)
  await a.get('end')
  a.send('bot', { mode: '数学' })
  const end = (await a.get('end')).receipt
  assert.equal(end.right, 0)
  assert(end.review.length === 5 || (end.review.length === 4 && end.score === 0))
  assert.equal(end.other, 100)
  assert.equal(end.score, 100 - 25 * end.review.filter((q) => q.attacker === 1).length)
  assert(end.review.every((r) => r.cat === '数学' && r.mine === null))
  assert.equal((await a.get('lobby', (d) => d.me.history.length === 3)).me.rating, 1516)
})
