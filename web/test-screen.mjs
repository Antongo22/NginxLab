import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {cpSync, mkdtempSync, rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {full,lessonPlan} from './src/deck.js'

// Never open the server in the learner's checkout.
const root=fileURLToPath(new URL('../',import.meta.url))
const tmp=mkdtempSync(join(tmpdir(),'nginxlab-screen-'))
let server,browser
try{
 for(const name of ['lab','tools','lessons','starters','web/index.html','web/dist']){
  cpSync(join(root,name),join(tmp,name),{recursive:true})
 }
 cpSync(join(tmp,'starters'),join(tmp,'work'),{recursive:true})
 const port=String(20000+process.pid%20000)
 server=spawn('./lab',['web','--port',port],{cwd:tmp,stdio:['ignore','pipe','inherit']})
 const ready=await Promise.race([once(server.stdout,'data'),once(server,'exit')])
 assert.match(String(ready[0]),/http:/)
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined})
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',error=>errors.push(String(error)))
 for(const [route,pages] of [['show/start/1',full],['class/1',lessonPlan]]){
  await page.goto('http://127.0.0.1:'+port+'/#'+route)
  await page.waitForSelector('#slideTitle',{timeout:5000})
  await page.evaluate(()=>document.fonts.ready)
  let states=0
  for(const item of pages){
   const result=await page.evaluate(()=>{
    const el=id=>document.getElementById(id)
    const title=el('slideTitle').textContent
    const problems=new Set()
    let count=0
    function measure(){
     count++
     if(el('docScroll').scrollHeight>el('docScroll').clientHeight+1)problems.add('height')
     for(const node of document.querySelectorAll('#docPage *, .d-head, .d-top, .d-foot, #docSteps')){
      if(node.clientWidth && node.scrollWidth>node.clientWidth+2)problems.add('width '+(node.id||node.className||node.tagName))
     }
    }
    measure()
    el('docReveal').click()
    measure()
    if(el('syntaxExample')){
     el('syntaxExample').click()
     measure()
     el('syntaxExplain').click()
    }
    const groups=document.querySelectorAll('.map-controls [role=group]')
    function visit(i){
     if(i===groups.length){
      measure()
      const current=document.querySelectorAll('.map-target[aria-current=true]')
      const end=document.querySelector('.map-end')
      if(current.length!==(end?0:1))problems.add('wrong number of active routes')
      if(!end){
       const arrow=document.querySelector('.map-fork .selected polygon').getBoundingClientRect()
       const box=current[0].getBoundingClientRect()
       if(Math.abs(arrow.y+arrow.height/2-box.y-box.height/2)>2||Math.abs(arrow.right-box.left)>2)problems.add('arrow off target')
      }
      if(document.querySelector('.map-live').textContent.includes('undefined'))problems.add('missing value')
      return
     }
     for(const button of groups[i].querySelectorAll('button')){
      button.click()
      visit(i+1)
     }
    }
    if(groups.length)visit(0)
    for(const choice of document.querySelectorAll('[data-frame],[data-case],[data-reason]')){
     choice.click()
     measure()
    }
    el('docNext').click()
    return {title,count,problems:[...problems]}
   })
   assert.equal(result.title,item.title)
   if(result.problems.length)errors.push(item.title+': '+result.problems.join(', '))
   states+=result.count
  }
  assert.deepEqual(errors,[])
  console.log(route,pages.length,'slides,',states,'states fit at 1280×720')
 }
}finally{
 await browser?.close()
 if(server&&server.exitCode===null){
  const done=once(server,'exit')
  server.kill('SIGINT')
  await done
 }
 rmSync(tmp,{recursive:true,force:true})
}
