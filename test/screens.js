import { chromium } from 'playwright'
const browser = await chromium.launch()
const p = await browser.newPage()
p.on('pageerror', (e) => console.log(e.message))
p.on('console', (x) => console.log(x.text()))
await p.goto('http://127.0.0.1:3288')
await p.waitForTimeout(500)
await p.evaluate(() => document.fonts.ready)
for (const [width, height] of [
  [1366, 900],
  [390, 844],
]) {
  await p.setViewportSize({ width, height })
  await p.screenshot({ path: 'test/' + width + '.png', fullPage: true })
}
await browser.close()
