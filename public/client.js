// Shared between packaged H5 and Douyin. Only the platform adapter touches storage and the network.
export function sharedCode(text) {
  return String(text || '')
    .trim()
    .match(/(?:^|[?&#]room=|房间码[\s：:]*)([1-9]\d{5})(?!\d)/u)?.[1]
}

export function feedback(g) {
  if (g.instant) {
    if (g.first === null) return '双方未抢答，血量不变'
    if (g.counter)
      return g.first === 0
        ? '你抢答错误，对手反击！我方 −' + g.damage + ' 血'
        : '对手抢答错误，你反击！对手 −' + g.damage + ' 血'
    return g.first === 0 ? '你抢答正确！对手 −' + g.damage + ' 血' : '对手抢答正确！我方 −' + g.damage + ' 血'
  }
  if (g.attacker === 0) return '你先答对，对手 −' + g.damage + ' 血'
  if (g.attacker === 1)
    return (
      (g.pick === null ? '你超时' : g.pick === g.key ? '对手更快' : '你答错了') +
      '，我方 −' +
      g.damage +
      ' 血'
    )
  return g.tied ? '同时答对，血量不变' : '都没答对，血量不变'
}

export function reviewLabel(q) {
  if (q.first === null) return '无人抢答'
  if (q.counter) return q.first === 0 ? '被反击' : '反击'
  return q.attacker === 0 ? '命中' : q.attacker === 1 ? '受击' : '未命中'
}

export function unanswered(q) {
  return q.first === null ? '超时' : q.first != null ? '未抢到' : '未作答'
}

export const socketOrigin = (server) => server.replace(/^http/, 'ws')

export function clientSession({ server, read, write, post }) {
  const key = 'arena.guest.v1:' + server
  const valid = (v) => typeof v === 'string' && /^[a-f0-9]{48}$/.test(v)
  let id
  try {
    id = read(key)
  } catch {
    /* Sandbox storage can be unavailable. */
  }
  return async function open() {
    const headers = valid(id) ? { Authorization: 'Bearer ' + id } : {}
    const data = await post(server + '/client-session', headers)
    if (!valid(data?.id) || !valid(data?.ticket)) throw Error('无法取得游戏会话')
    if (data.id !== id) {
      id = data.id
      try {
        write(key, id)
      } catch {
        /* The current session can still reconnect. */
      }
    }
    return { url: socketOrigin(server) + '/client', protocols: ['arena.v1', 'ticket.' + data.ticket] }
  }
}
