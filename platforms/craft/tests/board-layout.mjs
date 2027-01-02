import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const [game,repo,out]=process.argv.slice(2).map(s=>resolve(s))
mkdirSync(out,{recursive:true})
const {launchBrowser}=await import(pathToFileURL(resolve(repo,'test/support.js')))
const {createServer}=await import(pathToFileURL(createRequire(resolve(game,'package.json')).resolve('vite')))
const server=await createServer({root:game,server:{host:'127.0.0.1',port:0,open:false},logLevel:'error'})
let browser
try{
 await server.listen()
 browser=await launchBrowser()
 const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
 p.setDefaultTimeout(13000)
 await p.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?launchPlatform=pc')
 await p.locator('#province-board').click()
 await p.locator('.ranks').waitFor()
 const renderBoard=async empty=>p.evaluate(async empty=>{
   // Isolated DOM fixture only. No platform identity, no cloud requests.
   const {markup}=await import('/src/arena/ui.js')
   const {aggregate}=await import('/src/multiplayer/ProvinceBoard.js')
   const areas=empty?[]:['广东','内蒙古','黑龙江','陕西','香港','上海','山东','北京']
   const items=areas.map((name,i)=>({player_id:'test-'+i,player_name:name,score:330-i*10}))
   const s={screen:'board',ipProvince:'内蒙古',board:{view:{state:'ready',...aggregate({items,self:items[1],total:empty?0:20})}}}
   const box=document.createElement('section')
   box.innerHTML=markup(s)
   document.querySelector('.ranks').replaceWith(box.querySelector('.ranks'))
   await document.fonts.ready
 },empty)
 await renderBoard(true)
 assert.deepEqual(await p.locator('.team b').allTextContents(),Array(34).fill('1500 分'))
 assert.match(await p.locator('.board-top').innerText(),/内蒙古 · 并列第 1 名\s+1500 分\s+我的贡献\s+0 分/)
 await p.screenshot({type:'jpeg',quality:90,path:resolve(out,'fixture-starting-board.jpg')})
 await renderBoard(false)
 assert.equal(await p.locator('.team').count(),34)
 assert.match(await p.locator('.team.local').innerText(),/内蒙古/)
 assert.equal(await p.locator('.team.local b').innerText(),'1820 分')
 assert.equal(await p.locator('.team:last-child b').innerText(),'1500 分')
 assert.match(await p.locator('.board-caption').innerText(),/仅汇总/)
 for(const [width,height] of [[320,568],[390,844],[900,1600],[568,320],[1920,1080]]){
   await p.setViewportSize({width,height})
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
   const result=await p.evaluate(()=>{
     const ranks=document.querySelector('.ranks')
     ranks.scrollTop=0
     const status=document.querySelector('.board-top')
     const last=ranks.querySelector('.team:last-child')
     const button=ranks.querySelector('#refresh-board')
     const rect=button.getBoundingClientRect()
     const visible=button.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2))
     const first=status.innerText.includes('1820 分') && status.innerText.includes('320 分')
     ranks.scrollTop=ranks.scrollHeight
     const reachesLast=last.getBoundingClientRect().bottom<=ranks.getBoundingClientRect().bottom
     ranks.scrollTop=0
     return {visible,first,reachesLast,widthOverflow:ranks.scrollWidth-ranks.clientWidth}
   })
   console.log(width,height,result)
   await p.screenshot({type:'jpeg',quality:86,path:resolve(out,'fixture-board-'+width+'.jpg')})
   assert(result.visible && result.first && result.reachesLast && result.widthOverflow<2)
 }
}finally{await browser?.close();await server.close()}
