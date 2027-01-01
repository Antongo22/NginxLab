import file0 from '../../infra/nginx.conf' with {type:'text'}
import file1 from '../../infra/backends.conf' with {type:'text'}
import file2 from '../../infra/site/index.html' with {type:'text'}
import file3 from '../../infra/site/assets/app.css' with {type:'text'}
import file4 from '../../infra/site/news.txt' with {type:'text'}
import file5 from '../../infra/site/limit.txt' with {type:'text'}
import file6 from '../../infra/site/lost.html' with {type:'text'}
import file7 from '../../infra/site/small.txt' with {type:'text'}
import file8 from '../../infra/files/plan.txt' with {type:'text'}
import file9 from '../../infra/files/extra.txt' with {type:'text'}

const infra={
 'infra/nginx.conf':{text:file0,description:'Главный конфиг. Внутри http подключает обработчики и твою копию site.conf.'},
 'infra/backends.conf':{text:file1,description:'Обработчики blue и green слушают порты 9001 и 9002. У /echo есть отдельное правило.'},
 'infra/site/index.html':{text:file2,description:'Страница каталога. Сравни имя с директивой index.'},
 'infra/site/assets/app.css':{text:file3,description:'Стили сайта. Проследи, как адрес превращается в путь к файлу.'},
 'infra/site/news.txt':{text:file4,description:'Текст новости. Проверь размер тела перед сжатием.'},
 'infra/site/limit.txt':{text:file5,description:'Статический файл для проверки ограничений.'},
 'infra/site/lost.html':{text:file6,description:'Тело страницы ошибки. Проверь, какой статус получил клиент.'},
 'infra/site/small.txt':{text:file7,description:'Короткий ответ для сравнения с большой новостью.'},
 'infra/files/plan.txt':{text:file8,description:'План лежит вне корня сайта. Сверь путь с alias.'},
 'infra/files/extra.txt':{text:file9,description:'Ещё один файл в каталоге /tmp/files для проверки маршрута.'}
}
const descriptions={
 "site.conf": "Настройки сайта внутри блока http. После сохранения проверь их через nginx -t."
}
export function references(id,original){
 const starters=Object.entries(original).map(([name,text])=>['starters/'+id+'/'+name,{text}])
 return {...Object.fromEntries(starters),...infra}
}
export function describeTreePath(path,id){
 const folders={
  NginxLab:['Проект','Дерево показывает файлы выбранного урока и исходники стенда.'],
  work:['Работа','Здесь сохраняются твои изменения. Запуск и проверка используют эту папку.'],
  ['work/'+id]:['Урок '+id,'Редактируй эти файлы и проверяй результат в терминале.','./lab run '+Number(id)],
  starters:['Заготовки','Копии начальных файлов для сравнения.'],
  ['starters/'+id]:['Начало урока '+id,'Кнопка восстановления берёт отсюда исходный текст текущего файла.'],
  infra:['Устройство стенда','Копии исходников на момент сборки интерфейса. Доступны для чтения.'],
  'infra/site':['Сайт','В контейнере это /tmp/site.'],
  'infra/site/assets':['Стили','Файлы из /tmp/site/assets.'],
  'infra/files':['Документы','В контейнере это /tmp/files.']
 }
 if(folders[path])return folders[path]
 const name=path.split('/').pop()
 if(infra[path])return [name,infra[path].description]
 const text=descriptions[name]|| (name.endsWith('.logql')?'Запрос к журналам Loki. Выбери поток и отфильтруй события.':'Запрос к метрикам Prometheus. Проверь метки и единицы.')
 return [path.startsWith('starters/')?'Заготовка · '+name:name,text]
}
