import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { aboutAiPrompt, aboutAiProviderIds, aboutAiUrl, aboutPageSchema } from '../lib/about';
import { caseStudyHomeProjects, caseStudiesPath, initialCaseStudiesPage, newCaseStudy, newCaseStudyImage } from '../lib/case-studies';
import { fields, initialSite, siteSchema, withSiteDefaults, type Site } from '../lib/site';
import { homeHeroCaseStudiesLinkField, homeHeroEyebrowField, homeIntroVideoField, homeIntroVideoLabelField } from '../lib/site-content-fields';
import { SiteView } from '../app/site-view';
import { SocialLinks } from '../app/social-links';
import { adminEntrySchema } from '../lib/admin-entry';

register('./ignore-css.mjs',import.meta.url);
const { AboutView }=await import('../app/about/about-view');
const { CaseStudiesView }=await import('../app/case-studies/case-studies-view');

test('Home omits retired sections and retains consultation and services navigation',()=>{
  for (const preview of [false,true]) {
    const html=renderToStaticMarkup(createElement(SiteView,{site:initialSite,preview}));

    assert.doesNotMatch(html,/<section\b[^>]*\bid="(?:services|about|previous-work|contact)"/);
    assert.doesNotMatch(html,/id="consultationForm"/);
    assert.match(html,/id="my-services"/);
    assert.match(html,/id="services"/);
    assert.match(html,/href="\/contact"/);
    assert.match(html,/href="\/about"/);
  }
});

test('legacy saved content receives About and social defaults while retaining existing edits', () => {
  const { aboutPage, ...legacy } = structuredClone(initialSite);
  const { socials, socialHeading, ...contactPage } = legacy.contactPage;
  const saved = { ...legacy, contactPage, seo:{...legacy.seo,title:'Existing saved title'}, fields:{'shared.logo':'/existing-logo.webp'} };
  const parsed = siteSchema.parse(saved);
  assert.deepEqual(parsed.aboutPage, aboutPage);
  assert.deepEqual(parsed.contactPage.socials, socials);
  assert.equal(parsed.contactPage.socialHeading, socialHeading);
  const normalized = withSiteDefaults(saved as unknown as Site);
  assert.equal(normalized.seo.title, 'Existing saved title');
  assert.equal(normalized.fields['shared.logo'], '/existing-logo.webp');
  assert.deepEqual(normalized.aboutPage, aboutPage);
  assert.deepEqual(normalized.contactPage.socials, socials);
});

test('About content and social destinations validate safe URLs and bounded lists', () => {
  assert.equal(aboutPageSchema.safeParse(initialSite.aboutPage).success, true);
  assert.equal(aboutPageSchema.safeParse({...initialSite.aboutPage,ctaHref:'javascript:alert(1)'}).success, false);
  assert.equal(aboutPageSchema.safeParse({...initialSite.aboutPage,stats:Array(7).fill({value:'1',label:'Test'})}).success, false);
  for (const url of ['javascript:alert(1)','//example.com','https://user:password@example.com']) {
    assert.equal(siteSchema.safeParse({...initialSite,contactPage:{...initialSite.contactPage,socials:{...initialSite.contactPage.socials,facebook:url}}}).success,false);
  }
  assert.equal(adminEntrySchema.safeParse('about').success, false);
});

test('Home and About share the configured AI links and ignore legacy Gemini settings',()=>{
  const site=structuredClone(initialSite);
  site.aboutPage.ai.website='https://marketing.example.test/';
  site.aboutPage.ai.prompt='Summarize this marketing practice.';
  const prompt=aboutAiPrompt(site.aboutPage);
  assert.match(prompt,/Website: https:\/\/marketing\.example\.test\//);
  assert.deepEqual(aboutAiProviderIds,['chatgpt','claude','google']);
  for(const id of aboutAiProviderIds)assert.equal(new URL(aboutAiUrl(id,prompt)).searchParams.get('q'),prompt);
  assert.equal(new URL(aboutAiUrl('google',prompt)).searchParams.get('udm'),'50');
  site.aboutPage.ai.providers.claude.enabled=false;
  site.aboutPage.ai.providers.chatgpt.label='Ask ChatGPT';
  const {google,...providers}=site.aboutPage.ai.providers;
  const gemini={enabled:true,label:'Gemini',icon:'/assets/ai/gemini-color.svg'};
  const legacy={...site.aboutPage,ai:{...site.aboutPage.ai,providers:{...providers,gemini}}};
  assert.deepEqual(aboutPageSchema.parse(legacy).ai.providers,{...providers,google});
  const normalized=withSiteDefaults({...site,aboutPage:legacy} as unknown as Site);
  assert.deepEqual(normalized.aboutPage.ai.providers,site.aboutPage.ai.providers);
  for(const View of [AboutView]) {
    const html=renderToStaticMarkup(createElement(View,{site:normalized}));
    assert.match(html,/https:\/\/chatgpt\.com\/\?q=/);
    assert.match(html,/>Ask ChatGPT</);
    assert.doesNotMatch(html,/https:\/\/claude\.ai\/new/);
    assert.match(html,/https:\/\/www\.google\.com\/search\?udm=50/);
    assert.doesNotMatch(html,/gemini/i);
    assert.match(html,/Copy prompt/);
  }
});

test('Home hero uses the Case Studies button instead of the retired video button',()=>{

    const site=structuredClone(initialSite);

    site.fields[homeHeroEyebrowField]='Saved legacy hero eyebrow';
    site.fields[homeHeroCaseStudiesLinkField]='https://portfolio.example.test/old-hero-action';
    site.fields[homeIntroVideoField]='https://youtu.be/kJQP7kiw5Fk';
    site.fields[homeIntroVideoLabelField]='Meet me in this video';

    const published=siteSchema.parse(site);

    const html=renderToStaticMarkup(
        createElement(SiteView,{site:published})
    );

    const hero=html.match(
        /<section\b[^>]*\bid="home"[^>]*>[\s\S]*?<\/section>/
    )?.[0]??'';

    assert.ok(hero,'Home hero must render');

    const links=[...hero.matchAll(
        /<a\b[^>]*href="\/case-studies"[^>]*>([\s\S]*?)<\/a>/g
    )];

    assert.ok(links.some(link=>
        /View\s+case\s+stud(?:y|ies)/i.test(
            link[1].replace(/<[^>]+>/g,' ')
        )
    ),'Hero must link to Case Studies');

    assert.doesNotMatch(hero,/rml-hero-video-trigger|<iframe|<video/);
    assert.doesNotMatch(hero,/Meet me in this video|Saved legacy hero eyebrow/);

    site.fields[homeIntroVideoField]='javascript:alert(1)';

    assert.equal(siteSchema.safeParse(site).success,false);
});

test('social links render only configured profiles with accessible labels and safe external behavior', () => {
  assert.equal(renderToStaticMarkup(createElement(SocialLinks,{settings:initialSite.contactPage})), '');
  const settings={...initialSite.contactPage,socialHeading:'Connect with me',socials:{facebook:'https://facebook.com/example',linkedin:'https://linkedin.com/in/example',instagram:'',twitter:''}};
  const html=renderToStaticMarkup(createElement(SocialLinks,{settings}));
  assert.equal((html.match(/<a /g)||[]).length,2);
  assert.ok(html.includes('Facebook'));
  assert.ok(html.includes('LinkedIn'));
  assert.ok(!html.includes('Instagram'));
  assert.ok(html.includes('rel="noopener noreferrer"'));
});

test('About uses CMS content, optional sections and shared footer; Home connects to its About page', () => {
  const site=structuredClone(initialSite);
  const footer=Object.keys(fields).find((key)=>fields[key].group==='footer'&&fields[key].value.startsWith('Performance marketing'))!;
  site.fields[footer]='Shared footer regression';
  site.aboutPage.title='A custom growth story';
  site.aboutPage.storyBody='First paragraph\nSecond paragraph';
  site.aboutPage.expertise=[];
  site.contactPage.socials.facebook='https://facebook.com/example';
  const about=renderToStaticMarkup(createElement(AboutView,{site}));
  assert.equal((about.match(/<h1\b/g)||[]).length,1);
  assert.ok(about.includes('A custom growth story'));
  assert.ok(about.includes('<p>First paragraph</p><p>Second paragraph</p>'));
  assert.ok(about.includes('Shared footer regression'));
  assert.ok(about.includes('class="rml-footer-socials"'));
  assert.ok(about.includes('href="https://facebook.com/example"'));
  assert.ok(!about.includes('data-theme-option'));
  assert.ok(!about.includes('id="about-expertise-title"'));
  assert.ok(about.includes('href="/about"'));
  const home=renderToStaticMarkup(createElement(SiteView,{site}));
  assert.ok(home.includes('href="/about"'));
  assert.doesNotMatch(home,/id="about"/);
  assert.ok(home.includes('href="/blog"'));
  assert.ok(!home.includes('class="theme-picker'));
});

test('Home work cards open a popup and Case Studies has three category sections',()=>{

    const site=structuredClone(initialSite);

    const home=renderToStaticMarkup(
        createElement(SiteView,{site})
    );

    const page=renderToStaticMarkup(
        createElement(CaseStudiesView,{site})
    );

    const triggers=[...home.matchAll(
        /<button\b[^>]*aria-controls="rml-prev-dialog"[^>]*>/g
    )];

    assert.equal(triggers.length,3,'Home must have three project popup buttons');

    for(const trigger of triggers){
        assert.match(trigger[0],/aria-haspopup="dialog"/);
    }

    assert.match(home,/href="\/case-studies"/);

    assert.equal(
        adminEntrySchema.safeParse(caseStudiesPath.slice(1)).success,
        false
    );

    assert.match(page,/<h1[^>]*>Case Studies<\/h1>/);

    const groups=[...page.matchAll(
        /\bid="case-group-(meta|google|analytics)"/g
    )].map(match=>match[1]);

    assert.deepEqual(groups,['meta','google','analytics']);

    for(const id of groups){
        assert.ok(page.includes('href="#case-group-'+id+'"'));
    }

    for(const study of site.caseStudiesPage.studies){

        if(!study.visible)continue;

        assert.ok(
            page.includes('id="'+study.slug+'"'),
            'Saved study anchor must remain available'
        );

        if(study.images[0]?.image){
            assert.ok(
                page.includes('src="'+study.images[0].image+'"')
            );
        }
    }

    for(const project of caseStudyHomeProjects){
        assert.ok(!home.includes(project.legacyHref));
    }
});

test('Case Studies defaults backfill older content and reject duplicate anchors or dangling assignments', () => {
  const { caseStudiesPage: _caseStudies, ...legacy } = structuredClone(initialSite);
  const fromSchema=siteSchema.parse(legacy);
  assert.deepEqual(fromSchema.caseStudiesPage,initialCaseStudiesPage);
  assert.deepEqual(withSiteDefaults(legacy as Site).caseStudiesPage,initialCaseStudiesPage);
  const study=newCaseStudy();
  assert.equal(study.visible,false);
  const page=fromSchema.caseStudiesPage;
  page.studies.push(study);
  assert.ok(siteSchema.safeParse(fromSchema).success);
  study.slug=page.studies[0].slug;
  assert.equal(siteSchema.safeParse(fromSchema).success,false);
  study.slug='case-studies-main';
  assert.equal(siteSchema.safeParse(fromSchema).success,false);
  study.slug='new-project';
  const maliciousImage = newCaseStudyImage();
  maliciousImage.fullImage='javascript:alert(1)';
  study.images=[maliciousImage];
  assert.equal(siteSchema.safeParse(fromSchema).success,false);
  maliciousImage.fullImage='';
  page.homeProjects['meta-ads']='missing-case';
  assert.equal(siteSchema.safeParse(fromSchema).success,false);
});

test('Saved single screenshots migrate into ordered galleries, and saved empty galleries stay empty', () => {
  const site=structuredClone(initialSite);
  const [original,...otherStudies]=site.caseStudiesPage.studies;
  const {images:_images,...legacyCase}=original;
  const oldScreenshot={ image:'/api/media/legacy',alt:'Saved screenshot',caption:'Results',linkLabel:'Read the report',href:'/assets/service/meta-case-full.webp' };
  const legacy={...site,caseStudiesPage:{...site.caseStudiesPage,studies:[{...legacyCase,evidence:oldScreenshot},...otherStudies]}};
  const parsed=siteSchema.parse(legacy);
  const [image]=parsed.caseStudiesPage.studies[0].images;
  assert.deepEqual(image,{id:'original',image:oldScreenshot.image,alt:oldScreenshot.alt,caption:oldScreenshot.caption,
    viewLabel:oldScreenshot.linkLabel,fullImage:oldScreenshot.href});
  assert.deepEqual(withSiteDefaults(legacy as unknown as Site).caseStudiesPage,parsed.caseStudiesPage);
  const study=parsed.caseStudiesPage.studies[0];
  study.images=Array.from({length:32},(_,index)=>({...image,id:'image-'+index}));
  assert.ok(siteSchema.safeParse(parsed).success);
  study.images.push({...image,id:'image-0'});
  assert.equal(siteSchema.safeParse(parsed).success,false);
  study.images=[];
  assert.deepEqual(withSiteDefaults(parsed).caseStudiesPage.studies[0].images,[]);
});

test('Grouped Case Studies preserve CMS content, images, visibility and section order',()=>{

    const site=structuredClone(initialSite);
    const page=site.caseStudiesPage;

    const [meta,google,analytics]=page.studies;

    meta.visible=false;

    google.slug='search-results';
    google.title='New Search report';
    google.outcome='Updated campaign performance';

    google.images=[
        {
            id:'report',
            image:'/api/media/preview',
            alt:'Updated screenshot',
            caption:'Search export',
            fullImage:'/api/media/report',
            viewLabel:'Inspect the report'
        },
        {
            id:'detail',
            image:'/assets/service/google-case-480.webp',
            alt:'Detail',
            caption:'Campaign detail',
            fullImage:'',
            viewLabel:''
        }
    ];

    page.studies=[analytics,google,meta];

    page.sectionOrder=[
        {id:'cases',enabled:true},
        {id:'contact',enabled:false},
        {id:'hero',enabled:true}
    ];

    const render=()=>renderToStaticMarkup(
        createElement(CaseStudiesView,{
            site,
            preview:true
        })
    );

    const html=render();

    const groupPosition=html.indexOf('id="case-group-google"');
    const heroPosition=html.indexOf('id="case-studies-title"');

    assert.ok(groupPosition>=0);
    assert.ok(heroPosition>=0);
    assert.ok(groupPosition<heroPosition);

    assert.match(html,/id="search-results"/);
    assert.match(html,/id="web-analytics"/);
    assert.doesNotMatch(html,/id="meta-ads"|id="case-contact-title"/);

    assert.match(html,/New Search report/);
    assert.match(html,/Updated campaign performance/);
    assert.match(html,/Updated screenshot/);
    assert.match(html,/src="\/api\/media\/preview"/);

    assert.match(html,/View work sample/i);
    assert.match(html,/aria-label="Previous project"/);
    assert.match(html,/aria-label="Next project"/);

    page.showJumpLinks=false;

    assert.doesNotMatch(
        render(),
        /href="#case-group-(?:meta|google|analytics)"/
    );

    page.sectionOrder[0].enabled=false;

    assert.doesNotMatch(
        render(),
        /id="case-group-(?:meta|google|analytics)"|id="search-results"/
    );
});

test('Mobile Services menu uses the published service labels and routes',()=>{
  const site=structuredClone(initialSite);
  site.servicePages['facebook-ads-2'].label='Custom Meta Ads';

  const html=renderToStaticMarkup(createElement(SiteView,{site}));
  const nav=html.match(/<nav class="rml-mobile-nav"[^>]*>[\s\S]*?<\/nav>/)?.[0]??'';

  assert.match(nav,/<details class="rml-mobile-services">/);
  assert.match(nav,/<summary class="rml-mobile-service-trigger"[^>]*>/);
  assert.match(nav,/href="\/facebook-ads-2"/);
  assert.match(nav,/Custom Meta Ads/);
  assert.match(nav,/href="\/google-ads"/);
  assert.match(nav,/href="\/web-analytics"/);
  assert.doesNotMatch(nav,/href="\/#services"|rml-mobile-service-overview/);
  assert.doesNotMatch(renderToStaticMarkup(createElement(SiteView,{site,preview:true})),/class="rml-mobile-nav"/);
});
