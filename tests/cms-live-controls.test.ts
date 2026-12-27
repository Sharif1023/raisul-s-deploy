import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { initialSite, siteSchema, withSiteDefaults } from '../lib/site';
import { homeCaseStudyHrefField, homeCaseStudyLabelField, mobileNavigationFields, visibleContentField } from '../lib/site-content-fields';
import { servicePageSchema } from '../lib/service-model';
import { SiteView } from '../app/site-view';
import { ServiceView } from '../app/service-view';
import { ServiceEditor } from '../app/admin/services';
import { AboutEditor } from '../app/admin/about-editor';

const saved=(site:typeof initialSite)=>withSiteDefaults(siteSchema.parse(JSON.parse(JSON.stringify(site))));

test('Home case study controls survive JSON save/load and accept intentional removal',()=>{
  const site=structuredClone(initialSite);
  const render=()=>renderToStaticMarkup(createElement(SiteView,{site:saved(site),preview:true,editing:true}));
  assert.match(render(),/>View case study<\/a>/);
  site.fields[homeCaseStudyLabelField]='Explore our results';
  site.fields[homeCaseStudyHrefField]='/case-studies#campaign-growth';
  const html=render();
  assert.match(html,/href="\/case-studies#campaign-growth"[^>]*>Explore our results<\/a>/);
  assert.match(html,/data-editor-fields="home\.hero\.caseStudyLabel home\.hero\.caseStudyHref"/);
  site.fields[homeCaseStudyHrefField]='';
  assert.doesNotMatch(render(),/>Explore our results<\/a>|>View case study<\/a>/);
  site.fields[homeCaseStudyHrefField]='javascript:alert(1)';
  assert.equal(siteSchema.safeParse(site).success,false);
});

test('Home edit fields omit generated copy replaced by current components',()=>{
  for(const key of ['n3.11.0.1.0.1.t0','n3.17.0.0.0.t0','n3.17.0.0.2.t0','n4.0.0.3.1.0.t0','n4.0.0.3.2.href','n4.0.0.3.2.t0']) {
    assert.equal(visibleContentField(key),false,key);
  }
  assert.equal(visibleContentField(homeCaseStudyHrefField),true);
  assert.equal(visibleContentField(homeCaseStudyLabelField),true);
  assert.equal(visibleContentField('n3.17.0.0.1.t0'),true);
});

test('service actions honor saved destinations, labels and explicit hiding',()=>{
  const site=structuredClone(initialSite);
  const page=site.servicePages['google-ads'];
  const render=()=>renderToStaticMarkup(createElement(ServiceView,{site:saved(site),slug:'google-ads',base:'https://example.test',preview:true}));
  assert.match(render(),/>Chat on WhatsApp<span/);
  page.consultationLabel='Book specialist audit';
  page.consultationHref='/contact#consultation';
  page.whatsappLabel='Speak to the specialist';
  const edited=render();
  assert.match(edited,/href="\/contact#consultation"[^>]*>Book specialist audit<span/);
  assert.match(edited,/>Speak to the specialist<span/);
  page.consultationHref='';
  page.whatsappVisible=false;
  assert.doesNotMatch(render(),/>Book specialist audit<span|>Speak to the specialist<span/);
  page.consultationHref='javascript:alert(1)';
  assert.equal(servicePageSchema.safeParse(page).success,false);
});

test('service and About editors expose controls used by the current public layouts',()=>{
  const site=structuredClone(initialSite);
  site.aboutPage.expertiseIntro='Retired expertise paragraph';
  site.aboutPage.processIntro='Retired process paragraph';
  const service=renderToStaticMarkup(createElement(ServiceEditor,{site,change:()=>{},slug:'google-ads',canEditContent:true,canEditSeo:true}));
  assert.match(service,/Consultation button destination|WhatsApp button label/);
  assert.doesNotMatch(service,/>Tools and platforms<|>Service offerings</);
  const about=renderToStaticMarkup(createElement(AboutEditor,{site,change:()=>{},canEditContent:true,canEditSeo:false}));
  assert.doesNotMatch(about,/Retired expertise paragraph|Retired process paragraph/);
  assert.match(about,/Ask AI links|Contact invitation/);
  assert.equal(saved(site).aboutPage.expertiseIntro,'Retired expertise paragraph');
});

test('mobile navigation labels use saved fields and the Blog navigation label',()=>{
  const site=structuredClone(initialSite);
  site.fields[mobileNavigationFields.home]='Start';
  site.fields[mobileNavigationFields.services]='Solutions';
  site.fields[mobileNavigationFields.about]='Profile';
  site.fields[mobileNavigationFields.contact]='Enquire';
  site.blog.navLabel='Journal';
  const html=renderToStaticMarkup(createElement(SiteView,{site:saved(site)}));
  const mobile=html.match(/<nav class="rml-mobile-nav"[\s\S]*?<\/nav>/)?.[0]??'';
  for(const label of ['Start','Solutions','Profile','Enquire','Journal'])assert.match(mobile,new RegExp('>'+label+'<'));
});
