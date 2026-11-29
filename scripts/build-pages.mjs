import {createDemoServer} from '../src/server.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {once} from 'node:events';
const server=createDemoServer();
server.listen(0,'127.0.0.1');
await once(server,'listening');
try {
 const base='http://127.0.0.1:'+server.address().port;
 for(const [route,path] of [['/','dist/index.html'],['/reports/demo','dist/reports/demo/index.html']]){
  const response=await fetch(base+route);
  if(!response.ok)throw Error('Build failed: '+route);
  let html=await response.text();
  if(route==='/')html=html.replace('href="/reports/demo"','href="./reports/demo/"');
  if(!html.includes('name="viewport"'))html=html.replace('<meta charset="utf-8">','<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">');
  await mkdir(path.slice(0,path.lastIndexOf('/')),{recursive:true});
  await writeFile(path,html);
 }
 await writeFile('dist/.nojekyll','');
} finally {await new Promise(resolve=>server.close(resolve));}
