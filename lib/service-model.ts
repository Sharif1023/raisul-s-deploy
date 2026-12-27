import { z } from 'zod';
import { editableImage, editableLink, originUrl } from './urls';
import { pageSectionsSchema,orderedPageSections,type PageSection } from './page-sections';
import type { ServiceSlug } from './public-routes';

export { isServiceSlug, serviceSlugs, type ServiceSlug } from './public-routes';
export const serviceNames = {
  'facebook-ads-2':'Facebook Ads', 'google-ads':'Google Ads', 'web-analytics':'Web Analytics',
} as const;
export const serviceHeadingKeys=['benefits','deliverables','offerings','tools','process','approach','examples','faqs','related'] as const;
export const serviceProjectLimit=24;
export const serviceSectionIds=['hero','overview','deliverables','offerings','process','approach','examples','faqs','related','contact'] as const;
export const activeServiceSectionIds=['deliverables','process','examples','faqs','contact'] as const;

export function normalizeServiceSections(
    value?: readonly PageSection[] | null
) {

    /* RML default service order */

    if (value == null) {
        value = [
            {id:'deliverables',enabled:true},
            ...serviceSectionIds
                .filter(id=>id!=='deliverables')
                .map(id=>({id,enabled:true}))
        ];
    }


    return orderedPageSections(
        serviceSectionIds,
        value
    ).map(item => ({
        ...item,
        enabled: item.enabled &&
            activeServiceSectionIds.some(
                id => id === item.id
            )
    }));
}
export const initialServiceHeadings:Record<typeof serviceHeadingKeys[number],string>={
  benefits:'Business outcomes to work toward', deliverables:'What you will get from me',
  offerings:'Service offerings', tools:'Tools and platforms', process:'My working process',
  approach:'Why work with me', examples:'Related work', faqs:'Frequently asked questions',
  related:'Related services',
};
export const serviceOfferingDefaults={
  'facebook-ads-2':{badge:'Meta Ads',image:'/assets/service/offering-meta.webp'},
  'google-ads':{badge:'Google Ads',image:'/assets/service/offering-google.webp'},
  'web-analytics':{badge:'Analytics & tracking',image:'/assets/service/offering-analytics.webp'},
} satisfies Record<ServiceSlug,{badge:string;image:string}>;
export const offeringBookingHref='/contact#consultation';
const short = z.string().trim().min(1).max(160);
const prose = z.string().trim().min(1).max(1800);
const card = z.object({title:short,body:prose});
const cardList = z.array(card).max(12);
const offering = card.extend({
  image:editableImage.optional(),alt:z.string().max(240).optional(),visible:z.boolean().optional(),
  badge:z.string().trim().max(100).optional(),badgeColor:z.union([z.string().regex(/^#[\da-f]{6}$/i),z.literal('')]).optional(),
  ctaLabel:z.string().trim().max(160).optional(),ctaHref:editableLink.optional(),
});
const projectLink=z.string().trim().transform((value)=>{
  if(/^(?:[\w-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i.test(value))return 'https://'+value;
  return value;
}).pipe(editableLink);
const example = z.object({
  title:short,body:z.string().trim().max(1800),
  image:editableImage, alt:z.string().max(240), href:projectLink,
});
export const servicePageSchema = z.object({
  sectionOrder:pageSectionsSchema(serviceSectionIds).default(()=>normalizeServiceSections()).transform(normalizeServiceSections),
  label:short, eyebrow:short, title:short, intro:prose,
  heroImage:editableImage, heroAlt:z.string().max(240),
  overviewTitle:short, overview:prose, headings:z.record(z.enum(serviceHeadingKeys),short).default(initialServiceHeadings),
  benefits:cardList,
    deliverables:z.array(
        card.extend({body:z.string().trim().max(1800)})
    ).max(12),
    deliverablesIntro:z.string().max(1800).optional(),
    deliverablesClosing:z.string().max(1800).optional(),
 offerings:z.array(offering).max(12),
  tools:z.array(short).max(24), process:cardList, approach:cardList,
  examples:z.array(example).max(serviceProjectLimit), faqs:cardList,
  consultationTitle:short, consultationBody:prose, consultationLabel:short,
  consultationHref:editableLink.optional(),
  whatsappLabel:z.string().trim().max(160).optional(),whatsappVisible:z.boolean().optional(),
  seo:z.object({
    title:short, description:z.string().trim().min(1).max(320),
    canonical:z.union([originUrl,z.literal('')]), shareImage:editableImage,index:z.boolean(),
  }),
});
export const servicePagesSchema = z.object({
  'facebook-ads-2':servicePageSchema, 'google-ads':servicePageSchema, 'web-analytics':servicePageSchema,
});
export type ServicePage = z.infer<typeof servicePageSchema>;
export type ServicePages = z.infer<typeof servicePagesSchema>;
