import MarkdownIt from 'markdown-it'
import {Copy, X} from 'lucide'
import {copyText} from './linked-code.js'
import samples from './samples.json' with {type:'json'}

import {references} from './file-tree-guide.js'

export const bash=[
 [
  "path=/ping\n[ \"$path\" = /ping ] && echo \"web ok\"",
  "Внутри [ ] сравниваем весь путь. У location = тоже требуется точное совпадение. Проверь, что изменит слеш в конце."
 ],
 [
  "for name in absent.html index.html; do\n  if [ -f \"infra/site/$name\" ]; then echo \"$name\"; break; fi\ndone",
  "Ключ -f проверяет обычный файл. break прерывает поиск после первого совпадения, как при выборе index."
 ],
 [
  "host=plan.test\ncase \"$host\" in\n  plan.test) echo schedule ;;\n  *) echo default ;;\nesac",
  "case выбирает ветку по имени, * подходит остальным. В Nginx сначала имеет значение адрес и порт."
 ],
 [
  "url=/static/app.css\necho \"infra/site/assets/${url#/static/}\"",
  "Запись ${url#/static/} убирает префикс. Директива alias подставляет каталог перед оставшимся именем."
 ],
 [
  "args=day=mon\necho \"/to${args:+?}$args\"",
  "Подстановка :+ возвращает знак вопроса только при непустых аргументах. Сравни с $is_args и $args."
 ],
 [
  "file=infra/site/small.txt\nif [ -f \"$file\" ]; then cat \"$file\"; else echo 404; fi",
  "cat читает найденный файл. В try_files можно проверить по очереди несколько путей."
 ],
 [
  "status=404\nif [ \"$status\" = 404 ]; then cat infra/site/lost.html; fi",
  "Выбираем тело ответа по коду. Сам HTTP-статус в Nginx можно изменить отдельно."
 ],
 [
  "uri=/v2/rooms\necho \"/api/${uri#/v2/}\"",
  "Сохраняется хвост rooms. Сравни это с заменой префикса, когда в proxy_pass задан URI."
 ],
 [
  "host=demo.test\necho \"Host: $host\"",
  "В кавычках подставляем значение. proxy_set_header отправляет собранный заголовок обработчику."
 ],
 [
  "for port in 9001 9002; do grep \"listen .*:$port;\" infra/backends.conf; done",
  "grep выводит строки с нужным портом. Цикл перечисляет доступные адреса, распределение запросов выполняет upstream."
 ],
 [
  "mode=\"read only\"\necho \"X-Mode: $mode\"",
  "Кавычки объединяют слова с пробелом. В add_header это одно значение заголовка."
 ],
 [
  "wc -c < infra/site/news.txt\ngzip -c infra/site/news.txt | wc -c",
  "wc -c считает байты, < подаёт файл на вход, | передаёт сжатый поток. gzip -c сохраняет исходник. Сравни два размера."
 ],
 [
  "rate=6\necho \"$((60 / rate)) секунд\"",
  "Арифметика $((...)) показывает интервал для 6r/m. Это средний темп для одного ключа, без моделирования очереди и burst."
 ],
 [
  "tls=1\nif [ \"$tls\" = 1 ]; then echo https; else echo http; fi",
  "Выбираем схему для клиента. В Nginx для TLS дополнительно нужны сертификат и ключ."
 ],
 [
  "ip=127.0.0.1\ncase \"$ip\" in\n  127.0.0.1) echo allow ;;\n  *) echo deny ;;\nesac",
  "Срабатывает первая подходящая ветка. Переставь * выше и сравни с порядком allow и deny."
 ]
]
export function setupLessonView({root,icon,esc,formatCode}){
 const dialog=document.createElement('dialog')
 dialog.id='lessonView'
 dialog.setAttribute('aria-labelledby','viewHeading')
 root.append(dialog)
 const md=new MarkdownIt({html:false})
 let n
 const $=s=>dialog.querySelector(s)
 function panel(title,text,highlight=false){
  return `<div class="d-code"><div class="d-caption"><span>${esc(title)}</span><button aria-label="Скопировать" class="d-compact">${icon(Copy,16)}</button></div><pre tabindex="0">${highlight?formatCode(text):esc(text)}</pre></div>`
 }
 function theory(){
  const id=String(n).padStart(2,'0')
  const raw=require('../../lessons/'+id+'.md').replaceAll('\r\n','\n')
  const chapters=raw.split('## Теория')[1].split(/^## /m)[0].replace(/<details><summary>(.*?)<\/summary>/g,'**$1**').replaceAll('</details>','').trim().split(/^### /m).filter(Boolean)
  const labels=chapters.map(s=>s.split('\n')[0])
  $('.view-body').innerHTML=`<select aria-label="Раздел теории">${labels.map((v,i)=>`<option value="${i}">${esc(v)}</option>`).join('')}</select><div class="reading"></div>`
  const picker=$('select')
  picker.onchange=()=>{
   const section=+picker.value
   $('.reading').innerHTML=md.render('### '+chapters[section])
   $('.reading').scrollTop=0
  }
  picker.onchange()
 }
 function paint(mode){
  dialog.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',mode===b.dataset.view))
  if(mode==='theory')return theory()
  const data=samples[n-1]
  const body=$('.view-body')
  if(mode==='bash'){
   const [script,description]=bash[n-1]
   body.innerHTML=`<p>Выполни пример в Bash из корня NginxLab. Это аналогия, команды не меняют работу.</p>${panel('Bash · пример для сравнения',script)}<p>${esc(description)}</p>
    <details><summary>Как читать знаки Bash</summary><p>Знак = без пробелов задаёт значение, $ читает его. Кавычки сохраняют строку целиком. echo печатает текст. Внутри [ ] знак = с пробелами сравнивает строки. if проверяет условие, then открывает действия, fi завершает выбор. Точка с запятой разделяет команды одной строки. Символы && требуют успеха предыдущей команды. Цикл for берёт значения после in и повторяет команды между do и done.</p></details>`
   copyText(body.querySelector('button'),script,icon)
   return
  }
  const id=String(n).padStart(2,'0')
  const files=Object.entries(data.files)
  const entries=mode==='files'?[...files,...Object.entries(references(id,{})).map(([path,ref])=>[path,ref.text])]:
   [['Терминал',data.log],...files]
  const command='./lab syntax '+n
  body.innerHTML=`${mode==='output'?panel('Команда из корня NginxLab',command):''}
   <select aria-label="Файл или журнал">${entries.map(([key],i)=>`<option value="${i}">${esc(key)}</option>`).join('')}</select>
   <div class="view-output"></div>
   <small>Независимый пример из examples/requests.json. Команда проверяет этот конфиг. Для своей работы выбери «Запустить» в редакторе.</small>`
  if(mode==='output')copyText(body.querySelector('button'),command,icon)
  const picker=$('select')
  picker.onchange=()=>{
   const [name,text]=entries[+picker.value]
   $('.view-output').innerHTML=panel(name,text,name!=='Терминал')
   copyText($('.view-output button'),text,icon)
  }
  picker.onchange()
 }
 function open(lesson,mode){
  n=lesson
  dialog.innerHTML=`<div class="modalHead"><h2 id="viewHeading">Урок ${String(n).padStart(2,'0')}</h2>
   <div class="v-choices">${[['files','Файлы'],['bash','Bash'],['output','Запуск и вывод'],['theory','Теория']].map(([key,title])=>`<button data-view="${key}">${title}</button>`).join('')}</div>
   <button id="closeView" class="d-compact" aria-label="Закрыть">${icon(X,18)}</button></div>
   <div class="view-body"></div>`
  $('#closeView').onclick=()=>dialog.close()
  dialog.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>paint(b.dataset.view))
  paint(mode)
  dialog.showModal()
  $('#closeView').focus()
 }
 return {open,close:()=>{if(dialog.open)dialog.close()},key:e=>{
  if(!dialog.open)return false
  if(e.key==='Escape'||e.code==='KeyS'){e.preventDefault();e.stopImmediatePropagation();dialog.close()}
  if(e.target.tagName!=='SELECT'&&['ArrowUp','ArrowDown'].includes(e.key)&&$('select')){
   const select=$('select')
   select.selectedIndex=Math.min(select.length-1,Math.max(0,select.selectedIndex+(e.key==='ArrowDown'?1:-1)))
   select.onchange()
   e.preventDefault()
  }
  return true
 }}
}
