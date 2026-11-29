import {DatabaseSync} from 'node:sqlite';
import {emptyEducation,restoreEducation} from '../src/education-store.mjs';

export class SnapshotError extends Error {
  constructor(status,message) {
    super(message);
    this.status = status;
  }
}

export function openSnapshots(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 3000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS revoked_access (access_id TEXT PRIMARY KEY) STRICT;
    CREATE TABLE IF NOT EXISTS education_snapshots (
      dojo TEXT NOT NULL,
      revision INTEGER NOT NULL CHECK (revision > 0),
      document TEXT NOT NULL,
      PRIMARY KEY (dojo, revision)
    ) STRICT;
  `);
  const current = db.prepare('SELECT revision, document FROM education_snapshots WHERE dojo = ? ORDER BY revision DESC LIMIT 1');
  const historical = db.prepare('SELECT document FROM education_snapshots WHERE dojo = ? AND revision = ?');
  const list = db.prepare('SELECT revision FROM education_snapshots WHERE dojo = ? ORDER BY revision DESC LIMIT 30');
  const append = db.prepare('INSERT INTO education_snapshots (dojo, revision, document) VALUES (?, ?, ?)');
  const read = dojo => {
    const row = current.get(dojo);
    return row ? {revision:row.revision,document:restoreEducation(row.document)} : {revision:0,document:emptyEducation()};
  };

  function write(dojo, expectedRevision, document, fromRevision) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const revision = current.get(dojo)?.revision ?? 0;
      if (revision !== expectedRevision) throw new SnapshotError(409,'다른 변경 사항이 저장되었습니다. 현재 기록을 다시 조회하세요.');
      if (fromRevision !== undefined) {
        const source = historical.get(dojo,fromRevision);
        if (!source) throw new SnapshotError(404,'이 도장의 해당 백업 버전이 없습니다.');
        document = source.document;
      }
      let validated;
      try { validated = restoreEducation(document); }
      catch { throw new SnapshotError(422,'교육 기록 형식 또는 참조가 유효하지 않습니다.'); }
      append.run(dojo,revision+1,JSON.stringify(validated));
      db.exec('COMMIT');
      return {revision:revision+1,document:validated};
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  const revoked = db.prepare('SELECT 1 FROM revoked_access WHERE access_id = ?');
  const revoke = db.prepare('INSERT OR IGNORE INTO revoked_access (access_id) VALUES (?)');
  return {
    isRevoked: id => Boolean(revoked.get(id)),
    revoke: id => revoke.run(id),
    read,
    revisions:dojo=>list.all(dojo).map(row=>row.revision),
    replace:(dojo,revision,document)=>write(dojo,revision,document),
    restore:(dojo,revision,source)=>write(dojo,revision,undefined,source),
    close:()=>db.close()
  };
}
