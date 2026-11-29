import {createDemoServer,dashboardRoutes} from '../src/server.mjs';
import {educationAssets} from '../src/education-assets.mjs';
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
  if (route === '/dashboard.html') {
   await writeFile('dist/dashboard.html', await response.text());
   continue;
  }
  const directory = 'dist' + route;
  await mkdir(directory, {recursive:true});
  await writeFile(directory + 'index.html', await response.text());
 }
 await mkdir('dist/education',{recursive:true});
 for (const [name] of educationAssets) {
  const response = await fetch(base + '/education/' + name);
  if (!response.ok) throw Error('Build failed: ' + name);
  const destination = 'dist/education/' + name;
  await mkdir(destination.slice(0,destination.lastIndexOf('/')),{recursive:true});
  await writeFile(destination, Buffer.from(await response.arrayBuffer()));
 }
 await writeFile('dist/.nojekyll','');
} finally {await new Promise(resolve=>server.close(resolve));}
