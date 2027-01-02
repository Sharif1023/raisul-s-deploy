import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleGscReport,blogUrl,changePercent,propertyMatchesOrigin,reportDates} from '../lib/gsc-metrics';
test('search-console page matching is limited to configured HTTPS property',()=>{
  assert.equal(propertyMatchesOrigin('sc-domain:example.com','https://www.example.com'),true);
  assert.equal(propertyMatchesOrigin('sc-domain:example.com','https://evil-example.com'),false);
  assert.equal(propertyMatchesOrigin('https://www.example.com/','https://www.example.com'),true);
  assert.equal(propertyMatchesOrigin('https://example.com/','https://www.example.com'),false);
  assert.equal(propertyMatchesOrigin('sc-domain:example.com','http://example.com'),false);
});
test('28 day windows are stable and non-overlapping',()=>{
  assert.deepEqual(reportDates(new Date('2027-01-02T10:50:00Z')),{start:'2026-12-03',end:'2026-12-30',previousStart:'2026-11-05',previousEnd:'2026-12-02'});
});
test('compute weighted position, CTR, daily series, and previous period',()=>{
  const dates={start:'2026-12-03',end:'2026-12-30',previousStart:'2026-11-05',previousEnd:'2026-12-02'};
  const url=blogUrl('https://example.com','google-ads-strategy-increase-roi');
  const result=assembleGscReport([{slug:'google-ads-strategy-increase-roi',title:'Google Ads',url}],[
    {keys:[url,'2026-12-03'],clicks:2,impressions:20,position:4},
    {keys:[url+'/','2026-12-04'],clicks:1,impressions:10,position:10},
    {keys:[url,'2026-11-06'],clicks:1,impressions:10,position:20},
    {keys:['https://example.com/blog/other','2026-12-05'],clicks:100,impressions:100,position:1},
  ],dates);
  assert.equal(result.total.clicks,3);
  assert.equal(result.total.impressions,30);
  assert.equal(result.total.ctr,.1);
  assert.equal(result.total.position,6);
  assert.equal(result.previous.clicks,1);
  assert.equal(result.blogs[0].daily.length,28);
  assert.equal(result.blogs[0].daily[0].clicks,2);
  assert.equal(result.blogs[0].daily[1].clicks,1);
});
test('zero baseline is not falsely shown as percentage growth',()=>{
  assert.equal(changePercent(5,0),null);
  assert.equal(changePercent(0,0),0);
  assert.equal(changePercent(4,2),100);
});
