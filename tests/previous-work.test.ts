import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { initialSite, siteSchema, withSiteDefaults, eventSchema, type Site } from '../lib/site';
import { createPreviousWork, previousWorkCategories, previousWorkContent, previousWorkSeo, previousWorkProjectLimit } from '../lib/previous-work';
import imported from '../lib/previous-work-data.json';
import { PreviousWorkView } from '../app/previous-work/previous-work-view';
import { HomePreviousWork } from '../app/home-previous-work';
import { upgradePreviousWorkSnapshot } from '../server/previous-work-migration';

test('legacy Previous Work imports are added once without altering service examples',()=>{
  const {previousWork:_work,...legacy}=structuredClone(initialSite);
  const original=structuredClone(legacy);
  const updated=upgradePreviousWorkSnapshot(legacy);
  assert.equal(updated.changed,true);
  assert.deepEqual(legacy,original);
  assert.deepEqual(updated.snapshot.servicePages,original.servicePages);
  const normalized=siteSchema.parse(updated.snapshot);
  for(const category of previousWorkCategories) {
    const slug=category==='facebook-ads'?'facebook-ads-2':category;
    for(const sample of imported[slug])assert.ok(normalized.previousWork.categories[category].projects.some(project=>project.title===sample.title));
  }
  assert.equal(upgradePreviousWorkSnapshot(updated.snapshot).changed,false);
});

test('removed imported projects and intentionally empty galleries stay removed on parse, defaults and revision restore',()=>{
  const site=structuredClone(initialSite);
  for(const category of previousWorkCategories)site.previousWork.categories[category].projects=[];
  const saved=siteSchema.parse(site);
  const read=withSiteDefaults(saved);
  const revision=siteSchema.parse(JSON.parse(JSON.stringify(saved)));
  for(const next of [saved,read,revision]) {
    for(const category of previousWorkCategories)assert.deepEqual(next.previousWork.categories[category].projects,[]);
  }
  assert.equal(upgradePreviousWorkSnapshot(saved).changed,false);
});

test('legacy duplicate detection preserves saved edits by title or URL',()=>{
  const site=structuredClone(initialSite);
  const sample=imported['google-ads'][0];
  site.servicePages['google-ads'].examples=[{...sample,body:'My edited description',title:sample.title.toUpperCase()}];
  const migrated=createPreviousWork(site.servicePages).categories['google-ads'].projects;
  assert.equal(migrated.filter(project=>project.href===sample.href).length,1);
  assert.equal(migrated[0].body,'My edited description');
});

test('previous work defaults upgrade older snapshots and keep blank optional text',()=>{
  const {previousWork:_work,...legacy}=structuredClone(initialSite);
  assert.deepEqual(siteSchema.parse(legacy).previousWork,withSiteDefaults(legacy as Site).previousWork);
  const site=structuredClone(initialSite);
  site.previousWork.actionLabel='';
  site.previousWork.emptyMessage='';
  assert.equal(siteSchema.parse(site).previousWork.actionLabel,'');
});

test('previous work render uses editable labels and respects hidden cards and projects',()=>{
  const site=structuredClone(initialSite);
  site.previousWork.heading='Selected results';
  site.previousWork.categories['facebook-ads'].homeVisible=false;
  const home=renderToStaticMarkup(createElement(HomePreviousWork,{settings:site.previousWork}));
  assert.match(home,/Selected results/);
  assert.doesNotMatch(home,/Facebook ads works/);
  const page=site.previousWork.categories['google-ads'];
  page.title='My custom page heading';
  page.projects=[{title:'Hidden unique project',body:'Hidden body',image:'',href:'',alt:'',visible:false}];
  const html=renderToStaticMarkup(createElement(PreviousWorkView,{site,category:'google-ads',preview:true}));
  assert.match(html,/My custom page heading/);
  assert.doesNotMatch(html,/Hidden unique project/);
  assert.match(html,/No work samples available/);
  assert.match(html,/class="rml-previous-work-page"/);
});

test('previous work permission projections keep SEO and content separate',()=>{
  const work=structuredClone(initialSite.previousWork);
  const before=previousWorkContent(work);
  work.categories['google-ads'].seo.description='Updated SEO';
  assert.deepEqual(previousWorkContent(work),before);
  assert.notDeepEqual(previousWorkSeo(work),previousWorkSeo(initialSite.previousWork));
  assert.ok(eventSchema.safeParse({event:'page_view',context:'previous-work/facebook-ads'}).success);
  assert.equal(eventSchema.safeParse({event:'page_view',context:'previous-work/not-a-category'}).success,false);
});

test('maximum-size legacy galleries retain all projects and media without silent truncation',()=>{
  const site=structuredClone(initialSite);
  site.servicePages['google-ads'].examples=Array.from({length:24},(_,i)=>({
    title:'Saved project '+i,body:'My saved description',image:'/api/media/49d8b6a4-d08f-4e71-a3a0-14d4bc3e12ce',alt:'Screenshot',href:'',
  }));
  const collection=createPreviousWork(site.servicePages);
  assert.equal(collection.categories['google-ads'].projects.length,26);
  assert.equal(collection.categories['google-ads'].projects[0].image,site.servicePages['google-ads'].examples[0].image);
  site.previousWork=collection;
  const project=collection.categories['google-ads'].projects[0];
  site.previousWork.categories['google-ads'].projects=Array.from({length:previousWorkProjectLimit},(_,i)=>({...project,title:'Project '+i}));
  assert.ok(siteSchema.safeParse(site).success);
  site.previousWork.categories['google-ads'].projects.push({...project,title:'One too many'});
  assert.equal(siteSchema.safeParse(site).success,false);
});
