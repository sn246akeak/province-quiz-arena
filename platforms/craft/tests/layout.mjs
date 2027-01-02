import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
const [game,repo,out='.',mode='']=process.argv.slice(2)
mkdirSync(out,{recursive:true})
const {launchBrowser}=await import(pathToFileURL(resolve(repo,'test/support.js')))
const requireGame=createRequire(resolve(game,'package.json'))
const {preview}=await import(pathToFileURL(requireGame.resolve('vite')))
const vite=await preview({root:resolve(game),configFile:false,preview:{host:'127.0.0.1',port:0,open:false},logLevel:'error'})
let browser
const errors=[]
const sizes=[[900,1600],[1080,1920],[1920,1080],[1366,768],[1024,768],[852,393],[667,375],[568,320],[320,568],[360,640],[375,667],[390,844],[412,915],[800,800],[500,900],[1700,720],[1080,1620],[799,800],[801,800],[1080,1080],[600,600],[1245,1599]]
const shots=new Set([0,2,4,7,8,11,13,15])
const file=name=>resolve(out,name)
try{
 browser=await launchBrowser()
 const p=await browser.newPage({viewport:{width:900,height:1600},reducedMotion:'reduce'})
 p.setDefaultTimeout(7000)
 p.on('pageerror',err=>errors.push(err.message.slice(0,120)))
 const check=async(label,{all=true,extras=[]}={})=>{
   for(const [i,[width,height]] of sizes.entries()){
     if(!all && ![0,2,7,8,11].includes(i))continue
     await p.setViewportSize({width,height})
     await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
     const data=await p.evaluate(extras=>{
       const rect=sel=>document.querySelector(sel)?.getBoundingClientRect()
       const round=Math.round
       const within=(el,r)=>r.x>=-1 && r.y>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1
       const tests=Array.from(document.querySelectorAll('.page:not(.sheet) button,.name,.ring,.hud,.question,.response,.hit,.page .score,.pageTop,.pageTop button,.page .panel,.status,'+['.sheet .caption',...extras].join(',')))
       const failures=[]
       for(const e of tests){
          const box=e.getBoundingClientRect()
          if(!box.width)continue
          const name=e.id||e.className||e.textContent.slice(0,8)
          if(!within(e,box))failures.push('bounds '+name+' '+[box.x,box.y,box.right,box.bottom].map(round))
          if(e.tagName==='BUTTON' && !e.disabled && !e.closest('.scroll')){
            if(Math.min(box.height,box.width)<39.75)failures.push('small '+name+' '+round(Math.min(box.height,box.width)))
            const el=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2)
            if(!e.contains(el))failures.push('blocked '+name)
          }
          if(!e.classList.contains('scroll')&&e.scrollWidth>e.clientWidth+3 && e.clientWidth)failures.push('clip '+name)
       }
       const w=rect('.ring'),a=rect('.status')||w,b=rect('.panel')
       if(document.querySelector('.home')){
         if(innerWidth>=innerHeight && innerWidth>=535){
           if(w.right>=b.left || Math.abs(w.height-b.height)>1)failures.push('home columns')
         }else if(w.bottom>=b.top || w.height<innerHeight*.32)failures.push('home rows')
       }
       const dims=o=>o?[o.x,o.y,o.width,o.height].map(round):null
       const fraction=(a&&b&&w)?[Math.round((Math.max(w.right,b.right)-Math.min(w.x,b.x))/innerWidth*100),Math.round((Math.max(w.bottom,b.bottom)-Math.min(a.top,b.top))/innerHeight*100)]:null
       return {ring:dims(w),panel:dims(b),fill:fraction,failures}
     },extras)
     if(data.failures.length)errors.push([label,width,height,data.failures])
     if(i<3)console.log(label,width,height,JSON.stringify(data))
     if(shots.has(i))await p.screenshot({type:'jpeg',quality:90,path:file(label+'-'+width+'x'+height+'.jpg')})
   }
 }
 const at=sel=>p.locator(sel).first()
 const click=async(sel,shown)=>{await at(sel).click();if(shown)await at(shown).waitFor()}
 await p.goto('http://127.0.0.1:'+vite.httpServer.address().port+'/?launchPlatform=pc')
 await at('#match').waitFor()
 await p.evaluate(()=>document.fonts.ready)
 assert.equal(await p.locator('.home .brand,.home .lead,.home header,.home h1').count(),0)
 assert.doesNotMatch(await at('.home').innerText(),/单人练习|单人训练|训练模式|优先匹配真人|暂无对手|五题决胜|信不信你答不过我/)
 await check('home')
 await click('#province-board','.board-placeholder')
 await at('[data-act=reload]').waitFor()
 await check('offline',{all:false})
 await click('[data-act=back]','#friends')
 await click('#friends','#create')
 await click('[data-act=back]','#match')
 await click('#choose','#pick-ha')
 await click('#pick-ha','#match')
 await click('#topic-7')
 await click('#match','#cancel-match')
 await click('#cancel-match','#match')
 await click('#match','#answer0')
 assert.match(await at('#match-kind').innerText(),/机器人/)
 await check('match')
 await p.setViewportSize({width:900,height:1600})
 await click('#exit','[data-act=quit]')
 await click('[data-act=quit]','#home')
 await click('#home','#match')
 await click('#match','#answer0')
 const qbank=JSON.parse(readFileSync(resolve(game,'src/arena/robot-questions.json'),'utf8'))
 for(let n=1;n<=4;n++){
   await at('#answer0:enabled').waitFor()
   const q=await at('.question h2').innerText()
   const opts=await p.locator('.answers button span').allTextContents()
   const idx=opts.indexOf(qbank.find(row=>row.q===q).o[0])
   assert(idx>=0)
   if(n%2)await p.keyboard.press('abcd'[idx]);else await click('#answer'+idx)
   await at('.correct').waitFor()
   assert.match(await at('.response').innerText(),/你抢答正确/)
 }
 await at('#skip').waitFor()
 await p.waitForTimeout(700)
 await p.screenshot({type:'jpeg',quality:90,path:file('finale-900x1600.jpg')})
 await click('#skip','#rematch')
 assert.match(await at('.score').innerText(),/100\s*:\s*0/)
 assert.match(await at('.points').innerText(),/不计/)
 await check('result',{all:false})
 await click('[data-act=review]','.record')
 assert.equal(await p.locator('.record article').count(),4)
 await click('[data-act=return]','#rematch')
 await click('#rematch','#answer0')
 await click('#exit','[data-act=quit]')
 await click('[data-act=quit]','#home')
 await click('#home','#match')
 console.log('PASS cancel, bot, letter and click controls, KO, recap and rematch')
} catch(error){errors.push(error.message.slice(0,500));console.log(error.stack?.slice(0,700))}
finally{
 await browser?.close();await vite.close()
 writeFileSync(file('geometry.json'),JSON.stringify(errors,null,2))
 console.log('ISSUES',JSON.stringify(errors).slice(0,2300))
 if(errors.length)process.exitCode=1
}
