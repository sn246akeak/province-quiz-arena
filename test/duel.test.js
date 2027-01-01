import assert from 'node:assert/strict'
import test from 'node:test'
import { identifyRegion } from '../region.js'
import { resolveHit, Duel } from '../duel.js'
import { victory, finishers } from '../public/finishers.js'
import { provinces, fighters } from '../public/roster.js'

test('Only the earliest correct response deals damage, including a last-second steal', () => {
  const hp = [25, 100]
  const hit = (choices, times) => resolveHit(1, choices, times, hp)
  assert.deepEqual(hit([1, 1], [400, 401]).hp, [25, 75])
  assert.deepEqual(hit([1, 1], [450, 400]).hp, [0, 100])
  assert.deepEqual(hit([1, 1], [450, 450]), { attacker: null, tied: true, hp, damage: 0 })
  assert.equal(hit([3, 1], [32, 11999]).attacker, 1)
  assert.equal(hit([null, 1], [null, 1200]).attacker, 1)
  assert.equal(hit([0, 2], [100, 202]).attacker, null)
  assert.equal(hit([null, null], [null, null]).damage, 0)
  assert.deepEqual(hp, [25, 100])
})

test('Local, public, unknown and trusted reverse proxy address selection is explicit', () => {
  function region(remoteAddress, header, hops = 0) {
    const headers = header ? { 'x-forwarded-for': header } : {}
    return identifyRegion({ socket: { remoteAddress }, headers }, hops)
  }
  assert.equal(region('::1').source, 'local')
  assert.equal(region('::ffff:192.168.0.8').source, 'local')
  assert.equal(region('::ffff:120.24.78.68').province, '广东')
  assert.equal(region('240e:3b7:3272:d8d0:db09:c067:8d59:539e').province, '广东')
  assert.equal(region('202.106.0.20', '120.24.78.68').province, '北京')
  assert.equal(region('127.0.0.1', '120.24.78.68').source, 'unknown')
  assert.equal(region('127.0.0.1', '120.24.78.68, 114.114.114.114', 1).province, '江苏')
  assert.equal(region('127.0.0.1', '120.24.78.68, 114.114.114.114', 2).province, '广东')
  assert.equal(region('127.0.0.1', null, 1).source, 'unknown')
  assert.equal(region('1.1.1.1').source, 'unknown')
  for (const [ip, province] of [
    ['168.95.1.1', '台湾'],
    ['202.181.224.2', '香港'],
    ['202.175.3.8', '澳门'],
  ]) {
    assert.equal(region(ip).province, province)
  }
})

test('Every region has a distinct original fighter and move', () => {
  const rows = Object.values(fighters)
  assert.equal(provinces.length, 34)
  for (const key of ['id', 'name', 'move']) assert.equal(new Set(rows.map((r) => r[key])).size, 34)
})

test('Victory cut follows the authoritative winner, including a fifth-round, non-KO win', () => {
  const games = []
  const duel = new Duel({
    mode: '综合',
    kind: '好友',
    areas: ['上海', '辽宁'],
    questions: Array.from({ length: 5 }, () => ({
      key: 1,
      o: ['甲', '乙', '丙', '丁'],
      cat: '地理',
      q: '题目',
    })),
    onUpdate() {},
    onEnd: (m) => games.push([m.receipt(0), m.receipt(1)]),
  })
  duel.start()
  for (const [round, answer] of [1, 2, 1, 2, 1].entries()) {
    assert(duel.select(0, round, answer))
    assert(!duel.select(1, round, 1))
    clearTimeout(duel.timer)
    if (!duel.terminal()) {
      duel.round++
      duel.ask()
    }
  }
  duel.finish()
  const [home, away] = games[0]
  assert.deepEqual([home.score, away.score], [50, 25])
  const win = Object.freeze({ winner: '上海', loser: '辽宁', won: true, ko: false, line: '册那超人！' })
  assert.deepEqual(victory(home), win)
  assert.deepEqual(victory(away), { ...win, won: false })
  assert.equal(victory({ ...home, outcome: 0, score: 25 }), null)
  assert.equal(victory({ ...home, forfeit: '对手已退出' }), null)
  assert.equal(victory({ ...away, forfeit: '你已退出' }), null)
  assert.equal(victory({ ...home, ruleset: 'points' }), null)
  assert.equal(victory(null), null)
  assert.equal(victory({ ...home, other: 0 }).ko, true)
  assert.deepEqual(Object.keys(finishers), provinces)
  const expected = {
    北京: '地地地道道道',
    河南: '中不中，中不中',
    辽宁: '我是废废已废废',
    上海: '册那超人！',
  }
  for (const [name, line] of Object.entries(expected)) {
    const info = victory({ ...home, home: name, away: name })
    assert.deepEqual(info, { winner: name, loser: name, won: true, ko: false, line })
    assert.deepEqual(victory({ ...away, home: name, away: name }), { ...info, won: false })
  }
})
