import { fighters } from './roster.js'
import { finishers, finishDuration } from './finishers.js'

const ink = '#160d2d',
  white = '#fffde8'
const cap = (x) => Math.max(0, Math.min(1, x))
const out = (x) => 1 - (1 - cap(x)) ** 3
const pop = (x) => {
  const t = cap(x) - 1
  return 1 + 2.7 * t * t * t + 1.7 * t * t
}
const rand = (n) => {
  const x = Math.sin(n * 127.83 + 3.1415) * 3793.48
  return x - Math.floor(x)
}
function poly(c, fill, pts) {
  c.fillStyle = fill
  c.beginPath()
  for (let i = 0; i < pts.length; i += 2) {
    const x = Math.round(pts[i]),
      y = Math.round(pts[i + 1])
    if (i === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
  }
  c.closePath()
  c.fill()
}
function star(c, x, y, r, fill) {
  poly(c, fill, [
    x - r,
    y,
    x - r * 0.2,
    y - r * 0.2,
    x,
    y - r,
    x + r * 0.2,
    y - r * 0.2,
    x + r,
    y,
    x + r * 0.2,
    y + r * 0.2,
    x,
    y + r,
    x - r * 0.2,
    y + r * 0.2,
  ])
}
function fillText(c, str, x, y, size, width, fill, stroke = null) {
  c.font = 'bold ' + Math.round(size) + 'px sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (stroke) {
    c.strokeStyle = stroke
    c.lineJoin = 'round'
    c.lineWidth = Math.max(2, size * 0.13)
    c.strokeText(str, x, y, width)
  }
  c.fillStyle = fill
  c.fillText(str, x, y, width)
}
function stripes(c, x, y, n, size, dir, fill) {
  for (let i = 0; i < n; i++) {
    const dx = x + dir * i * size * 1.35
    poly(c, fill, [
      dx,
      y,
      dx + size * dir,
      y,
      dx + size * dir * 1.65,
      y + size * 1.75,
      dx + size * dir * 0.65,
      y + size * 1.75,
    ])
  }
}

function field(c, w, h, x, y, colors, t) {
  const [, , accent, deep, mid, flare, spark] = colors
  const grad = c.createLinearGradient(0, 0, w * 0.2, h)
  grad.addColorStop(0, deep)
  grad.addColorStop(0.26, mid)
  grad.addColorStop(0.56, flare)
  grad.addColorStop(0.79, mid)
  grad.addColorStop(1, deep)
  c.fillStyle = grad
  c.fillRect(0, 0, w, h)
  const d = Math.max(w, h) * 1.5
  c.save()
  c.translate(x, y)
  for (let i = 0; i < 44; i++) {
    const a = (i * Math.PI) / 22 + 0.018 * Math.sin(t * 0.002 + i * 6) + rand(i) * 0.086
    const b = a + 0.018 + rand(i + 6) * 0.094
    const r = d * (0.6 + rand(i + 21) * 0.55)
    c.globalAlpha = 0.08 + rand(i + 7) * 0.3
    poly(c, i % 3 === 0 ? white : i % 3 === 1 ? deep : accent, [
      0,
      0,
      Math.cos(a) * d,
      Math.sin(a) * d,
      Math.cos(b) * r,
      Math.sin(b) * r,
    ])
  }
  c.restore()
  c.save()
  c.globalAlpha = 0.33
  c.fillStyle = deep
  // Sparse square halftone in the two corners.
  for (let n = 0; n < 16; n++) {
    const side = 1 + Math.floor((16 - n) * 0.29)
    for (let j = 0; j < 24 - n; j++) {
      const u = j * 9 + (n % 2) * 4,
        v = n * 9
      c.fillRect(u, v, side, side)
      c.fillRect(w - u - side, h - v - side, side, side)
    }
  }
  c.restore()
  // Screen-edge ink and diagonal speed bars.
  for (let j = 0; j < 2; j++) {
    c.save()
    if (j) {
      c.translate(w, h)
      c.rotate(Math.PI)
    }
    poly(c, ink, [0, 0, w, 0, w, h * 0.02, w * 0.64, h * 0.022, w * 0.78, h * 0.03, 0, h * 0.066])
    poly(c, accent, [0, h * 0.065, w * 0.47, h * 0.04, 0, h * 0.076])
    stripes(c, w * 0.685, 4, 7, 5, 1, spark)
    c.restore()
  }
  for (let i = 0; i < 34; i++) {
    const off = (rand(i * 3 + 1) + t * 0.00028) % 1
    const v = h * (0.12 + (i % 17) / 22)
    const dx = i % 2 ? w : 0
    const l = (i % 2 ? -1 : 1) * w * (0.034 + 0.27 * off)
    c.globalAlpha = 1 - off * 0.8
    poly(c, i % 5 === 2 ? spark : i % 2 === 1 ? accent : white, [
      dx,
      v,
      dx + l,
      v - l * 0.18,
      dx,
      v + 2 + rand(i) * 5,
    ])
  }
  c.globalAlpha = 1
}

function burst(c, x, y, r, age, colors) {
  if (age < 0) return
  const [, , accent, deep, mid, , spark] = colors
  const size = r * (0.6 + 0.68 * pop(age / 125) - 0.31 * out((age - 175) / 380))
  const layers = [
    [1.14, ink],
    [1.09, spark],
    [0.995, deep],
    [0.9, mid],
    [0.8, accent],
    [0.57, white],
  ]
  for (const [scale, col] of layers) {
    const pts = []
    for (let i = 0; i < 32; i++) {
      const rad = (i * Math.PI) / 16 - 0.08
      const max = i % 2 ? 0.34 : i % 8 === 0 ? 1.28 : 0.65 + rand(i + 3) * 0.58
      const rr = max * size * scale
      pts.push(x + Math.cos(rad) * rr, y + Math.sin(rad) * rr)
    }
    poly(c, col, pts)
  }
  const progress = out(age / 500)
  for (let i = 0; i < 17; i++) {
    const a = (i * Math.PI) / 8.5 + 0.09
    const rr = (0.78 + rand(i) * 0.72) * size * progress
    const x1 = x + Math.cos(a) * rr,
      y1 = y + Math.sin(a) * rr
    if (i % 4 === 0) star(c, x1, y1, 8, spark)
    else {
      c.fillStyle = i % 3 === 0 ? accent : white
      c.fillRect(Math.round(x1), Math.round(y1), 3 + (i % 5), 3 + (i % 5))
    }
  }
}

function slash(c, x, y, r, color, side) {
  c.save()
  c.translate(x, y)
  c.scale(r / 100, (r / 100) * side)
  poly(
    c,
    ink,
    [
      -149, 43, -70, 4, -113, 8, -60, -20, -102, -18, -41, -47, 31, -55, -22, -26, -9, -29, -32, -6, 5, -10,
      -36, 11,
    ],
  )
  poly(
    c,
    color,
    [
      -118, 33, -57, 1, -91, 5, -44, -23, -80, -20, -36, -44, 16, -51, -39, -17, -26, -20, -45, 1, -17, -5,
      -46, 11,
    ],
  )
  poly(c, white, [-90, 24, -39, -2, -67, 3, -22, -21, -53, -2, -30, -6])
  c.restore()
}
function fighter(c, img, frame, x, y, extent, angle, mirror, alpha = 1) {
  if (!img) return
  c.save()
  c.translate(Math.round(x), Math.round(y))
  c.rotate(angle)
  c.scale(mirror ? -1 : 1, 1)
  c.globalAlpha = alpha
  c.drawImage(
    img,
    128 * (frame % 4),
    128 * Math.floor(frame / 4),
    128,
    128,
    -Math.round(extent / 2),
    -Math.round(extent / 2),
    Math.round(extent),
    Math.round(extent),
  )
  c.restore()
}

function fragments(c, w, h, age, art, colors) {
  const [, , accent, , , , spark] = colors
  for (let i = 0; i < 47; i++) {
    const scale = 3 + rand(i + 133) * 6
    const flow = (rand(13 + i) + age * 0.00014 * (1 + rand(i))) % 1
    const y = h * (0.95 - flow * 0.86)
    const x = w * (rand(i * 3 + 5) + 0.06 * Math.sin(i + age * 0.002))
    if (x > w * 0.17 && x < w * 0.78 && y < h * 0.72) continue
    c.save()
    c.translate(Math.round(x), Math.round(y))
    c.rotate(i + age * 0.001)
    c.scale(scale / 6, scale / 6)
    const color = i % 3 === 0 ? spark : i % 3 === 1 ? white : accent
    if (i % 4 === 0) star(c, 0, 0, 7, white)
    else if (art.motion === 'bloom') {
      poly(c, ink, [-6, -5, 0, -3, 6, -7, 7, -1, 5, 4, 1, 8, -4, 6, -7, 1])
      poly(c, i % 2 ? '#ff89c8' : '#fff0ea', [-5, -3, 0, -1, 5, -5, 5, 0, 3, 4, 1, 6, -4, 3])
    } else if (art.motion === 'kick' || art.motion === 'wave') {
      poly(c, color, [-10, 0, 3, -4, 11, -5, 4, 2])
    } else {
      c.fillStyle = ink
      c.fillRect(-4, -6, 8, 12)
      c.fillStyle = color
      c.fillRect(-3, -5, 6, 9)
    }
    c.restore()
  }
}

// Compose both lines in one tilted coordinate system. The whole visible outline
// stays in the text area, even at the peak of the entrance animation.
function slogan(c, img, colors, w, h, wide, ms) {
  const maxH = wide ? h * 0.218 : h * 0.148
  const maxW = wide ? w * 0.419 : Math.min(w * 0.842, h * 0.71)
  const spacing = wide ? h * 0.22 : Math.min(h * 0.15, w * 0.292)
  c.save()
  c.translate(w * (wide ? 0.735 : 0.5), h * (wide ? 0.296 : 0.267))
  c.rotate(-0.055)
  for (let row = 0; row < 2; row++) {
    const line = colors[row]
    const timer = ms - 75 - row * 95
    if (timer <= 0) continue
    const enter = 0.65 + 0.35 * pop(timer / 235)
    const direction = row === 0 ? -1 : 1
    const x = direction * maxW * (0.026 + 0.065 * (1 - out(timer / 165)))
    const y = (spacing * direction) / 2
    // The strip is centered and includes the ink border, punctuation and drop shadow.
    const units = line.replace(/[，！]/g, '').length * 52 + (line.match(/[，！]/g) ? 17 : 0) + 26
    const width = Math.min(maxW / units, (maxH / 86) * 1.32)
    const height = Math.min(maxH, spacing * 1.025, width * 86 * 1.26)
    c.save()
    c.translate(x, y)
    c.scale(enter, enter)
    if (img) c.drawImage(img, 0, row * 86, 272, 86, -136 * width, -height / 2, 272 * width, height)
    else fillText(c, line, 0, 0, height * 0.69, maxW * 0.94, colors[2], ink)
    c.restore()
  }
  c.restore()
}

function winnerPlate(c, w, h, wide, info, art, colors, time) {
  const [, , accent, , , , spark] = colors
  const base = wide ? Math.min(w * 0.41, h * 0.778) : Math.min(w * 0.86, h * 0.484)
  if (time < 490) return
  const progress = out((time - 490) / 310)
  const x = wide ? w * 0.245 : w * 0.5
  const y = wide ? h * 0.803 : h * 0.814
  c.save()
  c.translate(x - base * 0.075 * (1 - progress), y)
  c.rotate(-0.047)
  c.scale(base / 320, base / 320)
  c.globalAlpha = progress
  poly(c, ink, [-163, -31, 170, -31, 155, -10, 165, -11, 138, 33, -170, 33, -151, 2, -174, 4])
  poly(c, spark, [-161, -26, 161, -26, 155, -20, -155, -20])
  poly(c, accent, [-162, 26, 145, 26, 137, 31, -166, 31])
  poly(c, accent, [-143, -32, -75, -32, -96, 29, -163, 29])
  fillText(c, '胜', -119, 0, 36, 43, ink)
  fillText(c, info.winner + ' · ' + art.name, 7, -1, 24, 174, white)
  stripes(c, 126, -15, 2, 9, -1, spark)
  c.restore()
  const underW = wide ? base * 0.52 : base * 0.62
  c.save()
  c.translate(x + base * 0.12 + (1 - progress) * base * 0.07, y + base * 0.143)
  c.rotate(-0.047)
  c.globalAlpha = progress
  poly(c, ink, [
    -underW * 0.53,
    -base * 0.058,
    underW * 0.58,
    -base * 0.058,
    underW * 0.5,
    base * 0.059,
    -underW * 0.61,
    base * 0.059,
  ])
  fillText(c, art.move, 0, 0, base * 0.056, underW * 0.89, accent)
  c.restore()
}

function badge(c, x, y, tag, color, width) {
  c.save()
  c.translate(x, y)
  c.scale(width / 152, width / 152)
  c.rotate(-0.062)
  poly(c, ink, [-80, -13, 83, -13, 72, 15, -91, 15])
  stripes(c, -82, -9, 2, 10, 1, color)
  stripes(c, 72, -9, 2, 10, -1, color)
  fillText(c, tag, 0, 1, 18, 85, white)
  c.restore()
}

// The camera cuts to a victory composition shared by both views. This is entirely
// local presentation: no additional attacks, damage, rating changes or server messages.
export function paintFinale(c, width, height, info, assets, elapsed, reduced = false, safe = {}) {
  if (!info || width <= 0 || height <= 0) return
  const { winner, loser } = info
  const art = fighters[winner],
    other = fighters[loser],
    colors = finishers[winner]
  const [, , accent, , , flare, spark] = colors
  const t = reduced ? 1450 : Math.max(0, Math.min(finishDuration, elapsed))
  const { top = 0, right = 0, bottom = 0, left = 0 } = safe
  const sw = width - left - right,
    sh = height - top - bottom
  if (sw <= 0 || sh <= 0) return
  const wide = sw / sh >= 1.16
  const scale = Math.min(sw, sh) / 360
  const w = Math.min(sw, sh * 2.08) / scale,
    h = Math.min(sh, sw * 2.45) / scale
  const ox = (left + (sw - w * scale) / 2) / scale,
    oy = (top + (sh - h * scale) / 2) / scale
  const framing = wide ? Math.min(h, w / 1.58) : Math.min(w, h * 0.55)
  const roll = art.motion === 'spin' || art.motion === 'kick'
  const cx = wide ? w * 0.229 : w * (roll ? 0.365 : 0.346)
  const cy = wide ? h * 0.52 : h * 0.589
  const punch = wide ? framing * (roll ? 0.838 : 0.912) : framing * (roll ? 0.711 : 0.752)
  const ex = cx + punch * 0.35,
    ey = cy - punch * 0.063
  const hit = t - 405
  const enter = cap((t - 102) / 303)
  const dash = enter * enter * (3 - 2 * enter)
  const zoom = 1 + 0.061 * out((hit - 138) / 1700)
  const shake = hit >= 0 && hit < 150 ? (1 - hit / 150) * 6 : 0
  const release = out((hit - 132) / 765)
  const aerial = ['kick', 'leap', 'bounce', 'spin'].includes(art.motion)
  const angle = art.motion === 'kick' ? 0.23 : art.motion === 'rush' ? -0.055 : 0.025
  const flight = Math.sin(enter * Math.PI)
  const px = cx - (1 - dash) * punch * 0.41 - punch * 0.025 * release
  const py = cy - punch * flight * (aerial ? 0.2 : 0.052) + (1 - dash) * punch * 0.12
  const ax = ex + punch * (0.17 + (wide ? 0.135 : 0.11) * release)
  const ay =
    ey +
    punch * ((wide ? 0.06 : -0.018) + release * (wide ? 0.226 : -0.116)) -
    Math.sin(release * Math.PI) * punch * 0.09
  const frame = t < 199 ? 3 : roll ? 6 : t < 370 ? 4 : 5
  const spin = angle + (roll ? enter * Math.PI * 2 : -flight * 0.14)
  c.save()
  c.imageSmoothingEnabled = false
  c.scale(scale, scale)
  field(c, width / scale, height / scale, ex + ox, ey + oy, colors, t)
  c.translate(ox, oy)
  c.save()
  c.translate(Math.sin(t * 0.18) * shake, Math.cos(t * 0.146) * shake * 0.65)
  if (hit > 0 && hit < 160) {
    c.globalAlpha = 0.22 * (1 - hit / 160)
    c.fillStyle = white
    c.fillRect(0, 0, w, h)
    c.globalAlpha = 1
  }
  // Back speed streaks point at the exact contact of the lead fist.
  slash(c, ex, ey, punch * 0.572, accent, 1)
  slash(c, ex, ey, punch * 0.475, flare, -1)
  burst(c, ex, ey, punch * 0.32, hit, colors)
  fighter(
    c,
    assets[other.id],
    hit < 0 ? 3 : hit < 290 ? 7 : 11,
    ax,
    ay,
    punch * (0.515 - 0.087 * release),
    hit < 0 ? 0 : 0.08 + release * (wide ? 0.74 : 1.08),
    true,
  )
  if (flight > 0.09) {
    for (const n of [2, 1])
      fighter(
        c,
        assets[art.id],
        frame,
        px - punch * 0.105 * n,
        py + punch * 0.03 * n,
        punch * (0.85 + 0.15 * dash),
        spin,
        false,
        0.18 + 0.09 * (2 - n),
      )
  }
  fighter(c, assets[art.id], frame, px, py, punch * (0.78 + 0.22 * dash) * zoom, spin, false)
  if (hit >= 0) {
    star(c, ex, ey, punch * 0.146, spark)
    star(c, ex, ey, punch * (0.127 - 0.046 * release), white)
    if (art.motion === 'wave' || art.motion === 'bloom') {
      for (let i = 0; i < 4; i++) {
        const a = i * 0.46 - 1
        star(c, ex + punch * 0.178 * Math.cos(a), ey + punch * 0.185 * Math.sin(a), 4 + i, white)
      }
    }
  }
  fragments(c, w, h, t, art, colors)
  c.restore()
  // Typography is always the top layer, outside of camera shake and particle passes.
  slogan(c, assets['finish-' + art.id], colors, w, h, wide, t)
  const tag = winner === loser ? (info.won ? '我方胜出' : '对手胜出') : info.ko ? '终结一击' : '胜负已分'
  badge(
    c,
    wide ? w * 0.205 : w * 0.5,
    wide ? h * 0.108 : h * 0.067,
    tag,
    accent,
    wide ? Math.min(158, framing * 0.45) : Math.min(171, h * 0.23),
  )
  winnerPlate(c, w, h, wide, info, art, colors, t)
  if (t > 780) {
    const noteX = wide ? w * 0.83 : w * 0.5
    const noteY = wide ? h * 0.913 : h * 0.95
    fillText(c, safe.hint ?? '点击继续  ›', noteX, noteY, wide ? 12 : 14, 130, white, ink)
  }
  c.restore()
}
