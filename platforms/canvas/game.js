import { fighters, provinces } from '../../public/roster.js'
import { sharedCode } from '../../public/client.js'
import { victory } from '../../public/finishers.js'

// Platform-independent screen transitions. The authoritative game state only changes on a server event.
export function createGame(platform) {
  const s = {
    screen: 'loading',
    mode: '综合',
    online: 0,
    connected: false,
    page: 0,
    code: '',
    toast: '',
    until: 0,
    visible: true,
    me: null,
    board: [],
    game: null,
    room: null,
  }
  let requested, pending, pickerReturn, seenInvite
  const draw = () => platform.invalidate()
  function go(screen) {
    if (s.screen !== screen) {
      s.toast = ''
      s.until = 0
    }
    s.screen = screen
    s.page = 0
    draw()
  }
  function tell(text) {
    s.toast = text
    s.until = Date.now() + 2500
    draw()
  }
  function send(type, data = {}) {
    if (!s.connected) return tell('连接中断，正在重连')
    return platform.send({ type, mode: s.mode, ...data })
  }
  function checkInvite() {
    if (!requested || !s.connected || !s.me || pending || s.room || s.screen === 'game') return
    pending = requested
    send('preview', { code: pending })
  }
  function launch(query) {
    const code = String(query?.room || '')
    if (!/^[1-9]\d{5}$/.test(code) || code === seenInvite) return
    if (s.room || ['game', 'waiting', 'leave'].includes(s.screen)) return
    requested = seenInvite = code
    checkInvite()
  }
  function visible(value) {
    s.visible = value
    if (s.connected) send('presence', { visible: value })
    draw()
  }
  function disconnected(replaced) {
    s.connected = false
    pending = null
    if (replaced) go('replaced')
    else draw()
  }
  function receive(m) {
    switch (m.type) {
      case 'init':
        s.counts = m.counts
        s.connected = true
        if (!['finale', 'end', 'review'].includes(s.screen)) {
          s.me = s.game = s.room = null
          go('loading')
        }
        if (!s.visible) send('presence', { visible: false })
        break
      case 'online':
        s.online = m.online
        break
      case 'lobby':
        s.me = m.me
        s.board = m.board
        if (s.screen === 'loading' && !m.busy) go('home')
        if (!m.busy) checkInvite()
        break
      case 'board':
        s.board = m.board
        break
      case 'waiting':
        s.started = Date.now()
        go('waiting')
        break
      case 'cancelled':
        if (s.screen === 'waiting') go('home')
        tell('已暂停匹配，请重新匹配')
        break
      case 'room':
        requested = pending = s.invite = null
        s.room = { ...m, expires: Date.now() + m.remaining }
        go('room')
        break
      case 'invite':
        if (pending !== m.code) return
        pending = null
        s.invite = m
        go('invite')
        break
      case 'game': {
        requested = pending = s.invite = s.room = null
        const now = Date.now()
        const age = m.phase === 'reveal' ? Math.max(0, m.revealDuration - m.remaining) : 0
        const same = s.game?.round === m.round && s.game.phase === m.phase
        const until = now + m.remaining
        s.game = {
          ...m,
          impactAt: now - age,
          until: same ? Math.min(s.game.until, until) : until,
          pending: same && s.game.pending,
        }
        s.mode = m.mode
        if (s.screen !== 'leave' || (m.phase === 'reveal' && (m.hp.includes(0) || m.round + 1 === m.rounds)))
          go('game')
        break
      }
      case 'end':
        s.game = null
        s.receipt = m.receipt
        s.reviewPage = null
        s.finale = victory(m.receipt)
        s.finaleAt = Date.now()
        go(s.finale ? 'finale' : 'end')
        break
      case 'error':
        if (pending || s.invite || s.room) {
          requested = pending = s.invite = s.room = null
          go('home')
        }
        tell(m.message)
        break
    }
    draw()
  }

  function shareInfo() {
    const r = s.room
    const title = r
      ? s.me.province + fighters[s.me.province].name + '发来挑战！房间码 ' + r.code
      : '省际擂台 · 五题决胜'
    return { title, query: r ? 'room=' + r.code : '' }
  }
  function input(text) {
    if (s.screen !== 'friends') return
    const code = sharedCode(text)
    if (!code) return tell('请粘贴房间码或邀请链接')
    s.code = code
    draw()
  }
  function act(action) {
    if (action === 'skip' && s.screen === 'finale') {
      if (s.reviewPage == null) return go('end')
      go('review')
      s.page = s.reviewPage
      s.reviewPage = null
      return
    }
    if (action === 'replay' && ['end', 'review'].includes(s.screen)) {
      const review = s.screen === 'review'
      s.finale = victory(review ? s.detail : s.receipt)
      if (!s.finale) return
      s.reviewPage = review ? s.page : null
      s.finaleAt = Date.now()
      return go('finale')
    }
    if (action === 'reconnect') return platform.reconnect()
    if (!s.connected || !s.me) return
    const [key, value] = action.split(':')
    switch (key) {
      case 'home':
        if (s.room || s.screen === 'waiting') send('cancel')
        requested = pending = s.invite = s.room = null
        return go('home')
      case 'pick':
        if (s.screen !== 'game' || s.game.phase !== 'ask' || s.game.pick != null || s.game.pending) return
        s.game.pending = true
        s.game.provisional = Number(value)
        send('answer', { n: Number(value), round: s.game.round })
        break
      case 'area':
        pickerReturn = s.screen
        go('area')
        s.page = Math.floor(provinces.indexOf(s.me.province) / 12)
        break
      case 'back':
        return go(pickerReturn)
      case 'choose':
        if (provinces.includes(value)) {
          s.me.province = value
          send('province', { province: value })
          go(pickerReturn)
        }
        break
      case 'next':
        s.page++
        break
      case 'prev':
        s.page--
        break
      case 'topic':
        s.mode = value
        break
      case 'friends':
        s.code = ''
        return go('friends')
      case 'digit':
        if (s.code.length < 6) s.code += value
        break
      case 'delete':
        s.code = s.code.slice(0, -1)
        break
      case 'paste':
        return platform.paste(input, () => tell('无法读取剪贴板，请手动输入'))
      case 'create':
        return send('create')
      case 'join':
        if (!sharedCode(s.code)) return tell('请填入 6 位房间码')
        return send('join', { code: s.code })
      case 'accept':
        return send('join', { code: s.invite.code })
      case 'share':
        return platform.share(shareInfo(), () => tell('可以复制房间码邀请对手'))
      case 'copy':
        return platform.copy(
          value === 'link' ? platform.shareUrl + '?room=' + s.room.code : s.room.code,
          () => tell(value === 'link' ? '已复制网页邀请链接' : '已复制房间码'),
          () => tell('请手动记下房间码'),
        )
      case 'queue':
        if (s.me.region.source === 'unknown') return tell('未识别地区，请选好友对战或练习')
        return send('queue')
      case 'bot':
        if (s.screen === 'waiting') send('cancel')
        return send('bot')
      case 'leave':
        if (s.game.phase === 'reveal' && (s.game.hp.includes(0) || s.game.round + 1 === s.game.rounds)) return
        return go('leave')
      case 'confirm':
        return send('leave')
      case 'review':
        s.from = s.screen
        s.previousPage = s.page
        s.detail = value === 'end' ? s.receipt : s.me.history[Number(value)]
        s.finale = victory(s.detail)
        return go('review')
      case 'return':
        go(s.from)
        s.page = s.previousPage
        break
      case 'game':
      case 'board':
      case 'stats':
      case 'help':
        return go(key)
    }
    draw()
  }
  return { state: s, act, receive, disconnected, launch, visible, shareInfo, tell }
}
