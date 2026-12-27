import { ServiceWorkCarousel } from "../service-work-carousel";
import { ArrowDown, BriefcaseBusiness, ChartNoAxesCombined, Search, ShoppingBag } from 'lucide-react';
import { useId } from 'react';
import { caseStudiesKey, caseStudySectionIds, visibleCaseStudies, type CaseStudy } from '../../lib/case-studies';
import { orderedPageSections } from '../../lib/page-sections';
import type { Site } from '../../lib/site';
import { editableImage, safeLink } from '../../lib/urls';
import { PageArrow, PageBackdrop } from '../detail-page';
import { PageSections } from '../page-sections';
import { SiteView } from '../site-view';
import { CaseStudyGallery } from './case-study-gallery';

const caseIcons = { briefcase: BriefcaseBusiness, shopping: ShoppingBag, search: Search, analytics: ChartNoAxesCombined };




function CaseArticle({study,editing}:{
    study:CaseStudy;
    editing:boolean;
}) {
    const titleId=useId();

    const images=study.images.filter(({image})=>
        image&&editableImage.safeParse(image).success
    );

    const metrics=study.metrics.filter(({value,label})=>
        value.trim()&&label.trim()
    );

    const paragraphs=[
        {label:study.challengeLabel,body:study.challenge},
        {label:study.approachLabel,body:study.approach},
        {label:study.outcomeLabel,body:study.outcome}
    ];

    return <article
        id={study.slug}
        className="rml-case-study"
        aria-labelledby={titleId}
        data-case-study
        data-with-proof={images.length>0||undefined}
        data-editor-area={editing?caseStudiesKey+':cases':undefined}
        data-editor-fields={editing?'study.'+study.id:undefined}
    >

        <header className="rml-case-heading">

            {study.category&&
                <p className="rml-case-category">{study.category}</p>
            }

            <h2 id={titleId}>{study.title}</h2>

        </header>

        <div className="rml-case-copy">

            {paragraphs.map(({label,body},index)=>
                body&&<div key={index}>
                    {label&&<h3>{label}</h3>}
                    <p>{body}</p>
                </div>
            )}

            {metrics.length>0&&
                <dl className="rml-case-metrics">
                    {metrics.map(({value,label},index)=>
                        <div key={index}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                        </div>
                    )}
                </dl>
            }

        </div>

        {images.length>0&&
            <div className="rml-case-proof">
                <CaseStudyGallery
                    images={images}
                    title={study.title}
                    editing={editing}
                />
            </div>
        }

    </article>;
}



const workGroups = [
    { id: 'meta', title: 'Facebook & Meta Ads Works' },
    { id: 'google', title: 'Google Ads Works' },
    { id: 'analytics', title: 'Web Analytics Works' }
] as const;

function studyGroup(study: CaseStudy) {

    const category = study.category.toLowerCase();

    if (/analytics|tracking|gtm|ga4/.test(category))
        return 'analytics';

    if (/google|ppc/.test(category))
        return 'google';

    if (/facebook|meta|instagram/.test(category))
        return 'meta';

    const source = [
        study.id,
        study.serviceHref,
        study.title
    ].join(' ').toLowerCase();

    if (/analytics|tracking|pixel|gtm|ga4/.test(source))
        return 'analytics';

    if (/google.ads|pmax|performance.max|ppc/.test(source))
        return 'google';

    if (/facebook|meta.ads|instagram/.test(source))
        return 'meta';

    if (study.icon === 'analytics') return 'analytics';
    if (study.icon === 'search') return 'google';
    if (study.icon === 'shopping') return 'meta';

    return undefined;
}

function CaseStudyCategorySections({ studies, autoplay }: {
    studies: CaseStudy[];
    autoplay: boolean;
}) {

    return <div className="rml-case-category-sections">

        {workGroups.map(group => {

            const selected = studies.filter(
                study => studyGroup(study) === group.id
            );

            const projects = selected.flatMap(study =>
                study.images
                    .filter(item =>
                        item.image &&
                        editableImage.safeParse(item.image).success
                    )
                    .map(item => ({

                        title: study.title,

                        body: study.outcome ||
                            study.approach ||
                            study.challenge ||
                            (item.caption !== study.title
                                ? item.caption : '') ||
                            study.context,

                        image: item.image,

                        alt: item.alt || study.title,

                        href: item.fullImage &&
                            editableImage.safeParse(item.fullImage).success
                            ? item.fullImage
                            : item.image.replace(
                                /^(\/assets\/service\/(?:meta|google|analytics)-case)-960\.webp$/,
                                '$1-full.webp'
                            )
                    }))
            );

            return <section
                key={group.id}
                id={'case-group-' + group.id}
                className="rml-case-category-section"
                aria-labelledby={'case-group-title-' + group.id}
            >

                {selected.map(study =>
                    <span
                        key={study.id}
                        id={study.slug}
                        className="rml-case-category-anchor"
                        aria-hidden="true"
                    />
                )}

                <h2 id={'case-group-title-' + group.id}>
                    {group.title}
                </h2>

                {projects.length > 0

                    ? <ServiceWorkCarousel
                        label={group.title}
                        projects={projects}
                        fallbackImage={projects[0].image}
                        autoplay={autoplay}
                    />

                    : <p className="rml-case-empty">
                        No work samples yet.
                    </p>
                }

            </section>;
        })}

    </div>;
}


export function CaseStudiesView({ site, preview = false, editing = false }: { site: Site; preview?: boolean; editing?: boolean }) {
  const page = site.caseStudiesPage;
  const studies = visibleCaseStudies(page);
  const showJumpLinks = page.showJumpLinks && studies.length > 0;
  const heroImage = editableImage.safeParse(page.heroImage).success ? page.heroImage : '';
  const first = orderedPageSections(caseStudySectionIds, page.sectionOrder).find(({ enabled }) => enabled)?.id;
  const area = (section: string) => editing ? caseStudiesKey + ':' + section : undefined;
  const field = (keys: string) => editing ? keys : undefined;
  return <SiteView site={site} preview={preview} editing={editing} caseStudiesPage>
    <main id="case-studies-main" className="rml-cases" tabIndex={-1} data-start-without-hero={first !== 'hero' || undefined}>
      <PageSections ids={caseStudySectionIds} value={page.sectionOrder} title={page.title} titleId="case-studies-title" heroId="hero">
        <section data-page-section="hero" className="rml-case-hero rml-page-surface rml-page-surface-fade" aria-labelledby="case-studies-title"
          data-editor-area={area('hero')}>
          <PageBackdrop image={heroImage}/>
          <div className="rml-page-container rml-case-hero-inner" data-with-jumps={showJumpLinks || undefined}>
            <div>
              <h1 id="case-studies-title" className="rml-page-title" data-editor-fields={field('title')}>{page.title}</h1>
              {page.intro && <p className="rml-page-lede" data-editor-fields={field('intro')}>{page.intro}</p>}
            </div>

    {showJumpLinks && <nav
        className="rml-case-jump"
        aria-label={page.jumpLabel || 'Case studies'}
    >
        <ul>
            {([
                {
                    id: 'meta',
                    title: 'Meta Ads',
                    description: 'Health & beauty e-commerce',
                    icon: 'shopping'
                },
                {
                    id: 'google',
                    title: 'Google Ads',
                    description: 'B2B lead generation',
                    icon: 'search'
                },
                {
                    id: 'analytics',
                    title: 'Web Analytics',
                    description: 'Lead funnel tracking',
                    icon: 'analytics'
                }
            ] as const).map(group => {

                const Icon = caseIcons[group.icon];

                const target = editing
                    ? studies.find(
                        study => studyGroup(study) === group.id
                    )?.slug
                    : 'case-group-' + group.id;

                if (!target) return null;

                return <li key={group.id}>
                    <a href={'#' + target}>

                        <span className="rml-case-jump-icon">
                            <Icon size={19} aria-hidden="true"/>
                        </span>

                        <span>
                            <strong>{group.title}</strong>
                            <small>{group.description}</small>
                        </span>

                        <ArrowDown size={16} aria-hidden="true"/>

                    </a>
                </li>;
            })}
        </ul>
    </nav>}

          </div>
        </section>

        <div data-page-section="cases" className="rml-page-container rml-case-list" data-editor-area={area('cases')}>


        {editing
            ? studies.map(study =>
                <CaseArticle
                    key={study.id}
                    study={study}
                    editing={editing}
                />
            )
            : studies.length > 0 &&
                <CaseStudyCategorySections
                    studies={studies}
                    autoplay={!preview}
                />
        }


          {!studies.length && page.emptyMessage && <p className="rml-case-empty" data-editor-fields={field('emptyMessage')}>{page.emptyMessage}</p>}
        </div>

        <section data-page-section="contact" className="rml-page-container rml-case-contact" aria-labelledby="case-contact-title"
          data-editor-area={area('contact')}>
          <div>
            <h2 id="case-contact-title" data-editor-fields={field('ctaTitle')}>{page.ctaTitle}</h2>
            {page.ctaBody && <p data-editor-fields={field('ctaBody')}>{page.ctaBody}</p>}
          </div>
          {page.ctaLabel && page.ctaHref && safeLink(page.ctaHref) && <a className="rml-page-button rml-page-button-primary"
            href={page.ctaHref} data-editor-fields={field('ctaLabel ctaHref')}>
            {page.ctaLabel}<span className="rml-action-arrow"><PageArrow/></span>
          </a>}
        </section>
      </PageSections>
    </main>
  </SiteView>;
}
