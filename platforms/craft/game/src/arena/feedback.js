export function feedback(g) {
  if (g.first === null) return '双方未抢答，血量不变'
  if (g.counter)
    return g.first === 0
      ? '你抢答错误，对手反击！我方 −' + g.damage + ' 血'
      : '对手抢答错误，你反击！对手 −' + g.damage + ' 血'
  return g.first === 0 ? '你抢答正确！对手 −' + g.damage + ' 血' : '对手抢答正确！我方 −' + g.damage + ' 血'
}

export function unanswered(q) {
  return q.first === null ? '超时' : q.first != null ? '未抢到' : '未作答'
}
