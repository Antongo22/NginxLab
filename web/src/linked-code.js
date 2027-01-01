import {syntax} from './syntax.js'
import {Check,Copy} from 'lucide'

// Each explanation points to one or more lines of the complete teaching example.
const targets=[
 [[1,7],2,3,4,3],[3,4,4,4],[2,7,8,8],[3,4,4,6],[3,3,3,3,3],
 [4,6,6,6,6],[4,4,4,5],[3,4,4,4],[[4,5,6],4,5,6],[[1,4],[2,3],2,7],
 [[4,8],[4,8],4,[]],[4,5,6,7],[1,1,1,[1,5],6],[2,3,4,5,5],[4,5,6,8]
]
export function linkedCode(n){
 return {text:syntax[n-1].code,title:'site.conf · пример '+n,lines:targets[n-1].map(item=>[item].flat())}
}
export function copyText(button,text,icon){
 button.onclick=async()=>{
  try{
   await navigator.clipboard.writeText(text)
   button.innerHTML=icon(Check,16)
   setTimeout(()=>button.innerHTML=icon(Copy,16),1300)
  }catch{
   const block=button.closest('.d-code')?.querySelector('pre')
   if(!block)return
   const range=document.createRange()
   range.selectNodeContents(block)
   window.getSelection().removeAllRanges()
   window.getSelection().addRange(range)
   button.title='Текст выделен. Скопируй его вручную.'
  }
 }
}
export function linkTable(area,n,{icon,esc,formatCode}){
 const {text,title,lines}=linkedCode(n)
 const source=area.querySelector('.linked-code')
 source.innerHTML=`<div class="d-code"><div class="d-caption"><span>${esc(title)}</span>
  <button class="d-compact" aria-label="Скопировать код целиком" title="Скопировать код целиком">${icon(Copy,16)}</button></div>
  <pre tabindex="0">${text.trimEnd().split('\n').map((line,i)=>`<span class="v-line" data-src="${i+1}">${formatCode(line)}</span>`).join('')}</pre></div>`
 copyText(source.querySelector('button'),text,icon)
 const rows=area.querySelectorAll('.syntax-table tr:has(td)')
 const block=source.querySelector('pre')
 function paint(k){
  const marks=k<0?lines.flat():lines[k]
  rows.forEach((row,i)=>row.classList.toggle('linked-row',i===k))
  const code=Array.from(block.querySelectorAll('[data-src]'))
  code.forEach(el=>el.classList.toggle('marked',marks.includes(+el.dataset.src)))
  const first=code[Math.min(...marks)-1],last=code[Math.max(...marks)-1]
  if(!first||!last)return
  const top=first.offsetTop,end=last.offsetTop+last.offsetHeight
  if(top<block.scrollTop||end>block.scrollTop+block.clientHeight){
   block.scrollTop=Math.max(0,top-Math.max(8,(block.clientHeight-(end-top))/2))
  }
 }
 rows.forEach((row,i)=>{
  row.tabIndex=0
  if(!lines[i].length)row.title='Дополнительный пример. Такого заголовка в конфигурации нет.'
  row.onpointerenter=row.onfocus=row.onclick=()=>paint(i)
  row.onpointerleave=row.onblur=()=>paint(-1)
 })
 for(const line of block.children){
  const i=lines.findIndex(group=>group.includes(+line.dataset.src))
  if(i>=0){
   line.onpointerenter=line.onclick=()=>paint(i)
   line.onpointerleave=()=>paint(-1)
  }
 }
 paint(-1)
 return ()=>paint(-1)
}
