import { QuizGame } from './QuizGame.js'
import { markup } from './ui.js'
import { fighters } from './roster.js'
import { paintArena } from './arena.js'
import { paintFinale } from './finale.js'

export function createQuiz({images,base,url,loader,signal,markup:show}) {
  let serial=0
  const resident=new Set()
  const ensure=async(home,away)=>{
    const run=++serial
    const ids=[...new Set([fighters[home].id,fighters[away].id])]
    const wanted=ids.flatMap(k=>[k,'finish-'+k])
    const toLoad=wanted.filter(k=>!images[k])
    const request=new AbortController()
    const cancel=()=>request.abort()
    signal.addEventListener('abort',cancel,{once:true})
    const limit=setTimeout(cancel,20000)
    let bitmaps
    try{
      bitmaps=await Promise.all(toLoad.map(k=>loader.load(url(k),{signal:request.signal})))
    }catch(error){
      cancel()
      for(const k of toLoad)loader.release(url(k))
      throw error
    }finally{
      clearTimeout(limit)
      signal.removeEventListener('abort',cancel)
    }
    if(signal.aborted || run!==serial)return
    // Never keep a gallery of 34 decoded combat sheets on mobile.
    for(const k of resident)if(!wanted.includes(k)){
      loader.release(url(k)); resident.delete(k); delete images[k]
    }
    toLoad.forEach((k,i)=>{images[k]=bitmaps[i];if(!base.includes(k))resident.add(k)})
  }
  const model=new QuizGame(s=>show(markup(s)),ensure)
  model.mark=url('mark')
  model.update()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  function draw(ctx,area,now,safe){
    if(model.screen==='finale'){
      paintFinale(ctx,ctx.canvas.width,ctx.canvas.height,model.finale,images,now-model.finaleAt,reduced,safe)
    } else if(area){
      const {x,y,width:w,height:h}=area
      ctx.translate(x,y)
      const radius=Math.min(w*.05,h*.12)
      ctx.beginPath()
      if(ctx.roundRect)ctx.roundRect(0,0,w,h,radius)
      else ctx.rect(0,0,w,h)
      ctx.clip()
      paintArena(ctx,w,h,{...model.stage(),lobbyFloor:area.lobbyFloor},images,now,reduced)
    }
  }
  return {model,act:(a,v)=>model.act(a,v),draw}
}
