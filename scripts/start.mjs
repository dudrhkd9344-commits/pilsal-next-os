import {createDemoServer} from '../src/server.mjs';
createDemoServer().listen(3000,'127.0.0.1',()=>console.log('Synthetic demo: http://127.0.0.1:3000'));
