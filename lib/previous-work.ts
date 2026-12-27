import { z } from 'zod';
import { editableImage, originUrl } from './urls';
import { servicePageSchema, type ServicePage, type ServiceSlug } from './service-model';
import { defaultServicePages } from './service-content';
import importedProjects from './previous-work-data.json';

export const previousWorkCategories = ['facebook-ads', 'google-ads', 'web-analytics'] as const;
export type PreviousWorkCategory = typeof previousWorkCategories[number];
export const previousWorkServices: Record<PreviousWorkCategory, ServiceSlug> = {
  'facebook-ads':'facebook-ads-2', 'google-ads':'google-ads', 'web-analytics':'web-analytics',
};
export const previousWorkNames: Record<PreviousWorkCategory, string> = {
  'facebook-ads':'Facebook Ads works', 'google-ads':'Google Ads works', 'web-analytics':'Web Analytics works',
};
export function isPreviousWorkCategory(value:string):value is PreviousWorkCategory {
  return (previousWorkCategories as readonly string[]).includes(value);
}
export const previousWorkPath=(category:PreviousWorkCategory)=>'/previous-work/'+category;
export const previousWorkProjectLimit=100;

const heading=z.string().trim().min(1).max(180);
const projectSchema=servicePageSchema.shape.examples.element.extend({visible:z.boolean().default(true)});
export const previousWorkCategorySchema=z.object({
  enabled:z.boolean(), homeVisible:z.boolean(), title:heading, homeTitle:heading,
  logo:editableImage, fallbackImage:editableImage, pageFallbackImage:editableImage,
  projects:z.array(projectSchema).max(previousWorkProjectLimit),
  seo:z.object({
    title:z.string().trim().min(1).max(150), description:z.string().trim().max(320),
    canonical:z.union([originUrl,z.literal('')]),shareImage:editableImage,index:z.boolean(),
  }),
});
export const previousWorkSchema=z.object({
  version:z.literal(1), heading, actionLabel:z.string().trim().max(60),
  emptyMessage:z.string().trim().max(320),
  categories:z.object({
    'facebook-ads':previousWorkCategorySchema,
    'google-ads':previousWorkCategorySchema,
    'web-analytics':previousWorkCategorySchema,
  }),
});
export type PreviousWork=z.infer<typeof previousWorkSchema>;
export type PreviousWorkPage=z.infer<typeof previousWorkCategorySchema>;
export type PreviousWorkProject=PreviousWorkPage['projects'][number];

const categoryDefaults={
  'facebook-ads':{title:'Facebook Ads Works',homeTitle:'Facebook ads works',logo:'/assets/images/meta-ads-ecommerce.png',fallbackImage:'/assets/service/meta-case-960.webp'},
  'google-ads':{title:'Google Ads Works',homeTitle:'Google ads works',logo:'/assets/service-logos/google-ads.png',fallbackImage:'/assets/service/google-case-960.webp'},
  'web-analytics':{title:'Web Analytics Works',homeTitle:'Web Analytics works',logo:'/assets/service-logos/web-analytics.png',fallbackImage:'/assets/service/analytics-case-960.webp'},
} as const;

/** Run only when the new collection is absent. A present, empty collection is intentional. */
export function createPreviousWork(servicePages?:Partial<Record<ServiceSlug,Pick<ServicePage,'examples'>>>):PreviousWork {
  const categories=Object.fromEntries(previousWorkCategories.map(category=>{
    const slug=previousWorkServices[category];
    const base=servicePages?.[slug]?.examples??defaultServicePages[slug].examples;
    const projects:ServicePage['examples']=structuredClone(base);
    for(const item of importedProjects[slug]) {
      const exists=projects.some(project=>project.title.trim().toLowerCase()===item.title.trim().toLowerCase()||
        (project.href&&project.href===item.href));
      if(!exists)projects.push({...item});
    }
    const defaults=categoryDefaults[category];
    return [category,{
      ...defaults,enabled:true,homeVisible:true,pageFallbackImage:'/assets/previous-work/unavailable.svg',projects,
      seo:{title:defaults.title+" | Raisul's Marketing Lab",description:'Explore previous projects and campaign work samples.',canonical:'',shareImage:'',index:true},
    }];
  }));
  return previousWorkSchema.parse({version:1,heading:'Explore My Previous Work',actionLabel:'CLICK',emptyMessage:'No work samples available.',categories});
}

export const previousWorkContent=({categories,...shared}:PreviousWork)=>({
  ...shared,categories:Object.fromEntries(previousWorkCategories.map(category=>{
    const {seo:_seo,...content}=categories[category];
    return [category,content];
  })),
});
export const previousWorkSeo=(value:PreviousWork)=>previousWorkCategories.map(category=>value.categories[category].seo);
