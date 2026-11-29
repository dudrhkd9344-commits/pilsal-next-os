import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {restoreEducation} from '../../src/education-store.mjs';

const dependency = process.argv[2];
if (!dependency) throw new Error('Pass the absolute path to PGlite 0.3.15 dist/index.js');
const {PGlite} = await import(pathToFileURL(dependency));
const db = new PGlite();
const table = 'pilsal_rehearsal.education_snapshots';
const legacy = JSON.stringify({
  version:1,
  students:Array.from({length:1000},(_,i)=>({id:'student-'+i,number:i+1,age:5+i%50,joined:'2021-01-01'})),
  evaluations:[{id:'assessment-1',student:'student-0',course:'basics',skill:'step',day:'2021-11-28',status:'practice'}],
  goals:[{id:'goal-1',student:'student-0',course:'basics',skill:'step',due:'2026-12-12'}]
});
const baseline = restoreEducation(legacy);
const updated = restoreEducation(JSON.stringify({...baseline,sessions:[{id:'training-1',course:'basics',type:'training',day:'2026-12-12'}]}));
const insert = (dojo, document) => db.query(`INSERT INTO ${table} (dojo,document) VALUES ($1,$2::jsonb)`,[dojo,JSON.stringify(document)]);
const read = () => db.query(`SELECT dojo,revision,document FROM ${table} ORDER BY dojo`);
const apply = (dojo, revision, document) => db.query(
  `UPDATE ${table} SET revision=revision+1,document=$3::jsonb WHERE dojo=$1 AND revision=$2 RETURNING revision`,
  [dojo,revision,JSON.stringify(document)]
);
try {
  await db.exec(await readFile(new URL('./snapshot.sql',import.meta.url),'utf8'));
  await db.exec('SET ROLE pilsal_coach_a');
  await insert('dojo-a',baseline);
  assert.deepEqual((await read()).rows[0].document,baseline);
  await assert.rejects(insert('dojo-b',baseline),/row-level security/);
  assert.equal((await apply('dojo-b',1,baseline)).rows.length,0);
  assert.deepEqual((await apply('dojo-a',1,updated)).rows,[{revision:2}]);
  assert.equal((await apply('dojo-a',1,baseline)).rows.length,0);
  await db.exec('SET ROLE pilsal_coach_b');
  assert.equal((await read()).rows.length,0);
  await insert('dojo-b',baseline);
  assert.deepEqual((await read()).rows.map(row=>row.dojo),['dojo-b']);
  await db.exec('SET ROLE pilsal_viewer_a');
  assert.deepEqual((await read()).rows,[{dojo:'dojo-a',revision:2,document:updated}]);
  await assert.rejects(apply('dojo-a',2,baseline),/permission denied/);
  console.log('PASS: 1,000 synthetic profiles, legacy import, complete round trip, revision conflict, two dojo scopes and read-only role');
} finally {
  await db.close();
}
