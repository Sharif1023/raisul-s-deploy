import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assertGscTidbTarget,assertGscMigrationHistory} from '../scripts/gsc-tidb-guard.mjs';
const expected={host:'gateway.aws.tidbcloud.com',database:'website_live',origin:'https://website.example'};
const prod={DB_HOST:expected.host,DB_NAME:expected.database,DB_USER:'dbuser',DB_PASSWORD:'hidden',DB_DIALECT:'tidb',DB_SSL:'true',SITE_ORIGIN:expected.origin,VERCEL_ENV:'production'};
test('only explicitly confirmed remote TiDB production target is accepted',()=>{
  const t=assertGscTidbTarget(prod,expected);
  assert.equal(t.database,'website_live');
  for(const p of [{DB_HOST:'127.0.0.1'},{DB_SSL:'false'},{DB_DIALECT:'mysql'},{SITE_ORIGIN:'http://website.example'},{VERCEL_ENV:'preview'},
    {DB_NAME:'some_other_database'}])assert.throws(()=>assertGscTidbTarget({...prod,...p},expected));
  assert.throws(()=>assertGscTidbTarget(prod,{...expected,host:'different.example'}));
});
test('migration preflight permits only GSC versions 17 and 18 to be missing',()=>{
  const definitions=Array.from({length:18},(_,i)=>({version:i+1,name:'migration'+(i+1),checksum:'sha'+(i+1)}));
  const history=definitions.slice(0,16).map(x=>({...x,applied_at:'2027-01-01'}));
  assert.deepEqual(assertGscMigrationHistory(history,definitions),[17,18]);
  assert.deepEqual(assertGscMigrationHistory([...history,...definitions.slice(16).map(x=>({...x,applied_at:'2027-01-01'}))],definitions),[]);
  assert.throws(()=>assertGscMigrationHistory(history.slice(0,15),definitions));
  assert.throws(()=>assertGscMigrationHistory([...history,{...definitions[16],checksum:'unexpected',applied_at:'2027-01-01'}],definitions));
  assert.throws(()=>assertGscMigrationHistory([...history,{...definitions[16],applied_at:null}],definitions));
  assert.throws(()=>assertGscMigrationHistory([...history,{version:19,name:'unfamiliar',checksum:'foo',applied_at:'2027-01-01'}],definitions));
});
