import fs from 'node:fs'
import * as OpenCC from 'opencc-js'
import { groups } from './facts.js'
import hometown from './hometown.js'
const read = (path) => JSON.parse(fs.readFileSync(path, 'utf8'))
const cn = OpenCC.Converter({ from: 't', to: 'cn' })
let seed = 8765
const roll = (n) => Math.floor(((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * n)
const bank = new Map()
function add(cat, q, a, pool, note = '', tier = 0) {
  // Narrow ambiguous historical prompts to the specific person's role.
  const specific = {
    '成语“四面楚歌”的典故与谁有关？': '“四面楚歌”中被困垓下的楚军统帅是谁？',
    '成语“负荆请罪”的典故与谁有关？': '“负荆请罪”中背负荆条登门道歉的是谁？',
    '成语“三顾茅庐”的典故与谁有关？': '“三顾茅庐”中三次前去拜访贤才的是谁？',
    '《汉书》的作者是谁？': '《汉书》的主要编撰者是谁？',
    '“帽子戏法中的点球破门”是哪个项目中的常用术语？': '世界杯上，哪项运动的罚点球位置距离球门线约 11 米？',
    '成语“刮目相看”的典故与谁有关？': '《孙权劝学》中，谁在勤学后令鲁肃刮目相看？',
  }
  q = (specific[q] || q).replace(/(?<=[一-龥]) (?=[一-龥])/g, '')
  if (bank.has(q)) return
  const opts = new Set([a])
  for (let i = 0; i < 150 && opts.size < 4; i++) opts.add(pool[roll(pool.length)])
  if (opts.size !== 4 || [...opts].some((x) => !x)) throw Error(q)
  bank.set(q, { cat, q, o: [...opts], note, tier })
}
groups.forEach(([cat, t, s]) => {
  const pairs = s.split(' ').map((r) => r.split(':'))
  pairs.forEach(([k, v], i) =>
    add(
      cat,
      t.replace('@', k),
      v,
      pairs.map((r) => r[1]),
      '',
      t.includes('元素') && i > 35 ? 2 : 0,
    ),
  )
})
const areas = read('node_modules/china-area-data/data.json')
const provinces = Object.values(areas[86])
const small = []
for (const [pid, province] of Object.entries(areas[86])) {
  if (+pid >= 710000) continue
  for (const [cid, city] of Object.entries(areas[pid] || {})) {
    if (/市$|自治州$|盟$|地区$/.test(city) && city.length <= 8)
      add('地理', city + ' 位于哪个省级行政区？', province, provinces, '', 1)
    for (const name of Object.values(areas[cid] || {})) {
      if (/县$|市$|旗$/.test(name) && name.length <= 6 && !name.includes('自治') && name !== '县')
        small.push([name, province, city])
    }
  }
}
const counts = new Map()
for (const [k] of small) counts.set(k, (counts.get(k) || 0) + 1)
for (const [k, v, city] of small)
  if (counts.get(k) === 1)
    add(
      '地理',
      '按 2019 年区划，' + k + ' 属于哪个省级行政区？',
      v,
      provinces,
      city.endsWith('市') ? v + ' · ' + city : v,
      2,
    )
const freq = new Map(
  fs
    .readFileSync('source/dict.txt', 'utf8')
    .split('\n')
    .map((l) => l.split(' ')),
)
const words = read('source/idioms.json')
  .map((x) => x.word)
  .filter((w) => /^[一-龥]{4}$/.test(w))
const mask = (w, i) => w.slice(0, i) + '□' + w.slice(i + 1)
const collisions = new Map()
for (const w of words)
  for (let i = 0; i < 4; i++) {
    const key = mask(w, i)
    collisions.set(key, 1 + (collisions.get(key) || 0))
  }
const chars = [
  ...'天地人山水火雷风雨金木日月星花雪白红黄绿海川河石心目口耳手足明清和光华文武春夏秋冬东南西北来去进退生死上下左右前后高低大多少长短重轻看见走听飞动无有万百千十一二三四五六七八九龙虎马牛羊鸟鱼云喜怒真假新老古今难易安危国城方时空言语气神情意美善知行',
]
for (const w of words.sort((a, b) => (freq.get(b) || 0) - (freq.get(a) || 0))) {
  const f = +freq.get(w) || 0
  if (f < 5) continue
  let i = roll(4)
  for (let j = 0; j < 4; j++, i = (i + 1) % 4)
    if (collisions.get(mask(w, i)) === 1) {
      add('成语', '补全成语「' + mask(w, i) + '」', w[i], chars, w, f >= 50 ? 0 : f >= 15 ? 1 : 2)
      break
    }
}
const lines = read('source/poems.json')
  .flatMap((p) =>
    p.paragraphs.map((s) => [
      cn(s)
        .replace('床前看月光', '床前明月光')
        .replace('举头望山月', '举头望明月')
        .replace('浔阳小处', '浔阳地僻'),
      cn(p.author + '《' + p.title + '》'),
    ]),
  )
  .filter(([s]) => /^([一-龥]{5}，[一-龥]{5}|[一-龥]{7}，[一-龥]{7})[。？！]$/.test(s))
const used = new Map()
for (const [s] of lines) {
  let k = s.split('，')[0]
  used.set(k, (used.get(k) || 0) + 1)
}
const common =
  /床前|明月|春风|花落|故人|江南|白日|千里|长安|黄河|白云|青山|江水|寒山|红豆|相思|美酒|孤帆|不知|天涯|夕阳|清泉|烟花|天生|人生|海上|国破|两岸|葡萄|举头|锄禾|山重|空山|黄鹤|春眠|独在|随风|独坐|离离|会当|谁知|长风|野火|大漠|欲穷|海内|欲把|君问/
for (const [s, note] of lines) {
  const [k, a] = s.slice(0, -1).split('，')
  if (used.get(k) === 1)
    add(
      '诗词',
      '“' + k + '”的下一句是？',
      a,
      lines.filter(([l]) => l.length === s.length).map(([l]) => l.slice(0, -1).split('，')[1]),
      note,
      common.test(s) ? 0 : 1,
    )
}
for (let i = 0; i < 4000; i++) {
  const x = roll(70) + 12,
    y = roll(18) + 2,
    z = roll(9) + 2
  const [q, a] = [
    [x + ' + ' + y + ' × ' + z + ' = ?', x + y * z],
    ['(' + x + ' − ' + y + ') × ' + z + ' = ?', (x - y) * z],
    [x + ' × ' + y + ' = ?', x * y],
    [x * y + ' ÷ ' + y + ' = ?', x],
    ['若 ' + z + 'x + ' + y + ' = ' + (x * z + y) + '，则 x 是多少？', x],
    ['长方形长 ' + x + '，宽 ' + y + '，周长是多少？', 2 * (x + y)],
    ['等差数列 ' + [0, 1, 2, 3].map((j) => x + j * y).join('、') + ' 的下一项是？', x + 4 * y],
    ['买 ' + z + ' 本同价的书共花 ' + z * y + ' 元，买 ' + (z + 2) + ' 本需几元？', (z + 2) * y],
    ['三角形两个内角分别为 ' + x + '° 和 ' + (y + z * 5) + '°，第三个角是多少度？', 180 - x - y - z * 5],
    [x * z + ' 的 ' + y * 5 + '% 是多少？', (x * z * y) / 20],
  ][i % 10]
  if (Number.isInteger(a) && a > 0)
    add(
      '数学',
      q,
      String(a),
      [-20, -10, -5, -2, -1, 1, 2, 5, 10, 20]
        .map((n) => a + n)
        .filter((v) => v > 0)
        .map(String),
      '',
      a > 500 ? 1 : 0,
    )
}
// Keep authored distractors together. Add these after the seeded generators
// so new scenes cannot change the existing questions or their choices.
for (const [province, rows] of Object.entries(hometown)) {
  for (const row of rows) {
    const [q, answer, b, c, d, note, ...rest] = row.split('|')
    const o = [answer,b,c,d]
    if (!q || !note || rest.length || o.some(x=>!x) || new Set(o).size!==4 || bank.has(q))
      throw new Error('家乡梗题目有误：'+row)
    bank.set(q,{cat:'家乡梗',province,q,o,note,tier:0})
  }
}
const out = [...bank.values()]
fs.writeFileSync('data/questions.json', JSON.stringify(out))
console.log(
  out.length,
  Object.entries(Object.groupBy(out, (x) => x.cat)).map(([key, rows]) => [
    key,
    rows.length,
    ...[0, 1, 2].map((t) => rows.filter((r) => r.tier === t).length),
  ]),
)
