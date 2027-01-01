import raw from './data/questions.json' with { type: 'json' }
import { createHash } from 'node:crypto'
export const bank = raw.map((r) => ({
  ...r,
  id: createHash('sha256').update(r.q).digest('hex').slice(0, 16),
}))
const grouped = Object.groupBy(bank, (r) => r.cat)
export const counts = Object.fromEntries(
  ['综合', '家乡梗', '地理', '百科', '人文', '诗词', '成语', '数学'].map((c) => [c, grouped[c]?.length ?? bank.length]),
)
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
// Prefer unseen questions for both players, then the least recently seen.
// Draw across categories before allowing a second question from the same set.
function takeFresh(list, regions, result) {
  let candidates = list
  if(list[0].cat==='家乡梗'){
    const used=new Set(result.map(q=>q.province))
    const distinct=list.filter(q=>!used.has(q.province))
    const local=distinct.filter(q=>regions.includes(q.province))
    candidates=local.length ? local : distinct.length ? distinct : list
  }
  const selected=candidates[Math.floor(Math.random()*candidates.length)]
  return list.splice(list.indexOf(selected),1)[0]
}
export function draw(mode, history, regions = []) {
  const cats = mode === '综合' ? Object.keys(grouped) : [mode]
  const result = []
  const pools = cats.map((cat) => {
    const unseen = [[], [], []],
      old = []
    for (const item of grouped[cat]) {
      if (history.has(item.id)) old.push(item)
      else unseen[item.tier].push(item)
    }
    return { unseen, old, cat }
  })
  while (result.length < 5) {
    let fresh = pools.filter((p) => p.unseen.some((a) => a.length))
    if (!fresh.length) {
      for (const p of pools) p.old.sort((a, b) => history.get(a.id) - history.get(b.id))
      fresh = pools
        .filter((p) => p.old.length)
        .sort((a, b) => history.get(a.old[0].id) - history.get(b.old[0].id))
    } else {
      shuffle(fresh)
      // Reserve one random slot in a mixed game while fresh local jokes remain.
      const local=fresh.findIndex(p=>p.cat==='家乡梗')
      if (!result.length && local>=5) {
        const slot=Math.floor(Math.random()*5)
        ;[fresh[slot],fresh[local]]=[fresh[local],fresh[slot]]
      }
    }
    if (!fresh.length) throw Error('Insufficient questions')
    for (const p of fresh) {
      const list = p.unseen.find((a) => a.length)
      const item = list ? takeFresh(list,regions,result) : p.old.shift()
      const o = shuffle(item.o.slice())
      result.push({ ...item, o, key: o.indexOf(item.o[0]) })
      if (result.length === 5) break
    }
  }
  return result
}
