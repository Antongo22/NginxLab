import {JSDOM} from 'jsdom'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {terms} from './src/terms.js'
import {full,lessonPlan,sections,address} from './src/deck.js'

const read=f=>readFileSync(f,'utf8')
const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',pretendToBeVisual:true,url:'https://unit.invalid/'})
const w=dom.window,d=w.document,$=id=>d.getElementById(id)
w.HTMLDialogElement.prototype.showModal ??= function(){this.open=true}
w.HTMLDialogElement.prototype.close ??= function(){this.open=false}
w.Range.prototype.getClientRects=()=>[]
w.Range.prototype.getBoundingClientRect=()=>new w.DOMRect()
w.fetch=async path=>({ok:true,json:async()=>path==='/api/state'?{passed:[]}:
 {text:read('../lessons/01.md'),files:{'site.conf':'server {}'},outputs:{}}})
try {
 w.eval(read('dist/app.js'))
 await delay(50)
 assert.deepEqual(full.filter(p=>p.visual.type==='diagram').map(p=>p.lesson),Array.from({length:15},(_,i)=>i+1))
 assert.equal(lessonPlan[13].lesson,3)
 assert.equal(lessonPlan[13].visual.type,'diagram')
 assert.equal(lessonPlan.length,45)
 assert.equal(new Set(lessonPlan.map(address)).size,45)
 assert.equal(sections.reduce((sum,s)=>sum+s.minutes,0),90)
 assert.equal(lessonPlan.reduce((s,p)=>s+p.minutes,0),90)
 assert.equal(new Set(full.map(address)).size,full.length)
 assert.equal(full.filter(p=>p.visual.type==='sample').length,15)
 assert.equal(full.filter(p=>p.visual.type==='syntax').length,15)
 let copied=''
 Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async text=>{copied=text}}})
 for(const s of sections)assert.equal(s.slides.split(' ').length,s.pace.length)
 $('openDocs').click()
 for(const page of full){
  assert.equal($('slideTitle').textContent,page.title)
  assert.ok(page.question && page.notes && page.answer)
  assert.ok(!d.querySelector('#docPage').textContent.includes('undefined'))
  $('docReveal').click()
  assert.equal($('docAnswer').hidden,false)
  $('docReveal').click()
  if(page.visual.type==='syntax'){
   assert.ok($('docTopic').textContent.startsWith('Урок '+page.id))
   const {text,rows,run,out}=page.visual
   assert.equal($('syntaxCode').hidden,true)
   assert.equal($('syntaxTable').querySelectorAll('tr').length,rows.length)
   $('syntaxExample').click()
   assert.equal($('syntaxTable').hidden,true)
   assert.equal($('syntaxCode').hidden,false)
   assert.equal($('syntaxExample').getAttribute('aria-pressed'),'true')
   assert.equal($('syntaxCode').querySelector('pre').textContent,text)
   assert.equal($('syntaxCode').querySelector('pre:last-child').textContent,out)
   assert.ok($('syntaxCode').textContent.includes(run))
   $('docCopy').click()
   assert.equal(copied,text)
   $('syntaxExplain').click()
   assert.equal($('syntaxTable').hidden,false)
   assert.equal($('syntaxCode').hidden,true)
  }
  if(page.visual.type==='walk'){
   const lines=page.visual.text.split('\n')
   for(let i=1;i<=lines.length;i++){
    const line=d.querySelector('[data-line="'+i+'"]')
    line.click()
    assert.ok(line.classList.contains('marked'),page.title+' line '+i)
   }
  }
  if(page.visual.type==='sample'||page.visual.type==='reason'){
   const sample=page.visual.type==='sample'
   const options=d.querySelectorAll(sample?'[data-case]':'[data-reason]')
   assert.ok(options.length>=2)
   options.forEach((button,j)=>{
    button.click()
    assert.equal(button.getAttribute('aria-pressed'),'true')
    assert.equal($('vStatus').textContent,sample?page.visual.cases[j].reason:page.visual.sentences[j])
    if(sample)assert.equal($('vResult').textContent,page.visual.cases[j].output)
   })
   $('vReset').click()
   assert.equal(options[0].getAttribute('aria-pressed'),'true')
  }
  if(page.visual.type==='diagram'){
   const button=(group,i)=>d.querySelector('[data-group="'+group+'"][data-option="'+i+'"]')
   const picked=()=>d.querySelector('.map-target[aria-current] b')?.textContent
   const first=picked()
   assert.ok(first)
   const dialog=$('mapConfigDialog')
   $('mapConfigOpen').click()
   assert.ok(dialog.open)
   d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight'}))
   assert.equal($('slideTitle').textContent,page.title)
   d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}))
   assert.ok(!dialog.open)
   assert.equal(picked(),first)
   button(0,0).focus()
   d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowDown'}))
   assert.equal(button(0,1).getAttribute('aria-pressed'),'true')
   assert.equal(d.activeElement,button(0,1))
   $('vReset').click()
   assert.equal(first,picked())
   if(page.lesson===3){
    const expected=[['200  schedule','200  campus','404','404'],['200  campus','200  campus','200  schedule','200  campus']]
    for(const [rules,answers] of expected.entries()){
     button(1,rules).click()
     for(const [name,answer] of answers.entries()){
      button(0,name).click()
      for(const src of [0,1]){
       button(2,src).click()
       assert.equal(picked(),answer)
       const nums=Array.from(d.querySelectorAll('.map-num'),el=>+el.textContent)
       const site=name===1?[8,9]:name===(rules?2:0)?[14,15]:[2,3]
       assert.deepEqual(nums,site)
       const ref=read('../'+(rules?'starters':'solutions')+'/03/site.conf').split('\n')
       assert.deepEqual(Array.from(d.querySelectorAll('.map-row code'),el=>el.textContent),site.map(n=>ref[n-1].trim()))
       assert.equal(d.querySelector('.map-hub b').textContent,src?'192.0.2.10:8080':'127.0.0.1:8080')
       assert.ok(d.querySelector('.map-hop').textContent.includes('Host: '+button(0,name).textContent))
      }
      button(2,2).click()
      assert.equal(picked(),undefined)
      assert.ok(d.querySelector('.map-skip')&&!d.querySelector('.map-row'))
      assert.ok(!d.querySelector('.map-hub'))
      button(2,3).click()
      assert.equal(picked(),'192.0.2.42:8080')
      assert.ok(d.querySelector('.map-skip')&&!d.querySelector('.map-row'))
      assert.ok(!d.querySelector('.map-live').textContent.includes('Nginx'))
     }
    }
   }
   if(page.lesson===6){
    button(1,1).click()
    assert.equal(picked(),'404')
   }
   if(page.lesson===8){
    for(const [request,rest] of ['rooms','','rooms?x=1'].entries()){
     button(0,request).click()
     for(const [variant,suffix] of ['','/','/b/'].entries()){
      button(1,variant).click()
      const path=(suffix||'/api/')+rest
      assert.equal(picked(),path)
      assert.equal(d.querySelector('.map-row:last-child code').textContent,'proxy_pass http://127.0.0.1:9001'+suffix+';')
      assert.ok(d.querySelector('.map-reason').textContent.includes('200 и текст «blue '+path+'»'))
     }
    }
   }
   $('vReset').click()
   assert.equal(picked(),first)
  }
  $('docNext').click()
 }
 $('docClass').click()
 for(const page of lessonPlan){
  assert.equal($('slideTitle').textContent,page.title)
  const hash=w.location.hash
  if(page.visual.type!=='diagram'){
   $('docQuickMap').click()
   assert.ok(d.querySelector('.map-live'))
   assert.ok(w.location.hash.startsWith('#show/'+String(page.lesson).padStart(2,'0')+'/'))
   $('docClass').click()
   assert.equal(hash,w.location.hash)
  }
  $('docQuickSyntax').click()
  assert.ok($('syntaxTable'))
  assert.match(w.location.hash,new RegExp('/'+String(page.lesson).padStart(2,'0')+'/11$'))
  $('docClass').click()
  assert.equal(w.location.hash,hash)
  $('docDeep').click()
  $('docClass').click()
  assert.equal($('slideTitle').textContent,page.title)
  $('docNext').click()
 }
 $('docTerms').click()
 const renderedTerms=Array.from(d.querySelectorAll('#termList dt'),el=>el.textContent)
 assert.deepEqual(renderedTerms.sort(),terms.map(([name])=>name).sort())
 assert.ok(renderedTerms.includes('readers'))
 console.log(full.length+' slides, 45-slide class, navigation, examples and glossary OK')
} finally {w.close()}
