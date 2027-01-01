import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFile, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { runInNewContext } from 'node:vm'
import { unzipSync, strFromU8 } from 'fflate'
import { bank } from '../bank.js'
import { buildPlatforms } from '../scripts/platforms.js'
import { checkPreview } from './preview.js'
import { launchBrowser, startArena } from './support.js'

const answers = new Map(bank.map((q) => [q.q, q.o[0]]))
const scratch = await mkdtemp(join(tmpdir(), 'arena-platforms-'))
const mock = await readFile('test/tt.js')
const shell =
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><body style="margin:0"><canvas style="display:block;touch-action:none;width:100vw;height:100vh"></canvas><script src="tt.js"></script><script src="game.js"></script>'
const mime = {
  js: 'text/javascript; charset=utf-8',
  css: 'text/css',
  webp: 'image/webp',
  png: 'image/png',
  woff2: 'font/woff2',
  svg: 'image/svg+xml',
  html: 'text/html; charset=utf-8',
}
const packages = {}
const requests = []
const host = createServer((req, res) => {
  const path = req.url.split('?')[0]
  requests.push(path)
  if (path === '/tt/') return res.writeHead(200, { 'Content-Type': 'text/html' }).end(shell)
  if (path === '/tt/tt.js') return res.writeHead(200, { 'Content-Type': mime.js }).end(mock)
  if (path === '/frame') {
    const src = '/nested/play/index.html?source=frame'
    return res
      .writeHead(200, { 'Content-Type': 'text/html' })
      .end(
        '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><body style="margin:0"><iframe style="display:block;border:0;width:100vw;height:100vh" src="' +
          src +
          '"></iframe>',
      )
  }
  const match = path.match(/^\/(tt|nested\/play)\/(.+)$/)
  const data = match && packages[match[1] === 'tt' ? 'douyin' : 'h5'][match[2]]
  if (!data) return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': mime[path.split('.').at(-1)] }).end(data)
})
host.listen(0, '127.0.0.1')
await once(host, 'listening')
const origin = 'http://127.0.0.1:' + host.address().port
const errors = []
let service, browser
const shot = (p, name) => p.screenshot({ path: 'test/' + name + '.png', fullPage: true })
const click = (p, key) =>
  p
    .locator('[data-a="' + key + '"]:visible')
    .first()
    .click()
const expectText = (p, label) => p.waitForFunction((label) => sim.text.some((t) => t.str === label), label)
async function tap(p, label) {
  await expectText(p, label)
  const pos = await p.evaluate((label) => sim.text.find((t) => t.str === label), label)
  assert(pos, 'Missing tap target ' + label)
  await p.touchscreen.tap(pos.x, pos.y)
}
async function lastPacket(p, type) {
  return p.evaluate((type) => sim.packets.filter((x) => x.type === type).at(-1), type)
}
async function createMobile(width = 390, height = 844) {
  const p = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  p.setDefaultTimeout(6000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  return p
}
async function checkCraft() {
  const files = packages.craft
  const context = { setTimeout, clearTimeout }
  for (const name of ['canvas-client.txt', 'judge/room-authority.txt']) {
    const src = strFromU8(files[name])
    assert(!src.includes('new WebSocket('))
    runInNewContext(src, context)
  }
  assert.equal(typeof context.ArenaClient.attachArena, 'function')
  const rows = JSON.parse(strFromU8(files['judge/questions.json']))
  const messages = [[], []]
  const results = []
  const questions = context.ArenaJudge.prepare(rows.slice(0, 5))
  const duel = context.ArenaJudge.openDuel({
    areas: ['山东', '辽宁'],
    mode: '综合',
    questions,
    send: (side, packet) => messages[side].push(packet),
    settle: (pair) => results.push(pair),
  })
  assert.equal(messages[0][0].key, undefined)
  assert(duel.answer(1, 0, (questions[0].key + 1) % 4))
  assert(!duel.answer(0, 0, questions[0].key))
  assert.equal(messages[0][1].counter, true)
  assert.equal(messages[1][1].attacker, 1)
  duel.resume(0)
  assert.equal(messages[0][2].hp[1], 75)
  duel.leave(1)
  duel.leave(1)
  assert.equal(results.length, 1)
  assert.equal(results[0][0].outcome, 1)
  assert.equal(results[0][1].attempts, 1)
  assert.equal(results[0][1].right, 0)
}

try {
  service = await startArena({ ARENA_CLIENT_ORIGINS: origin, REVEAL_MS: '1300' })
  await buildPlatforms(scratch, { ARENA_SERVER_URL: service.origin })
  for (const key of ['h5', 'douyin', 'craft']) {
    const files = (packages[key] = unzipSync(await readFile(join(scratch, key + '.zip'))))
    const names = Object.keys(files)
    assert.equal(names.filter((n) => n.includes('fighters/') && n.endsWith('.png')).length, 34)
    assert.equal(names.filter((n) => n.includes('finish/') && n.endsWith('.png')).length, 34)
    assert(!names.some((n) => n.includes('sqlite') || n.includes('node_modules') || n.includes('.git/')))
    if (key !== 'craft') assert(!names.some((n) => n.includes('questions') || n.includes('server.js')))
  }
  assert(!/document\.|window\./.test(strFromU8(packages.douyin['game.js'])))
  await checkCraft()
  browser = await launchBrowser()
  await checkPreview(browser, join(scratch, 'finishers.html'), true)
  const mini = await createMobile()
  const page = await createMobile(375, 740)
  await page.goto(origin + '/frame')
  const h5 = page.frameLocator('iframe')
  await h5.locator('.topics').waitFor()
  await h5.locator('.online.on').waitFor()
  await mini.goto(origin + '/tt/')
  await expectText(mini, '好友对战')
  await mini.waitForFunction(() => sim.images.length >= 5)
  await mini.waitForTimeout(130)
  await shot(mini, 'douyin-home')
  await shot(page, 'h5-embedded')
  await tap(mini, '广东 · 醒狮 ▾')
  await expectText(mini, '山东')
  await shot(mini, 'douyin-regions')
  await tap(mini, '山东')
  await expectText(mini, '山东 · 章丘大葱 ▾')
  await tap(mini, '家乡梗')
  await tap(mini, '好友对战')
  await shot(mini, 'douyin-friends')
  await tap(mini, '创建房间')
  await expectText(mini, '邀请好友应战')
  const room = await lastPacket(mini, 'room')
  assert.equal(room.mode, '家乡梗')
  await shot(mini, 'douyin-room')
  await tap(mini, '邀请好友应战')
  assert.equal(await mini.evaluate(() => sim.share.query), 'room=' + room.code)
  assert.equal(await mini.evaluate(() => sim.hooks.share().query), 'room=' + room.code)
  await tap(mini, '复制网页链接')
  assert.equal(await mini.evaluate(() => sim.clipboard), service.origin + '/?room=' + room.code)
  await mini.evaluate(() => sim.hooks.hide())
  await click(h5, 'friends')
  await h5.locator('form input').fill(room.code)
  await h5.locator('form button').click()
  await h5.locator('.code').waitFor()
  await mini.evaluate(() => sim.hooks.show({ query: {} }))
  for (let round = 0; round < 4; round++) {
    await h5.locator('.playtop span', { hasText: round + 1 + ' / 5' }).waitFor()
    await expectText(mini, round + 1 + ' / 5 题')
    await expectText(mini, 'D')
    const d = await lastPacket(mini, 'game')
    assert.equal(d.round, round)
    assert.equal(d.instant, true)
    assert.equal(d.home, '山东')
    assert.equal(d.away, '广东')
    assert((await h5.locator('.question h2').textContent()).endsWith(d.q))
    const n = d.o.indexOf(answers.get(d.q))
    assert(n >= 0)
    assert.deepEqual(
      await h5.locator('.option').allTextContents(),
      d.o.map((o, i) => 'ABCD'[i] + o),
    )
    assert(!(await mini.evaluate(() => sim.text.some((t) => t.str.includes('已复制')))))
    if (round === 0) await shot(mini, 'douyin-battle')
    if (round % 2 === 0) await tap(mini, 'ABCD'[(n + 1) % 4])
    else await click(h5, 'pick-' + n)
    await h5.locator('.option.correct').waitFor()
    await mini.waitForFunction(
      (r) => sim.packets.some((p) => p.type === 'game' && p.round === r && p.phase === 'reveal'),
      round,
    )
    const hit = await lastPacket(mini, 'game')
    assert.equal(hit.attacker, 1)
    assert.equal(hit.counter, round % 2 === 0)
    assert.deepEqual(hit.hp, [75 - round * 25, 100])
    assert.equal(await h5.locator('.away .health').getAttribute('aria-valuenow'), String(hit.hp[0]))
    if (round === 0) {
      await mini.waitForTimeout(471)
      await shot(mini, 'douyin-counter')
    }
  }
  await Promise.all([expectText(mini, '广东 · 醒狮'), h5.locator('.finisher').waitFor()])
  await expectText(mini, '点击继续  ›')
  await expectText(mini, '终结一击')
  assert.match(await h5.locator('.finisher').getAttribute('aria-label'), /广东 · 醒狮 胜！搞掂，饮茶先！/)
  assert(await mini.evaluate(() => sim.text.every((t) => t.y > 82 && t.y < 810 && t.x > 0 && t.x < 390)))
  assert(await mini.evaluate(() => sim.images.some((x) => x.endsWith('/finish/gd.png'))))
  await Promise.all([shot(mini, 'douyin-final'), shot(page, 'h5-final')])
  await tap(mini, '点击继续  ›')
  await expectText(mini, '本局惜败')
  await tap(mini, '重看终结动画')
  await expectText(mini, '终结一击')
  await mini.evaluate(() => sim.ws.close())
  await mini.waitForFunction(() => sim.packets.filter((m) => m.type === 'init').length > 1)
  await expectText(mini, '本局惜败')
  assert.equal(await mini.evaluate(() => sim.packets.filter((p) => p.type === 'end').length), 1)
  await h5.locator('.reviews').waitFor()
  assert.match(await h5.locator('.versus').textContent(), /100 : 0/)
  await shot(mini, 'douyin-end')
  await tap(mini, '查看逐题复盘  ›')
  await expectText(mini, '对局复盘')
  await shot(mini, 'douyin-review')
  await tap(mini, '‹ 返回')
  await tap(mini, '返回大厅')
  await tap(mini, '省份排行')
  await tap(mini, '下一页')
  await expectText(mini, '2 / 5')
  await tap(mini, '‹ 返回')
  await tap(mini, '我的战绩')
  await expectText(mini, '好友 · 家乡梗')
  await tap(mini, '好友 · 家乡梗')
  await expectText(mini, '对局复盘')
  await tap(mini, '下一页')
  await expectText(mini, '2 / 4')
  await tap(mini, '重看终结')
  await expectText(mini, '广东 · 醒狮')
  await mini.touchscreen.tap(165, 500)
  await expectText(mini, '2 / 4')
  await tap(mini, '‹ 返回')
  await expectText(mini, '好友 · 家乡梗')
  await tap(mini, '‹ 返回')
  await mini.evaluate(() => sim.ws.close())
  await mini.waitForFunction(() => sim.packets.filter((m) => m.type === 'init').length > 2)
  await expectText(mini, '山东 · 章丘大葱 ▾')
  await click(h5, 'home')
  await click(h5, 'friends')
  await click(h5, 'create')
  const link = await h5.locator('#share-link').inputValue()
  const code = new URL(link).searchParams.get('room')
  assert.equal(link, origin + '/nested/play/index.html?room=' + code)
  await page.reload()
  await h5.locator('.code').waitFor()
  assert.equal(await h5.locator('.code').textContent(), code)
  const small = await createMobile(320, 568)
  await small.goto(origin + '/tt/?room=' + code)
  await expectText(small, '立即应战')
  await shot(small, 'douyin-invite')
  await tap(small, '立即应战')
  await h5.locator('.duel').waitFor()
  await expectText(small, 'D')
  assert(await small.evaluate(() => sim.text.every((t) => t.y > 50 && t.y < 559 && t.x >= 0 && t.x <= 320)))
  await small.waitForTimeout(170)
  await shot(small, 'douyin-small')
  await tap(small, '‹ 退出')
  await tap(small, '确认退出')
  await h5.locator('.reviews').waitFor()
  await expectText(small, '本局惜败')
  assert(await small.evaluate(() => !sim.text.some((t) => t.str === '重看终结动画')))
  await tap(small, '返回大厅')
  await tap(small, '好友对战')
  await shot(small, 'douyin-keypad')
  await click(h5, 'home')
  await click(h5, 'friends')
  await click(h5, 'create')
  const digits = await h5.locator('.code').textContent()
  for (const digit of digits) {
    const point = await small.evaluate((d) => sim.text.findLast((t) => t.str === d), digit)
    await small.touchscreen.tap(point.x, point.y)
  }
  await tap(small, '加入房间')
  await h5.locator('.duel').waitFor()
  await expectText(small, 'D')
  await tap(small, '‹ 退出')
  await tap(small, '确认退出')
  await h5.locator('.reviews').waitFor()
  assert(!requests.some((p) => /^\/(fighters|stage|arena-ui|style|app)\b/.test(p)))
  assert.deepEqual(errors, [])
  console.log(
    'Passed: packaged H5 iframe on a separate origin, simulated Douyin touch/runtime + real service, launch query, sharing, room code, background return, wrong-answer counter, 4-hit KO, shared finale, replay on reconnect, review, ranking, reconnect, small screen and portable Craft judge.',
  )
} catch (e) {
  for (const page of browser?.contexts().flatMap((c) => c.pages()) || []) {
    const info = await page
      .evaluate(() => window.sim?.text.map((t) => t.str) || document.body.innerText.slice(0, 160))
      .catch(() => null)
    console.log(page.url(), info)
  }
  console.log(errors)
  throw e
} finally {
  await browser?.close()
  await service?.stop()
  host.close()
  host.closeAllConnections()
  await rm(scratch, { recursive: true, force: true })
}
