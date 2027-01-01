import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { fighters } from '../public/roster.js'
import { finishers, finishDuration } from '../public/finishers.js'

export async function checkPreview(browser, url, offline = false) {
  const p = await browser.newPage({ viewport: { width: 1350, height: 805 }, reducedMotion: 'reduce' })
  const errors = [],
    network = []
  p.setDefaultTimeout(5000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('request', (r) => {
    if (r.url().startsWith('http')) network.push(r.url())
  })
  p.on('websocket', () => errors.push('preview opened a game session'))
  const poster = p.locator('canvas')
  const check = async (name) => {
    await p.waitForFunction(
      (line) => document.querySelector('#caption').textContent === line,
      finishers[name].slice(0, 2).join(''),
    )
    assert((await poster.getAttribute('aria-label')).includes(fighters[name].move))
    assert(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight,
      ),
    )
    const box = await poster.boundingBox()
    assert(
      box.x >= 0 &&
        box.y > 0 &&
        box.x + box.width <= p.viewportSize().width + 1 &&
        box.y + box.height <= p.viewportSize().height,
    )
  }
  const shot = (name) => p.screenshot({ path: 'test/preview-' + name + '.png' })
  const entry = offline ? pathToFileURL(url).href : url
  try {
    await p.goto(entry + '#sh')
    await check('上海')
    assert.equal(await p.locator('#grid button').count(), 34)
    assert.equal(await p.locator('#seek').inputValue(), String(finishDuration))
    assert.equal(await p.locator('#play').textContent(), '↻ 重播')
    if (!offline) await shot('desktop')
    await p.locator('#play').click()
    await p.waitForFunction(
      () => +document.querySelector('#seek').value > 100 && +document.querySelector('#seek').value < 2000,
    )
    await poster.click()
    assert.equal(await p.locator('#play').textContent(), '▶ 播放')
    await p.locator('#seek').fill('405')
    assert.equal(await p.locator('#seek').inputValue(), '405')
    await p.locator('#next').click()
    await check('江苏')
    await p.locator('#prev').click()
    await check('上海')
    await p.locator('#port').click()
    assert((await poster.boundingBox()).height > (await poster.boundingBox()).width)
    if (!offline) await shot('portrait')
    for (const name of Object.keys(fighters)) {
      await p.locator('#grid').getByText(name, { exact: true }).click()
      await check(name)
    }
    await p.locator('#land').click()
    await p.keyboard.press('ArrowRight')
    await check('北京')
    await p.setViewportSize({ width: 390, height: 844 })
    await p.locator('#picker').selectOption('ha')
    await check('河南')
    await p.waitForFunction(() => document.querySelector('#port').getAttribute('aria-pressed') === 'true')
    if (!offline) await shot('mobile')
    await p.setViewportSize({ width: 320, height: 568 })
    await p.locator('#picker').selectOption('hl')
    await check('黑龙江')
    if (!offline) await shot('small')
    if (offline) assert.deepEqual(network, [])
    assert.deepEqual(errors, [])
    console.log(
      'Passed: ' +
        (offline ? 'offline' : 'served') +
        ' preview, 34 regions, desktop, mobile, keyboard, replay, scrub and sizes.',
    )
  } finally {
    await p.close()
  }
}
