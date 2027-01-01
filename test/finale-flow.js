import assert from 'node:assert/strict'
import { bank } from '../bank.js'
import { startArena } from './support.js'

// Exercise mirror matches through the same HTTP and WebSocket routes used by an actual game.
export async function checkMirrorMatch(browser) {
  const service = await startArena({ ROUND_MS: '1350', REVEAL_MS: '220' })
  const players = []
  const errors = []
  const click = (p, action) =>
    p
      .locator('[data-a="' + action + '"]:visible')
      .first()
      .click()
  const answers = new Map(bank.map((row) => [row.q, row.o[0]]))
  try {
    for (const [width, height] of [
      [390, 844],
      [720, 540],
    ]) {
      const p = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
      players.push(p)
      p.on('pageerror', (e) => errors.push(e.message))
      await p.goto(service.origin)
      await click(p, 'choose')
      await click(p, 'area-上海')
      await p.locator('.badge.red', { hasText: '上海' }).waitFor()
    }
    const [a, b] = players
    async function open() {
      for (const p of players) await click(p, 'friends')
      await click(a, 'create')
      await b.locator('form input').fill(await a.locator('.code').textContent())
      await b.locator('form button').click()
      await a.locator('.duel').waitFor()
      await b.locator('.duel').waitFor()
    }
    await open()
    for (let i = 0; i < 5; i++) {
      await a.locator('.playtop span', { hasText: i + 1 + ' / 5' }).waitFor()
      const q = await a.locator('.question h2').evaluate((el) => el.lastChild.textContent)
      const index = (await a.locator('.option').allTextContents()).findIndex(
        (label) => label.slice(1) === answers.get(q),
      )
      assert(index >= 0)
      await click(a, 'pick-' + ((index + (i % 2)) % 4))
    }
    await Promise.all(players.map((p) => p.locator('.finisher').waitFor()))
    for (const [i, p] of players.entries()) {
      const label = await p.locator('.finisher').getAttribute('aria-label')
      assert(label.startsWith((i === 0 ? '我方' : '对手') + '上海 · 生煎包 胜！册那超人！'))
      await p.screenshot({ path: 'test/finish-same-' + i + '.png' })
      await p.keyboard.press('Escape')
      assert.match(await p.locator('.versus').textContent(), i === 0 ? /50 : 25/ : /25 : 50/)
      await click(p, 'home')
    }
    // Both let all five prompts expire. No cut, replay control, or damage.
    await open()
    for (const p of players) {
      await p.locator('.reviews').waitFor({ timeout: 12000 })
      assert.match(await p.locator('h1').textContent(), /势均力敌/)
      assert.match(await p.locator('.versus').textContent(), /100 : 100/)
      assert.equal(await p.locator('[data-a=replay]').count(), 0)
      assert.equal(await p.locator('details').count(), 5)
    }
    assert.deepEqual(errors, [])
    console.log(
      'Passed: same-province Shanghai friendly, normal fifth-round win, mirrored cut, timeout draw without a cut.',
    )
  } finally {
    await Promise.all(players.map((p) => p.close()))
    await service.stop()
  }
}
