import { fighters, provinces } from './roster.js'
import { finishDuration, victory } from './finishers.js'
import { paintFinale } from './finale.js'

// Local art review only. No session, WebSocket or play history.
const $ = (s) => document.querySelector(s)
const preview = $('canvas'),
  viewport = $('.screen'),
  pick = $('#picker'),
  seek = $('#seek')
const ctx = preview.getContext('2d')
const entries = Object.values(fighters)
const still = matchMedia('(prefers-reduced-motion: reduce)')
const portrait = matchMedia('(orientation:portrait)')
const opposite = { 上海: '江苏', 河南: '广东', 北京: '山东', 辽宁: '吉林', 广东: '辽宁', 山东: '北京' }
let index,
  scene,
  assets,
  port = portrait.matches,
  request = 0,
  frame,
  started,
  elapsed = 0,
  playing = false
let width, height
const files = typeof ARENA_IMAGES !== 'undefined' ? ARENA_IMAGES : null
const load = async (file) => {
  const img = new Image()
  img.src = files?.[file] || './' + file
  await img.decode()
  return img
}
const active = (button, on) => button.setAttribute('aria-pressed', String(on))
const num = (n) => String(n).padStart(2, '0')
seek.max = finishDuration
for (const [i, f] of entries.entries()) {
  const button = document.createElement('button')
  const avatar = document.createElement('i')
  avatar.style.setProperty('--ix', i % 7)
  avatar.style.setProperty('--iy', Math.floor(i / 7))
  button.append(avatar, f.province)
  button.title = f.province + ' · ' + f.name
  button.onclick = () => choose(i)
  $('#grid').append(button)
  pick.add(new Option(button.title, f.id))
}

function draw() {
  if (!scene || !width || !height) return
  ctx.setTransform(preview.width / width, 0, 0, preview.height / height, 0, 0)
  paintFinale(ctx, width, height, scene, assets, elapsed, false, { hint: '' })
  $('#play').textContent = playing ? 'Ⅱ 暂停' : elapsed >= finishDuration ? '↻ 重播' : '▶ 播放'
  $('time').textContent = (elapsed / 1000).toFixed(2) + ' / ' + (finishDuration / 1000).toFixed(2) + ' s'
  seek.value = elapsed
}
function resize() {
  active($('#port'), port)
  active($('#land'), !port)
  const ratio = port ? 9 / 16 : 16 / 9
  width = Math.floor(Math.min(viewport.clientWidth, viewport.clientHeight * ratio))
  height = Math.floor(width / ratio)
  const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1800000 / (width * height)))
  preview.width = Math.floor(width * scale)
  preview.height = Math.floor(height * scale)
  preview.style.width = width + 'px'
  preview.style.height = height + 'px'
  draw()
}
function animate(now) {
  elapsed = Math.min(finishDuration, Math.max(0, now - started))
  playing = elapsed < finishDuration
  draw()
  if (playing) frame = requestAnimationFrame(animate)
}
function toggle() {
  if (!scene) return
  cancelAnimationFrame(frame)
  if (playing) {
    playing = false
    draw()
  } else {
    if (elapsed >= finishDuration) elapsed = 0
    started = performance.now() - elapsed
    animate(performance.now())
  }
}
async function choose(n) {
  const id = ++request
  index = (n + entries.length) % entries.length
  const f = entries[index]
  const opponent = fighters[opposite[f.province] || provinces[(index + 15) % entries.length]]
  pick.value = f.id
  for (const [i, b] of Array.from($('#grid').children).entries()) active(b, i === index)
  $('#grid').children[index].scrollIntoView({ block: 'nearest' })
  $('#count').textContent = num(index + 1) + ' / ' + entries.length
  try {
    history.replaceState(null, '', '#' + f.id)
  } catch {}
  try {
    const [home, away, title] = await Promise.all([
      load('fighters/' + f.id + '.png'),
      load('fighters/' + opponent.id + '.png'),
      load('finish/' + f.id + '.png'),
    ])
    if (id !== request) return
    cancelAnimationFrame(frame)
    assets = { [f.id]: home, [opponent.id]: away, ['finish-' + f.id]: title }
    scene = victory({
      ruleset: 'hp',
      outcome: 1,
      home: f.province,
      away: opponent.province,
      score: 75,
      other: 0,
    })
    $('#caption').textContent = scene.line
    preview.setAttribute('aria-label', f.province + ' · ' + f.name + '，' + f.move + '，' + scene.line)
    document.title = f.province + ' · ' + scene.line + ' | 省际擂台'
    elapsed = still.matches ? finishDuration : 0
    playing = false
    if (still.matches) draw()
    else toggle()
  } catch (e) {
    if (id === request) $('#caption').textContent = '素材未能加载'
    console.error(e)
  }
}
function jump() {
  const i = entries.findIndex((f) => f.id === location.hash.slice(1))
  choose(i >= 0 ? i : provinces.indexOf('河南'))
}
seek.oninput = () => {
  cancelAnimationFrame(frame)
  playing = false
  elapsed = Number(seek.value)
  draw()
}
$('#next').onclick = () => choose(index + 1)
$('#prev').onclick = () => choose(index - 1)
$('#play').onclick = preview.onclick = toggle
$('#port').onclick = () => {
  port = true
  resize()
}
$('#land').onclick = () => {
  port = false
  resize()
}
pick.onchange = () => choose(pick.selectedIndex)
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target === pick) return
  if (e.key === ' ' && !e.repeat) {
    e.preventDefault()
    toggle()
  } else if (e.target !== seek && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault()
    choose(index + (e.key === 'ArrowLeft' ? -1 : 1))
  }
})
window.addEventListener('hashchange', jump)
window.addEventListener('resize', resize)
portrait.addEventListener?.('change', () => {
  port = portrait.matches
  resize()
})
new ResizeObserver(resize).observe(viewport)
resize()
jump()
