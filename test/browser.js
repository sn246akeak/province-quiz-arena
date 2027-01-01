import assert from 'node:assert/strict'
import { bank } from '../bank.js'
import { startArena, launchBrowser } from './support.js'
const service = await startArena()
const { port } = service
let browser
const errors = []
const click = (p, a) =>
  p
    .locator('[data-a="' + a + '"]:visible')
    .first()
    .click()
const shot = (p, name) => p.screenshot({ path: 'test/' + name + '.png', fullPage: true })
try {
  browser = await launchBrowser()
  const a = await browser.newPage({ viewport: { width: 1320, height: 850 } })
  const b = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  for (const p of [a, b]) {
    p.setDefaultTimeout(4800)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await p.goto('http://127.0.0.1:' + port)
    await p.locator('.topics').waitFor()
    await p.evaluate(() => document.fonts.ready)
  }
  await shot(a, 'desktop')
  await shot(b, 'mobile')
  for (const p of [a, b]) {
    await click(p, 'cat-家乡梗')
    assert.match(await p.locator('.meta').textContent(), /136 道题/)
    assert(await p.locator('.topics').evaluate((el) => el.scrollWidth <= el.clientWidth))
  }
  await click(b, 'choose')
  await shot(b, 'choose')
  await click(b, 'area-黑龙江')
  await b.locator('.badge.red', { hasText: '黑龙江' }).waitFor()
  await click(a, 'queue')
  await click(a, 'play-广东')
  await a.locator('#elapsed').waitFor()
  await shot(a, 'waiting')
  await click(b, 'queue')
  for (let r = 0; r < 5; r++) {
    await a.locator('.playtop span', { hasText: r + 1 + ' / 5' }).waitFor()
    await b.locator('.playtop span', { hasText: r + 1 + ' / 5' }).waitFor()
    const q = await a.locator('.question h2').textContent()
    assert(q.startsWith('家乡梗'))
    assert.equal(q, await b.locator('.question h2').textContent())
    const ans = bank.find((x) => q.endsWith(x.q)).o[0]
    const options = await a.locator('.option').allTextContents()
    const n = options.findIndex((o) => o.slice(1) === ans)
    assert(n >= 0)
    if (r === 0) {
      await shot(a, 'battle')
      await shot(b, 'battle-mobile')
    }
    await click(a, 'pick-' + (r === 1 ? (n + 1) % 4 : n))
    await b.locator('.option.correct').waitFor()
    assert.equal(await b.locator('.option:disabled').count(), 4)
    if (r === 1) {
      assert.match(await b.locator('.msg').textContent(), /你反击/)
      assert.match(await a.locator('.msg').textContent(), /对手反击/)
      await b.waitForTimeout(474)
      await shot(b, 'counter')
    }
    if (r === 0) {
      assert.equal(await b.locator('.wrong').count(), 0)
      assert((await b.locator('.msg').textContent()).includes(bank.find((x) => q.endsWith(x.q)).note))
      await b.waitForTimeout(482)
      await shot(b, 'revealed')
      await shot(a, 'attack')
      assert.equal(await a.locator('.away .health').getAttribute('aria-valuenow'), '75')
      assert.equal(await b.locator('.mine .health').getAttribute('aria-valuenow'), '75')
    }
  }
  const finish = (p) => p.locator('.finisher')
  await Promise.all([finish(a).waitFor(), finish(b).waitFor()])
  const winner = await finish(a).getAttribute('aria-label')
  assert.match(winner, /广东 · 醒狮 胜！搞掂，饮茶先！/)
  assert.equal(await finish(b).getAttribute('aria-label'), winner)
  await a.waitForTimeout(1080)
  for (const p of [a, b]) {
    const bounds = await finish(p).boundingBox()
    assert.equal(bounds.width, p.viewportSize().width)
    assert.equal(bounds.height, p.viewportSize().height)
    assert.equal(await p.locator('.option').count(), 0)
  }
  await Promise.all([shot(a, 'finish-live'), shot(b, 'finish-live-mobile')])
  await finish(b).tap()
  await b.locator('.reviews').waitFor()
  assert.match(await b.locator('.versus').textContent(), /0 : 75/)
  await a.locator('.reviews').waitFor()
  await a.locator('summary').nth(2).click()
  const settled = await a.locator('.recap').textContent()
  await click(a, 'replay')
  await finish(a).waitFor()
  await a.setViewportSize({ width: 2080, height: 1050 })
  await a.waitForFunction(() => {
    const c = document.querySelector('.finisher canvas')
    return c.width > 1320 && c.width * c.height <= 1800000
  })
  await a.keyboard.press('Escape')
  await a.setViewportSize({ width: 1320, height: 850 })
  assert.equal(await a.locator('.recap').textContent(), settled)
  assert.equal(await a.locator('details').nth(2).getAttribute('open'), '')
  await a.locator('summary').nth(2).click()
  await a.locator('summary').first().click()
  assert.match(await a.locator('.versus').textContent(), /75 : 0/)
  await shot(a, 'review')
  await shot(b, 'loss')
  await click(b, 'board')
  await shot(b, 'ranking')
  await click(a, 'stats')
  await click(a, 'review-0')
  assert.equal(await a.locator('details').count(), 5)
  await a.emulateMedia({ reducedMotion: 'reduce' })
  await click(a, 'replay')
  await finish(a).waitFor()
  await a.waitForFunction(() => document.querySelector('.finisher canvas').width > 1000)
  await a.waitForTimeout(360)
  const still = await finish(a).screenshot()
  await a.waitForTimeout(340)
  assert((await finish(a).screenshot()).equals(still), 'Reduced motion must use a single still frame')
  await finish(a).click()
  await a.emulateMedia({ reducedMotion: 'no-preference' })
  assert.equal(await a.locator('details').count(), 5)
  assert.match(await a.locator('h1').textContent(), /对局复盘/)
  await click(a, 'stats')
  assert.equal(await a.locator('.row').count(), 1)
  assert.match(await a.locator('.metrics').textContent(), /1516/)
  for (const p of [a, b]) {
    await click(p, 'home')
    await click(p, 'friends')
  }
  await click(a, 'create')
  await a.locator('.code').waitFor()
  await b.locator('input').fill(await a.locator('.code').textContent())
  await b.locator('form button').click()
  await b.locator('.question').waitFor()
  await click(b, 'leave')
  await click(b, 'confirm')
  await a.locator('.reviews').waitFor()
  for (const p of [a, b]) {
    await p.locator('.reviews').waitFor()
    assert.equal(await p.locator('[data-a=replay]').count(), 0)
    assert.equal(await finish(p).count(), 0)
  }
  await click(a, 'home')
  // A copied invitation can survive the host closing the page to switch applications.
  const third = await browser.newContext({
    viewport: { width: 375, height: 720 },
    isMobile: true,
    hasTouch: true,
  })
  const openHost = async () => {
    const host = await third.newPage()
    host.setDefaultTimeout(6000)
    host.on('pageerror', (e) => errors.push(e.message))
    await host.goto('http://127.0.0.1:' + port)
    await host.locator('.online.on').waitFor()
    return host
  }
  const host = await openHost()
  await click(host, 'friends')
  await click(host, 'create')
  const code = await host.locator('.code').textContent()
  const link = await host.locator('#share-link').inputValue()
  assert(link.endsWith('/?room=' + code))
  await shot(host, 'room')
  await click(host, 'copy-link')
  await host.close()
  await b.goto(link)
  await b.locator('[data-a=accept]').waitFor()
  await b.locator('dialog [data-a="choose"]').click()
  await click(b, 'area-辽宁')
  await shot(b, 'invite')
  await click(b, 'accept')
  await b.locator('.code').waitFor()
  assert.equal(await b.locator('.code').textContent(), code)
  const back = await openHost()
  await b.locator('.duel').waitFor()
  await back.locator('.duel').waitFor()
  assert.match(await back.locator('.side.away').textContent(), /辽宁/)
  assert.equal(
    await b.locator('.question h2').textContent(),
    await back.locator('.question h2').textContent(),
  )
  assert(!b.url().includes('room='))
  await b.waitForTimeout(320)
  await shot(b, 'liaoning')
  await back.reload()
  await back.locator('.duel').waitFor()
  await click(b, 'leave')
  await click(b, 'confirm')
  await back.locator('.reviews').waitFor()
  await b.goto(link)
  await b.locator('dialog h2', { hasText: '挑战已失效' }).waitFor()
  await click(b, 'close')
  await click(back, 'home')
  await click(back, 'friends')
  await click(back, 'create')
  const secondLink = await back.locator('#share-link').inputValue()
  await click(b, 'friends')
  await b.locator('form input').fill(secondLink)
  await b.locator('form button').click()
  await b.locator('.duel').waitFor()
  await click(b, 'leave')
  await click(b, 'confirm')
  await back.locator('.reviews').waitFor()
  await third.close()

  // Narrow and reduced-motion browser.
  await b.setViewportSize({ width: 320, height: 568 })
  await b.emulateMedia({ reducedMotion: 'reduce' })
  await click(b, 'home')
  await click(b, 'cat-家乡梗')
  await click(b, 'bot')
  await b.locator('.option').last().waitFor()
  assert(await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert(
    await b
      .locator('.option')
      .last()
      .evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
  )
  await shot(b, 'small')
  await click(a, 'cat-成语')
  await click(a, 'bot')
  await a.locator('.question').waitFor()
  assert.match(await a.locator('.question h2').textContent(), /补全成语/)
  assert.deepEqual(errors, [])
  console.log(
    'Passed: desktop + mobile, cross-province 5-round duel, winner agreement, tap, auto-advance, replay, archive, Escape, reduced motion, no extra rating or result, rankings, review, room, invitation, host return, refresh, pasted link, exit, small screen, practice',
  )
} finally {
  await browser?.close()
  await service.stop()
}
