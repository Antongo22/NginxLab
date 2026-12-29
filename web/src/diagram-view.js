import {
 Laptop,Server,Globe,SquareTerminal,Unplug,TriangleAlert,House,CalendarDays,Shield,
 CircleCheck,FolderOpen,FileText,Route,CornerUpRight,AppWindow,Network,Database,
 Download,Minimize2,Package,Clock3,Lock,RotateCcw,ArrowDown,ArrowLeftRight,Check
} from 'lucide'
import './diagram.css'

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

export function mountDiagram(v,{icon,esc}){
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
   <div class="map-top">Путь запроса<button id="vReset" aria-label="Вернуть исходные данные" title="Вернуть исходные данные">${icon(RotateCcw,17)}</button></div>
   <div class="map-live" aria-live="polite" aria-atomic="true"></div>
  </section>`
 const live=panel.querySelector('.map-live')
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
  const {input,lookup,hub,via,targets,branch,stop,diverted,reason}=v.trace(state,labels)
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
  live.innerHTML=`${lookup?source:''}${route}<div class="map-reason">${esc(reason)}</div>`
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
