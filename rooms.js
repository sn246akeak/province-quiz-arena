import { randomInt } from 'node:crypto'

const ttl = 10 * 60 * 1000
const validCode = (code) => typeof code === 'string' && /^\d{6}$/.test(code)
const present = (p) => p?.sock?.readyState === 1 && p.visible !== false
const notFound = '房间不存在、已过期或已开赛'

// A reservation belongs to player identities, not sockets. Sharing on mobile can suspend the page.
export function createRoomService({ send, fail, start, drop, lobby }) {
  const rooms = new Map()
  const find = (code) => {
    const r = validCode(code) && rooms.get(code)
    return r && r.until > Date.now() ? r : null
  }
  function clear(r) {
    clearTimeout(r.timer)
    rooms.delete(r.code)
    r.host.room = null
    if (r.guest) r.guest.room = null
  }
  function expire(r) {
    clear(r)
    for (const p of [r.host, r.guest]) {
      if (!p) continue
      fail(p, '房间已过期，请重新创建')
      drop(p)
    }
  }
  function sync(r) {
    if (r.until <= Date.now()) return expire(r)
    const { host, guest, code, mode } = r
    if (present(host) && present(guest)) {
      clear(r)
      start(host, guest, '好友', mode)
      return
    }
    for (const p of [host, guest]) {
      if (!p) continue
      const other = p === host ? guest : host
      send(p, 'room', {
        code,
        mode,
        remaining: r.until - Date.now(),
        host: p === host,
        opponent: other?.province ?? null,
        connected: present(other),
      })
    }
  }
  return {
    sync,
    create(host, mode) {
      if (rooms.size >= 10000) return fail(host, '房间已满，请稍后重试')
      let code
      do code = String(randomInt(100000, 1000000))
      while (rooms.has(code))
      const r = { code, host, guest: null, mode, until: Date.now() + ttl }
      r.timer = setTimeout(() => expire(r), ttl)
      host.room = r
      rooms.set(code, r)
      sync(r)
    },
    preview(p, code) {
      const r = find(code)
      if (!r || r.guest || r.host === p) return fail(p, notFound)
      send(p, 'invite', {
        code,
        mode: r.mode,
        province: r.host.province,
        remaining: r.until - Date.now(),
        connected: present(r.host),
      })
    },
    join(p, code) {
      const r = find(code)
      if (!r || r.host === p || present(r.guest)) return fail(p, notFound)
      // A second person may never take an offline guest's reserved seat.
      if (r.guest) return fail(p, '这间房已有对手在等待重连')
      r.guest = p
      p.room = r
      sync(r)
    },
    leave(p) {
      const r = p.room
      if (!r) return
      if (r.host === p) {
        clear(r)
        if (r.guest) {
          fail(r.guest, '房主已取消约战')
          if (r.guest.sock) lobby(r.guest)
          drop(r.guest)
        }
      } else {
        r.guest = null
        p.room = null
        sync(r)
      }
    },
  }
}
