import { Room } from '@colyseus/core'
import { Schema, defineTypes } from '@colyseus/schema'
import { Duel } from './duel.mjs'
import { counts, draw } from './bank.mjs'
import { provinces } from './roster.mjs'

// Only the public state of this round is replicated. Identity, judge, future
// questions and the answer before reveal stay inside the Craft room process.
class ArenaState extends Schema {
  constructor() {
    super()
    this.snapshot = ''
  }
}
defineTypes(ArenaState, {snapshot:'string'})

export class QuizRoom extends Room {
  get quick(){return false}
  onCreate() {
    this.setState(new ArenaState())
    this.seats = []
    this.mode = '综合'
    this.expiry = Date.now() + 600000
    this.lifetime = this.clock.setTimeout(() => {
      if (!this.duel) this.closeLobby('约战已过期')
    }, 600000)
    this.onMessage('prepare', (c,m) => {
      const side=this.side(c)
      if (side < 0 || this.duel || this.closed || !provinces.includes(m?.province) ||
          !Object.hasOwn(counts, m.mode)) return
      const seat=this.seats[side]
      if (seat.prepared) return
      if (!side) this.mode=m.mode
      seat.province=m.province
      // The platform supplies the account, not the player's IP. Only accept
      // a province from the roster, never a score or a client match outcome.
      seat.located=this.quick && m.located===true
      seat.prepared=true
      if(this.quick && this.seats.length===1 && !this.wait){
        this.expiry=Date.now()+7500
        this.wait=this.clock.setTimeout(()=>{
          if(this.seats.length===1 && !this.duel)this.closeLobby('暂时没有其他玩家','robot')
        },7500)
      }
      this.sync()
    })
    // If two clients open quick rooms at once the newer host can yield.
    // Decide atomically here so a late second join cannot be abandoned.
    this.onMessage('yield',c=>{
      if(this.quick && !this.duel && !this.closed && this.seats.length===1 &&
         this.side(c)===0 && this.seats[0].prepared)this.closeLobby('合并匹配房间','merge')
    })
    this.onMessage('ready',(c) => {
      const i=this.side(c), s=this.seats[i]
      if (!s?.prepared || this.duel || this.closed || s.ready ||
          this.seats.length < 2 || !this.seats.every(p=>p.prepared && p.client)) return
      s.ready=true
      if (this.seats.every(p=>p.ready)) this.begin()
      else this.sync()
    })
    this.onMessage('pick',(c,m)=>{
      const i=this.side(c)
      if (i < 0 || !this.duel || this.closed || !Number.isInteger(m?.round)) return
      // A synchronous phase change seals the round before any other intent.
      this.duel.select(i,m.round,m.n)
    })
    this.onMessage('quit',c=>{
      const i=this.side(c)
      if(i>=0 && !this.closed) this.forfeit(i)
    })
    this.onMessage('resync',c=>{
      const s=this.seats[this.side(c)]
      if (!s || Date.now()-(s.lastResync||0)<500) return
      s.lastResync=Date.now()
      if (this.duel?.phase==='end') c.send('result',this.result(this.side(c)))
      else this.sync()
    })
    this.sync()
  }
  side(client) {
    return this.seats.findIndex(p=>p.client===client)
  }
  onJoin(client,_options,auth) {
    const id=auth?.player_id || auth?.uid
    if (id==null || id==='' || this.closed && !this.duel) return client.leave(4001)
    const identity=String(id)
    let seat=this.seats.find(s=>s.identity===identity)
    if (!seat) {
      if (this.duel || this.seats.length>=2) return client.leave(4002)
      seat={identity,prepared:false,province:null,ready:false}
      this.seats.push(seat)
      if(this.quick && this.seats.length===2){
        this.wait?.clear()
        this.expiry=Date.now()+24000
        this.wait=this.clock.setTimeout(()=>{
          if(!this.duel)this.closeLobby('对手未能就绪','robot')
        },24000)
      }
    }
    const old=seat.client
    seat.grace?.clear()
    seat.client=client
    if(old && old!==client) old.leave(4003)
    this.sync()
  }
  onLeave(client) {
    const side=this.side(client)
    if(side<0) return
    const seat=this.seats[side]
    seat.client=null
    if (this.closed) return
    this.sync()
    seat.grace=this.clock.setTimeout(()=>{
      if(!seat.client && !this.closed) this.forfeit(side)
    },15000)
  }
  forfeit(i) {
    if (!this.duel) return this.closeLobby('对方已离开房间',this.quick?'robot':'')
    if(!this.duel.terminal()) this.duel.finish(i)
  }
  closeLobby(why,next='') {
    if(this.closed || this.duel)return
    this.next=next
    this.wait?.clear()
    this.lifetime?.clear()
    this.closed=why
    this.sync()
    this.scheduleEnd()
  }
  result(side){
    const receipt=this.duel.receipt(side)
    return {...receipt,ranked:this.ranked,
      points:this.ranked && !receipt.forfeit && receipt.outcome===1?10:0}
  }
  begin() {
    this.lifetime.clear()
    this.wait?.clear()
    this.ranked=this.quick && this.seats.every(s=>s.located) &&
      this.seats[0].province!==this.seats[1].province
    const areas=this.seats.map(s=>s.province)
    this.duel=new Duel({
      areas,kind:this.quick?'匹配':'好友',mode:this.mode,questions:draw(this.mode,new Map(),areas),
      timers:this.clock,clock:Date.now,
      onUpdate:()=>this.sync(),
      onEnd:duel=>{
        this.closed='本局结束'
        this.seats.forEach((s,i)=>s.client?.send('result',this.result(i)))
        this.sync()
        this.scheduleEnd()
      },
    })
    this.duel.start()
  }
  sync() {
    const d=this.duel
    // Each side sees itself on the left. No secret is in either view.
    const views=d && d.phase!=='end' ? [d.snapshot(0),d.snapshot(1)] : null
    this.state.snapshot=JSON.stringify({
      quick:this.quick, next:this.next||'', ranked:!!this.ranked,
      mode:this.mode, now:Date.now(), deadline:d?.deadline ?? this.expiry,
      phase:this.closed?'closed':d?.phase || 'waiting', message:this.closed || '',
      seats:this.seats.map(p=>({session:p.client?.sessionId||'',province:p.province,ready:p.ready})),
      views,
    })
  }
  scheduleEnd() {
    this.clock.setTimeout(()=>globalThis.DSAgentPipe?.end('finished'), 5000)
  }
  onDispose() {
    this.lifetime?.clear()
    this.wait?.clear()
    this.duel?.stopTimer()
    this.seats?.forEach(s=>s.grace?.clear())
  }
}
export class QuickQuizRoom extends QuizRoom {
  get quick(){return true}
}
export const rooms={quiz:QuizRoom,quickQuiz:QuickQuizRoom}
