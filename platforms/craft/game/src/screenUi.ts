import Phaser from 'phaser'
import { getUiStage } from './display/ui-stage'
import { layoutTopHudPanels, type CssRect } from './display/host-viewport'
import { slotUrl } from './scenes/LoadScene'
import { createAssetLoader, resolveAssetUrl } from '../runtime/lightgame/1.1.0/tools/assets.mjs'
import palette from '../configs/game.json'
import runtime from '../game-runtime.json'
import { createQuiz } from './arena/screen.js'

// Phaser owns the real frame, scene and textures. UI geometry is measured in
// the same display transform for both input and the clipped pixel-art arena.
export function mountScreenUi(scene: Phaser.Scene) {
  const ui=getUiStage()
  const container=document.querySelector<HTMLElement>('#game')!
  const modalRoot=ui.layer('panel')
  const root=document.createElement('main')
  root.id='quiz'
  modalRoot.appendChild(root)
  container.style.backgroundColor=palette.background
  const canvas=scene.game.canvas
  const ctx=canvas.getContext('2d')!
  const options={cdnBaseUrl:runtime.cdnBase, baseUrl:document.baseURI}
  const loader=createAssetLoader({...options,concurrency:4})
  const images:Record<string,CanvasImageSource>={}
  const base=['stage','icons','portraits','mark','gd','ln','finish-gd','finish-ln']
  for(const key of base)images[key]=scene.textures.get(key).getSourceImage() as HTMLImageElement
  const url=(key:string)=>resolveAssetUrl(slotUrl(key),options)
  root.style.setProperty('--icons','url("'+url('icons')+'")')
  root.style.setProperty('--portraits','url("'+url('portraits')+'")')
  const lifetime=new AbortController()
  const {signal}=lifetime
  let host:CssRect[]=scene.registry.get('hostRects')||[]
  let arena:(CssRect & {lobbyFloor?:number})|null=null
  let dirty=true
  let occupied=0
  let scroll:HTMLElement|null=null
  let clock:HTMLElement|null=null
  let bar:HTMLElement|null=null
  let expires:HTMLElement|null=null
  let searchTime:HTMLElement|null=null
  let prevClock=''
  let needLayout=0
  const inset={top:0,right:0,bottom:0,left:0}
  const measure=document.createElement('i')
  measure.style.cssText='position:absolute;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);'
  container.appendChild(measure)
  function layout(){
    if(signal.aborted || !ui.scale)return
    dirty=false
    const factor=1/ui.scale
    // The PC host may render its 1080x1920 iframe at a fraction of its
    // nominal CSS size. Fill the actual fitted stage instead of freezing the
    // whole game at a 480 CSS-pixel mobile column. Phaser and DOM still share
    // one transform, offsets remain in actual CSS pixels.
    const fitW=ui.logical.logicW*ui.scale,fitH=ui.logical.logicH*ui.scale
    const landscape=ui.logical.orientation==='landscape'
    const expansion=landscape?Math.min(fitW/1000,fitH/550):Math.min(fitW/413,fitH/755)
    const rem=10*factor*Math.max(1,expansion)
    document.documentElement.style.fontSize=rem+'px'
    const rect=container.getBoundingClientRect()
    const c=canvas.getBoundingClientRect()
    const scaleX=canvas.width/c.width,scaleY=canvas.height/c.height
    const viewport=ui.stage.getBoundingClientRect()
    const safe=getComputedStyle(measure)
    const boundaries={top:viewport.top-rect.top,right:rect.right-viewport.right,
      bottom:rect.bottom-viewport.bottom,left:viewport.left-rect.left}
    for(const side of ['top','right','bottom','left'] as const) {
      const edge=Math.max(0,parseFloat(safe.getPropertyValue('padding-'+side)) - boundaries[side])
      root.style.setProperty('--safe-'+side,(edge*factor)+'px')
      inset[side]=edge*factor
    }
    const dock=Array.from(root.querySelectorAll<HTMLElement>('.dock'))
    const forbidden=container.dataset.platform==='mobile'?host:[]
    const bounds={x:viewport.left-rect.left,y:viewport.top-rect.top,width:viewport.width,height:viewport.height}
    layoutTopHudPanels(container,dock,forbidden,{uiScale:ui.scale,bounds,
      orientation:ui.logical.orientation,gap:4})
    const target=root.querySelector<HTMLElement>('#arena')
    if(target && root.querySelector('.brand')){
      const ring=target.parentElement!
      // Keep header artwork and its lettering clear of the top border without shifting the topic panel.
      ring.style.marginTop=''
      ring.style.flexBasis=''
      const top=ring.getBoundingClientRect().top
      const clear=Math.max(0,...dock.map(d=>d.getBoundingClientRect().bottom+7-top))
      if(clear){
        ring.style.marginTop=clear*factor+'px'
        ring.style.flexBasis='calc(28rem - '+clear*factor+'px)'
      } else ring.style.flexBasis=''
    }
    const box=target?.getBoundingClientRect()
    arena=box && box.width>0 && box.height>0 ? {x:(box.x-c.x)*scaleX,y:(box.y-c.y)*scaleY,width:box.width*scaleX,height:box.height*scaleY}:null
    // Reserve space for the actual name tags, including touch-friendly ones
    // on short phones. Coordinates here are relative to a 192-unit arena.
    const labels=root.querySelector<HTMLElement>('.rivals')
    if(arena && labels && box){
      const free=labels.getBoundingClientRect().top-box.top
      arena.lobbyFloor=Math.min(166,Math.round(192*free/box.height)-6)
    }
    // A displaced header may occupy the sky but never the fighters, health or timer.
    const hud=root.querySelector<HTMLElement>('.hud')
    if(hud && box){
      hud.style.transform=''
      const h=hud.getBoundingClientRect()
      const occupiedRects=dock.map(d=>d.getBoundingClientRect()).filter(d=>d.right>h.left && d.left<h.right)
      const shift=Math.max(0,...occupiedRects.map(d=>d.bottom+4-h.top))
      if(shift>0)hud.style.transform='translateY('+shift*factor+'px)'
      const hit=root.querySelector<HTMLElement>('.hit')
      if(hit)hit.style.top=((h.bottom+shift+4-box.top)*factor)+'px'
    }
    const sheet=root.querySelector<HTMLElement>('.sheet .scroll')
    if(sheet){
      const header=root.querySelector<HTMLElement>('.pageTop')!
      const bottom=header.getBoundingClientRect().bottom
      const pad=Math.max(0,...dock.map(e=>e.getBoundingClientRect().bottom-bottom))
      sheet.style.marginTop=pad*factor+'px'
    }
    occupied=0
    if(!arena && forbidden.length){
      for(const obstacle of forbidden) {
        if(obstacle.y+obstacle.height<bounds.height*.3+bounds.y && obstacle.x<bounds.x+bounds.width*.8 && obstacle.x+obstacle.width>bounds.x+bounds.width*.2)
          occupied=Math.max(occupied,(obstacle.y+obstacle.height-bounds.y+4)*factor)
      }
    }
  }
  function invalidate(){
    dirty=true
    if(!needLayout)needLayout=requestAnimationFrame(()=>{needLayout=0;if(dirty)layout()})
  }
  const observer=new ResizeObserver(invalidate)
  observer.observe(ui.stage)
  observer.observe(container)
  observer.observe(canvas)
  container.addEventListener('craft:host-occlusion-changed',e=>{
    host=(e as CustomEvent).detail.rects
    invalidate()
  },{signal})
  document.fonts.ready.then(()=>{if(!signal.aborted)invalidate()})
  let oldArena:Element|null=null
  const game=createQuiz({
    images,base,url,loader,signal,
    markup(html:string){
      const previous=scroll?.scrollTop||0
      const focus=document.activeElement instanceof HTMLElement?document.activeElement.id:''
      if(oldArena)observer.unobserve(oldArena)
      root.innerHTML=html
      scroll=root.querySelector<HTMLElement>('.scroll')
      if(scroll && previous)scroll.scrollTop=previous
      if(focus && root.contains(document.getElementById(focus)))document.getElementById(focus)?.focus({preventScroll:true})
      clock=root.querySelector('#clock')
      bar=root.querySelector('#time-bar')
      expires=root.querySelector('#expires')
      searchTime=root.querySelector('#search-time')
      prevClock=''
      oldArena=root.querySelector('#arena')
      if(oldArena)observer.observe(oldArena)
      const content=root.querySelector<HTMLElement>('.page')
      if(content)content.inert=!!root.querySelector('.overlay')
      invalidate()
    }
  })
  const atHost=(e:MouseEvent|PointerEvent)=>{
    if(container.dataset.platform!=='mobile' || !host.length || !e.detail && e.type==='click' && !e.clientX && !e.clientY)return false
    const bounds=container.getBoundingClientRect()
    const x=e.clientX-bounds.left,y=e.clientY-bounds.top
    return host.some(r=>x>=r.x && x<=r.x+r.width && y>=r.y && y<=r.y+r.height)
  }
  let blocked=false
  root.addEventListener('pointerdown',event=>{blocked=atHost(event)||!event.isPrimary},{signal})
  root.addEventListener('pointercancel',()=>{blocked=true},{signal})
  root.addEventListener('click',event=>{
    const button=(event.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]')
    if(!button || button.disabled || (blocked && event.detail!==0) || atHost(event))return
    game.act(button.dataset.act,button.dataset.value)
  },{signal})
  window.addEventListener('keydown',e=>{
    if(e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.metaKey)return
    const key=e.key.toLowerCase()
    if(key==='escape') {
      if(game.model.modal)game.act('continue')
      else if(game.model.screen==='game')game.act('leave')
      else if(game.model.screen==='finale')game.act('skip')
      else if(game.model.screen==='review')game.act('return')
      else if(game.model.screen==='search')game.act('cancelSearch')
      else if(game.model.screen==='room')game.act('cancelRoom')
      else if(['lobby','stats','picker','help','board'].includes(game.model.screen))game.act('back')
    }
    const idx=['a','b','c','d'].indexOf(key)
    if(game.model.screen==='game' && (idx>=0 || /^[1-4]$/.test(key))){
      e.preventDefault()
      game.act('pick',idx>=0?idx:Number(key)-1)
    }
  },{signal})
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden){invalidate();game.model.net.send('resync')}
    blocked=true
  },{signal})
  const render=()=>{
    if(dirty)layout()
    const now=Date.now()
    if(arena || game.model.screen==='finale'){
      ctx.save()
      ctx.setTransform(1,0,0,1,0,0)
      game.draw(ctx,arena,now,{...inset,top:Math.max(inset.top,occupied)})
      ctx.restore()
    }
    const round=game.model.current
    if(round && clock && bar){
      const left=Math.max(0,round.until-now)
      const ask=round.phase==='ask'
      const value=ask?String(Math.ceil(left/1000)):'VS'
      if(value!==prevClock){
        clock.textContent=value
        clock.classList.toggle('urgent',ask&&left<3500)
        prevClock=value
      }
      bar.style.transform='scaleX('+(ask?Math.min(1,left/round.duration):1)+')'
    }
    if(searchTime && game.model.searchUntil){
      const seconds=Math.ceil(Math.max(0,game.model.searchUntil-now)/1000)
      const value=seconds>0?'优先匹配真人 · '+seconds+' 秒后由机器人接战':'正在连接对手…'
      if(value!==prevClock){searchTime.textContent=value;prevClock=value}
    }
    if(expires && game.model.room){
      const seconds=Math.ceil(Math.max(0,game.model.room.until-now)/1000)
      const value='等待剩余 '+Math.floor(seconds/60)+' 分 '+String(seconds%60).padStart(2,'0')+' 秒'
      if(value!==prevClock){expires.textContent=value;prevClock=value}
    }
  }
  scene.registry.set('quizSnapshot',()=>game.model.snapshot())
  scene.game.renderer.on(Phaser.Renderer.Events.POST_RENDER, render)
  scene.scale.on(Phaser.Scale.Events.RESIZE,invalidate)
  return {dispose:()=>{
    scene.game.renderer.off(Phaser.Renderer.Events.POST_RENDER,render)
    scene.scale.off(Phaser.Scale.Events.RESIZE,invalidate)
    scene.registry.remove('quizSnapshot')
    lifetime.abort()
    observer.disconnect()
    cancelAnimationFrame(needLayout)
    game.model.dispose()
    loader.dispose()
    root.remove()
    measure.remove()
    document.documentElement.style.fontSize=''
  }}
}
