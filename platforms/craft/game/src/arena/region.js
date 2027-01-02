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
// The domestic route normally reaches the address service in under a second.
// Only use the secondary route after an error or timeout, never in parallel.
// Even if the text service includes a location, only use its address and the
// local lookup table. A foreign or unmapped address has no ranked province.
async function addressFrom(provider,request,options) {
  const controller=new AbortController()
  const abort=()=>controller.abort()
  if(options.signal.aborted)return null
  options.signal.addEventListener('abort',abort,{once:true})
  const timeout=setTimeout(abort,provider==='ipip'?2300:2000)
  const primary=provider==='ipip'
  const url=primary?'https://myip.ipip.net/':'https://api64.ipify.org?format=json'
  try{
    const response=await request(url,{...options,cache:'no-store',signal:controller.signal})
    if(!response.ok || controller.signal.aborted)return null
    if(!primary)return parseAddress((await response.json())?.ip)
    const body=(await response.text()).trim()
    if(body.length>512)return null
    const field=body.match(/^(?:当前\s*)?IP\s*[:：]\s*([0-9a-f:.]+)(?:\s|$)/i)
    return parseAddress(field?field[1]:body)
  }catch{return null}
  finally{clearTimeout(timeout);options.signal.removeEventListener('abort',abort)}
}
export async function locateProvince(signal,request=fetch){
  const controller=new AbortController()
  const stop=()=>controller.abort()
  if(signal?.aborted)return null
  signal?.addEventListener('abort',stop,{once:true})
  const timer=setTimeout(stop,5200)
  const options={credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal}
  try{
    const address=await addressFrom('ipip',request,options) || await addressFrom('ipify',request,options)
    if(!address || controller.signal.aborted)return null
    const table=await request(tables[address.family],options)
    if(!table.ok)return null
    const home=findProvince(address,await table.json())
    return controller.signal.aborted?null:home
  }catch{return null}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',stop)}
}
