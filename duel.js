import { rules } from './public/roster.js'

// For a human duel the first accepted choice closes the round immediately.
// Only that player answered, even when a mistake awards the attack to the other side.
export function resolveBuzz(key, choices, before) {
  const first = choices.findIndex((n) => n !== null)
  const counter = first >= 0 && choices[first] !== key
  const attacker = first < 0 ? null : counter ? 1 - first : first
  const hp = before.map((life, i) => (attacker === 1 - i ? Math.max(0, life - rules.hit) : life))
  return {
    first: first < 0 ? null : first,
    counter,
    attacker,
    hp,
    tied: false,
    damage: attacker === null ? 0 : before[1 - attacker] - hp[1 - attacker],
  }
}

// Practice gives the learner the full question even when the bot has already answered.
export function resolveHit(key, choices, elapsed, before) {
  const times = choices.map((choice, i) => (choice === key && elapsed[i] != null ? elapsed[i] : Infinity))
  const attacker = times[0] === times[1] ? null : times[0] < times[1] ? 0 : 1
  const hp = before.map((life, i) => (attacker === 1 - i ? Math.max(0, life - rules.hit) : life))
  return {
    attacker,
    hp,
    damage: attacker === null ? 0 : before[1 - attacker] - hp[1 - attacker],
    tied: attacker === null && times[0] !== Infinity,
  }
}

export function relativeHit(hit, i) {
  const order = (a) => [a[i], a[1 - i]]
  return {
    ...(hit.first !== undefined
      ? {
          first: hit.first === null ? null : hit.first === i ? 0 : 1,
          counter: hit.counter,
        }
      : {}),
    attacker: hit.attacker === null ? null : hit.attacker === i ? 0 : 1,
    hp: order(hit.hp),
    elapsed: order(hit.elapsed),
    damage: hit.damage,
    tied: hit.tied,
  }
}

// This class has no transport or database dependency. Run one instance per room on
// the authoritative host. Only send snapshot(side) and receipt(side) to players.
export class Duel {
  constructor({
    areas,
    kind,
    mode,
    questions,
    onQuestion,
    onUpdate,
    onEnd,
    duration = rules.seconds * 1000,
    pause,
    clock = () => performance.now(),
  }) {
    if (questions.length !== rules.rounds || areas.length !== 2) throw Error('Invalid duel setup')
    this.areas = areas
    this.kind = kind
    this.mode = mode
    this.questions = questions
    this.duration = duration
    this.pause = pause ?? ((cat) => (cat === '家乡梗' ? 2600 : 1550))
    this.clock = clock
    this.onQuestion = onQuestion
    this.onUpdate = onUpdate
    this.onEnd = onEnd
    this.phase = 'ready'
    this.round = 0
    this.hp = [rules.hp, rules.hp]
    this.review = []
  }

  start() {
    if (this.phase === 'ready') this.ask()
  }

  ask() {
    const item = this.questions[this.round]
    this.phase = 'ask'
    this.choices = [null, null]
    this.elapsed = [null, null]
    this.onQuestion?.(item, this)
    this.opened = this.clock()
    this.deadline = this.opened + this.duration
    this.timer = setTimeout(() => this.reveal(), this.duration)
    this.onUpdate(this)
  }

  select(side, round, n) {
    const now = this.clock()
    if (
      this.phase !== 'ask' ||
      round !== this.round ||
      this.choices[side] !== null ||
      (side !== 0 && side !== 1) ||
      now >= this.deadline ||
      !Number.isInteger(n) ||
      n < 0 ||
      n > 3
    )
      return false
    this.choices[side] = n
    this.elapsed[side] = Math.max(0, +(now - this.opened).toFixed(3))
    if (this.kind !== '陪练' || this.choices.every((x) => x !== null)) this.reveal()
    else this.onUpdate(this)
    return true
  }

  reveal() {
    if (this.phase !== 'ask') return
    clearTimeout(this.timer)
    this.phase = 'reveal'
    const { q, o, note, key, cat } = this.questions[this.round]
    const hit =
      this.kind === '陪练'
        ? resolveHit(key, this.choices, this.elapsed, this.hp)
        : resolveBuzz(key, this.choices, this.hp)
    this.review.push({ q, o, note, key, cat, choices: this.choices, elapsed: this.elapsed, ...hit })
    this.hp = hit.hp
    this.revealDuration = this.pause(cat)
    this.deadline = this.clock() + this.revealDuration
    this.timer = setTimeout(() => {
      if (this.terminal()) this.finish()
      else {
        this.round++
        this.ask()
      }
    }, this.revealDuration)
    this.onUpdate(this)
  }

  terminal() {
    return this.phase === 'reveal' && (this.hp.includes(0) || this.round + 1 === rules.rounds)
  }

  finish(quit = -1) {
    if (this.phase === 'end') return
    if (this.terminal()) quit = -1
    clearTimeout(this.timer)
    this.phase = 'end'
    this.quit = quit
    this.result = quit < 0 ? Math.sign(this.hp[0] - this.hp[1]) : quit === 0 ? -1 : 1
    this.onEnd(this)
  }

  snapshot(i) {
    const order = (pair) => [pair[i], pair[1 - i]]
    const { kind, mode, areas, hp, round, phase, deadline, questions, choices, review, duration } = this
    const item = questions[round]
    return {
      kind,
      mode,
      home: areas[i],
      away: areas[1 - i],
      hp: order(hp),
      instant: kind !== '陪练',
      rounds: rules.rounds,
      round,
      phase,
      remaining: Math.max(0, Math.ceil(deadline - this.clock())),
      duration,
      q: item.q,
      o: item.o,
      cat: item.cat,
      pick: choices[i],
      ready: choices[1 - i] !== null,
      ...(phase === 'reveal'
        ? {
            key: item.key,
            note: item.note,
            choices: order(choices),
            ...relativeHit(review[review.length - 1], i),
            revealDuration: this.revealDuration,
          }
        : {}),
    }
  }

  receipt(i) {
    const { kind, mode, areas, hp, review, quit, result } = this
    const rows = review.map(({ choices, ...r }) => ({
      ...r,
      ...relativeHit(r, i),
      mine: choices[i],
      theirs: choices[1 - i],
    }))
    return {
      kind,
      mode,
      home: areas[i],
      away: areas[1 - i],
      ruleset: 'hp',
      score: hp[i],
      other: hp[1 - i],
      outcome: i === 0 ? result : -result,
      attempts: rows.filter((r) => r.mine !== null).length,
      right: rows.filter((r) => r.mine === r.key).length,
      total: rows.length,
      review: rows,
      forfeit: quit < 0 ? '' : i === quit ? '你已退出' : '对手已退出',
    }
  }
}
