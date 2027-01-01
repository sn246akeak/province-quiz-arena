import { Duel } from '../../duel.js'
import { rules, provinces } from '../../public/roster.js'

// Instantiate in the authority for a two-player game. The room transport assigns
// the side from the authenticated participant and only sends each player their own view.
export function openDuel({ areas, mode, kind = '好友', questions, send, settle, clock = Date.now }) {
  if (!areas.every((p) => provinces.includes(p))) throw Error('Unknown region')
  if (kind === '排位' && areas[0] === areas[1]) throw Error('Ranked teams must be distinct')
  const sides = [0, 1]
  const duel = new Duel({
    areas,
    mode,
    kind,
    questions,
    clock,
    onUpdate(m) {
      for (const side of sides) send(side, { type: 'game', ...m.snapshot(side) })
    },
    onEnd(m) {
      settle(sides.map((side) => m.receipt(side)))
    },
  })
  duel.start()
  return {
    answer(side, round, n) {
      return duel.select(side, round, n)
    },
    leave(side) {
      if ((side === 0 || side === 1) && !duel.terminal()) duel.finish(side)
    },
    resume(side) {
      if ((side === 0 || side === 1) && duel.phase !== 'end')
        send(side, { type: 'game', ...duel.snapshot(side) })
    },
  }
}

// Authoritative question preparation for a room. Never send the source bank or
// the full prepared questions to a participant. Shuffle each question once.
export function prepare(rows, random = Math.random) {
  if (rows.length !== rules.rounds) throw Error('Choose five questions')
  return rows.map(({ q, o, note, cat }) => {
    const options = o.slice()
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[options[i], options[j]] = [options[j], options[i]]
    }
    return { q, o: options, note, cat, key: options.indexOf(o[0]) }
  })
}
