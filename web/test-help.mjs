import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {inspectVariable,observeRun} from './src/variable-source.js'
import {explainSelection} from './src/editor-lookup.js'
import samples from './src/samples.json' with {type:'json'}
import {syntax} from './src/syntax.js'
import {linkedCode} from './src/linked-code.js'

const read=path=>readFileSync('../'+path,'utf8')
const references=Object.fromEntries(readdirSync('../infra',{withFileTypes:true}).filter(entry=>entry.isFile())
 .map(({name})=>['infra/'+name,{text:read('infra/'+name)}]))
const bash=JSON.parse(read('web/src/lesson-view.js').split('export const bash=')[1].split('export function')[0])
assert.equal(samples.length,15)
assert.equal(bash.length,15)
for(const [i,sample] of samples.entries()){
 const id=String(i+1).padStart(2,'0')
 execFileSync('bash',['-n','-c',bash[i][0]])
 const {text,lines}=linkedCode(i+1)
 assert.equal(text,sample.files['site.conf'])
 assert.ok(sample.log.includes(text))
 assert.equal(lines.length,syntax[i].rows.length)
 for(const n of lines.flat())assert.ok(text.split('\n')[n-1]?.trim())
 assert.ok(sample.requests.length)
}
const file='site.conf'
function inspect(text,name,extra={}){
 return inspectVariable({lesson:'13',files:{[file]:text},references,...extra},file,text.lastIndexOf(name)+1)
}
const config=read('starters/13/site.conf')+'\nlimit_req zone=readers;'
assert.equal(inspect(config,'readers').rows[0].source.line,1)
assert.ok(inspect(config.replace('readers','students'),'readers').rows[0].missing)
assert.equal(inspect('proxy_pass http://127.0.0.1:9001;','9001').rows[0].source.file,'infra/backends.conf')
const params={host:'demo.test',path:'/hi?a=b'}
const observations=observeRun('▶ HTTP demo.test/hi?a=b → 302\n')
const info=inspect('return 302 /go$is_args$args;','$args',{params,observations})
assert.equal(info.rows[0].value,'a=b')
assert.match(info.rows[0].host,/302/)
assert.equal(inspect('return 200 $uri;','$uri',{params}).rows[0].value,'/hi')
assert.ok(explainSelection(file,'try_files',0,9,'06').example.includes('try_files'))
const replies=observeRun('▶ HTTP campus.test/news.txt → 200\n▶ HTTP campus.test/news.txt → 429')
const repeated=inspect('return 200 $host;','$host',{observations:replies})
assert.match(repeated.rows[1].host,/429/)
console.log('15 recordings, Bash syntax, linked examples and source lookup OK')
