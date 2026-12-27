import test from 'node:test';
import assert from 'node:assert/strict';
import type { MigrationConnection } from '../server/migrations';
import { migratePreviousWorkContent } from '../server/previous-work-migration';
import { initialSite } from '../lib/site';

type State={id:number;draft:unknown;published:unknown;version:number};
type Revision={id:number;snapshot:unknown};
const legacy=()=>{
  const {previousWork:_work,...snapshot}=structuredClone(initialSite);
  return snapshot;
};
class ContentConnection implements MigrationConnection {
  state:State={id:1,draft:legacy(),published:legacy(),version:5};
  revisions:Revision[]=[{id:1,snapshot:legacy()}];
  backups=new Map<string,string>();
  statements:string[]=[];
  before?:{state:State;revisions:Revision[];backups:Map<string,string>};
  async query(sql:string):Promise<[unknown,unknown]> {
    this.statements.push(sql);
    if(sql==='START TRANSACTION'||sql==='BEGIN PESSIMISTIC')this.before=structuredClone({state:this.state,revisions:this.revisions,backups:this.backups});
    if(sql==='ROLLBACK'&&this.before){this.state=this.before.state;this.revisions=this.before.revisions;this.backups=this.before.backups;}
    if(sql.startsWith('SELECT id,draft,'))return [[structuredClone(this.state)],[]];
    return [{},[]];
  }
  async execute(sql:string,values:(string|number)[]=[]):Promise<[unknown,unknown]> {
    if(sql.startsWith('SELECT id,snapshot'))return [structuredClone(this.revisions.filter(row=>row.id>Number(values[0])).slice(0,200)),[]];
    if(sql.startsWith('INSERT INTO site_content_migration_backups')) {
      const revision=sql.includes("'revision'");
      const key=revision?'revision:'+values[0]:values[0]+':'+values[1];
      if(!this.backups.has(key))this.backups.set(key,String(values.at(-1)));
    }
    if(sql.startsWith('UPDATE site_state')) {
      this.state={...this.state,draft:JSON.parse(String(values[0])),published:JSON.parse(String(values[1])),version:this.state.version+1};
    }
    if(sql.startsWith('UPDATE site_revisions'))this.revisions.find(row=>row.id===values[1])!.snapshot=JSON.parse(String(values[0]));
    return [{},[]];
  }
}

test('content migration preserves independent draft, live content, revisions and originals; repeat runs do nothing',async()=>{
  const connection=new ContentConnection();
  (connection.state.draft as ReturnType<typeof legacy>).seo.title='My unsaved draft title';
  const originals=structuredClone({state:connection.state,revisions:connection.revisions});
  assert.equal(await migratePreviousWorkContent(connection),3);
  assert.equal(connection.state.version,6);
  assert.deepEqual(JSON.parse(connection.backups.get('draft:1')!),originals.state.draft);
  assert.deepEqual(JSON.parse(connection.backups.get('published:1')!),originals.state.published);
  assert.deepEqual(JSON.parse(connection.backups.get('revision:1')!),originals.revisions[0].snapshot);
  assert.notDeepEqual(connection.state.draft,connection.state.published);
  assert.equal(await migratePreviousWorkContent(connection),0);
  assert.equal(connection.state.version,6);
  assert.equal(connection.backups.size,3);
});

test('invalid historical snapshot rolls back all content and backup writes',async()=>{
  const connection=new ContentConnection();
  connection.revisions.push({id:2,snapshot:{previousWork:{version:1,categories:{}}}});
  const before=structuredClone({state:connection.state,revisions:connection.revisions});
  await assert.rejects(migratePreviousWorkContent(connection));
  assert.deepEqual(connection.state,before.state);
  assert.deepEqual(connection.revisions,before.revisions);
  assert.equal(connection.backups.size,0);
  assert.equal(connection.statements.at(-1),'ROLLBACK');
});

test('content migration visits revisions beyond the first page',async()=>{
  const connection=new ContentConnection();
  connection.state={id:1,draft:structuredClone(initialSite),published:structuredClone(initialSite),version:8};
  connection.revisions=Array.from({length:201},(_,i)=>({id:i+1,snapshot:i===200?legacy():structuredClone(initialSite)}));
  assert.equal(await migratePreviousWorkContent(connection),1);
  assert.equal(connection.state.version,8);
  assert.equal(connection.backups.size,1);
  assert.ok(connection.backups.has('revision:201'));
});

test('TiDB migration explicitly requests pessimistic locks without changing connection settings',async()=>{
  const connection=new ContentConnection();
  assert.equal(await migratePreviousWorkContent(connection,true),3);
  assert.equal(connection.statements[0],'BEGIN PESSIMISTIC');
  assert.equal(connection.statements.at(-1),'COMMIT');
  assert.equal(connection.statements.some(statement=>statement.startsWith('SET ')),false);
});
