import * as platform from '../multiplayer/platform.js'
import { connectDS } from '../multiplayer/multiplayer.js'
import { ProvinceBoard } from '../multiplayer/ProvinceBoard.js'
import { locateProvince } from './region.js'
import { provinces } from './roster.js'
import { victory, finishDuration } from './finishers.js'
import { Duel } from './duel.js'
import { draw, counts } from './bank.js'
import { FriendRooms } from '../multiplayer/FriendRooms.js'

const {service}=platform
export const topics=Object.keys(counts)
const randomOpponent=home=>{
  const choices=provinces.filter(p=>p!==home)
  return choices[Math.floor(Math.random()*choices.length)]
}

export class QuizGame {
  constructor(paint, ensure){
    this.paint=paint
    this.ensure=ensure
    this.screen='home'
    this.mode='综合'
    this.home='广东'
    this.away='辽宁'
    this.history=[]
    this.seen=new Map()
    this.revision=0
    this.loadKey=0
    this.readyPair=''
    this.queueId=0
    this.ipProvince=null
    this.abort=new AbortController()
    this.regionState=service.getState()==='noop'?'unknown':'waiting'
    // Slow host initialization must not leave the lobby spinning indefinitely.
    this.regionTimer=setTimeout(()=>{
      if(!this.destroyed && this.regionState==='waiting'){
        this.regionState='unknown'
        if(['home','picker'].includes(this.screen))this.update()
      }
    },5200)
    this.board=new ProvinceBoard(service,()=>{
      if(['end','board','stats'].includes(this.screen))this.update()
    })
    this.offState=service.on('state-change',state=>{
      if(state==='active')void this.locate()
      else if(state==='noop'){
        this.regionState='unknown'
        if(['home','picker'].includes(this.screen))this.update()
      }
    })
    this.net=new FriendRooms({
      changed:()=>{ if(this.net && ['lobby','room'].includes(this.screen))this.update() },
      selection:()=>this.selection(),
      search:(label,until)=>this.searching(label,until),
      robot:(selection,message)=>this.startRobot(selection,message),
      resume:()=>{this.clearBot();this.toLobby()},
      lobby:()=>this.toLobby(),
      waiting:state=>this.waiting(state),
      round:r=>this.showRound(r),
      end:(r,id)=>this.settle(r,id),
    },platform,connectDS)
    if(service.isReady())queueMicrotask(()=>this.locate())
  }
  update(){
    if(this.destroyed) return
    this.revision++
    this.paint(this)
  }
  go(screen) {
    if(this.destroyed)return
    if(this.screen==='board' && screen!=='board')this.board.close()
    if(this.screen==='lobby' && screen!=='lobby')this.net.watch(false)
    const previous=this.screen
    this.screen=screen
    if(screen==='lobby' && previous!==screen)this.net.watch(true)
    if(screen!=='game')this.modal=false
    this.update()
  }
  toLobby(){
    // A slow texture request from an abandoned room must not pull the
    // player out of the lobby or send readiness to a subsequent opponent.
    ++this.loadKey
    ++this.queueId
    this.busy=false
    this.retry=null
    this.failure=''
    this.readyPair=''
    this.current=null
    this.go('lobby')
  }
  usePair(home,away,fn){
    const key=++this.loadKey
    this.failure=''
    this.retry=null
    const perform=async()=>{
      this.busy=true
      this.failure=''
      this.update()
      try {
        await this.ensure(home,away)
        if(key!==this.loadKey || this.destroyed)return
        this.loadedPair=home+'-'+away
        this.busy=false
        this.retry=null
      }catch{
        if(key!==this.loadKey || this.destroyed)return
        this.busy=false
        this.failure='角色图片加载失败，请重试'
        this.retry=perform
        this.update()
        return
      }
      fn()
    }
    perform()
  }
  selection(quick=false){
    const province=quick && this.ipProvince || this.home
    return {province,mode:this.mode,located:!!this.ipProvince && province===this.ipProvince}
  }
  async locate(){
    if(this.locating || this.destroyed)return this.locating
    this.regionState='checking'
    if(this.screen==='picker' || this.screen==='home')this.update()
    const task=locateProvince(this.abort.signal)
    this.locating=task
    const home=await task
    if(this.destroyed || this.locating!==task)return
    this.locating=null
    this.ipProvince=provinces.includes(home)?home:null
    this.regionState=this.ipProvince?'located':'unknown'
    if(this.ipProvince && !this.chosen && this.screen==='home' && !this.busy && this.home!==home){
      this.setProvince(home)
    }else if(['picker','home','board'].includes(this.screen))this.update()
  }
  setProvince(home){
    const away=home==='辽宁'?'广东':'辽宁'
    this.usePair(home,away,()=>{this.home=home;this.away=away;this.go('home')})
  }
  async match(){
    if(this.destroyed || this.net.room && !this.net.exiting || this.screen==='search')return
    this.clearBot()
    this.current=null
    this.readyPair=''
    const request=++this.queueId
    this.searching('正在准备匹配',0)
    if(this.net.exiting)await this.net.exiting
    if(this.regionState==='waiting')await Promise.race([service.whenReady(),new Promise(r=>setTimeout(r,1500))])
    if(this.locating)await this.locating
    if(request!==this.queueId || this.screen!=='search' || this.destroyed)return
    this.net.startSearch(this.selection(true))
  }
  searching(label,until){
    this.searchText=label
    this.searchUntil=until
    this.go('search')
  }
  async cancelSearch(){
    if(this.cancelling)return
    ++this.queueId
    ++this.loadKey
    this.busy=false
    this.cancelling=true
    this.searching('正在取消匹配',0)
    const ok=await this.net.exit()
    if(this.destroyed)return
    this.cancelling=false
    if(ok)this.returnHome()
    else this.go('lobby')
  }
  clearBot(){
    this.botDuel?.stopTimer()
    clearTimeout(this.botTimer)
    this.botDuel=null
  }
  startRobot(selection,reason){
    if(this.destroyed || this.cancelling || this.net.room)return
    const {province:home,mode}=selection, away=randomOpponent(home)
    this.botReason=reason
    this.searching('机器人对手已就位',0)
    this.usePair(home,away,()=>{
      this.clearBot()
      const areas=[home,away]
      const duel=new Duel({
        areas,kind:'机器人',mode,questions:draw(mode,this.seen,areas),clock:Date.now,
        onQuestion:(item,match)=>{
          this.seen.set(item.id,Date.now())
          const n=Math.random()<.68?item.key:(item.key+1+Math.floor(Math.random()*3))%4
          const round=match.round
          clearTimeout(this.botTimer)
          const read=Math.min(2250,item.q.length*53+item.o.join('').length*12)
          this.botTimer=setTimeout(()=>{if(match===this.botDuel)match.select(1,round,n)},2250+read+Math.random()*1600)
        },
        onUpdate:m=>this.showRound(m.snapshot(0)),
        onEnd:m=>{this.clearBot();this.settle(m.receipt(0))}
      })
      this.botDuel=duel
      this.modal=false
      duel.start()
    })
  }
  waiting(state){
    this.room=state
    this.room.until=Date.now()+state.remaining
    this.go('room')
    const {mine,other}=state
    if(!mine.province || !other?.province || !other.session)return
    const pair=mine.province+'-'+other.province
    if(mine.ready && this.loadedPair===pair || this.readyPair===pair && (this.busy || this.failure))return
    this.readyPair=pair
    this.usePair(mine.province,other.province,()=>{
      if(this.screen==='room' && !this.room.mine.ready && this.room.other?.session)this.net.send('ready')
    })
  }
  showRound(r){
    const now=Date.now(),prev=this.current
    const same=this.screen==='game' && prev?.phase===r.phase && prev.round===r.round
    this.current={...r,until:same?Math.min(prev.until,now+r.remaining):now+r.remaining,
      impactAt:r.phase==='reveal'?now-Math.max(0,r.revealDuration-r.remaining):0,
      pending:same && prev.pending,choice:same?prev.choice:null}
    if(r.phase==='reveal' && (r.hp.includes(0)||r.round+1===r.rounds))this.modal=false
    this.mode=r.mode
    if(r.kind!=='机器人' && this.loadedPair!==r.home+'-'+r.away){
      this.usePair(r.home,r.away,()=>{if(this.current)this.go('game')})
    } else this.go('game')
  }
  settle(receipt,id){
    if(id && id===this.lastMatch)return
    this.lastMatch=id
    ++this.loadKey
    this.busy=false
    this.failure=''
    this.retry=null
    ++this.queueId
    this.board.credit(receipt,id,this.ipProvince)
    this.modal=false
    this.current=null
    this.receipt=receipt
    this.history.unshift(receipt)
    this.history.length=Math.min(15,this.history.length)
    this.finale=victory(receipt)
    if(this.finale)this.playFinale('end')
    else this.go('end')
  }
  playFinale(after){
    this.after=after
    this.finaleAt=Date.now()
    this.go('finale')
    clearTimeout(this.finaleTimer)
    this.finaleTimer=setTimeout(()=>this.skip(),finishDuration)
  }
  skip(){
    if(this.screen!=='finale')return
    clearTimeout(this.finaleTimer)
    this.go(this.after)
  }
  returnHome(){
    this.clearBot()
    this.current=null
    this.finale=null
    this.readyPair=''
    if(this.ipProvince && !this.chosen)this.setProvince(this.ipProvince)
    else this.usePair(this.home,this.away,()=>this.go('home'))
  }
  act(action,arg){
    if(this.destroyed || this.busy || (this.failure && action!=='retry' && action!=='back' && action!=='cancelRoom'))return
    switch(action){
      case 'retry':return this.retry?.()
      case 'back':return this.returnHome()
      case 'help':case 'stats':case 'picker':case 'lobby':return this.go(action)
      case 'board':this.go('board');return this.board.open()
      case 'refreshBoard':return this.board.open()
      case 'reload':window.location.reload();return
      case 'locate':return this.locate()
      case 'topic':if(topics.includes(arg)){ this.mode=arg; this.update() }return
      case 'choose':{
        if(!provinces.includes(arg))return
        this.chosen=arg!==this.ipProvince
        return this.setProvince(arg)
      }
      case 'match':return this.match()
      case 'cancelSearch':return this.cancelSearch()
      case 'create':return this.net.enter()
      case 'join':return this.net.enter(arg)
      case 'refresh':return this.net.check()
      case 'recover':return this.net.recover()
      case 'rejoin':return this.net.enter(this.net.seat)
      case 'release':return this.net.exit().then(()=>this.go('lobby'))
      case 'cancelRoom':if(this.net.search || this.room?.quick)return this.cancelSearch()
        return this.net.exit().then(()=>{this.failure='';this.readyPair='';this.go('lobby')})
      case 'pick':{
        const g=this.current
        if(this.screen!=='game' || this.modal || !g || g.phase!=='ask'||g.pick!=null||g.pending)return
        if(this.botDuel)this.botDuel.select(0,g.round,Number(arg))
        else if(this.net.send('pick',{n:Number(arg),round:g.round})){
          g.pending=true;g.choice=Number(arg);this.update()
        }
        return
      }
      case 'leave':if(this.screen==='game'){this.modal=true;this.update()}return
      case 'continue':this.modal=false;this.update();return
      case 'quit':
        if(this.botDuel)this.botDuel.finish(0)
        else {this.net.send('quit');this.modal=false;this.update()}
        return
      case 'skip':return this.skip()
      case 'rematch':return this.receipt.kind==='好友'?this.go('lobby'):this.match()
      case 'review':
        this.detail=arg==='last'?this.receipt:this.history[Number(arg)]
        this.returnTo=arg==='last'?'end':'stats'
        this.go('review')
        return
      case 'return':return this.go(this.returnTo)
      case 'replay':{
        const r=this.screen==='end'?this.receipt:this.detail
        const screen=this.screen
        return this.usePair(r.home,r.away,()=>{
          this.finale=victory(r)
          if(this.finale)this.playFinale(screen)
        })
      }
    }
  }
  stage(){
    const g=this.current
    if(this.screen==='game')return {...g,lobby:false}
    if(this.screen==='end')return {...this.receipt,lobby:true,result:this.receipt.outcome}
    if(this.screen==='search')return {home:this.net.search?.selection.province||this.selection(true).province,away:this.away,lobby:true}
    if(this.screen==='room')return {home:this.room.mine.province||this.home,away:this.room.other?.province || this.away,lobby:true}
    return {home:this.home,away:this.away,lobby:true}
  }
  snapshot(){
    const g=this.current
    return {screen:this.screen,mode:this.mode,province:this.home,round:g?g.round+1:0,phase:g?.phase||this.screen,
      hp:g?.hp?.[0]??this.receipt?.score??100,enemyHp:g?.hp?.[1]??this.receipt?.other??100,
      selected:g?.pick??-1,answered:g?.pick!=null,kind:g?.kind||this.receipt?.kind||'',ranking:this.board.view.state,regionState:this.regionState,
      questionsPlayed:this.botDuel?.review.length??this.receipt?.total??0,
      loading:!!this.busy,modal:!!this.modal,history:this.history.length,networkAvailable:this.net.ready}
  }
  dispose(){
    this.destroyed=true
    this.loadKey++
    this.clearBot()
    clearTimeout(this.finaleTimer)
    clearTimeout(this.regionTimer)
    this.abort.abort()
    this.offState()
    this.board.dispose()
    this.net.dispose()
  }
}
