import {basics} from './basics.js'
import {topics} from './topics.js'

// Одни и те же строки читает браузер и проверяет Nginx.
export function wrap(text){
 if(/^(server\s*\{|upstream |limit_req_zone )/.test(text))return text
 return 'server {\n    listen 8080;\n'+text.split('\n').map(line=>'    '+line).join('\n')+'\n}'
}

export function requestAddress(path,options={}){
 const url=(options.tls?'https://':'http://')+(options.host||'campus.test')+(options.tls?':8443':':8080')+path
 return [url,options.gzip?'с gzip':'',options.pause?'пауза '+options.pause+' с':''].filter(Boolean).join(' ')
}

export function formatCase([path,status,body,reason,options={},fields={}],i){
 const input=requestAddress(path,options)
 const output=[status,body,...Object.entries(fields).map(([k,v])=>v===null?'без '+k:k+': '+v)].filter(Boolean).join('  ')
 const label=options.pause?'После паузы':options.gzip?'С gzip':options.host?options.host+path:
   path==='/news.txt'?'Запрос '+(i+1):path
 return {input,output,reason,label}
}

export const examples=basics.map((b,i)=>{
 const text=topics[i][2].map(row=>row[0]).join('\n')
 let extended=wrap(text)
 if(i===14)extended='upstream maps { server 127.0.0.1:9001; }\n'+extended
 return {config:wrap(b.code),extended,cases:b.cases}
})
