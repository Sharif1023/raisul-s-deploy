import { createPreviousWork, previousWorkSchema } from '../lib/previous-work';
import type { MigrationConnection } from './migrations';

type Snapshot=Record<string,unknown>;
function readSnapshot(value:unknown):Snapshot {
  const parsed=typeof value==='string'?JSON.parse(value):value;
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new Error('A stored site snapshot must be a JSON object.');
  return parsed as Snapshot;
}

/** Keeps every existing value. The new collection is its own one-time migration marker. */
export function upgradePreviousWorkSnapshot(value:unknown):{snapshot:Snapshot;changed:boolean} {
  const snapshot=readSnapshot(value);
  if(Object.hasOwn(snapshot,'previousWork')) {
    previousWorkSchema.parse(snapshot.previousWork);
    return {snapshot,changed:false};
  }
  return {snapshot:{...snapshot,previousWork:createPreviousWork(snapshot.servicePages as Parameters<typeof createPreviousWork>[0])},changed:true};
}

export async function migratePreviousWorkContent(connection:MigrationConnection,pessimistic=false):Promise<number> {
  let changed=0;
  // Explicit TiDB mode also covers existing clusters configured for optimistic transactions.
  await connection.query(pessimistic?'BEGIN PESSIMISTIC':'START TRANSACTION');
  try {
    // Match the writer's locking order so an open admin draft cannot overwrite this upgrade.
    const [states]=await connection.query('SELECT id,draft,published,version FROM site_state WHERE id=1 FOR UPDATE');
    for(const state of states as {id:number;draft:unknown;published:unknown;version:number}[]) {
      const draft=upgradePreviousWorkSnapshot(state.draft);
      const published=upgradePreviousWorkSnapshot(state.published);
      if(!draft.changed&&!published.changed)continue;
      for(const [kind,source] of [['draft',state.draft],['published',state.published]] as const) {
        await connection.execute(`INSERT INTO site_content_migration_backups (migration_version,entity_kind,entity_id,source_version,snapshot)
          VALUES (16,?,?,?,?) ON DUPLICATE KEY UPDATE entity_id=entity_id`,[kind,state.id,state.version,JSON.stringify(readSnapshot(source))]);
      }
      await connection.execute('UPDATE site_state SET draft=?,published=?,version=version+1 WHERE id=?',[
        JSON.stringify(draft.snapshot),JSON.stringify(published.snapshot),state.id,
      ]);
      changed+=Number(draft.changed)+Number(published.changed);
    }
    let last=0;
    for(;;) {
      const [result]=await connection.execute('SELECT id,snapshot FROM site_revisions WHERE id>? ORDER BY id LIMIT 200 FOR UPDATE',[last]);
      const revisions=result as {id:number;snapshot:unknown}[];
      if(!revisions.length)break;
      for(const revision of revisions) {
        last=revision.id;
        const next=upgradePreviousWorkSnapshot(revision.snapshot);
        if(!next.changed)continue;
        await connection.execute(`INSERT INTO site_content_migration_backups (migration_version,entity_kind,entity_id,source_version,snapshot)
          VALUES (16,'revision',?,0,?) ON DUPLICATE KEY UPDATE entity_id=entity_id`,[revision.id,JSON.stringify(readSnapshot(revision.snapshot))]);
        await connection.execute('UPDATE site_revisions SET snapshot=? WHERE id=?',[JSON.stringify(next.snapshot),revision.id]);
        changed++;
      }
    }
    await connection.query('COMMIT');
    return changed;
  } catch(error) {
    await connection.query('ROLLBACK');
    throw error;
  }
}
