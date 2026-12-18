import test from 'node:test';
import assert from 'node:assert/strict';
import { initialSite,siteSchema,withSiteDefaults,type Site } from '../lib/site';
import { activeHomeSection,visibleContentField } from '../lib/site-content-fields';
import { defaultWebsiteControls,websiteControlsSchema,websiteControlCss,enabledCalculators } from '../lib/website-controls';

test('legacy sites gain controls and the approved Home order without losing other values',()=>{
 const {websiteControls:_controls,...legacy}=structuredClone(initialSite);
 const ids=['home','expertise','services','my-services','about','work','previous-work','why-me','reviews','contact'];
 legacy.layout=ids.map(id=>({id,enabled:true}));
 const parsed=siteSchema.parse(legacy);
 const read=withSiteDefaults(legacy as unknown as Site);
 assert.deepEqual(parsed.websiteControls,defaultWebsiteControls());
 assert.deepEqual(read.websiteControls,parsed.websiteControls);
 assert.deepEqual(parsed.layout,read.layout);
 assert.deepEqual(parsed.layout.filter(item=>activeHomeSection(item.id)).map(item=>item.id),['home','expertise','why-me','my-services','work','reviews']);
 assert.ok(parsed.layout.filter(item=>!activeHomeSection(item.id)).every(item=>!item.enabled));
 assert.equal(parsed.seo.title,legacy.seo.title);
});
test('retired controls are absent from the editable field list',()=>{
 assert.equal(visibleContentField('n3.11.0.1.1.0.t0'),false);
 assert.equal(visibleContentField('n3.17.0.1.0.1.t0'),true);
});
test('validated settings persist and never inject untrusted CSS',()=>{
 const controls=defaultWebsiteControls();
 controls.green='#123456';controls.carouselSeconds=5;controls.calculators.roas.enabled=false;
 const site=siteSchema.parse({...initialSite,websiteControls:controls});
 assert.equal(websiteControlCss(site.websiteControls)['--rml-managed-green'],'#123456');
 assert.deepEqual(enabledCalculators(site.websiteControls.calculators),['roi']);
 assert.equal(websiteControlsSchema.safeParse({...controls,green:'red;display:none'}).success,false);
 assert.equal(websiteControlsSchema.safeParse({...controls,calculators:{...controls.calculators,defaultCurrency:'INVALID'}}).success,false);
});
