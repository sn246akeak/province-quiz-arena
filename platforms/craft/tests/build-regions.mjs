// From the pinned ip2region XDB in the web project's dev environment.
// node build-regions.mjs <path-to-ip2region/data> <path-to-game>
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [data,game]=process.argv.slice(2)
const {provinces}=await import(pathToFileURL(resolve(game,'src/arena/roster.js')))
const out=join(game,'src/arena/regions')
mkdirSync(out,{recursive:true})
for(const family of [4,6]){
  const db=readFileSync(join(data,'ip2region_v'+family+'.xdb'))
  const hash=family===4?'27ecba8c9a6d5e3b280aedbe7ee15c65372b179fbd0dad3845d8c608f2fcace1':'939f6b46bd2b8bec3cf7c5ceb8ba782266ae9b1f35b5ba7916700dec0b7506ed'
  assert.equal(createHash('sha256').update(db).digest('hex'),hash,'Expected ip2region 4.0.1 XDB revision f8b0792')
  const stride=family===4?14:38, width=(stride-6)/2
  const index=new Map(), entries=[], seen=new Set()
  let previousEnd=-1n, current=0
  const address=family===4?offset=>BigInt(db.readUInt32LE(offset)):offset=>BigInt('0x'+db.toString('hex',offset,offset+16))
  function add(start,code){
    if(current===code)return
    current=code
    // Pack one boundary plus a 1-based roster index. Zero means no identified province.
    if(family===4) entries.push(Number(start)*64+code)
    else entries.push(start.toString(16).padStart(32,'0').replace(/0+$/,'')+'-'+code)
  }
  for(let at=db.readUInt32LE(8),end=db.readUInt32LE(12);at<=end;at+=stride){
    const p=db.readUInt32LE(at+2*width+2), size=db.readUInt16LE(at+2*width)
    if(!index.has(p)){
      const [country,name,,,iso]=db.toString('utf8',p,p+size).split('|')
      const place=({HK:'香港',MO:'澳门',TW:'台湾'})[iso]||((iso==='CN'||country==='中国')?name:'')
      const id=provinces.findIndex(x=>place?.startsWith(x))+1
      index.set(p,id)
      if(id)seen.add(id)
    }
    const start=address(at)
    if(start>previousEnd+1n)add(previousEnd+1n,0)
    add(start,index.get(p))
    previousEnd=address(at+width)
  }
  if(previousEnd+1n < (1n<<BigInt(width*8)))add(previousEnd+1n,0)
  const json=JSON.stringify({provinces,entries})
  writeFileSync(join(out,'v'+family+'.json'),json)
  console.log({family,bytes:Buffer.byteLength(json),regions:seen.size,boundaries:entries.length,missing:provinces.filter((_,i)=>!seen.has(i+1))})
}
const license=join(game,'public/licenses')
copyFileSync(join(data,'LICENSE.ip2region.md'),join(license,'ip2region.txt'))
writeFileSync(join(license,'regions.txt'),'ip2region | https://github.com/lionsoul2014/ip2region/tree/f8b0792b0cd729f5b2593f690aeed225e49c1967/data\nDerived from the public XDB snapshots in ip2region 4.0.1 under the MIT option. Only subdivision boundaries retained, merged and packed. No city or ISP data. See ip2region.txt.\n')
