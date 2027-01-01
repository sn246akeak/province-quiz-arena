import { clientSession } from '../../public/client.js'
import { mountCanvas } from '../canvas/runtime.js'

// ARENA_CONFIG is injected at build time. No browser globals or DOM adapter is required.
const config = ARENA_CONFIG
const canvas = tt.createCanvas()
const session = clientSession({
  server: config.server,
  read: (key) => tt.getStorageSync(key),
  write: (key, value) => tt.setStorageSync(key, value),
  post: (url, header) =>
    new Promise((resolve, reject) => {
      tt.request({
        url,
        header,
        method: 'POST',
        data: {},
        dataType: 'json',
        timeout: 9000,
        enableCache: false,
        success(res) {
          if (res.statusCode !== 200) return reject(new Error('Session unavailable'))
          try {
            resolve(typeof res.data === 'string' ? JSON.parse(res.data) : res.data)
          } catch (e) {
            reject(e)
          }
        },
        fail: reject,
      })
    }),
})
let socket,
  connecting = false,
  attempts = 0,
  retryTimer,
  blocked = false
const useRaf = typeof requestAnimationFrame === 'function' && typeof cancelAnimationFrame === 'function'
const app = mountCanvas({
  canvas,
  info: () => tt.getSystemInfoSync(),
  menu: () => {
    try {
      return tt.getMenuButtonLayout?.()
    } catch {
      return null
    }
  },
  createImage: () => tt.createImage(),
  nextFrame: (fn) => (useRaf ? requestAnimationFrame(fn) : setTimeout(fn, 33)),
  cancelFrame: (id) => (useRaf ? cancelAnimationFrame(id) : clearTimeout(id)),
  send(data) {
    const task = socket
    if (task) task.send({ data: JSON.stringify(data), fail: () => lost(task) })
  },
  shareUrl: config.share,
  share(info, fail) {
    if (!tt.shareAppMessage) return fail()
    tt.shareAppMessage({ ...info, channel: 'invite', fail })
  },
  copy(data, success, fail) {
    if (!tt.setClipboardData) return fail()
    tt.setClipboardData({ data, success, fail })
  },
  paste(done, fail) {
    if (!tt.getClipboardData) return fail()
    tt.getClipboardData({ success: (res) => done(res.data), fail })
  },
  reconnect() {
    blocked = false
    connect()
  },
})

function lost(task, code) {
  if (socket !== task) return
  socket = null
  connecting = false
  if (task && !code) {
    try {
      task.close({})
    } catch {
      /* Already closed by the runtime. */
    }
  }
  blocked = code === 4001
  app.game.disconnected(blocked)
  clearTimeout(retryTimer)
  if (blocked || !app.game.state.visible) return
  if (!app.game.state.me) app.game.tell('暂时连不上对战服务，正在重试…')
  retryTimer = setTimeout(connect, Math.min(8000, 1000 * 2 ** attempts++))
}
async function connect() {
  if (connecting || socket || blocked || !app.game.state.visible) return
  clearTimeout(retryTimer)
  connecting = true
  let task
  try {
    const { url, protocols } = await session()
    if (!app.game.state.visible) {
      connecting = false
      return
    }
    task = tt.connectSocket({
      url,
      protocols,
      timeout: 9000,
      fail: () => setTimeout(() => lost(task), 0),
    })
    if (!task) throw Error('SocketTask unavailable')
    socket = task
    task.onOpen(() => {
      if (socket === task) connecting = false
    })
    task.onMessage(({ data }) => {
      if (socket !== task) return
      let packet
      try {
        packet = JSON.parse(data)
      } catch {
        return
      }
      if (packet.type === 'init') attempts = 0
      app.game.receive(packet)
    })
    task.onError(() => lost(task))
    task.onClose(({ code }) => lost(task, code))
  } catch {
    lost(socket)
  }
}

tt.onTouchStart((event) => {
  const p = event.changedTouches?.[0] || event.touches?.[0]
  if (p) app.touch(p.screenX ?? p.clientX, p.screenY ?? p.clientY)
})
tt.onHide(app.hide)
tt.onShow((options) => {
  app.show(options?.query)
  connect()
})
tt.onShareAppMessage?.(() => app.game.shareInfo())
app.game.launch(tt.getLaunchOptionsSync?.()?.query)
connect()
