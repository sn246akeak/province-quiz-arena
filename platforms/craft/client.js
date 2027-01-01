import { mountCanvas } from '../canvas/runtime.js'

// These are project interfaces, not a platform SDK. Bind transport to the project
// channel provided by CraftBuddy. There is deliberately no network URL here.
export function attachArena(host) {
  const app = mountCanvas({
    ...host,
    shareUrl: '',
    copy: host.copy || ((value, ok, fail) => fail()),
    paste: host.paste || ((done, fail) => fail()),
    share: host.share || ((info, fail) => fail()),
    reconnect: host.reconnect || (() => {}),
  })
  return {
    enter: (query) => app.game.launch(query),
    message: (packet) => app.game.receive(packet),
    disconnect: () => app.game.disconnected(false),
    invite: () => app.game.shareInfo(),
    touch: app.touch,
    hide: app.hide,
    show: app.show,
    resize: app.resize,
  }
}
