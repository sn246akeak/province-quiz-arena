import { provinces } from '../arena/roster.js'

export function roomRows(items) {
  return items.map(item=>({
    id:item.room_id, title:String(item.title||'好友擂台').slice(0,42),
    count:item.player_count, capacity:item.max_players,
    full:item.player_count>=item.max_players,
    preparing:/preparing|starting|creating|allocating/i.test(item.status||''),
    closed:/closed|ended|finished|closing|expired/i.test(item.status||'')
  }))
}

export function roomTitle({province,mode},quick) {
  const words=['星火','红豆','闪电','烈风','飞龙','北斗','惊雷','飞星','青云','橙子','流光','晨曦']
  const suffix=words[Math.floor(Math.random()*words.length)]+Math.floor(Math.random()*90+10)
  return quick?mode+'·'+province+'·'+suffix:province+' · '+mode+'擂台 · '+suffix
}

// Use only joinable rows returned by the official quick-mode list. If two
// hosts appeared concurrently, only one can yield (strict order on room ids).
export function candidates(items,selection,ownId='',random=Math.random){
  const result=[]
  for(const room of roomRows(items)){
    if(room.full || room.preparing || room.closed || room.count!==1 || room.capacity!==2)continue
    if(ownId && room.id>=ownId)continue
    const [topic,province]=room.title.split('·')
    if(topic!==selection.mode || !provinces.includes(province))continue
    result.push({...room,priority:(province===selection.province?1:0)+random()})
  }
  return result.sort((a,b)=>a.priority-b.priority)
}
