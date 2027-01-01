import samples from './samples.json' with {type:'json'}

export const displayValue=v=>String(v??'')
export function observeRun(output){
 return Array.from(output.matchAll(/^▶ (HTTPS? .+?) → (\d{3})/gm),m=>[m[1],m[2]])
}
export function inspectVariable({lesson,files,references,params={},observations},file,pos,side=1){
 const text=files[file]??references[file]?.text
 if(!text)return
 const token=Array.from(text.matchAll(/\$\w+|[\w.-]+/g)).find(m=>pos>=m.index&&pos<m.index+m[0].length+(side<0))
 if(!token)return
 const [name]=token,from=token.index,to=from+name.length
 const result=(rows,note)=>({name,from,to,rows,note})
 const requests=Object.keys(params).length?[{path:params.path||'/',host:params.host||'campus.test',tls:params.tls==='1',gzip:params.gzip==='1'}]:samples[+lesson-1].requests
 const values=requests.map(({host,path,tls,gzip},index)=>{
  const [uri,...query]=path.split('?'),args=query.join('?')
  const scheme=tls?'https':'http'
  const value=({__proto__:null,$host:host,$http_host:host,$request_uri:path,$uri:uri,$args:args,$is_args:args?'?':'',
   $scheme:scheme,$remote_addr:'127.0.0.1',$binary_remote_addr:'7f 00 00 01',$server_port:tls?8443:8080})[name]
  const label=scheme.toUpperCase()+' '+host+path+(gzip?' [gzip]':'')
  const response=observations?.[index]
  const code=response?.[0]===label?response[1]:null
  return {host:label+(code?' → '+code:''),value:value===''?'пустая строка':value,
   source:{kind:Object.keys(params).length?'Свой запрос':'Входные данные задания'}}
 })
 if(values[0]?.value!==undefined)return result(values,
  'Значение на входе в сайт, до внутренних переходов. '+(observations?.length?'HTTP-коды взяты из последнего запуска. ':'')+
  (name==='$binary_remote_addr'?'Байты IPv4 показаны в шестнадцатеричном виде.':''))
 const current=text.slice(text.lastIndexOf('\n',from-1)+1,from)
 if(name.startsWith('$')&&name!=='$proxy_host')return
 const lines=text.split('\n').map(l=>l.split('#')[0])
 const local=(kind,index,value)=>result([{host:'Конфигурация',value,source:{file,line:index+1,kind}}])
 const zone=lines.findIndex(l=>/\blimit_req_zone\s/.test(l)&&l.match(/\bzone=([\w.-]+):/)?.[1]===name)
 if(zone>=0||/\bzone=$/.test(current)){
  if(zone<0)return result([{host:'Зона',missing:true,source:{kind:'Проверь имя после zone= в limit_req_zone.'}}])
  return local('Объявление зоны ограничения запросов',zone,lines[zone].trim())
 }
 const upstream=lines.findIndex(l=>l.match(/\bupstream\s+([\w.-]+)/)?.[1]===name)
 if(upstream>=0)return local('Группа обработчиков',upstream,name)
 if(name==='$proxy_host'){
  const i=lines.findIndex(l=>/\bproxy_pass\s/.test(l))
  if(i>=0&&lines.filter(l=>/\bproxy_pass\s/.test(l)).length===1)return local('Адрес в proxy_pass',i,lines[i].match(/https?:\/\/([^/;\s]+)/)?.[1])
 }
 const backend=/^900[12]$/.test(name)
 const target=backend?'infra/backends.conf':Object.keys(references).find(k=>k.startsWith('infra/')&&k.endsWith('/'+name))
 if(target){
  const line=backend?references[target].text.split('\n').findIndex(l=>l.includes(':'+name))+1:1
  return result([{host:backend?'Обработчик':'Файл стенда',value:backend?'127.0.0.1:'+name:target.replace('infra/','/tmp/'),
   source:{file:target,line,kind:backend?'Директива listen':'Совпадение имени. Сверь путь с root или alias.'}}])
 }
}
