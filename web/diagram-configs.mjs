// Материал схем собирается без доступа к work. Каждому переключателю
// конфигурации соответствует свой полный файл в порядке вариантов на слайде.
import {readFileSync} from 'node:fs'
import {examples} from './src/examples.js'
import {syntax} from './src/syntax.js'

function file(n,folder='solutions'){
 return readFileSync('../'+folder+'/'+String(n).padStart(2,'0')+'/site.conf','utf8').trimEnd()
}
function variants(text,needle,...values){
 if(text.split(needle).length!==2)throw Error('Ожидалось одно вхождение '+needle)
 return values.map(value=>text.replace(needle,()=>value))
}

export function diagramConfigs(){
 const basic=n=>examples[n-1].config
 const extended=n=>examples[n-1].extended
 const pool=extended(10)
 const ping=extended(1).replace(/\n}$/, '\n    location / { return 404; }\n}')
 return {
  1:variants(ping,'= /ping','= /ping','/ping'),
  2:[file(2)],
  3:[file(3),file(3,'starters')],
  4:variants(basic(4),'alias /tmp/files/','alias /tmp/files/','root /tmp/files'),
  5:variants(extended(5),'$is_args$args','$is_args$args',''),
  6:variants(file(6),'$uri =404','$uri /index.html','$uri =404'),
  7:variants(basic(7),'error_page 404','error_page 404','error_page 404 =200'),
  8:variants(file(8),':9001/',':9001',':9001/',':9001/b/'),
  9:variants(basic(9),'$host','$host','fixed.test'),
  10:[pool,pool.replace(':9002;',':9002 down;'),pool.replace(':9001;',':9001 down;')],
  11:variants(basic(11),'max-age=120','max-age=120','no-cache','no-store'),
  12:[syntax[11].code],
  13:variants(basic(13),'limit_req zone=readers;',...['503','429'].map(code=>'limit_req zone=readers;\n    limit_req_status '+code+';')),
  14:[file(14)],
  15:[file(15)]
 }
}
