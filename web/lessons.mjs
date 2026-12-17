import {course} from './src/course.js'
import {topics} from './src/topics.js'
import {writeFileSync} from 'node:fs'

course.forEach(([label,mins,summary,steps,expected,tip],i)=>{
 const id=String(i+1).padStart(2,'0')
 const [title,lead,lines,error,before,after,result,question,answer]=topics[i]
 const block=text=>['```nginx',text,'```'].join('\n')
 const text=[
  '# '+id+'. '+label,
  summary+'\n\n'+mins+' мин · [site.conf](../work/'+id+'/site.conf)',
  '## '+title,lead,block(lines.map(row=>row[0]).join('\n')),
  ...lines.map(([line,explanation],j)=> (j+1)+'. '+explanation),
  '### '+error,'До исправления',block(before),'После исправления',block(after),result,
  '**Вопрос.** '+question,'**Разбор.** '+answer,
  '## Проверь себя',...steps.map((step,j)=>(j+1)+'. '+step),
  '```text\n'+expected+'\n```','## Подсказка',tip,
  i===14?'После проверки открой «Итоги курса».':'[Следующий урок]('+String(i+2).padStart(2,'0')+'.md)'
 ].join('\n\n')+'\n'
 writeFileSync('../lessons/'+id+'.md',text)
})
