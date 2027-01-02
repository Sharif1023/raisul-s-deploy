import type { MetadataRoute } from 'next';
import { publicSite, siteOrigin } from '../lib/server-api';
export const dynamic = 'force-dynamic';
export default async function robots(): Promise<MetadataRoute.Robots> {
  const { seo } = await publicSite();
  // Do not block public pages even when site-wide noindex is set: Googlebot must
  // crawl the HTML to read the noindex meta directive. Keep private URLs blocked.
  const privatePaths=['/admin','/preview','/api/admin'];
  return {rules:[
    {userAgent:'*',allow:'/',disallow:privatePaths},
    {userAgent:'OAI-SearchBot',allow:'/',disallow:privatePaths},
    {userAgent:'PerplexityBot',allow:'/',disallow:privatePaths},
    {userAgent:'Google-Extended',allow:'/',disallow:privatePaths},
  ],sitemap:seo.index ? new URL('/sitemap.xml',siteOrigin()).href : undefined};
}
