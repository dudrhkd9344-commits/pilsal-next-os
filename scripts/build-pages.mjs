import {createDemoServer,dashboardRoutes} from '../src/server.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {once} from 'node:events';
const server=createDemoServer();
server.listen(0,'127.0.0.1');
await once(server,'listening');
try {
 const base='http://127.0.0.1:'+server.address().port;
 for (const route of dashboardRoutes) {
  const response = await fetch(base + route);
  if (!response.ok) throw Error('Build failed: ' + route);
  const directory = 'dist' + route;
  await mkdir(directory, {recursive:true});
  await writeFile(directory + 'index.html', await response.text());
 }
 await writeFile('dist/.nojekyll','');
} finally {await new Promise(resolve=>server.close(resolve));}
