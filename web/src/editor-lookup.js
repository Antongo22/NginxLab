import {syntax} from './syntax.js'

const symbols={
 ';':['Конец простой директивы','listen 8080;','Отделяет одну команду конфигурации от следующей.'],
 '{':['Начало блока','server { listen 8080; }','Внутри находятся настройки сервера.'],
 '}':['Конец блока','server { listen 8080; }','Закрывает ближайшую открывающую скобку.'],
 '=':['Точное совпадение после location','location = /ping { return 200; }','В этом примере /ping/ уже отличается от /ping.'],
 '#':['Комментарий','# проверка','Вне кавычек текст до конца строки не участвует в настройке.'],
 '$':['Чтение переменной','return 200 "$host";','Значение зависит от запроса.'],
 'include':['Подключение файла','include /tmp/site.conf;','Nginx читает конфигурацию в месте подключения.'],
 'ssl':['Включение TLS на порту','listen 8443 ssl;','Для этого порта клиент устанавливает защищённое соединение.'],
 'all':['Любой адрес клиента','deny all;','Запрещает доступ, если ранее не сработало разрешение.']
}

export function explainSelection(file,line,from,to,id='01'){
 const raw=line.slice(from,to).trim()
 if(!raw)return
 const token=raw.length>2?raw.replace(/^["']|["',;:]$/g,''):raw
 const kind='Nginx'
 if(token==='='&&!/\blocation\s*$/.test(line.slice(0,from))){
  return {kind,title:'=',definition:'Смысл зависит от соседних слов.',example:'try_files $uri =404;\nlimit_req zone=readers;',explanation:'В конце try_files знак задаёт код ответа. В zone=readers он соединяет имя параметра с названием зоны.'}
 }
 const exact=Object.hasOwn(symbols,token)?symbols[token]:null
 if(exact){
  const [definition,example,explanation]=exact
  return {kind,title:token,definition,example,explanation}
 }
 if(token==='server'&&/^\s*server\s+\d/.test(line)){
  return {kind,title:token,definition:'Адрес узла внутри upstream.',example:'upstream pool { server 127.0.0.1:9001; }',explanation:'В этой позиции server добавляет обработчик в группу. У него нет собственного блока.'}
 }
 const parts=[syntax[Number(id)-1],...syntax]
 for(const part of parts){
  const row=part.rows.find(([key])=>key===raw||key.split(/[^a-zA-Z0-9_$.-]+/).includes(token)||key.includes('$'+token))
  if(row)return {kind,title:row[0],definition:row[1],example:part.code,explanation:'Пример · '+part.out}
 }
}
