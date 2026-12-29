import {JSDOM} from 'jsdom'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {full,lessonPlan,sections,address} from './src/deck.js'

const read=f=>readFileSync(f,'utf8')
const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',pretendToBeVisual:true,url:'https://unit.invalid/'})
const w=dom.window,d=w.document,$=id=>d.getElementById(id)
w.HTMLDialogElement.prototype.showModal ??= function(){this.open=true}
w.Range.prototype.getClientRects=()=>[]
w.Range.prototype.getBoundingClientRect=()=>new w.DOMRect()
w.fetch=async path=>({ok:true,json:async()=>path==='/api/state'?{passed:[]}:
 {text:read('../lessons/01.md'),files:{'site.conf':'server {}'},outputs:{}}})
try {
 w.eval(read('dist/app.js'))
 await delay(50)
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
  if(page.visual.type==='route'){
   const proxy=page.visual.proxy
   d.querySelector(proxy?'[data-rule="strip"]':'[data-rule="strict"]').click()
   assert.equal($('vValue').textContent,proxy?'/rooms':'404')
   $('vReset').click()
   assert.equal($('vValue').textContent,proxy?'/api/rooms':'200')
  }
  $('docNext').click()
 }
 $('docClass').click()
 for(const page of lessonPlan){
  assert.equal($('slideTitle').textContent,page.title)
  const hash=w.location.hash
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
 assert.equal(d.querySelectorAll('#termList dt').length,60)
 console.log(full.length+' slides, 45-slide class, navigation, examples and glossary OK')
} finally {w.close()}
