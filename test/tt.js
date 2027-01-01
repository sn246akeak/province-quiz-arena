// Local test double: native callbacks are driven by Chromium touch/canvas.
// The actual game bundle stays unchanged and uses a real WebSocket server.
const hooks = {}
const sim = (window.sim = {
  text: [],
  packets: [],
  images: [],
  clipboard: '',
  hooks,
  share: null,
})
const query = Object.fromEntries(new URLSearchParams(location.search))
const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const drawText = ctx.fillText.bind(ctx)
const fill = ctx.fillRect.bind(ctx)
ctx.fillRect = (x, y, w, h) => {
  const t = ctx.getTransform()
  if (x === 0 && y === 0 && Math.abs(w * t.a - canvas.width) < 1 && Math.abs(h * t.d - canvas.height) < 1)
    sim.text = []
  fill(x, y, w, h)
}
ctx.fillText = (str, x, y, w) => {
  const p = new DOMPoint(x, y).matrixTransform(ctx.getTransform())
  sim.text.push({ str, x: (p.x * innerWidth) / canvas.width, y: (p.y * innerHeight) / canvas.height })
  drawText(str, x, y, w)
}
window.tt = {
  createCanvas: () => canvas,
  getSystemInfoSync: () => ({
    windowWidth: innerWidth,
    windowHeight: innerHeight,
    pixelRatio: devicePixelRatio,
    safeArea: { top: innerHeight > 650 ? 44 : 20, bottom: innerHeight - (innerHeight > 650 ? 34 : 9) },
    deviceScore: { overall: innerHeight > 650 ? 9 : 5 },
  }),
  getMenuButtonLayout: () => ({ bottom: innerHeight > 650 ? 82 : 50 }),
  createImage() {
    const img = new Image()
    img.addEventListener('load', () => sim.images.push(img.src))
    return img
  },
  getLaunchOptionsSync: () => ({ query }),
  getStorageSync: (key) => localStorage.getItem(key),
  setStorageSync: (key, val) => localStorage.setItem(key, val),
  request({ url, method, header, success, fail }) {
    fetch(url, { method, headers: header, credentials: 'omit' })
      .then(async (res) => success({ statusCode: res.status, data: await res.json() }))
      .catch(fail)
  },
  connectSocket({ url, protocols }) {
    const ws = (sim.ws = new WebSocket(url, protocols))
    return {
      onOpen: (cb) => ws.addEventListener('open', cb),
      onError: (cb) => ws.addEventListener('error', cb),
      onMessage(cb) {
        ws.addEventListener('message', (e) => {
          sim.packets.push(JSON.parse(e.data))
          cb({ data: e.data })
        })
      },
      onClose: (cb) => ws.addEventListener('close', cb),
      close: () => ws.close(),
      send: ({ data }) => ws.send(data),
    }
  },
  setClipboardData: ({ data, success }) => {
    sim.clipboard = data
    success()
  },
  getClipboardData: ({ success }) => success({ data: sim.clipboard }),
  shareAppMessage: ({ title, query, channel }) => {
    sim.share = { title, query, channel }
  },
  onShareAppMessage: (cb) => {
    hooks.share = cb
  },
  onShow: (cb) => {
    hooks.show = cb
  },
  onHide: (cb) => {
    hooks.hide = cb
  },
  onTouchStart(cb) {
    canvas.addEventListener('pointerdown', (e) =>
      cb({
        changedTouches: [{ screenX: e.clientX, screenY: e.clientY }],
      }),
    )
  },
}
