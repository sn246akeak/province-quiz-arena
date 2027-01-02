import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [data,game]=process.argv.slice(2)
const {findProvince,parseAddress,locateProvince}=await import(pathToFileURL(resolve(game,'src/arena/region.js')))
let seed=17
function random(){seed=Math.imul(1664525,seed)+1013904223>>>0;return seed}
for(const family of [4,6]){
  const db=readFileSync(resolve(data,'ip2region_v'+family+'.xdb'))
  const table=JSON.parse(readFileSync(resolve(game,'src/arena/regions/v'+family+'.json')))
  const stride=family===4?14:38, width=(stride-6)/2
  const provinces=new Set(),isoMap={HK:'香港',MO:'澳门',TW:'台湾'}
  const read=family===4?o=>db.readUInt32LE(o):o=>db.subarray(o,o+16).toString('hex')
  const toIP=family===4?x=>[x>>>24,x>>>16&255,x>>>8&255,x&255].join('.'):x=>x.match(/..../g).join(':')
  let seen=0,example
  for(let at=db.readUInt32LE(8),end=db.readUInt32LE(12);at<=end;at+=stride){
    const p=db.readUInt32LE(at+2*width+2),size=db.readUInt16LE(at+2*width)
    const [country,name,,,iso]=db.toString('utf8',p,p+size).split('|')
    const expected=isoMap[iso]??(country==='中国'||iso==='CN'?table.provinces.find(x=>name?.startsWith(x)):null)??null
    if(expected)provinces.add(expected)
    if(expected==='河南'&&!example)example=toIP(read(at))
    if(!expected && random()%50)continue
    for(const key of [read(at),read(at+width)]){
      const parsed=parseAddress(toIP(key))
      assert.equal(findProvince(parsed,table),expected)
      seen++
    }
  }
  assert.equal(provinces.size,34)
  const trace=[]
  const check=await locateProvince(undefined,async (url,opts)=>{
    trace.push(String(url))
    assert.equal(opts.credentials,'omit')
    assert.equal(opts.referrerPolicy,'no-referrer')
    return {ok:true,json:async()=>trace.length===1?{ip:example}:table}
  })
  assert.equal(check,'河南');assert.equal(trace.length,2);assert(!trace.join().includes(example))
  console.log({family,verifiedEnds:seen,provinces:provinces.size,simulatedRoute:check})
}
for(const raw of ['','1.2.3','01.1.1.1','0.0.0.256','::0::','foo','2001:db8:::1','::1:2:3:4:5:6:7:8','fe80::1%eth0'])assert.equal(parseAddress(raw),null)
assert.deepEqual(parseAddress('::ffff:192.0.2.1'),parseAddress('192.0.2.1'))
assert.deepEqual(parseAddress('2001:db8::1'),parseAddress('2001:DB8:0:0:0:0:0:1'))
assert.equal(await locateProvince(null,async()=>{throw Error('offline')}),null)
console.log('PASS invalid, mapped, compact and unavailable addresses')
