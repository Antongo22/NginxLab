import {
 Laptop,Server,Globe,SquareTerminal,Unplug,TriangleAlert,House,CalendarDays,Shield,
 CircleCheck,FolderOpen,FileText,Route,CornerUpRight,AppWindow,Network,Database,
 Download,Minimize2,Package,Clock3,Lock,RotateCcw,ArrowDown,ArrowLeftRight,Check,Code2,Expand,X
} from 'lucide'
import './diagram.css'
import {diagramLines} from './diagram-lines.js'

const symbols={
 laptop:Laptop,server:Server,globe:Globe,terminal:SquareTerminal,off:Unplug,alert:TriangleAlert,
 home:House,calendar:CalendarDays,shield:Shield,check:CircleCheck,folder:FolderOpen,file:FileText,
 route:Route,redirect:CornerUpRight,app:AppWindow,network:Network,cache:Database,
 download:Download,compress:Minimize2,package:Package,clock:Clock3,lock:Lock
}

// Каждая линия заканчивается в середине соответствующей строки справа.
// Стрелка остаётся видимой при отключённой анимации и в чёрно-белой печати.
function fork(count,active,dns){
 const h=count*100,mid=h*(dns ? 0.5 : 0.75)
 const path=i=>{
  const y=i*100+50
  const d=`M0 ${mid} H37 V${y} H89`
  return `<g class="${i===active?'selected':''}"><path d="${d}"/>
   <polygon points="84,${y-10} 100,${y} 84,${y+10}"/>
   ${i===active?`<path class="pulse" d="${d}"/>`:''}</g>`
 }
 return `<svg class="map-fork" aria-hidden="true" viewBox="0 0 100 ${h}" preserveAspectRatio="none">
  ${Array.from({length:count},(_,i)=>i===active?'':path(i)).join('')}${path(active)}</svg>`
}

export function mountDiagram(v,{icon,esc,formatCode}){
 const page=document.getElementById('docPage')
 const panel=page.querySelector('.d-visual')
 const state=v.controls.map(()=>0)
 const controls=document.createElement('div')
 controls.className='map-controls'
 controls.innerHTML=v.controls.map(([name,...labels],group)=>`
  <div role="group" aria-label="${esc(name)}">
   <strong>${esc(name)}</strong>
   <div class="v-choices">${labels.map((label,i)=>`<button data-group="${group}" data-option="${i}">${esc(label)}</button>`).join('')}</div>
  </div>`).join('')
 page.querySelector('.d-copy').append(controls)
 panel.innerHTML=`<section class="request-map" aria-label="Схема обработки запроса">
   <div class="map-top">Путь запроса<button id="mapConfigOpen" title="Открыть конфигурацию схемы целиком" aria-haspopup="dialog" aria-controls="mapConfigDialog">${icon(Code2,17)}site.conf${icon(Expand,14)}</button><button id="vReset" aria-label="Вернуть исходные данные" title="Вернуть исходные данные">${icon(RotateCcw,17)}</button></div>
   <div class="map-live" aria-live="polite" aria-atomic="true"></div>
  </section>
  <dialog id="mapConfigDialog" aria-labelledby="mapConfigTitle">
   <div class="modalHead"><h2 id="mapConfigTitle"></h2>
    <button class="d-compact" aria-label="Закрыть конфигурацию">${icon(X,18)}</button></div>
   <div class="d-code"><pre></pre></div>
   <p></p>
  </dialog>`
 const live=panel.querySelector('.map-live')
 const dialog=panel.querySelector('dialog')
 const open=panel.querySelector('#mapConfigOpen')
 let current
 open.onclick=()=>{
  const {lines,selected,reason,variant}=current
  dialog.querySelector('h2').textContent='site.conf · '+variant
  dialog.querySelector('pre').innerHTML=lines.map((text,i)=>{
   const marked=selected.some(row=>row.number===i+1)
   return `<span class="v-line${marked?' marked':''}" data-line="${i+1}">${formatCode(text)}</span>`
  }).join('')
  dialog.querySelector('p').textContent=reason
  dialog.showModal()
  const block=dialog.querySelector('.d-code')
  const first=block.querySelector('.marked')
  block.scrollTop=first?Math.max(0,first.offsetTop-block.clientHeight/3):0
 }
 dialog.querySelector('button').onclick=()=>dialog.close()
 function excerpt(result){
  current=diagramLines(v.lesson,state,result)
  current.reason=result.reason
  current.variant=v.lesson===3?v.controls[1][state[1]+1]+' урока 3':'Пример схемы урока '+v.lesson
  const rows=current.selected
  if(!rows.length)return '<div class="map-skip">Запрос не дошёл до нужного сервера. Правила site.conf не применялись.</div>'
  return `<div class="map-lines d-code" role="group" aria-label="Строки конфигурации">${rows.map(({number,text,note})=>
   `<div class="map-row"><span class="map-num">${number}</span><code>${formatCode(text.trim())}</code><span class="map-note">${esc(note)}</span></div>`
  ).join('')}</div>`
 }
 function node([symbol,title,value],cls='',selected=false){
  return `<div class="map-node ${cls}" ${selected?'aria-current="true"':''}>
   ${icon(symbols[symbol],26)}<span>${esc(title)}<b>${esc(value)}</b></span>${selected?icon(Check,18):''}
  </div>`
 }
 function paint(){
  for(const btn of controls.querySelectorAll('button')){
   btn.setAttribute('aria-pressed',state[btn.dataset.group]===+btn.dataset.option)
  }
  const labels=v.controls.map((row,i)=>row[state[i]+1])
  const result=v.trace(state,labels)
  const {input,lookup,hub,via,targets,branch,stop,diverted,reason}=result
  const source=lookup?`<div class="map-dns">${node(input)}${icon(ArrowLeftRight,23)}${node(lookup)}</div>`:node(input)
  const route=stop?`<div class="map-end">${icon(ArrowDown,26)}${node(stop)}</div>`:
   `<div class="map-tree" data-count="${targets.length}" style="--branches:${targets.length}">
     <div class="map-center">${lookup?'':source}
      <div class="map-hop">${icon(ArrowDown,23)}${via?`<code>${esc(via)}</code>`:''}</div>
      ${node(hub,'map-hub')}
     </div>
     ${fork(targets.length,branch,!!lookup)}
     <div class="map-targets">${targets.map((target,i)=>node(target,'map-target',i===branch)).join('')}</div>
    </div>`
  live.classList.toggle('map-stopped',!!stop||!!diverted)
  live.innerHTML=`${lookup?source:''}${route}${excerpt(result)}<div class="map-reason">${esc(reason)}</div>`
 }
 controls.onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  state[btn.dataset.group]=+btn.dataset.option
  paint()
 }
 panel.querySelector('#vReset').onclick=()=>{state.fill(0);paint()}
 paint()
 return delta=>{
  const focused=document.activeElement
  const group=controls.contains(focused)?+focused.dataset.group:0
  const count=v.controls[group].length-1
  state[group]=(state[group]+delta+count)%count
  paint()
  if(controls.contains(focused))controls.querySelector(`[data-group="${group}"][aria-pressed="true"]`).focus({preventScroll:true})
  return true
 }
}
