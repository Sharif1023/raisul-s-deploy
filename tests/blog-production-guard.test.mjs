import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assertLocalSource,assertProductionTarget,assertReadySchema,validateFivePosts,blogChangeSummary,expectedArticles} from '../scripts/blog-production-guard.mjs';
const good={DB_HOST:'gateway01.ap-southeast-1.prod.aws.tidbcloud.com',DB_PORT:'4000',DB_NAME:'raisul_marketing_lab_clean',DB_USER:'example-user',DB_PASSWORD:'example-secret',DB_DIALECT:'tidb',DB_SSL:'true',SITE_ORIGIN:'https://raisul-marketing-lab.vercel.app/'};
const expect={host:good.DB_HOST,database:good.DB_NAME,origin:good.SITE_ORIGIN};
test('production host, database and origin must match',()=>{
  assert.equal(assertProductionTarget(good,expect).port,4000);
  assert.throws(()=>assertProductionTarget({...good,DB_HOST:'127.0.0.1'},expect));
  assert.throws(()=>assertProductionTarget({...good,DB_NAME:'other_database'},expect));
  assert.throws(()=>assertProductionTarget({...good,SITE_ORIGIN:'https://another.vercel.app'},expect));
  assert.throws(()=>assertProductionTarget({...good,DB_SSL:'false'},expect));
  assert.throws(()=>assertProductionTarget({...good,DB_DIALECT:'mysql'},expect));
});
test('local export never uses production',()=>{
  assert.equal(assertLocalSource({DB_HOST:'localhost',DB_NAME:'raisul_local',DB_USER:'local',DB_PASSWORD:'',SITE_ORIGIN:'http://localhost:3000'}).database,'raisul_local');
  assert.throws(()=>assertLocalSource({...good}));
});
test('only five expected client posts can be published',()=>{
  const posts=Object.entries(expectedArticles).map(([slug,id])=>({slug,id,published:true,status:'published',image:'/assets/blog/a.webp',imageVariants:{}}));
  assert.equal(validateFivePosts(posts).length,5);
  assert.throws(()=>validateFivePosts(posts.slice(1)));
  assert.throws(()=>validateFivePosts(posts.map((p,i)=>i===0?{...p,published:false}:p)));
  assert.throws(()=>validateFivePosts(posts.map((p,i)=>i===0?{...p,image:'/api/media/foo'}:p)));
});
test('reject missing migrations',()=>{
  assertReadySchema([16,17,18].map(version=>({version,applied_at:'date'})));
  assert.throws(()=>assertReadySchema([16,17].map(version=>({version,applied_at:'date'}))));
});
test('blog replacement previews old slugs',()=>{
  const r=blogChangeSummary({posts:[{slug:'old-post'},{slug:'google-ads-strategy-increase-roi'}]},[{slug:'google-ads-strategy-increase-roi'},{slug:'facebook-ads-funnel-strategy'}]);
  assert.deepEqual(r.replaced,['old-post']);
  assert.deepEqual(r.inserted,['facebook-ads-funnel-strategy']);
});
