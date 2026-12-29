import configs from '../../examples/diagram-configs.json' with {type:'json'}

// Порядок директив задаёт контекст. Например, return берём только после
// server_name выбранного сайта, даже если в двух блоках одинаковый ответ.
function rules(n,[input,option],branch){
 switch(n){
  case 1:return branch===0
   ?[['location '+(option?'':'= ')+'/ping ',option?'Префикс':'Точный путь'],['return 200','Ответ']]
   :[['location / {','Общий путь']]
  case 2:return input===0?[['root ','Каталог'],['index ','Стартовый файл']]:[['root ','Каталог сайта']]
  case 3:return branch===2
   ?[['listen 8080 default_server;','Запасной сайт'],['return ','Ответ']]
   :[['server_name '+(branch===0?'campus.test':option?'old.test':'plan.test')+';','Совпало с Host'],['return ','Ответ']]
  case 4:return [['location /pub/','Префикс'],[option?'root ':'alias ',option?'Добавить путь':'Заменить префикс']]
  case 5:return [['location = /map','Точный путь'],['return 301','Адрес перехода']]
  case 6:return [['location '+(input===2?'/ ':'/assets/ '),'Префикс'],['try_files ',branch===0?'Файл найден':branch===1?'Открыть страницу':'Вернуть ошибку']]
  case 7:return input===1?[['root ','Прямой запрос']]:[['error_page ',option?'Сменить статус':'Сохранить статус']]
  case 8:return [['location /api/','Префикс'],['proxy_pass ',option?'Заменить префикс':'Сохранить путь']]
  case 9:return [['proxy_set_header Host ',option?'Задать имя':'Передать имя'],['proxy_pass ','Куда отправить']]
  case 10:return [['upstream maps','Группа'],['server 127.0.0.1:'+(branch===0?9001:9002),branch===0?'Выбран blue':'Выбран green']]
  case 11:return [['add_header Cache-Control ','Первый ответ']]
  case 12:return [['gzip on;',option?'Клиент не просил gzip':'Сжатие включено'],['gzip_min_length ',input?'Ниже порога':'Порог достигнут']]
  case 13:return branch===1?[['limit_req zone=','Проверка лимита'],['limit_req_status ','Код отказа']]
   :[['limit_req_zone ',''],['limit_req zone=','Лимит соблюдён']]
  case 14:return branch===2?[['return 308','Переход не выполнен']]
   :branch===1?[['listen 8443','Начало TLS'],['ssl_certificate ','Клиент отклонил имя']]
   :[['listen 8443','Защищённый порт'],['index ','Главная страница']]
  case 15:return [
   [['location = /health ','Проверка сайта']],
   [['location /private/ ','Отказ в доступе']],
   [['location /api/ ','Префикс'],['proxy_pass ','Группа узлов']],
   [['location /assets/ ','Ресурсы'],['try_files ',input===4?'Файла нет':'Файл найден']],
   [['location / {','Общий путь'],['try_files ','Страница приложения']]
  ][branch]
 }
}

export function diagramLines(n,state,route){
 const variants=configs[n]
 const source=variants.length===1?variants[0]:variants[state[1]]
 const lines=source.split('\n')
 const selected=[]
 if(!route.stop&&!route.diverted){
  let start=0
  for(const [prefix,note] of rules(n,state,route.branch)){
   const index=lines.findIndex((line,i)=>i>=start&&line.trimStart().startsWith(prefix))
   if(index<0)throw Error('Урок '+n+' · в site.conf нет строки '+prefix)
   selected.push({number:index+1,text:lines[index],note})
   start=index+1
  }
 }
 return {lines,selected}
}
