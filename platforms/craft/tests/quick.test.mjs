import test from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
const game=resolve(process.env.GAME_DIR || '../game')
const source=name=>import(pathToFileURL(resolve(game,name)))
const {QuickQuizRoom,QuizRoom}=await import(pathToFileURL(resolve(process.env.DS_DIR || resolve(game,'ds'),'main.mjs')))
const {FriendRooms}=await source('src/multiplayer/FriendRooms.js')
const {candidates,roomTitle}=await source('src/multiplayer/queue.js')
const {ProvinceBoard,aggregate,BOARD_KEY}=await source('src/multiplayer/ProvinceBoard.js')
const {Duel}=await source('src/arena/duel.js')
const {provinces}=await source('src/arena/roster.js')
const sel=(province,located=true)=>({province,mode:'数学',located})
const listing=(id,province='河南',other={})=>({room_id:id,title:roomTitle(sel(province),true),player_count:1,max_players:2,status:'open',...other})
function mockRoom(Klass=QuickQuizRoom){
  const timers=new Set()
  let time=0
  const h={}
  const room=Object.create(Klass.prototype)
  Object.assign(room,{setState(s){this.state=s},onMessage(type,f){h[type]=f},clock:{
    setTimeout(fn,t){const task={when:time+t,fn,clear(){timers.delete(task)}};timers.add(task);return task}
  }})
  const advance=ms=>{
    while(true){const next=[...timers].sort((a,b)=>a.when-b.when)[0]; if(!next || next.when>time+ms)break
      ms-=next.when-time;time=next.when;next.clear();next.fn()}
    time+=ms
  }
  room.onCreate()
  function join(id,selection,uid=id){
    const cl={sessionId:id,results:[],send(kind,data){if(kind==='result')this.results.push(data)},leave(code){this.denied=code}}
    room.onJoin(cl,{}, {player_id:uid})
    if(selection)h.prepare(cl,selection)
    return cl
  }
  return {h,room,advance,join,snap:()=>JSON.parse(room.state.snapshot)}
}
function pair(Klass=QuickQuizRoom,host=sel('广东'),other=sel('辽宁')){
  const ctx=mockRoom(Klass),{h,join,snap}=ctx
  const a=join('p1',host),b=join('p2',other)
  h.ready(a)
  assert.equal(snap().phase,'waiting')
  h.ready(b)
  assert.equal(snap().phase,'ask')
  assert(!('key' in snap().views[0]))
  assert.deepEqual(snap().views[1].o,snap().views[0].o)
  return {...ctx,a,b}
}

test('same instant-hit rules on device and DS',()=>{
  assert.equal(readFileSync(resolve(game,'src/arena/duel.js'),'utf8').replace('./roster.js','./roster.mjs').replaceAll('\r',''),
    readFileSync(resolve(game,'ds/duel.mjs'),'utf8').replaceAll('\r',''))
  const m=new Duel({areas:['吉林','河南'],kind:'机器人',mode:'数学',questions:Array(5).fill({q:'1+1',o:['2','3','4','5'],key:0,cat:'数学'}),onUpdate(){},onEnd(){}})
  m.start()
  assert(m.select(1,0,3));assert.equal(m.phase,'reveal');assert.deepEqual(m.hp,[100,75]);assert.equal(m.select(0,0,0),false)
  m.stopTimer()
})
test('DS only awards 10 for a finished cross-region human quick duel, never for friends, same province, unknown or a forfeit',()=>{
  for(const [K,A,B,ranked] of [[QuickQuizRoom,sel('广东'),sel('辽宁'),true],[QuizRoom,sel('广东'),sel('辽宁'),false],[QuickQuizRoom,sel('河南'),sel('河南'),false],[QuickQuizRoom,sel('上海',false),sel('河南'),false]]){
    const {room,a,b,h,snap,advance}=pair(K,A,B)
    assert.equal(snap().ranked,ranked)
    h.prepare(a,{...sel('四川'),points:1000});assert.equal(snap().views[0].home,A.province)
    for(let i=0;i<4;i++){
      const correct=room.duel.questions[i].key
      h.pick(a,{round:i,n:4})
      h.pick(b,{round:i,n:(correct+1)%4})
      h.pick(a,{round:i,n:correct})
      assert.equal(snap().views[0].counter,true)
      assert.deepEqual(snap().views[0].hp,[100,75-25*i])
      advance(1550)
    }
    assert.equal(a.results[0].points,ranked?10:0)
    assert.equal(b.results[0].points,0)
    assert.equal(a.results[0].outcome,1)
    assert.equal(room.closed,'本局结束')
    room.onDispose()
  }
  const {a,b,h,room}=pair()
  h.quit(b);assert.equal(a.results[0].points,0);room.onDispose()
})
test('disconnect, resume, stale moves, timeout, draw',()=>{
  const {a,b,h,room,advance,join,snap}=pair()
  room.onLeave(a)
  const newA=join('resume',null,'p1')
  h.pick(a,{round:0,n:0});assert.equal(snap().phase,'ask')
  assert.equal(join('third').denied,4002)
  advance(5*(12000+1550))
  assert.equal(newA.results[0].outcome,0);assert.equal(newA.results[0].points,0)
  assert.equal(b.results.length,1)
  room.onDispose()
  const drop=pair()
  drop.room.onLeave(drop.b);drop.advance(15000)
  assert.equal(drop.a.results[0].points,0);assert(drop.a.results[0].forfeit);drop.room.onDispose()
})
test('the empty room timer and merge cannot replace a human',()=>{
  const q=mockRoom(),a=q.join('a',sel('上海'))
  q.advance(7499);assert.equal(q.snap().phase,'waiting')
  const b=q.join('b',sel('北京'));q.h.yield(a);q.advance(2)
  assert.equal(q.snap().phase,'waiting');q.h.ready(a);q.h.ready(b);assert.equal(q.snap().phase,'ask')
  q.room.onDispose()
  for(const action of ['robot','merge']){
    const q=mockRoom(),a=q.join('a',sel('广东'))
    if(action==='merge')q.h.yield(a)
    q.advance(7501)
    assert.equal(q.snap().next,action);assert.equal(q.snap().phase,'closed')
    assert.equal(q.join('late').denied,4001)
    q.room.onDispose()
  }
  const f=mockRoom(QuizRoom)
  const host=f.join('a',sel('天津'));f.h.yield(host);f.advance(9000);assert.equal(f.snap().phase,'waiting')
  f.room.onDispose()
})
test('quick finder prefers other provinces in same topic and ignores full, preparing, unrelated, closed and stale rooms',()=>{
  const items=[listing('0001','河南'),listing('0002','广东'),listing('0003','北京',{player_count:2}),listing('0004','上海',{status:'preparing'}),listing('0005','吉林',{title:'好友擂台'}),listing('0006','香港',{status:'closed'}),listing('0007','山西',{title:'诗词·山西·星云01'})]
  assert.deepEqual(candidates(items,sel('河南')).map(r=>r.id),['0002','0001'])
  assert.deepEqual(candidates(items,sel('河南'),'0002').map(r=>r.id),['0001'])
  assert.equal(candidates(items,sel('河南'),'0001').length,0)
  assert.equal(candidates([listing('00012233445566778899')],sel('江苏'))[0].id,'00012233445566778899')
})

const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const poll=async condition=>{for(let i=0;i<150;i++){if(condition())return;await pause(10)}throw Error('timeout')}
const hooks=()=>{const list=new Set();return Object.assign(fn=>{list.add(fn);return ()=>list.delete(fn)},{remove:fn=>list.delete(fn),fire:(...args)=>list.forEach(f=>f(...args))})}
function fakeRoom(){
  const messages={},sent=[]
  return {sessionId:'me',state:{},sent,messages,onMessage(k,f){messages[k]=f;return ()=>delete messages[k]},
    onStateChange:hooks(),onError:hooks(),onLeave:hooks(),
    send(...args){sent.push(args)},async leave(){this.left=true},
    stateFor(data){this.onStateChange.fire({snapshot:JSON.stringify({quick:true,mode:'数学',seats:[{session:'me',province:'河南'}],deadline:Date.now()+7400,now:Date.now(),...data})})}}
}
async function netCase(extra={}){
  const calls=[]
  const room=fakeRoom()
  const api={onRuntimeChange:()=>()=>{},onResumeFailure:()=>()=>{},
    checkMultiplayer:async()=>({modes:['duel','quick']}),getRuntime:async()=>({}),
    listRooms:async mode=>({items:[listing('002','广东')]}),
    createRoom:async (mode,title)=>{calls.push(['create',mode,title]);return {room_id:'004',connect:{}}},
    joinRoom:async id=>{calls.push(['join',id]);return {room_id:id,connect:{}}},
    leaveRoom:async id=>calls.push(['leave',id]),service:{getState:()=> 'active'},...extra}
  const events={changed(){},lobby(){calls.push(['lobby'])},selection:()=>sel('河南'),
    robot(s,why){calls.push(['robot',why])},search(){},waiting(){},round(d){calls.push(['round',d.kind])},
    end(r,id){calls.push(['result',id])}}
  const rooms=[]
  const net=new FriendRooms(events,api,async()=>{const client=rooms.length?fakeRoom():room;rooms.push(client);return client})
  await net.checkTask
  return {net,room,calls,rooms}
}
test('online join, room views, a single result and release, no fall-through',async()=>{
  const {net,room,calls}=await netCase()
  try{
    net.startSearch(sel('河南'));net.startSearch(sel('河南'))
    await poll(()=>net.room)
    assert.deepEqual(calls,[['join','002']])
    assert.equal(room.sent[0][0],'prepare')
    room.stateFor({phase:'ask',views:[{kind:'匹配'},{}],seats:[{session:'me'},{session:'opp'}]})
    assert(!net.search)
    const result=room.messages.result
    result({points:10});result({points:10})
    await poll(()=>!net.seat)
    assert.deepEqual(calls,[['join','002'],['round','匹配'],['result','002'],['leave','002']])
  }finally{net.dispose()}
})
test('cancelled join releases a late seat without ever starting a robot or a real round',async()=>{
  let finish
  const {net,calls}=await netCase({joinRoom:()=>new Promise(r=>{finish=r})})
  try{
    net.startSearch(sel('河南'))
    await poll(()=>finish);await net.exit()
    finish({room_id:'late',connect:{}})
    await poll(()=>calls.length)
    assert.deepEqual(calls,[['leave','late']]);assert.equal(net.room,undefined)
  }finally{net.dispose()}
})
test('one empty room, explicit server timeout, one bot, leave first',async()=>{
  const {net,calls,room}=await netCase({listRooms:async name=>{assert.equal(name,'quick');return {items:[]}}})
  try{
    net.startSearch(sel('河南'));await poll(()=>net.room)
    room.stateFor({phase:'waiting'})
    room.stateFor({phase:'closed',message:'暂时没有其他玩家',next:'robot'})
    await poll(()=>calls.at(-1)?.[0]==='robot')
    assert.deepEqual(calls.map(x=>x[0]),['create','leave','robot'])
    assert.equal(calls[0][1],'quick')
  }finally{net.dispose()}
})
test('simultaneous hosts yield to the earlier room once the DS confirms',async()=>{
  let collision=false
  const {net,calls,room}=await netCase({listRooms:async()=>({items:collision?[listing('001','江苏'),listing('004','河南')]:[]})})
  try{
    net.startSearch(sel('河南'));await poll(()=>net.room)
    collision=true
    await net.mergeIfNeeded(net.search)
    assert.equal(room.sent.at(-1)[0],'yield')
    assert.equal(net.seat,'004')
    room.stateFor({phase:'closed',message:'合并匹配房间',next:'merge'})
    await poll(()=>net.seat==='001')
    assert.deepEqual(calls.slice(1),[['leave','004'],['join','001']])
    await net.exit()
  }finally{net.dispose()}
})
test('unavailable platform, malformed list and original seat are distinct',async()=>{
  for(const state of ['noop','error','already']){
    const {net,calls}=await netCase({
      checkMultiplayer:async()=>({modes:state==='noop'?[]:['duel','quick']}),
      service:{getState:()=>state},
      listRooms:async()=>state==='error'?{}:{items:[listing('002','上海')]},
      joinRoom:async()=>{throw Object.assign(Error('already'),{data:{result:'ALREADY_IN_ROOM',room_id:'023'}})}
    })
    try{
      net.startSearch(sel('河南'));await poll(()=>calls.length)
      if(state==='already'){assert.equal(net.seat,'023');assert.equal(calls[0][0],'lobby')}
      else {assert.equal(calls[0][0],'robot');assert.notEqual(calls[0][1],'暂时没有其他玩家')}
    }finally{net.dispose()}
  }
})
test('each province starts at 1500 exactly once, with no personal or synthetic cloud credits',async()=>{
  let response={result:'BOARD_NOT_FOUND'}
  const service={isReady:()=>true,whenReady:async()=>{},on:()=>()=>{}}
  const board=new ProvinceBoard(service,()=>{},{configure(){},query:async()=>response})
  for(const data of [response,{result:'ARCHIVED'},{result:'OK',items:[],total:0}]){
    response=data
    await board.open()
    assert.equal(board.view.state,'ready')
    assert.equal(board.view.mine,0)
    assert.equal(board.view.players,0)
    assert.deepEqual(board.view.rows.map(r=>r.province),provinces)
    assert.equal(board.view.rows.length,34)
    assert(board.view.rows.every(r=>r.points===1500 && r.rank===1 && r.players===0))
  }
  const first={player_id:'a',player_name:'山东',score:10}
  response={result:'OK',items:[first],self:first}
  await board.open()
  assert.equal(board.view.mine,10)
  assert.deepEqual(board.view.rows[0],{province:'山东',points:1510,rank:1,players:1})
  assert(board.view.rows.slice(1).every(r=>r.points===1500 && r.rank===2))
  response.items.push({player_id:'b',player_name:'山东',score:20})
  for(let i=0;i<2;i++){
    await board.open()
    assert.equal(board.view.mine,10)
    assert.deepEqual(board.view.rows[0],{province:'山东',points:1530,rank:1,players:2})
    assert.equal(board.view.rows.reduce((sum,row)=>sum+row.points,0),34*1500+30)
  }
  board.dispose()
})
test('province board handles totals, ties, empty results, errors and loss of identity',async()=>{
  const data={items:[{player_id:'p1',player_name:'河南',score:30},{player_id:'p2',player_name:'海南',score:20},
    {player_id:'p2',player_name:'海南',score:20},{player_id:'p3',player_name:'吉林',score:10},
    {player_id:'p4',extra:{province:'海南'},score:10}],total:15}
  const result=aggregate(data)
  assert.equal(result.rows.length,34);assert.equal(result.players,4);assert(result.partial)
  assert.deepEqual(result.rows.slice(0,4).map(x=>[x.points,x.rank]),[[1530,1],[1530,1],[1510,3],[1500,4]])
  let active=true,reply={result:'BOARD_NOT_FOUND'}
  const service={isReady:()=>active,whenReady:async()=>{},on:()=>()=>{}}
  const b=new ProvinceBoard(service,()=>{},{configure(){},query:async(_,opt)=>{assert.equal(opt.boardKey,BOARD_KEY);return reply}})
  await b.open();assert.equal(b.view.state,'ready');assert.equal(b.view.players,0)
  reply={result:'INVALID_ARGUMENT'};await b.open();assert.equal(b.view.state,'error')
  reply={result:'OK',...data};await b.open();assert.equal(b.view.players,4)
  active=false;await b.open();assert.equal(b.view.state,'offline');b.dispose()
})
test('deduped cloud credit, no fake success or local scores and no scoring bots, friend rooms or wrong areas',async()=>{
  const calls=[]
  const service={isReady:()=>true,whenReady:async()=>{},on:()=>()=>{}}
  const api={configure(...a){assert.equal(a[3],BOARD_KEY);assert.equal(a[1],'ACCUMULATE')},
    report:async(score,name,_,opt)=>{calls.push([score,name,opt.boardKey]);return {result:calls.length===1?'OK':'INVALID_SCORE'}}}
  const b=new ProvinceBoard(service,()=>{},api)
  const receipt={kind:'匹配',ranked:true,home:'河南',away:'新疆',outcome:1,points:10}
  for(const [i,change] of [{kind:'好友'},{kind:'机器人'},{ranked:false},{outcome:-1},{points:999},{away:'河南'},{forfeit:'对手已退出'}].entries()){
     b.credit({...receipt,...change},String(i),'河南')
  }
  b.credit(receipt,'id','河北')
  b.credit(receipt,'id','河南');b.credit(receipt,'id','河南')
  await Promise.all(b.pending)
  assert.equal(receipt.credit,'confirmed');assert.deepEqual(calls,[[10,'河南',BOARD_KEY]])
  const next={...receipt}
  b.credit(next,'next','河南')
  await Promise.all(b.pending)
  assert.equal(next.credit,'unconfirmed');assert.equal(calls.length,2)
  b.dispose()
})

test('temporary mode-list failure is retried when the next match starts',async()=>{
  let checks=0
  const {net,calls}=await netCase({checkMultiplayer:async()=>{
    if(++checks===1)throw Error('modes temporarily offline')
    return {modes:['duel','quick']}
  }})
  try{
    assert.equal(net.quickReady,false)
    net.startSearch(sel('江苏'))
    await poll(()=>net.room)
    assert.equal(checks,2)
    assert.deepEqual(calls,[['join','002']])
    await net.exit()
  }finally{net.dispose()}
})

test('unreported totals, a capped leaderboard and a late response do not pretend to be complete',async()=>{
  const items=Array.from({length:100},(_,i)=>({player_id:String(i),player_name:'四川',score:10}))
  assert.equal(aggregate({items}).partial,true)
  assert.equal(aggregate({items,total:100}).partial,false)
  const service={isReady:()=>true,whenReady:async()=>{},on:()=>()=>{}}
  const requests=[]
  const board=new ProvinceBoard(service,()=>{},{configure(){},query:async(_,opts)=>{
    requests.push(opts.limit)
    return {result:'OK',items}
  }})
  await board.open()
  assert.deepEqual(requests,[100,1000])
  assert.equal(board.view.partial,true)
  assert.equal(board.view.players,100)
  let response
  board.api.query=async()=>new Promise(r=>{response=r})
  const pending=board.open()
  await poll(()=>response)
  board.close()
  response({result:'OK',items:[]})
  await pending
  assert.notEqual(board.view.state,'ready')
  board.dispose()
})

test('the official leaderboard adapter sums a cross-province match over an in-memory transport',async()=>{
  const {room,a,b,h,advance}=pair()
  for(let i=0;i<4;i++){
    h.pick(a,{round:i,n:room.duel.questions[i].key})
    advance(1550)
  }
  const data=[{player_id:'other',player_name:'山西',score:30},{player_id:'teammate',player_name:'广东',score:20}]
  const requests=[]
  const service={
    on:()=>()=>{}, getSessionId:()=>1, isReady:()=>true, getState:()=> 'active', whenReady:async()=>{},
    request:async({path,body})=>{
      requests.push(path)
      assert.equal(body.board_key,BOARD_KEY)
      if(path.endsWith('/report')){
        assert.equal(body.update_policy,'ACCUMULATE')
        assert.equal(body.score,10)
        assert.equal(body.player_name,'广东')
        data.push({player_id:'winner',player_name:body.player_name,extra:body.extra,score:body.score})
        return {code:'OK',data:{}}
      }
      assert.equal(path,'/api/leaderboard/query')
      assert.equal(body.include_self,true)
      return {code:'OK',data:{total:data.length,items:data,self:data.at(-1)}}
    }
  }
  const board=new ProvinceBoard(service,()=>{})
  board.credit(a.results[0],'match','广东')
  board.credit(b.results[0],'match','辽宁')
  await board.open()
  assert.equal(a.results[0].credit,'confirmed')
  assert.equal(board.view.players,3)
  assert.equal(board.view.mine,10)
  assert.equal(board.view.mineArea,'广东')
  assert.equal(board.view.rows.find(x=>x.province==='广东').points,1530)
  assert.equal(board.view.rows.find(x=>x.province==='山西').rank,1)
  assert.equal(requests.length,2)
  board.dispose()
  room.onDispose()
})
