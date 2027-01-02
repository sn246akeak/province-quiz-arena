import { topics } from './QuizGame.js'
import { fighters, provinces } from './roster.js'
import { victory } from './finishers.js'
import { feedback, unanswered } from './feedback.js'

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const btn=(action,body,cls='',arg='',id='',disabled=false)=>
  '<button type="button" '+(id?'id="'+id+'" ':'')+'class="'+cls+'" data-act="'+action+'" data-value="'+esc(arg)+'"'+(disabled?' disabled':'')+'>'+body+'</button>'
const icon=k=>'<i class="mini" style="--col:'+k+'"></i>'
const avatar=p=>{
  const i=provinces.indexOf(p)
  return '<i class="face" style="--col:'+i%7+';--row:'+Math.floor(i/7)+'"></i>'
}
const title=(label,back='back')=>'<header class="pageTop">'+btn(back,'‹ 返回','small dock')+'<h2 class="dock">'+label+'</h2></header>'
const outcome=r=>r.outcome>0?'胜利':r.outcome<0?'惜败':'平局'
const player=p=>p+' · '+fighters[p].name
function arena(g,labels) {
  return '<div class="ring"><div id="arena" aria-label="像素擂台"></div><b class="vs" aria-hidden="true">VS</b>'+
    '<div class="rivals">'+labels+'</div></div>'
}
function regionText(s){
  return s.ipProvince?s.ipProvince+'赛区 · IP':['checking','waiting'].includes(s.regionState)?'识别赛区中':'自选赛区'
}
function board(s){
  const v=s.board.view
  const area=s.ipProvince
  const reload=btn('reload','重新加载游戏','yellow wide')
  const retry=btn('refreshBoard','重试','yellow wide','','retry-board')
  let main=''
  if(v.state==='offline')main='<div class="board-placeholder"><h3>平台连接失败</h3><p>请在游点灵中打开游戏，登录后查看省份榜。</p>'+reload+'</div>'
  else if(v.state==='error')main='<div class="board-placeholder"><h3>未能获取在线成绩</h3><p>网络繁忙，请稍后重试。</p>'+retry+'</div>'
  else if(v.state!=='ready')main='<div class="board-placeholder" role="status"><b class="pulse">•••</b><p>正在读取游点灵云榜…</p></div>'
  else {
    const current=v.rows.find(r=>r.province===area)
    const legend=v.partial?'仅汇总云榜返回的 '+v.players+' 位贡献者':v.players?v.players+' 位玩家已贡献':'还没有跨省胜场，等你拿下首胜'
    const standings=v.rows.map(r=>'<li class="team'+(r.province===area?' local':'')+'">'+
      '<span class="place p'+r.rank+'">'+(r.rank||'—')+'</span>'+avatar(r.province)+
      '<div><strong>'+r.province+(r.province===area?' <i>本区</i>':'')+'</strong><small>'+fighters[r.province].name+'</small></div>'+
      '<b>'+(r.points?r.points+' 分':'—')+'</b></li>').join('')
    main='<div class="board-top"><div><small>'+ (current?current.province+'赛区':'我的赛区')+'</small><b>'+
      (current?.rank?'第 '+current.rank+' 名':current?'暂未上榜':'未识别')+'</b></div><div><small>我的贡献'+(v.mineArea?' · '+v.mineArea:'')+'</small><b>'+v.mine+' 分</b></div>'+
      btn('refreshBoard','刷新','small','','refresh-board')+'</div><p class="board-caption">'+legend+'</p>'+
      '<ol class="standings">'+standings+'</ol>'
  }
  return '<div class="page sheet">'+title('省份排行榜')+'<section class="panel scroll ranks">'+
    '<div class="caption"><strong>全国擂台</strong><span>跨省真人匹配获胜 +10 分</span></div>'+main+'</section></div>'
}
function searching(s){
  const p=s.net.search?.selection.province||s.selection(true).province
  return '<div class="page split waiting searching"><section class="spot"><h2 class="dock">快速匹配</h2>'+
    arena(s,'<span class="name red">'+player(p)+'</span><span class="name blue">等待对手</span>')+
    '</section><section class="panel queue">'+
    '<div class="tag">'+(s.net.search?.selection.mode||s.mode)+'题库 <b>✦</b> '+regionText(s)+'</div>'+
    '<h3 role="status">'+esc(s.searchText)+'</h3><div class="finder" aria-hidden="true"><i></i></div>'+
    '<p class="hint" id="search-time">优先跨省真人，暂无对手时匹配机器人</p>'+
    btn('cancelSearch','取消匹配','wide','','cancel-match',s.cancelling)+'</section></div>'
}
function points(r){
  if(r.kind==='好友')return ''
  let copy='机器人对战不计入省榜'
  if(r.kind==='匹配'){
    if(r.forfeit)copy='提前离场，本局不计分'
    else if(!r.ranked)copy=r.home===r.away?'同省对战，本局不计分':'未识别双方赛区，本局不计分'
    else if(r.outcome!==1)copy='跨省匹配获胜可为家乡加分'
    else copy=r.credit==='confirmed'?r.home+'队 +10 分 · 已计入省榜':
      r.credit==='sending'?'正在同步省份积分…':'积分尚未确认，请查阅云榜'
  }
  return '<p class="points" role="status">'+copy+'</p>'
}
function home(s){
  const left=btn('picker',player(s.home)+' ▾','name red','','choose')
  const right='<span class="name blue">等你来战</span>'
  return '<div class="page home split"><section class="spot">'+
    '<header class="brand"><img class="dock" src="'+s.mark+'" alt="答题拳手"><div class="titleText dock"><div class="tag"><i></i> '+regionText(s)+' <b>✦</b> 五题决胜</div><h1>信不信你答不过我</h1></div></header>'+
    arena(s,left+right)+'</section><section class="panel menu">'+
    '<div class="caption"><strong>选个题库</strong><span>每题 12 秒</span></div>'+
    '<div class="topics">'+topics.map((t,i)=>btn('topic',icon(i)+t,t===s.mode?'chosen':'',t,'topic-'+i)).join('')+'</div>'+
    '<div class="starts">'+btn('match','快速匹配 <b>›</b>','primary','','match')+btn('lobby','好友对战','yellow','','friends')+'</div>'+
    '<p class="lead">优先匹配真人，暂无对手时匹配机器人</p>'+
    '<div class="foot">'+btn('board','<span class="medal" aria-hidden="true">★</span>省份榜','flat leaderboard','','province-board')+btn('stats',icon(10)+'战绩','flat')+btn('help',icon(11)+'玩法','flat')+'</div>'+
    '</section></div>'
}
function picker(s){
  return '<div class="page sheet">'+title('选择代表角色')+'<div class="panel scroll">'+
    '<div class="region-line"><div><strong>'+regionText(s)+'</strong><small>'+(s.ipProvince?'匹配使用 IP 赛区，好友赛可自选角色。':'未识别时可自选角色，本局不计入省榜。')+'</small></div>'+
    btn('locate',s.regionState==='checking'?'识别中':'重新识别','small','','locate',s.regionState==='checking')+'</div><div class="roster">'+
    provinces.map(p=>btn('choose',avatar(p)+'<span>'+p+'<small>'+fighters[p].name+'</small></span>',p===s.home?'chosen':'',p,'pick-'+fighters[p].id)).join('')+'</div></div></div>'
}
function help(){
  return '<div class="page sheet">'+title('玩法说明')+'<article class="panel scroll rules">'+[
    ['快选快打','选一个题库，点「快速匹配」。先找同题库的在线玩家，优先跨省。擂台等待约 8 秒还没人来，就由机器人接战。网络不可用时直接匹配机器人。'],
    ['为家乡拿分','进入游戏后，按网络出口 IP 自动选择赛区。跨省真人匹配双方都识别成功，正常打完的胜方加 10 分。省榜按玩家最近获胜的赛区汇总累计贡献。同省、好友、机器人和提前退出均不计分。'],
    ['赛区与角色','点擂台左下角切换好友赛角色。快速匹配优先用 IP 赛区，未识别时可以自选角色。通过 IPIP 获取出口地址，连接失败时尝试 ipify。游戏在本机查询省份，不保存 IP。移动网络或代理可能影响结果。'],
    ['好友对战','同一版本的好友可以在房间列表加入你的擂台。双方就绪后开战，题库由房主选定。等候房间保留 10 分钟，断线请在 15 秒内重连。'],
    ['抢答即出招','每题 12 秒。点 A、B、C、D，或按对应字母、数字 1 至 4。第一个有效答案立即锁定本题，答对进攻，答错对方反击。双方超时不扣血。'],
    ['五题决胜','双方各 100 血，每次命中扣 25 血。血量归零立即落败，最多 5 题，余血高者胜，同血量平局。结束后可重看终结和逐题复盘。'],
  ].map(([k,v],i)=>'<h3>'+icon(i)+k+'</h3><p>'+v+'</p>').join('')+'</article></div>'
}
function lobby(s) {
  const n=s.net,blocked=!!n.busy||!n.ready||!!n.seat
  const tools=n.seat?btn(n.original?'recover':'rejoin',n.original?'恢复原房':'重新连接','yellow','','',!!n.busy)+
    btn('release','先退出','', '', '',!!n.busy):btn('create',n.busy?'请稍候…':'创建房间','primary','','create',blocked)+btn('refresh','刷新','', '', '',!!n.busy||n.checking)
  const rows=n.rows.map((r,i)=>'<li><div><strong>'+esc(r.title)+'</strong><small>'+esc(r.count)+' / '+esc(r.capacity)+' 人</small></div>'+
    btn('join',r.closed?'已结束':r.full?'已满':r.preparing?'准备中':'加入','yellow',r.id,'join-'+i,blocked||r.full||r.preparing||r.closed)+'</li>').join('')
  return '<div class="page sheet">'+title('好友对战')+'<div class="panel scroll"><div class="room-title">'+avatar(s.home)+'<div><b>'+player(s.home)+'</b><small>房主题库 · '+s.mode+'</small></div></div>'+
    '<div class="actions">'+tools+'</div><p class="hint">朋友打开同一版本，在下方列表中点「加入」。</p>'+
    '<div class="caption"><strong>房间列表</strong><span>双人擂台</span></div>'+
    (n.busy||n.error||n.info||n.listError?'<p class="notice" role="status">'+esc(n.busy||n.error||n.info||n.listError)+'</p>':'')+
    (rows?'<ul class="room-list">'+rows+'</ul>':n.ready&&n.signature&&!n.listError?'<p class="empty">当前版本暂无房间</p>':'')+
    (!n.ready && !n.seat?btn('match','快速匹配','yellow wide','','match'):'')+'</div></div>'
}
function waiting(s){
  const r=s.room, other=r.other?.province
  if(r.quick)return '<div class="page split waiting"><section class="spot"><h2 class="dock">已匹配真人</h2>'+
    arena(s,'<span class="name red">'+player(r.mine.province||s.home)+'</span><span class="name blue">'+(other?player(other):'对手准备中')+'</span>')+
    '</section><section class="panel"><h3>'+r.mode+' · 正在准备对战</h3><p>双方就绪后自动开始</p>'+btn('cancelRoom','取消匹配','wide')+'</section></div>'
  return '<div class="page split waiting"><section class="spot"><h2 class="dock">等待好友应战</h2>'+
    arena(s,'<span class="name red">'+player(r.mine.province||s.home)+'</span><span class="name blue">'+(other?player(other):'等待好友')+'</span>')+
    '</section><section class="panel"><h3>'+r.mode+'题库 · '+(r.other?.session?'双方就位':'等待加入')+'</h3>'+
    '<p>让好友在本版房间列表找到「'+esc(s.net.roomTitle || (r.mine.province||s.home)+' · '+r.mode+'擂台')+'」，点加入即可。</p>'+
    '<p class="hint" id="expires"></p>'+btn('cancelRoom','离开房间','wide')+'</section></div>'
}
function battle(s){
  const g=s.current, reveal=g.phase==='reveal'
  const hud=(p,i)=>'<div class="hp side'+i+'"><strong>'+p+' · '+fighters[p].name+'</strong><div><i style="width:'+g.hp[i]+'%"></i><b>'+g.hp[i]+'</b></div></div>'
  const msg=reveal?feedback(g):g.offline?'对方断线，等待重连':g.pending?'正在判定抢答…':
    g.kind==='机器人' && !g.round?(s.botReason==='暂时没有其他玩家'?'暂无真人，已匹配机器人':'联机暂不可用，机器人接战'):
    '抢先答对就进攻，答错会被反击！'
  const answers=g.o.map((v,i)=>{
    const mine=g.pick===i || g.choice===i
    const tagged=reveal&&g.choices[1]===i
    const cls=(reveal&&g.key===i?'correct':mine?(reveal?'mistake':'picked'):'')
    return btn('pick','<b>'+'ABCD'[i]+'</b><span>'+esc(v)+'</span>'+(tagged?'<small>对手</small>':'')+(reveal&&g.key===i?'<em>✓</em>':''),cls,i,'answer'+i,reveal||g.pick!=null||g.pending)
  }).join('')
  const hit=reveal&&g.attacker!=null?'<div class="hit">'+(g.counter?'反击 · ':'')+fighters[g.attacker?g.away:g.home].move+'  −'+g.damage+'</div>':''
  return '<div class="page split fight"><section class="spot">'+
    '<header class="status">'+btn('leave','‹ 退出','dock small','','exit')+'<strong id="match-kind" class="dock">'+g.kind+' · '+g.mode+'</strong><span class="dock" id="round">第 '+(g.round+1)+' / '+g.rounds+' 题</span></header>'+
    '<div class="ring live"><div id="arena" aria-label="抢答对战"></div><div class="hud">'+hud(g.home,0)+'<time id="clock">12</time>'+hud(g.away,1)+'</div>'+hit+'<div class="timer"><i id="time-bar"></i></div></div></section>'+
    '<section class="panel quiz"><div class="question"><span>'+g.cat+'</span><h2>'+esc(g.q)+'</h2></div>'+
    '<div class="answers">'+answers+'</div><div class="response" role="status"><strong>'+msg+'</strong>'+
    (reveal && g.note?'<small>'+esc(g.note)+'</small>':'')+'</div></section></div>'
}
function results(s){
  const r=s.receipt
  return '<div class="page split results"><section class="spot"><h2 class="dock big">'+(r.forfeit?r.forfeit:'本局'+outcome(r))+'</h2>'+
    arena(s,'<span class="name red">'+player(r.home)+'</span><span class="name blue">'+player(r.away)+'</span>')+
    '</section><section class="panel summary"><div class="tag">'+r.kind+' · '+r.mode+' · 剩余血量</div><h2 class="score">'+r.score+' <i>:</i> '+r.other+'</h2>'+
    '<p>命中 '+r.right+' 题　作答 '+r.attempts+' 题　共 '+r.total+' 题</p>'+points(r)+
    '<div class="actions">'+(victory(r)?btn('replay','重看终结','flat'):'')+btn('review','逐题复盘','flat','last')+'</div>'+
    '<div class="actions">'+btn('back','返回大厅','','','home')+btn('rematch','再来一局','yellow','','rematch')+'</div></section></div>'
}
function review(s){
  const r=s.detail
  return '<div class="page sheet">'+title('逐题复盘','return')+'<div class="panel scroll record"><h3>'+r.home+' '+r.score+' ︰ '+r.other+' '+r.away+'</h3>'+
    (victory(r)?btn('replay','重看终结','wide yellow'):'')+
    (r.review.length?r.review.map((q,i)=>'<article><h4>'+(i+1)+'. '+esc(q.q)+'</h4><p>我方　'+esc(q.mine==null?unanswered(q):q.o[q.mine])+'</p>'+
      '<p>对方　'+esc(q.theirs==null?unanswered(q):q.o[q.theirs])+'</p><p class="right">答案　'+esc(q.o[q.key])+'</p>'+
      (q.note?'<small>'+esc(q.note)+'</small>':'')+'</article>').join(''):'<p class="empty">本局还没有完成的题目</p>')+'</div></div>'
}
function stats(s){
  const won=s.history.filter(r=>r.outcome>0).length
  return '<div class="page sheet">'+title('我的战绩')+'<div class="panel scroll record"><h3>最近 '+s.history.length+' 场 · '+won+' 胜</h3>'+
    '<p class="hint">本次游戏保留最近 15 场，点开可逐题复盘。</p>'+
    (s.history.length?s.history.map((r,i)=>btn('review',avatar(r.home)+'<span>'+r.home+' 对 '+r.away+'<small>'+r.kind+' · '+r.mode+'</small></span><b>'+r.score+' : '+r.other+'</b><strong>'+outcome(r)+'</strong>','history',i)).join(''):'<p class="empty">选个题库，开打第一局！</p>')+'</div></div>'
}
export function markup(s){
  const build={home,board,search:searching,picker,help,lobby,room:waiting,game:battle,review,stats,end:results,finale:()=>'<button id="skip" data-act="skip" aria-label="点击跳过终结动画"></button>'}
  let overlay=''
  if(s.modal)overlay='<h2>退出对战？</h2><p>提前退出会判负。</p><div class="actions">'+btn('continue','继续比赛','yellow')+btn('quit','确认退出')+'</div>'
  if(s.failure)overlay='<h2>资源加载中断</h2><p>'+s.failure+'</p><div class="actions">'+btn('retry','重试','yellow','','retry')+(s.screen==='room'?btn('cancelRoom','离开房间'):btn('back','返回大厅'))+'</div>'
  if(s.busy)overlay='<p>选手正在上场…</p>'
  return build[s.screen](s)+(overlay?'<div class="overlay"><section class="panel" role="dialog" aria-modal="true">'+overlay+'</section></div>':'')
}
