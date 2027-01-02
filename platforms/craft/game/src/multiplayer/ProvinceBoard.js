import { provinces } from '../arena/roster.js'
import { createLeaderboard } from '../skill-modules/platform-services/leaderboard.mjs'

// A Craft score is tied to an account. A player's cumulative contribution
// travels with the province of their latest IP-based win. Never publish a
// player/account name here and never synthesize entries from local games.
export const BOARD_KEY='arena_province_wins_v2'
// One base per province, never per player. Only earned points go to Craft.
export const STARTING_POINTS=1500
const EMPTY=new Set(['BOARD_NOT_FOUND','ARCHIVED'])
const provinceOf=row=>provinces.includes(row?.player_name)?row.player_name:
  provinces.includes(row?.extra?.province)?row.extra.province:null
const scoreOf=row=>Number.isSafeInteger(row?.score) && row.score>=0?row.score:0

export function aggregate(result,limit=100){
  const teams=new Map(provinces.map(province=>[province,{province,points:STARTING_POINTS,players:0}]))
  const counted=new Set()
  let skipped=0
  for(const row of result.items){
    if(row?.player_id && counted.has(row.player_id))continue
    if(row?.player_id)counted.add(row.player_id)
    const team=teams.get(provinceOf(row))
    if(!team || !scoreOf(row)){skipped++;continue}
    team.points+=row.score
    team.players++
  }
  const rows=[...teams.values()].sort((a,b)=>b.points-a.points)
  let players=0
  rows.forEach((r,i)=>{
    r.rank=r.points===rows[i-1]?.points?rows[i-1].rank:i+1
    players+=r.players
  })
  const truncated=Number.isSafeInteger(result.total)?result.total>result.items.length:result.items.length>=limit
  return {rows,players,partial:truncated || skipped>0,
    mine:scoreOf(result.self),mineArea:provinceOf(result.self)}
}

export class ProvinceBoard {
  constructor(service,notify,manager=createLeaderboard({service})){
    this.service=service
    this.notify=notify
    this.api=manager
    this.api.configure('desc','ACCUMULATE',[0,100000000],BOARD_KEY,{type:'comprehensive'})
    this.version=0
    this.view={state:'idle'}
    this.receipts=new Set()
    this.pending=new Set()
    this.off=service.on('state-change',state=>{
      if(state==='active' && this.opened)void this.open()
    })
  }
  close(){
    this.opened=false
    this.version++
  }
  async open(){
    this.opened=true
    const version=++this.version
    const update=view=>{
      if(!this.disposed && this.opened && version===this.version){
        this.view=view
        this.notify()
      }
    }
    update({state:'loading'})
    try{
      await this.service.whenReady()
      if(!this.service.isReady())return update({state:'offline'})
      if(this.pending.size)await Promise.allSettled(this.pending)
      if(version!==this.version)return
      const query=limit=>this.api.query(undefined,{boardKey:BOARD_KEY,limit,includeSelf:true})
      let limit=100
      let result=await query(limit)
      if(version!==this.version)return
      if(result.result==='OK' && Array.isArray(result.items) && result.items.length===limit &&
          (result.total==null || result.total>limit)){
        // Some gateways cap the returned range. Be explicit about partial data.
        const expanded=Math.min(1000,result.total??1000)
        const more=await query(expanded).catch(()=>null)
        if(more?.result==='OK' && more.items?.length>=result.items.length){
          if(more.items.length>result.items.length)limit=expanded
          result={...more,total:more.total??result.total}
        }
      }
      if(EMPTY.has(result.result))result={result:'OK',items:[]}
      if(result.result==='PLATFORM_UNAVAILABLE' && !this.service.isReady())return update({state:'offline'})
      if(result.result!=='OK'||!Array.isArray(result.items))return update({state:'error'})
      update({state:'ready',...aggregate(result,limit)})
    }catch{update({state:this.service.isReady()?'error':'offline'})}
  }
  // ACCUMULATE isn't idempotent. A repeated result/replay or a lost HTTP
  // response must never cause another write for this match.
  credit(receipt,id,ipProvince) {
    if(!id || this.disposed || this.receipts.has(id) || receipt.kind!=='匹配' ||
       receipt.outcome!==1 || receipt.forfeit || receipt.points!==10 ||
       !receipt.ranked || !provinces.includes(ipProvince) || receipt.home!==ipProvince ||
       !provinces.includes(receipt.away) || receipt.away===ipProvince)return
    this.receipts.add(id)
    receipt.credit='sending'
    const task=this.send(receipt)
    this.pending.add(task)
    task.finally(()=>this.pending.delete(task))
  }
  async send(receipt){
    try{
      await this.service.whenReady()
      if(this.disposed || !this.service.isReady())throw Error()
      const result=await this.api.report(receipt.points,receipt.home,undefined,
        {boardKey:BOARD_KEY,extra:{province:receipt.home}})
      receipt.credit=result.result==='OK'?'confirmed':'unconfirmed'
    }catch{receipt.credit='unconfirmed'}
    if(!this.disposed)this.notify()
  }
  dispose(){
    this.close()
    this.off()
    this.disposed=true
  }
}
