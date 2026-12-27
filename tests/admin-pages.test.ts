import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { initialSite, type User } from '../lib/site';
import { effectivePermissions, type Permission } from '../lib/permissions';
import { allowedModes, calculatorPages, contentHash, contentHashParts, contentPagePaths, contentSelection, pages, workPages } from '../app/admin/content-selection';
import { ContentWorkspace } from '../app/admin/content-workspace';

const member=(permissions:Permission[]):User=>({id:2,name:'Editor',email:'editor@example.test',role:'editor',permissions});
const admin:User={id:1,name:'Administrator',email:'admin@example.test',role:'admin',permissions:effectivePermissions('admin')};

test('every website page survives a copied editor address and points to its actual draft preview',()=>{
  for(const page of pages) {
    const original=contentSelection(admin,page,'fields');
    const parsed=contentHashParts(contentHash(original));
    assert.equal(parsed.tab,'content');
    assert.deepEqual(contentSelection(admin,parsed.page,parsed.mode),original);
    const {live,preview}=contentPagePaths(page);
    assert.equal(live,page==='home'?'/':'/'+page);
    if(page.startsWith('marketing-calculator/'))assert.match(preview,/^\/preview\?page=calculator&kind=(roas|roi)$/);
    if(page.startsWith('previous-work/'))assert.match(preview,/^\/preview\?page=previous-work&category=/);
  }
  assert.deepEqual(contentHashParts('#content/previous-work/google-ads/visual'),{tab:'content',page:'previous-work/google-ads',mode:'visual'});
  assert.equal(contentSelection(admin,contentHashParts('#content/%invalid/fields').page,'fields').page,'home');
});

test('calculator settings respect the existing administrator-only save policy',()=>{
  for(const page of calculatorPages) {
    assert.ok(allowedModes(admin,page).includes('fields'));
    for(const rights of [['content'],['appearance'],['publish'],['seo']] as Permission[][])assert.ok(!allowedModes(member(rights),page).includes('fields'));
  }
  const html=renderToStaticMarkup(createElement(ContentWorkspace,{site:initialSite,change:()=>{},user:member(['content']),disabled:false,
    selection:{page:'marketing-calculator/roas',mode:'fields'},onSelect:()=>{}}));
  assert.match(html,/Editable page preview/);
  assert.doesNotMatch(html,/Search description|Default currency|CTA button destination/);
  assert.deepEqual(contentSelection(member(['content']),'home','settings'),{page:'home',mode:'visual'});
});

test('each Previous Work collection has a dedicated editor with separate content and SEO permissions',()=>{
  for(const page of workPages) {
    const render=(user:User)=>renderToStaticMarkup(createElement(ContentWorkspace,{site:initialSite,change:()=>{},user,disabled:false,
      selection:{page,mode:'fields'},onSelect:()=>{}}));
    assert.match(render(member(['content'])),/Add project/);
    assert.doesNotMatch(render(member(['content'])),/Page SEO/);
    assert.match(render(member(['seo'])),/Page SEO/);
    assert.doesNotMatch(render(member(['seo'])),/Add project/);
  }
});
