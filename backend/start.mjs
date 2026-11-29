import {openSnapshots} from './snapshot-store.mjs';
import {createSnapshotServer} from './snapshot-server.mjs';

const database = process.env.PILSAL_SYNTHETIC_DB;
const config = process.env.PILSAL_SYNTHETIC_AUTH;
if (!database || !config) throw Error('PILSAL_SYNTHETIC_DB 및 PILSAL_SYNTHETIC_AUTH를 설정하세요.');
process.umask(0o077);
const store = openSnapshots(database);
const server = createSnapshotServer(store,JSON.parse(config));
server.listen(3101,'127.0.0.1',()=>console.log('가상 데이터 API: http://127.0.0.1:3101'));
for (const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>server.close(()=>store.close()));
