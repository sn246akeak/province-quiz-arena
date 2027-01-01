import { createGame } from './game.js'
import { drawScreen, background } from './view.js'
import { fighters } from '../../public/roster.js'
import { paintFinale } from '../../public/finale.js'
import { finishDuration } from '../../public/finishers.js'

export function layout(info, menu) {
  const width = info.windowWidth || info.screenWidth
  const height = info.windowHeight || info.screenHeight
  const safe = info.safeArea || {}
  const top = Math.max(menu?.bottom || 0, safe.top || 0) + 6
  const bottom = Math.min(height, safe.bottom || height) - 4
  const available = Math.max(1, bottom - top)
  const scale = Math.min(width / 375, available / 590, 1.58)
  const h = Math.min(790, available / scale)
  const x = (width - 375 * scale) / 2
  const y = top + (available - h * scale) / 2
  const low = info.deviceScore?.overall > 0 && info.deviceScore.overall < 7.3
  const ratio = Math.min(info.pixelRatio || 1, low ? 1.25 : 2, Math.sqrt(1800000 / (width * height)))
  const insets = {
    top,
    bottom: height - bottom,
    left: safe.left || 0,
    right: Math.max(0, width - (safe.right || width)),
  }
  return { width, height, h, scale, x, y, ratio, low, insets }
}

export function mountCanvas(host) {
  const canvas = host.canvas
  const ctx = canvas.getContext('2d')
  const images = {},
    pending = new Map()
  let dirty = true,
    last = 0,
    timer,
    targets = [],
    dims
  let suspended = false
  function invalidate() {
    dirty = true
  }
  const game = createGame({ ...host, invalidate })
  const s = game.state
  s.webShare = !!host.shareUrl

  function resize() {
    dims = layout(host.info(), host.menu?.())
    canvas.width = Math.floor(dims.width * dims.ratio)
    canvas.height = Math.floor(dims.height * dims.ratio)
    last = 0
    invalidate()
  }
  function load(key, path) {
    if (images[key] || pending.has(key)) return
    const img = host.createImage()
    pending.set(key, img)
    img.onload = () => {
      if (pending.get(key) !== img) return
      pending.delete(key)
      images[key] = img
      invalidate()
    }
    img.onerror = () => {
      if (pending.get(key) !== img) return
      pending.delete(key)
      game.tell('图片暂未加载，请检查素材包')
    }
    img.src = path
  }
  function fightersForScene() {
    if (!s.me) return []
    const home = s.me.province
    const show = (x) => [x.home, x.away]
    switch (s.screen) {
      case 'game':
      case 'leave':
        return show(s.game)
      case 'end':
        return show(s.receipt)
      case 'review':
        return s.finale ? show(s.detail) : []
      case 'finale':
        return [s.finale.winner, s.finale.loser]
      case 'waiting': {
        const ranked = s.me.region.province || home
        return [ranked, ranked === '辽宁' ? '广东' : '辽宁']
      }
      case 'room':
        return [home, s.room.opponent || (home === '辽宁' ? '广东' : '辽宁')]
      default:
        return [home, home === '辽宁' ? '广东' : '辽宁']
    }
  }
  function refreshAssets() {
    const ids = fightersForScene().map((p) => fighters[p].id)
    const wanted = ['stage', 'icons', 'portraits', ...ids]
    const words = s.game
      ? ids
      : s.finale && ['finale', 'end', 'review'].includes(s.screen)
        ? [fighters[s.finale.winner].id]
        : []
    for (const id of words) {
      wanted.push('finish-' + id)
      load('finish-' + id, 'finish/' + id + '.png')
    }
    for (const key of Object.keys(images)) if (!wanted.includes(key)) delete images[key]
    for (const key of pending.keys()) if (!wanted.includes(key)) pending.delete(key)
    for (const key of ids) load(key, 'fighters/' + key + '.png')
  }
  function paint(now) {
    if (dirty) refreshAssets()
    dirty = false
    last = now
    const { width, height, scale, h, x, y } = dims
    ctx.save()
    ctx.scale(canvas.width / width, canvas.height / height)
    ctx.imageSmoothingEnabled = false
    if (s.screen === 'finale') {
      paintFinale(ctx, width, height, s.finale, images, now - s.finaleAt, host.reduced, dims.insets)
      ctx.restore()
      targets = []
      return
    }
    background(ctx, width, height)
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    targets = drawScreen(ctx, s, images, h, now, host.reduced)
    ctx.restore()
  }
  function frame() {
    if (suspended) return
    const now = Date.now()
    if (s.screen === 'finale' && now - s.finaleAt >= finishDuration) game.act('skip')
    const attacking =
      s.screen === 'finale' ||
      (s.screen === 'game' && s.game.attacker != null && now - s.game.impactAt < 1080)
    const active = ['game', 'home', 'waiting', 'end', 'room', 'finale'].includes(s.screen)
    const interval = !active || host.reduced ? 240 : attacking ? (dims.low ? 33 : 16) : dims.low ? 83 : 49
    if (dirty || ((active || s.toast) && now - last >= interval)) {
      if (s.toast && now >= s.until) s.toast = ''
      paint(now)
    }
    timer = host.nextFrame(frame)
  }
  function touch(x, y) {
    if (suspended) return
    if (s.screen === 'finale') return game.act('skip')
    const u = (x - dims.x) / dims.scale,
      v = (y - dims.y) / dims.scale
    const hit = targets.find((b) => u >= b.x && u <= b.x + b.w && v >= b.y && v <= b.y + b.h)
    if (hit) {
      game.act(hit.action)
      if (dirty) paint(Date.now())
    }
  }
  function hide() {
    suspended = true
    host.cancelFrame(timer)
    game.visible(false)
  }
  function show(query) {
    if (suspended) {
      suspended = false
      resize()
      frame()
    }
    game.visible(true)
    game.launch(query)
  }
  resize()
  for (const key of ['stage', 'icons', 'portraits']) load(key, key + '.png')
  frame()
  return { game, touch, hide, show, resize }
}
