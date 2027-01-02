import config from '../../projectMultiplayer.json' with { type:'json' }
import { candidates,roomRows,roomTitle } from './queue.js'

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const reason = (e) => ({
  ROOM_FULL:'房间已经满员，请换一间', ROOM_CLOSED:'对局已经结束，请换一间',
  NOT_FOUND:'房间已不存在，请刷新列表', DS_QUOTA_EXCEEDED:'当前已达房间上限',
  DS_ALLOC_FAILED:'房间暂时无法分配，请稍后再试',
  AUTH_FAILED:'联机身份已过期，请重新进入游戏', FORBIDDEN:'请从版本列表重新打开试玩',
  INVALID_ARGUMENT:'当前版本未配置这个房间模式', ALREADY_IN_ROOM:'你还有一个房间未退出',
})[e?.data?.result] || String(e?.message || '暂时无法连接游点灵，请稍后重试').slice(0,90)
const unavailable=e=>['NOT_FOUND','ROOM_CLOSED','ROOM_FULL','ROOM_NOT_FOUND'].includes(e?.data?.result)

// Seat acquisition, DS connection and cleanup share one generation. In
// particular, a cancelled request may still return a live seat from Craft.
export class FriendRooms {
  constructor(events,api,connect) {
    this.events=events
    this.api=api
    this.connect=connect
    this.rows=[]
    this.ready=false
    this.quickReady=false
    this.checking=false
    this.busy=''
    this.error=''
    this.info='正在确认联机版本…'
    this.seat=''
    this.original=null
    this.generation=0
    this.unsubscribe=api.onRuntimeChange(()=>this.check())
    this.offResume=api.onResumeFailure(msg=>{this.busy=''; this.error=msg; this.notify()})
    this.check()
  }
  notify(){if(!this.disposed)this.events.changed()}
  alive(run){return !this.disposed && run===this.generation}
  check(){
    if(this.checking || this.disposed)return this.checkTask
    this.checking=true
    this.info='正在确认联机版本…'
    this.error=''
    this.notify()
    this.checkTask=this.loadModes()
    return this.checkTask
  }
  async loadModes(){
    try {
      const res=await this.api.checkMultiplayer(config)
      if(this.disposed)return
      this.ready=res.modes.includes('duel')
      this.quickReady=res.modes.includes('quick')
      this.info=this.ready?'':res.status==='no-fixed-version'?'请打开游点灵固定版本试玩':'本版双人房尚未就绪，请稍后重试'
      const ctx=await this.api.getRuntime()
      if((this.ready||this.quickReady) && ctx.resume_room_id && !this.resumed && !this.seat && !this.room && !this.disposed){
        this.resumed=true
        this.stopSearch()
        ++this.generation
        this.busy=''
        this.events.resume()
        await this.enter(ctx.resume_room_id)
      }
    } catch(e) {
      this.ready=this.quickReady=false
      this.info=reason(e)
    } finally {
      this.checking=false
      this.notify()
      this.refresh()
    }
  }
  watch(on){
    this.watching=on
    clearInterval(this.poll)
    if(on && !this.disposed){
      this.refresh()
      this.poll=setInterval(()=>this.refresh(),3000)
    }
  }
  async refresh(){
    if(!this.ready || this.loading || !this.watching || this.disposed || this.busy || this.seat)return
    this.loading=true
    try {
      const {items}=await this.api.listRooms('duel')
      if(!this.watching || this.disposed || this.busy || this.seat)return
      const rows=roomRows(items)
      const sig=JSON.stringify(rows)
      if(this.signature!==sig || this.listError) {
        this.rows=rows
        this.signature=sig
        this.listError=''
        this.notify()
      }
    } catch(e) {
      if(this.watching && !this.disposed && reason(e)!==this.listError){
        this.rows=[];this.signature='';this.listError=reason(e);this.notify()
      }
    } finally{this.loading=false}
  }
  startSearch(selection){
    if(this.disposed || this.search || this.room)return
    if(this.busy || this.seat || this.original)return this.events.lobby()
    this.watch(false)
    const run=++this.generation
    const search={run,selection,until:Date.now()+15000}
    this.search=search
    this.busy='正在查找对手'
    this.error=''
    this.events.search('正在寻找在线玩家',search.until)
    this.limit=setTimeout(()=>this.transition('连接超时'),15000)
    this.find(search).catch(error=>this.rejected(run,error,true))
  }
  async find({run,selection}){
    if(!this.quickReady){
      // Allow a late runtime-init or mode list, without holding an offline
      // player for the cloud identity's entire 20-second handshake.
      if(this.api.service.getState()!=='noop')await Promise.race([this.check(),delay(3200)])
      if(!this.alive(run))return
      if(!this.quickReady){
        await delay(480)
        if(this.alive(run))await this.transition('联机暂不可用')
        return
      }
    }
    // The platform currently exposes create/list/join only. Jitter the second
    // read to lower the chance of concurrent clients opening separate rooms.
    for(let pass=0;pass<2;pass++){
      if(pass)await delay(240+Math.random()*420)
      if(!this.alive(run))return
      const {items}=await this.api.listRooms('quick')
      if(!this.alive(run))return
      for(const row of candidates(items,selection).slice(0,3)){
        if(!this.alive(run))return
        try{
          return await this.attach(run,'quick',row.id,row.title,selection)
        }catch(e){
          if(this.seat || !unavailable(e))throw e
        }
      }
    }
    if(!this.alive(run))return
    const title=roomTitle(selection,true)
    this.events.search('正在准备擂台',this.search.until)
    try{
      await this.attach(run,'quick','',title,selection)
    }catch(e){
      if(!this.alive(run))return
      if(this.seat || e?.data?.result!=='DS_QUOTA_EXCEEDED')throw e
      const {items}=await this.api.listRooms('quick')
      if(!this.alive(run))return
      const row=candidates(items,selection)[0]
      if(!row)throw e
      await this.attach(run,'quick',row.id,row.title,selection)
    }
  }
  async mergeIfNeeded(search){
    if(this.search!==search || search.paired || search.merging || !this.room || !this.seat)return
    try {
      const {items}=await this.api.listRooms('quick')
      if(this.search!==search || search.paired || !this.room || search.merging)return
      const target=candidates(items,search.selection,this.seat)[0]
      if(!target)return
      search.merging=target
      this.send('yield')
    }catch{/* The existing DS deadline remains authoritative. */}
  }
  stopSearch(){
    clearTimeout(this.limit)
    clearInterval(this.mergeTimer)
    this.search=null
  }
  async transition(message,target=null){
    const pending=this.search
    if(!pending || pending.transitioning || this.disposed)return
    pending.transitioning=true
    const selection=pending.selection
    const cleanup=this.exit(false)
    const released=this.generation
    const ok=await cleanup
    if(!this.alive(released))return
    if(!ok)return this.events.lobby()
    if(!target)return this.events.robot(selection,message)
    const run=++this.generation
    this.search={run,selection,until:pending.until}
    this.busy='正在加入擂台'
    this.events.search(this.busy,pending.until)
    this.limit=setTimeout(()=>this.transition('匹配超时'),Math.max(2500,pending.until-Date.now()))
    try{
      await this.attach(run,'quick',target.id,target.title,selection)
    }catch(e){this.rejected(run,e,true)}
  }
  rejected(run,e,quick){
    if(!this.alive(run))return
    this.error=reason(e)
    if(e.data?.result==='ALREADY_IN_ROOM' && e.data.room_id){
      this.original=e.data
      this.seat=e.data.room_id
    }else if(quick){
      void this.transition(this.error)
      return
    }else if(['NOT_FOUND','ROOM_CLOSED','ROOM_NOT_FOUND'].includes(e.data?.result)){
      this.seat=''
    }
    this.stopSearch()
    this.busy=''
    this.events.lobby()
    this.notify()
  }
  async enter(id=''){
    if(this.busy || !this.ready && !id || this.disposed || this.room || this.original || this.seat && this.seat!==id)return
    const run=++this.generation
    this.busy=id?'正在加入房间…':'正在创建房间，请稍候…'
    this.error=''
    this.notify()
    const selection=this.events.selection()
    const key=selection.province+'-'+selection.mode
    if(!id && this.intent?.key!==key)this.intent={key,title:roomTitle(selection,false)}
    const title=id?this.rows.find(r=>r.id===id)?.title||this.roomTitle:this.intent.title
    try {
      await this.attach(run,'duel',id,title,selection)
    }catch(e){this.rejected(run,e,false)}
    finally{if(this.alive(run)){this.busy='';this.notify();this.refresh()}}
  }
  async attach(run,kind,id,title,selection){
    const res=await (id?this.api.joinRoom(id):this.api.createRoom(kind,title))
    if(!res.room_id || typeof res.room_id!=='string')throw Error('平台没有返回房间信息')
    if(!this.alive(run)){
      if(res.room_id!==this.seat)await this.api.leaveRoom(res.room_id).catch(()=>{})
      return
    }
    this.seat=res.room_id
    this.roomTitle=title
    this.intent=null
    if(!res.connect)throw Error('等待房间准备完成，请点重新连接')
    const room=await this.connect(res)
    if(!this.alive(run)){await room.leave().catch(()=>{});return}
    this.room=room
    this.watch(false)
    this.busy=''
    if(kind==='quick' && this.search && !id){
      const pending=this.search
      this.mergeTimer=setInterval(()=>this.mergeIfNeeded(pending),1600)
    }
    this.bind(room)
    if(!this.alive(run))return
    room.send('prepare',selection)
    room.send('resync')
  }
  bind(room){
    if(room.reconnection)room.reconnection.enabled=false
    const alive=()=>!this.disposed && this.room===room
    let last=''
    const sync=state=>{
      if(!alive() || !state?.snapshot || last===state.snapshot)return
      last=state.snapshot
      const data=JSON.parse(last)
      const side=data.seats.findIndex(p=>p.session===room.sessionId)
      if(side<0)return
      if(data.phase==='closed'){
        if(data.message==='本局结束')room.send('resync')
        else if(data.quick && this.search)void this.transition(data.message,data.next==='merge'?this.search.merging:null)
        else {this.error=data.message;void this.exit(false);this.events.lobby()}
        return
      }
      const remaining=Math.max(0,data.deadline-data.now)
      const them=data.seats[1-side]
      if(data.phase==='waiting'){
        if(data.quick){
          // A resumed room can arrive before the main menu has opened.
          if(!this.search)this.search={run:this.generation,selection:this.events.selection(),until:Date.now()+remaining}
          this.search.paired=!!them?.session
          if(!them?.session){
            // A resumed seat is already locked to its original topic and area.
            if(data.seats[side]?.province){
              const selection=this.search.selection
              this.search.selection={mode:data.mode,province:data.seats[side].province,
                located:selection.located && selection.province===data.seats[side].province}
            }
            const until=Math.min(this.search.until,Date.now()+remaining)
            this.events.search('正在寻找在线玩家',until)
            return
          }
          clearTimeout(this.limit)
          clearInterval(this.mergeTimer)
        }
        this.events.waiting({mine:data.seats[side],other:them,mode:data.mode,remaining,quick:data.quick})
      }else if(data.views){
        this.stopSearch()
        this.events.round({...data.views[side],ranked:data.ranked,remaining,offline:!them?.session})
      }
    }
    const off=room.onMessage('result',receipt=>{
      if(!alive())return
      this.events.end(receipt,this.seat)
      void this.exit(false)
    })
    const failed=()=>{
      if(!alive())return
      this.unbind?.()
      this.room=null
      this.busy=''
      if(this.search){void this.transition('匹配连接中断');return}
      this.error='连接中断，请在 15 秒内重新加入'
      this.events.lobby()
      this.notify()
    }
    const error=()=>{if(alive()){this.error='房间连接异常，请重新连接';this.notify()}}
    this.unbind=()=>{
      off()
      room.onStateChange.remove(sync)
      room.onLeave.remove(failed)
      room.onError.remove(error)
      this.unbind=null
    }
    room.onStateChange(sync)
    room.onLeave(failed)
    room.onError(error)
    sync(room.state)
  }
  send(action,body){
    if(!this.room)return false
    this.room.send(action,body)
    return true
  }
  async recover(){
    if(!this.original || this.busy)return
    this.busy='正在恢复原房…'
    this.notify()
    try{await this.api.resumeOriginalRoom(this.original)}catch(e){this.error=reason(e);this.busy='';this.notify()}
  }
  async exit(quitting=true){
    ++this.generation
    this.stopSearch()
    if(this.exiting)return this.exiting
    const room=this.room,id=this.seat
    if(!id && !room){this.busy='';return true}
    this.unbind?.()
    this.room=null
    this.busy='正在退出房间…'
    this.notify()
    this.exiting=(async()=>{
      try{
        if(quitting)room?.send('quit')
        if(room)await Promise.race([room.leave(),delay(1500)])
      }catch{}
      try{
        if(id)await this.api.leaveRoom(id)
      }catch(e){
        if(!['NOT_FOUND','NOT_IN_ROOM','ROOM_CLOSED','ROOM_NOT_FOUND'].includes(e.data?.result)){
          this.error=reason(e);return false
        }
      }
      this.seat=''
      this.original=null
      if(quitting)this.error=''
      return true
    })()
    try{return await this.exiting}
    finally{this.busy='';this.exiting=null;this.notify();this.refresh()}
  }
  dispose(){
    this.disposed=true
    ++this.generation
    this.stopSearch()
    this.watch(false)
    this.unsubscribe()
    this.offResume()
    this.unbind?.()
    if(this.room)this.room.leave().catch(()=>{})
    this.room=null
  }
}
