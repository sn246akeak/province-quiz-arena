// Canvas drawing only. Both the browser and the mini-game client supply their own images and clock.
import { fighters } from './roster.js'

const clamp = (x) => Math.max(0, Math.min(1, x))
const ease = (x) => 1 - (1 - clamp(x)) ** 3
const mix = (a, b, rate) => a + (b - a) * rate
const night = '#241b35'
const sun = '#ffd334'
const white = '#fff7c0'
const burstColors = [white, sun, '#ff7435']
const shapes = {
  spark: [
    [-12, 0],
    [-2, -2],
    [0, -10],
    [2, -2],
    [10, 0],
    [2, 2],
    [0, 10],
    [-2, 2],
  ],
  trail: [
    [0, -14],
    [-41, -10],
    [-36, -6],
    [-78, 0],
    [-43, 3],
    [-50, 10],
    [0, 15],
  ],
}
function polygon(ctx, points, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  points.forEach(([x, y], i) =>
    i ? ctx.lineTo(Math.round(x), Math.round(y)) : ctx.moveTo(Math.round(x), Math.round(y)),
  )
  ctx.closePath()
  ctx.fill()
}
function ellipse(ctx, x, y, w, h, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(w, h)
  ctx.beginPath()
  ctx.arc(0, 0, 1, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
  ctx.restore()
}
function wave(ctx, x, y, scale, color) {
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.scale(scale, scale)
  polygon(
    ctx,
    [
      [-46, -36],
      [-12, -30],
      [7, -19],
      [17, -4],
      [15, 14],
      [6, 24],
      [-18, 34],
      [-49, 36],
      [-22, 26],
      [-9, 10],
      [-7, -4],
      [-16, -21],
    ],
    night,
  )
  polygon(
    ctx,
    [
      [-37, -33],
      [-11, -27],
      [5, -17],
      [14, -4],
      [12, 13],
      [4, 22],
      [-15, 30],
      [-39, 34],
      [-16, 25],
      [-6, 11],
      [-4, -3],
      [-14, -22],
    ],
    color,
  )
  polygon(
    ctx,
    [
      [-23, -28],
      [2, -14],
      [9, 1],
      [-1, 16],
      [0, -2],
      [-8, -16],
    ],
    white,
  )
  ctx.restore()
}
function impact(ctx, x, y, age, color) {
  if (age < 0 || age > 520) return
  const t = age / 520
  ctx.save()
  ctx.translate(x, y)
  if (t < 0.49) {
    const size = (1 - t * 1.85) * 49 + 10
    for (const [r, col] of [
      [1.16, night],
      [1, '#ed4122'],
      [0.81, sun],
      [0.62, white],
    ]) {
      const points = Array.from({ length: 20 }, (_, i) => {
        const a = (i * Math.PI) / 10 + 0.17
        const rad = (i % 2 ? 0.38 : i % 4 === 0 ? 1.22 : 0.86) * size * r
        return [Math.cos(a) * rad, Math.sin(a) * rad]
      })
      polygon(ctx, points, col)
    }
  }
  for (let i = 0; i < 19; ++i) {
    const a = (2 * Math.PI * i) / 19 + 0.4,
      d = 12 + ease(t) * (47 + (i % 4) * 10)
    const s = Math.ceil((1 - t) * (3 + (i % 5)))
    const px = Math.round(Math.cos(a) * d),
      py = Math.round(Math.sin(a) * d + 22 * t * t)
    ctx.fillStyle = i % 4 === 0 ? color : burstColors[i % 3]
    ctx.fillRect(px, py, s, s)
  }
  ctx.restore()
}
function motionState(motion, age, attacking, struck, defeated, result, time) {
  const pose = { frame: [0, 0, 1, 1, 1, 0, 0, 2][Math.floor(time / 148) % 8], advance: 0, lift: 0, angle: 0 }
  if (result != null) {
    if (result > 0) pose.frame = Math.floor(time / 330) % 2 ? 9 : 10
    if (result < 0) pose.frame = 11
    return pose
  }
  if (attacking && age < 920) {
    const aerial = ['kick', 'leap', 'bounce', 'spin'].includes(motion)
    const reach = motion === 'wave' || motion === 'bloom' ? 0.34 : 0.96
    if (age < 148) {
      pose.frame = 3
      pose.advance = -0.06 * clamp(age / 115)
    } else if (age < 410) {
      const t = clamp((age - 148) / 262)
      pose.frame = motion === 'kick' ? 6 : t < 0.42 ? 3 : 4
      pose.advance = mix(-0.06, reach, t * t * (3 - 2 * t))
      pose.lift = Math.sin(t * Math.PI) * (aerial ? 40 : 8)
      if (motion === 'spin' || motion === 'kick') pose.angle = t * Math.PI * 2
      if (motion === 'leap') pose.angle = -0.25 * Math.sin(t * Math.PI)
    } else if (age < 544) {
      pose.frame = motion === 'kick' ? 6 : 5
      pose.advance = reach
    } else {
      const t = clamp((age - 544) / 376)
      pose.frame = t < 0.24 ? 5 : t < 0.8 ? 6 : 8
      pose.advance = reach * (1 - ease(t))
      pose.lift = 15 * Math.sin(Math.PI * t)
    }
  }
  if (struck && age >= 410) {
    const t = age - 410
    if (defeated && t > 222) {
      pose.frame = 11
      pose.angle = -0.81 * ease((t - 222) / 304)
      pose.advance = -0.115
    } else if (t < 490) {
      pose.frame = t < 325 ? 7 : 8
      pose.advance = -0.14 * Math.sin((Math.PI * t) / 490)
      pose.lift = 14 * Math.sin((Math.PI * t) / 490)
      pose.angle = -0.17 * Math.sin((Math.PI * t) / 490)
    }
  }
  return pose
}

// Logical coordinates use a 192 px tall stage. The input images consist of the backdrop and two 4 x 3 sheets.
export function paintArena(ctx, width, height, scene, assets, now, reduced = false) {
  const { home, away, attacker, hp, impactAt, result, lobby = false } = scene
  const t = reduced ? 0 : now
  const active = attacker === 0 || attacker === 1
  const age = active ? (reduced ? 1400 : now - impactAt) : -1
  const w = (width * 192) / height
  const shake =
    age < 410 || age > 550 ? 0 : Math.round(Math.sin((age - 410) * 0.16) * 5 * (1 - (age - 410) / 140))
  const floor = lobby ? scene.lobbyFloor ?? 166 : 174
  // The taller lobby has space for larger fighters on both sides of the VS.
  const size = Math.round(Math.min(lobby ? floor * .94 : 150, w * (lobby ? 0.43 : 0.356)))
  const anchor = lobby ? 0.236 : 0.226
  const flight = w * (1 - 2 * anchor) - size * 0.62
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.scale(height / 192, height / 192)
  ctx.fillStyle = '#92deea'
  ctx.fillRect(0, 0, w, 192)
  if (assets.stage) {
    const offset=lobby ? 168-floor : 0
    // Crop the panoramic backdrop around the sun on tall stages. Keep the
    // floor aligned to the same source columns as the scenery above it.
    const span=Math.min(512,Math.round((w+10)*192/196))
    const start=Math.floor((512-span)/2)
    ctx.drawImage(assets.stage,start,0,span,192,-5+shake,-2-offset,w+10,196)
    if(offset>0)ctx.drawImage(assets.stage,start,165,span,27,-5,193-offset,w+10,offset+1)
  }
  if (!reduced) {
    for (let j = 0; j < 9; j++) {
      const x = Math.floor((t * 0.013 + j * w * 0.284) % w)
      const y = Math.round(34 + ((18 * j + t * 0.019) % 120) + Math.sin(t * 0.003 + j) * 3)
      ctx.fillStyle = j % 3 ? '#fffacc' : '#ffdf64'
      ctx.fillRect(x, y, 3, 2)
    }
  }
  for (const side of attacker === 0 ? [1, 0] : [0, 1]) {
    const name = side ? away : home
    const art = fighters[name]
    if (!art) continue
    const right = side === 1,
      direction = right ? -1 : 1
    const hitting = active && side === attacker,
      struck = active && side !== attacker
    const won = result == null ? null : direction * result
    const pose = motionState(art.motion, age, hitting, struck, hp?.[side] === 0, won, t + side * 282)
    const x = w * (right ? 1 - anchor : anchor) + direction * flight * pose.advance + shake
    const y = floor - size * 0.38 - pose.lift
    ctx.save()
    ctx.translate(Math.round(x), 0)
    ctx.scale(direction, 1)
    if (!lobby) ellipse(ctx, 0, floor + 1, size * 0.36, 6, side ? '#334eb9' : '#b72532')
    ellipse(ctx, 0, floor, size * 0.35, 5, '#462539')
    if (hitting && age >= 214 && age < 490 && art.motion !== 'wave') {
      ctx.save()
      ctx.translate(0, y)
      ctx.scale(size / 105, size / 105)
      polygon(ctx, shapes.trail, art.color)
      polygon(
        ctx,
        [
          [0, -4],
          [-65, -2],
          [-52, 0],
          [-65, 4],
          [0, 4],
        ],
        white,
      )
      ctx.restore()
    }
    const img = assets[art.id]
    if (img) {
      ctx.save()
      ctx.translate(0, Math.round(y))
      if (pose.angle) ctx.rotate(pose.angle)
      const source = pose.frame
      ctx.drawImage(
        img,
        128 * (source % 4),
        128 * Math.floor(source / 4),
        128,
        128,
        -Math.floor(size / 2),
        -Math.floor(size / 2),
        size,
        size,
      )
      ctx.restore()
    }
    if (hitting && age >= 250 && age < 540) {
      const progress = ease((age - 250) / 175)
      const extra = art.motion === 'wave' || art.motion === 'bloom' ? flight * 0.66 : 0
      const ahead = size * 0.36 + progress * extra
      wave(ctx, ahead, y - 6, size / 142, art.color)
      for (let j = 0; j < 5; j++) {
        ctx.save()
        ctx.translate(ahead - 10 - (j % 2) * 16, y - 30 + j * 11)
        ctx.scale(0.58, 0.58)
        polygon(ctx, shapes.spark, j % 2 ? art.color : white)
        ctx.restore()
      }
    }
    ctx.restore()
  }
  if (active) {
    const dir = attacker === 0 ? 1 : -1
    const x = w * (dir > 0 ? 1 - anchor : anchor) - dir * size * 0.24
    impact(ctx, x, floor - size * 0.42, age - 410, fighters[attacker ? away : home].color)
  }
  ctx.restore()
}
