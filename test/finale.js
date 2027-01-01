import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { checkMirrorMatch } from './finale-flow.js'
import { checkPreview } from './preview.js'
import { checkLettering } from './lettering.js'
import { startArena, launchBrowser } from './support.js'

const service = await startArena()
let browser
try {
  browser = await launchBrowser()
  const p = await browser.newPage({ viewport: { width: 1280, height: 760 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(service.origin)
  await p.locator('.topics').waitFor()
  const report = await p.evaluate(async () => {
    const { fighters } = await import('./roster.js')
    const { finishers, victory } = await import('./finishers.js')
    const { paintFinale } = await import('./finale.js')
    const assets = {}
    const entries = Object.values(fighters)
    async function load(key, file) {
      const img = new Image()
      img.src = file
      await img.decode()
      assets[key] = img
    }
    for (const f of entries) {
      await load(f.id, './fighters/' + f.id + '.png')
      await load('finish-' + f.id, './finish/' + f.id + '.png')
      const title = assets['finish-' + f.id]
      if (title.width !== 272 || title.height !== 172) throw Error(f.id + ' lettering size')
    }
    const canvas = document.createElement('canvas')
    const c = canvas.getContext('2d')
    function poster(province, lose, w, h, ms, ko = true, reduce = false) {
      const receipt = {
        home: province,
        away: lose,
        score: 100,
        other: ko ? 0 : 50,
        outcome: 1,
        ruleset: 'hp',
      }
      canvas.width = w
      canvas.height = h
      paintFinale(c, w, h, victory(receipt), assets, ms, reduce)
      return canvas
    }
    const grid = document.createElement('canvas')
    grid.width = 6 * 199
    grid.height = 6 * 355
    const g = grid.getContext('2d')
    g.fillStyle = '#160d2d'
    g.fillRect(0, 0, grid.width, grid.height)
    entries.forEach((f, i) => {
      const other = entries[(i + 15) % entries.length].province
      for (const t of [0, 135, 360, 445, 730, 995, 1580, 2495]) {
        poster(f.province, other, 640, 360, t)
        poster(f.province, other, 195, 351, t)
      }
      g.drawImage(canvas, (i % 6) * 199, Math.floor(i / 6) * 355)
    })
    window.fin = { poster, grid, assets }
    return {
      size: Object.keys(finishers).length,
      unique: new Set(Object.values(finishers).map((t) => t[0] + t[1])).size,
    }
  })
  assert.deepEqual(report, { size: 34, unique: 34 })
  async function output(name, ...params) {
    const data = await p.evaluate(
      (opts) => (opts.length ? fin.poster(...opts) : fin.grid).toDataURL('image/png'),
      params,
    )
    await writeFile('test/' + name + '.png', Buffer.from(data.split(',')[1], 'base64'))
  }
  await output('finish-all')
  await output('finish-henan', '河南', '广东', 1280, 720, 1680)
  await output('finish-mobile', '河南', '广东', 390, 844, 1680)
  await output('finish-beijing', '北京', '山东', 390, 844, 1580)
  await output('finish-liaoning', '辽宁', '吉林', 390, 844, 1580)
  await output('finish-shanghai', '上海', '江苏', 390, 844, 1580, true)
  await output('finish-small', '黑龙江', '河北', 320, 568, 1130)
  await output('finish-square', '浙江', '山西', 520, 520, 1240, false)
  console.log('Checked game text at each sampled frame:', await p.evaluate(checkLettering))
  await checkPreview(browser, service.origin + '/finishers.html')
  await checkMirrorMatch(browser)
  assert.deepEqual(errors, [])
  console.log(
    'Passed: 34 unique finishers, all title cards decoded and 544 animated landscape/portrait frames rendered.',
  )
} finally {
  await browser?.close()
  await service.stop()
}
