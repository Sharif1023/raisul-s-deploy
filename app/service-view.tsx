import type { CSSProperties } from 'react';
import NextImage from 'next/image';
import {  fields, type Site } from '../lib/site';
import { serviceOfferingDefaults,activeServiceSectionIds,type ServiceSlug } from '../lib/service-model';
import { orderedPageSections } from '../lib/page-sections';
import { PageSections } from './page-sections';
import { ServiceWorkCarousel } from './service-work-carousel';
import { safeJson, SiteView } from './site-view';
import { PageArrow, PageBackdrop } from './detail-page';

const contact = '/contact';
const titleLeads:Record<ServiceSlug,string>={
  'facebook-ads-2':'Facebook & Instagram Ads',
  'google-ads':'Google Ads',
  'web-analytics':'Web analytics',
};
function HeroImage({path,alt}:{path:string;alt:string}) {
  const bundled=path.match(/^\/assets\/service\/(?:meta|google|analytics)(?:-case)?-(650|960)\.webp$/);
  const width=bundled?Number(bundled[1]):960;
  const sizes='(max-width: 820px) min(600px, calc(100vw - 75px)), (max-width: 1240px) 43vw, 520px';
  if(path.startsWith('/api/media/')) return <NextImage src={path} alt={alt} width={width} height={400} sizes={sizes}
    quality={85} fetchPriority="high" decoding="async" loading="eager"/>;
  return <img src={path} srcSet={bundled?path.replace(/-(650|960)\.webp$/,'-480.webp')+' 480w, '+path+' '+width+'w':undefined}
    sizes={bundled?sizes:undefined} width={width} height={400} alt={alt} fetchPriority="high" decoding="async" loading="eager"/>;
}
function Heading({id,children,edit}:{id:string;children:React.ReactNode;edit?:string}) {
  return <h2 className="reveal" id={id} data-editor-fields={edit}>{children}</h2>;
}

export function ServiceView({site,slug,base,preview=false,editing=false}:{site:Site;slug:ServiceSlug;base:string;preview?:boolean;editing?:boolean}) {
  const page=site.servicePages[slug];
  const offeringDefaults=serviceOfferingDefaults[slug];
  const ordered=orderedPageSections(activeServiceSectionIds,page.sectionOrder);
  const url=page.seo.canonical || new URL('/'+slug,base).href;
  const schema=preview||editing?[]:[
    {
      '@context':'https://schema.org','@type':'Service',name:page.label,serviceType:page.eyebrow,
      description:page.seo.description,url,provider:{'@type':'Organization',name:"Raisul's Marketing Lab",url:new URL('/',base).href},
      ...(page.heroImage?{image:new URL(page.heroImage,base).href}:{}),
    },
    {
      '@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
        {'@type':'ListItem',position:1,name:'Home',item:new URL('/',base).href},
        {'@type':'ListItem',position:2,name:'Services',item:new URL('/#services',base).href},
        {'@type':'ListItem',position:3,name:page.label,item:url},
      ],
    },
  ];

  const whatsapp=site.fields['shared.whatsapp']??fields['shared.whatsapp'].value;
  const area=(section:string)=>editing?'service:'+section:undefined;
  const field=(keys:string)=>editing?keys:undefined;
  const lead=titleLeads[slug];
  const hasLead=page.title.toLowerCase().startsWith(lead.toLowerCase())&&page.title.length>lead.length;
  return <SiteView site={site} service={slug} preview={preview} editing={editing}>
    <main id="service-main" className="rml-service" tabIndex={-1} data-service-page={slug} data-service-mode={site.appearance.mode}
      data-start-without-hero={true} data-page-animate={editing?undefined:''}>
      {schema.map((item,index)=><script key={index} type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJson(item)}}/>)}

<PageSections
    ids={activeServiceSectionIds}
    value={page.sectionOrder}
    title={page.title}
    titleId="srv-title"
    heroId="deliverables"
>


    <section
        data-page-section="deliverables"
        className="rml-simple-service"
        aria-labelledby="srv-title"
        data-editor-area={area('deliverables')}
    >

        <div className="rml-service-intro-hero srv-hero rml-page-surface">

            <PageBackdrop/>

            <div className="rml-page-container">

                <nav className="srv-breadcrumb" aria-label="Breadcrumb">
                    <ol>
                        <li><a href="/">Home</a></li>
                        <li><a href="/#services">Services</a></li>
                        <li
                            aria-current="page"
                            data-editor-fields={field('label')}
                        >
                            {page.label}
                        </li>
                    </ol>
                </nav>

                <div
                    className="srv-hero-grid"
                    data-with-image={page.heroImage?true:undefined}
                >

                    <div className="srv-hero-copy rml-page-intro">

                        {page.eyebrow&&
                            <span
                                className="rml-page-kicker"
                                data-editor-fields={field('eyebrow')}
                            >
                                {page.eyebrow}
                            </span>
                        }

                        <h1
                            id="srv-title"
                            className="rml-page-title"
                            data-editor-fields={field('title')}
                        >
                            {page.title}
                        </h1>

                        <p
                            className="rml-page-lede"
                            data-editor-fields={field('intro')}
                        >
                            {page.intro}
                        </p>

                    </div>

                    {page.heroImage&&
                        <figure
                            className="srv-hero-art rml-page-enter"
                            data-editor-fields={field('heroImage heroAlt')}
                        >
                            <div
                                className="srv-hero-frame"
                                data-page-drift="0.035"
                            >
                                <div className="srv-image">
                                    <HeroImage
                                        path={page.heroImage}
                                        alt={page.heroAlt}
                                    />
                                </div>
                            </div>
                        </figure>
                    }

                </div>

            </div>

        </div>

        <div className="rml-service-checklist">

            <div className="rml-page-container">

                <h2
                    id="srv-deliverables"
                    data-editor-fields={field('headings.deliverables')}
                >
                    {page.headings.deliverables}
                </h2>

                <ul className="rml-simple-service-list">

                    {page.deliverables.map((item,index)=>
                        <li key={index}>

                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="m5 12 4 4L19 6"/>
                            </svg>

                            <span data-editor-fields={
                                field('deliverables.'+index+'.title')
                            }>
                                {item.title}
                            </span>

                        </li>
                    )}

                </ul>

                {page.deliverablesClosing&&
                    <p
                        className="rml-simple-service-closing"
                        data-editor-fields={field('deliverablesClosing')}
                    >
                        {page.deliverablesClosing}
                    </p>
                }

            </div>

        </div>

    </section>


    {page.process.length>0&&<section data-page-section="process" className="srv-section srv-tinted" aria-labelledby="srv-process" data-editor-area={area('process')}>
        <div className="rml-page-container"><Heading id="srv-process" edit={field('headings.process')}>{page.headings.process}</Heading>
          <ol className="srv-steps">{page.process.map((item,index)=><li key={index} className="srv-step reveal" style={{'--srv-index':index%4} as CSSProperties}>
            <span className="srv-step-index" aria-hidden="true">{String(index+1).padStart(2,'0')}</span><h3 data-editor-fields={field(`process.${index}.title`)}>{item.title}</h3><p data-editor-fields={field(`process.${index}.body`)}>{item.body}</p>
          </li>)}</ol>
        </div>
      </section>}
      {page.examples.length>0&&<section data-page-section="examples" className="srv-section srv-tinted" aria-labelledby="srv-work" data-editor-area={area('examples')}>
        <div className="rml-page-container"><Heading id="srv-work" edit={field('headings.examples')}>{page.headings.examples}</Heading>
          <ServiceWorkCarousel label={page.headings.examples} projects={page.examples} fallbackImage={offeringDefaults.image}
            editing={editing} autoplay={!editing&&!preview}/>
        </div>
      </section>}
      {page.faqs.length>0&&<section data-page-section="faqs" className="srv-section" aria-labelledby="srv-faq" data-editor-area={area('faqs')}>
        <div className="rml-page-container srv-split srv-faq-layout">
          <Heading id="srv-faq" edit={field('headings.faqs')}>{page.headings.faqs}</Heading>
          <div className="srv-faq">
            {page.faqs.map((faq,index)=><details key={index} className="reveal">
              <summary data-editor-fields={field(`faqs.${index}.title faqs.${index}.body`)}>{faq.title}<span aria-hidden="true">+</span></summary>
              <p data-editor-fields={field(`faqs.${index}.body`)}>{faq.body}</p>
            </details>)}
          </div>
        </div>
      </section>}
      <section data-page-section="contact" className="srv-section" id="service-contact" aria-labelledby="srv-contact" data-editor-area={area('contact')}>
        <div className="rml-page-container">
          <div className="srv-contact reveal">
            <div><Heading id="srv-contact" edit={field('consultationTitle')}>{page.consultationTitle}</Heading><p data-editor-fields={field('consultationBody')}>{page.consultationBody}</p></div>
            {/* RML Compact Service Actions */}
        <div className="srv-contact-links">
            <a href={contact} className="rml-page-button rml-page-button-primary" data-editor-fields={field('consultationLabel')}>{page.consultationLabel}<span className="rml-action-arrow"><PageArrow/></span></a>

              {whatsapp&&<a className="rml-page-button rml-page-button-soft" href={whatsapp} target="_blank" rel="noreferrer">Chat on WhatsApp<span className="rml-action-arrow"><PageArrow/></span></a>}
            </div>
          </div>
        </div>
      </section>
      </PageSections>
    </main>
  </SiteView>;
}
