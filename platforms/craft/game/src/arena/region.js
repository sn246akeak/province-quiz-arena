// Network exit address only. The lookup is local, a result contains one province
// or null. Never pass an IP, a player identifier or an auth header to another API.
function ipv4(text) {
  const parts=text.split('.')
  if(parts.length!==4 || !parts.every(p=>/^(?:0|[1-9]\d{0,2})$/.test(p) && Number(p)<=255))return null
  return parts.reduce((a,b)=>256*a+Number(b),0)
}
export function parseAddress(value) {
  if(typeof value!=='string' || value.length>48)return null
  let address=value.trim().toLowerCase()
  if(!address.includes(':')){
    const v=ipv4(address)
    return v==null?null:{family:4,key:v}
  }
  if(address.includes('.')){
    const i=address.lastIndexOf(':')+1, v=ipv4(address.slice(i))
    if(v==null)return null
    address=address.slice(0,i)+(v>>>16).toString(16)+':'+(v&65535).toString(16)
  }
  const halves=address.split('::')
  if(halves.length>2)return null
  const left=halves[0]?halves[0].split(':'):[]
  const right=halves[1]?halves[1].split(':'):[]
  const empty=8-left.length-right.length
  if((halves.length===1?empty!==0:empty<1) || [...left,...right].some(w=>!/^[0-9a-f]{1,4}$/.test(w)))return null
  const key=[...left,...Array(empty).fill('0'),...right].map(x=>x.padStart(4,'0')).join('')
  if(key.startsWith('00000000000000000000ffff'))return {family:4,key:parseInt(key.slice(-8),16)}
  return {family:6,key}
}

export function findProvince({family,key},{entries,provinces}) {
  let from=0, to=entries.length
  while(from<to) {
    const mid=(from+to)>>>1
    const boundary=family===4?Math.floor(entries[mid]/64):entries[mid].split('-')[0].padEnd(32,'0')
    if(boundary<=key) from=mid+1
    else to=mid
  }
  if(from===0)return null
  const record=entries[from-1]
  const index=family===4?record%64:Number(record.split('-')[1])
  return provinces[index-1]||null
}

const tables={
  4:new URL('./regions/v4.json',import.meta.url),
  6:new URL('./regions/v6.json',import.meta.url),
}
export async function locateProvince(signal,request=fetch){
  const controller=new AbortController()
  const stop=()=>controller.abort()
  if(signal?.aborted)return null
  signal?.addEventListener('abort',stop,{once:true})
  const timer=setTimeout(stop,4200)
  const options={credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal}
  try{
    const response=await request('https://api64.ipify.org?format=json',{...options,cache:'no-store'})
    if(!response.ok)return null
    const address=parseAddress((await response.json()).ip)
    if(!address)return null
    const table=await request(tables[address.family],options)
    if(!table.ok)return null
    return findProvince(address,await table.json())
  }catch{return null}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',stop)}
}
