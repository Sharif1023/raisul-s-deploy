import type { MetadataRoute } from 'next';
import { calculatorKinds, calculatorPath } from '../lib/marketing-calculator';
import { publicSite, siteOrigin } from '../lib/server-api';
import { serviceSlugs } from '../lib/service-model';
import { blogPostPath,publishedBlogPosts } from '../lib/blog';
import { caseStudiesPath } from '../lib/case-studies';
import { previousWorkCategories, previousWorkPath } from '../lib/previous-work';
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { seo,servicePages,aboutPage,blog,caseStudiesPage,websiteControls,previousWork } = await publicSite();
  if (!seo.index) return [];
  const base=siteOrigin();
  return [
    {url:seo.canonical||new URL('/',base).href},
    {url:new URL('/contact',base).href},
...calculatorKinds.filter(kind=>websiteControls.calculators[kind].enabled&&websiteControls.calculators[kind].index).map(kind=>({url:new URL(calculatorPath(kind),base).href})),
    ...previousWorkCategories.filter(category=>previousWork.categories[category].enabled&&previousWork.categories[category].seo.index)
      .map(category=>({url:previousWork.categories[category].seo.canonical||new URL(previousWorkPath(category),base).href})),
    ...(caseStudiesPage.seo.index?[{url:caseStudiesPage.seo.canonical||new URL(caseStudiesPath,base).href}]:[]),
    ...(aboutPage.seo.index?[{url:aboutPage.seo.canonical||new URL('/about',base).href}]:[]),
    ...(blog.seo.index?[
      {url:blog.seo.canonical||new URL('/blog',base).href},
      ...publishedBlogPosts(blog).filter((post)=>post.seo.index&&!post.sample&&(!post.seo.canonical||post.seo.canonical===new URL(blogPostPath(post),base).href)).map((post)=>({url:post.seo.canonical||new URL(blogPostPath(post),base).href,...((post.updatedAt||post.publishedAt)?{lastModified:post.updatedAt||post.publishedAt}:{})})),
    ]:[]),
    ...serviceSlugs.filter((slug)=>servicePages[slug].seo.index).map((slug)=>({url:servicePages[slug].seo.canonical||new URL('/'+slug,base).href})),
  ];
}
