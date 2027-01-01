import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { bank } from '../bank.js'
const service = spawn(process.execPath, ['server.js'], {
  env: {
    ...process.env,
    PORT: '0',
    HOST: '127.0.0.1',
    NODE_ENV: 'test',
    ROUND_MS: '12000',
    REVEAL_MS: '900',
  },
  stdio: ['ignore', 'pipe', 'inherit'],
})
const port = +(await once(service.stdout, 'data'))[0].toString().split(' ').at(-1)
const browser = await chromium.launch()
const errors = []
const click = (p, a) =>
  p
    .locator('[data-a="' + a + '"]:visible')
    .first()
    .click()
const shot = (p, name) => p.screenshot({ path: 'test/' + name + '.png', fullPage: true })
try {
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
  for(const p of [a,b]){
    await click(p,'cat-家乡梗')
    assert.match(await p.locator('.meta').textContent(), /136 道题/)
    assert(await p.locator('.topics').evaluate(el=>el.scrollWidth<=el.clientWidth))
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
    await click(a, 'pick-' + n)
    await click(b, 'pick-' + ((n + 1) % 4))
    if (r === 0) {
      await b.locator('.wrong').waitFor()
      assert((await b.locator('.msg').textContent()).includes(bank.find(x=>q.endsWith(x.q)).note))
      await shot(b, 'revealed')
    }
  }
  await a.locator('.reviews').waitFor()
  await a.locator('summary').first().click()
  await shot(a, 'review')
  await shot(b, 'loss')
  await click(b, 'board')
  await shot(b, 'ranking')
  await click(a, 'stats')
  await click(a, 'review-0')
  assert.equal(await a.locator('details').count(), 5)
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
  await click(a, 'home')
  await click(a, 'cat-成语')
  await click(a, 'bot')
  await a.locator('.question').waitFor()
  assert.match(await a.locator('.question h2').textContent(), /补全成语/)
  assert.deepEqual(errors, [])
  console.log('Passed: desktop + mobile, cross-province 5-round duel, rankings, review, room, exit, practice')
} finally {
  await browser.close()
  service.kill()
}
