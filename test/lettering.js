// Runs in a real Chromium canvas. Check the title art against a clean copy
// after the entire scene, including particles, nameplate and prompts, has drawn.
export async function checkLettering() {
  const { fighters } = await import('./roster.js')
  const { paintFinale } = await import('./finale.js')
  const { victory } = await import('./finishers.js')
  const { assets } = window.fin
  const layouts = [
    [195, 351, {}],
    [320, 568, {}],
    [390, 844, { top: 88, bottom: 38 }],
    [420, 420, {}],
    [464, 400, {}],
    [640, 360, {}],
    [812, 375, { left: 48, right: 48, bottom: 21 }],
    [720, 286, {}],
  ]
  let checked = 0,
    words = 0,
    pixels = 0,
    minSpace = Infinity
  const entries = Object.values(fighters)
  function makeCanvas(w, h) {
    const el = document.createElement('canvas')
    el.width = w
    el.height = h
    const c = el.getContext('2d', { willReadFrequently: true })
    c.imageSmoothingEnabled = false
    return c
  }
  // Measure actual opaque ink, including punctuation, outline and the shadow.
  const src = makeCanvas(272, 86)
  const bounds = new Map()
  for (const f of entries) {
    const tile = assets['finish-' + f.id]
    bounds.set(
      tile,
      [0, 86].map((y0) => {
        src.clearRect(0, 0, 272, 86)
        src.drawImage(tile, 0, y0, 272, 86, 0, 0, 272, 86)
        const { data } = src.getImageData(0, 0, 272, 86)
        let l = 272,
          r = 0,
          t = 86,
          b = 0
        for (let k = 3; k < data.length; k += 4) {
          if (!data[k]) continue
          const x = (k >> 2) % 272,
            y = Math.floor((k >> 2) / 272)
          l = Math.min(l, x)
          r = Math.max(r, x + 1)
          t = Math.min(t, y)
          b = Math.max(b, y + 1)
        }
        if (l < 1 || r >= 272 || t < 1 || b >= 86 || r - l < 60 || b - t < 45)
          throw Error(f.province + ' damaged source row')
        return [l, t, r, b]
      }),
    )
  }
  for (const [w, h, safe] of layouts) {
    const ctx = makeCanvas(w, h)
    const refs = [makeCanvas(w, h), makeCanvas(w, h)]
    const draw = ctx.drawImage.bind(ctx),
      text = ctx.fillText.bind(ctx)
    let label, rows, legends
    function rect(l, t, r, b) {
      const matrix = ctx.getTransform()
      const pts = [
        [l, t],
        [r, t],
        [r, b],
        [l, b],
      ].map(([x, y]) => new DOMPoint(x, y).matrixTransform(matrix))
      const x = Math.floor(Math.min(...pts.map((p) => p.x))),
        y = Math.floor(Math.min(...pts.map((p) => p.y)))
      const right = Math.ceil(Math.max(...pts.map((p) => p.x))),
        bottom = Math.ceil(Math.max(...pts.map((p) => p.y)))
      const gap = Math.min(
        x - (safe.left || 0),
        y - (safe.top || 0),
        w - (safe.right || 0) - right,
        h - (safe.bottom || 0) - bottom,
      )
      if (gap < 1) throw Error(label + ' outside safe area ' + [x, y, right, bottom])
      minSpace = Math.min(minSpace, gap)
      return [x, y, right - x, bottom - y]
    }
    ctx.drawImage = (img, ...args) => {
      draw(img, ...args)
      if (!bounds.has(img)) return
      const [, sy, , , dx, dy, dw, dh] = args
      const i = sy / 86
      const [l, t, r, b] = bounds.get(img)[i]
      const area = rect(dx + (dw * l) / 272, dy + (dh * t) / 86, dx + (dw * r) / 272, dy + (dh * b) / 86)
      const ref = refs[i]
      ref.resetTransform()
      ref.clearRect(0, 0, w, h)
      ref.setTransform(ctx.getTransform())
      ref.drawImage(img, ...args)
      rows.push({ area, plain: ref.getImageData(...area).data, before: ctx.getImageData(...area).data })
    }
    ctx.fillText = (str, x, y, width) => {
      text(str, x, y, width)
      const m = ctx.measureText(str),
        half = Math.min(width, m.width) / 2
      const area = rect(x - half, y - m.actualBoundingBoxAscent, x + half, y + m.actualBoundingBoxDescent)
      legends.push({ str, area, before: ctx.getImageData(...area).data })
    }
    for (const [index, f] of entries.entries()) {
      const other = entries[(index + 15) % entries.length].province
      const info = victory({
        home: f.province,
        away: other,
        score: 75,
        other: index % 2 ? 0 : 50,
        ruleset: 'hp',
        outcome: 1,
      })
      for (const ms of [80, 170, 210, 225, 305, 320, 410, 481, 525, 760, 985, 1620, 2575]) {
        label = f.province + ' ' + w + 'x' + h + ' ' + ms + 'ms'
        rows = []
        legends = []
        paintFinale(ctx, w, h, info, assets, ms, false, safe)
        if (rows.length !== (ms > 170 ? 2 : 1)) throw Error(label + ' missing row')
        for (const { area, plain, before } of rows) {
          const final = ctx.getImageData(...area).data
          let ink = 0
          for (let k = 0; k < plain.length; k += 4) {
            if (plain[k + 3] !== 255) continue
            ink++
            if (before[k] !== final[k] || before[k + 1] !== final[k + 1] || before[k + 2] !== final[k + 2])
              throw Error(label + ' covered slogan pixel ' + k + ' in ' + area)
          }
          if (ink < 60) throw Error(label + ' empty row')
          words++
          pixels += ink
        }
        for (const { str, area, before } of legends) {
          const final = ctx.getImageData(...area).data
          if (final.some((v, i) => v !== before[i])) throw Error(label + ' overlapped label ' + str)
        }
        checked++
      }
    }
  }
  return { frames: checked, layouts: layouts.length, rows: words, opaquePixels: pixels, minSpace }
}
