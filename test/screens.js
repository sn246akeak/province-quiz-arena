import assert from 'node:assert/strict'
import { launchBrowser, startArena } from './support.js'

const service = await startArena()
let browser
try {
  browser = await launchBrowser()
  const p = await browser.newPage({ viewport: { width: 1366, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const sheets = new Set()
  p.on('request', (req) => {
    if (req.url().includes('/fighters/')) sheets.add(req.url())
  })
  await p.goto(service.origin)
  await p.locator('.topics').waitFor()
  await p.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [1366, 900],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height })
    await p.screenshot({ path: 'test/' + width + '.png', fullPage: true })
  }
  // Landing in the lobby should never fetch all 34 full-size sheets.
  assert.equal(sheets.size, 2)
  await p.setViewportSize({ width: 1230, height: 990 })
  const report = await p.evaluate(async () => {
    const { fighters } = await import('./roster.js')
    const { paintArena } = await import('./arena.js')
    const stage = await load('./stage.webp')
    async function load(src) {
      const img = new Image()
      img.src = src
      await img.decode()
      return img
    }
    const canvas = document.createElement('canvas')
    canvas.width = 1230
    canvas.height = 990
    const all = canvas.getContext('2d')
    all.fillStyle = '#fff6de'
    all.fillRect(0, 0, 1230, 990)
    all.textAlign = 'center'
    all.font = 'bold 16px sans-serif'
    all.textBaseline = 'middle'
    const tile = document.createElement('canvas')
    tile.width = tile.height = 128
    const c = tile.getContext('2d', { willReadFrequently: true })
    let frames = 0
    const errors = []
    const entries = Object.values(fighters)
    for (const [n, f] of entries.entries()) {
      const img = await load('./fighters/' + f.id + '.png')
      if (img.width !== 512 || img.height !== 384) errors.push(f.id + ' size')
      for (let i = 0; i < 12; i++) {
        c.clearRect(0, 0, 128, 128)
        c.drawImage(img, 128 * (i % 4), 128 * Math.floor(i / 4), 128, 128, 0, 0, 128, 128)
        const { data } = c.getImageData(0, 0, 128, 128)
        let ink = 0,
          border = false
        for (let off = 3; off < data.length; off += 4) {
          if (data[off] < 127) continue
          ink++
          const x = (off >> 2) % 128,
            y = off >> 9
          if (x === 0 || x === 127 || y === 0 || y === 127) border = true
        }
        if (ink < 1000 || border) errors.push(f.id + ' frame ' + i)
        frames++
      }
      const x = 10 + (n % 6) * 203,
        y = 10 + Math.floor(n / 6) * 163
      all.fillStyle = '#2c2436'
      all.fillRect(x, y, 194, 155)
      all.save()
      all.translate(x + 2, y + 2)
      all.imageSmoothingEnabled = false
      all.drawImage(stage, 0, 0, 190, 119)
      all.drawImage(img, 0, 0, 128, 128, 34, 0, 119, 119)
      all.restore()
      all.fillStyle = '#fffaf0'
      all.fillText(f.province + ' · ' + f.name, x + 97, y + 138)
      // Exercise each motion family from both seats with a hit and a knockout.
      for (const attacker of [0, 1]) {
        for (const ms of [0, 135, 300, 410, 518, 890, 1300]) {
          paintArena(
            c,
            128,
            60,
            { home: f.province, away: f.province, attacker, hp: attacker ? [0, 25] : [25, 0], impactAt: 0 },
            { stage, [f.id]: img },
            ms,
          )
        }
      }
    }
    document.body.replaceChildren(canvas)
    return { frames, errors }
  })
  assert.equal(report.frames, 408)
  assert.deepEqual(report.errors, [])
  assert.deepEqual(errors, [])
  await p.locator('canvas').screenshot({ path: 'test/roster.png' })
  console.log(
    'Passed: 34 fighters, 408 non-empty and unclipped frames, both sides rendered, lobby requested only two fighter atlases.',
  )
} finally {
  await browser?.close()
  await service.stop()
}
