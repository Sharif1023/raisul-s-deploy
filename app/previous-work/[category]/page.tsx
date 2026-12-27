import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { publicSite, siteOrigin } from '../../../lib/server-api';
import { isPreviousWorkCategory, previousWorkPath } from '../../../lib/previous-work';
import { PreviousWorkView } from '../previous-work-view';

export const dynamic = 'force-dynamic';
type Props={params:Promise<{category:string}>};

async function pageData({params}:Props) {
  const {category}=await params;
  if(!isPreviousWorkCategory(category))notFound();
  const site=await publicSite();
  if(!site.previousWork.categories[category].enabled)notFound();
  return {site,category,page:site.previousWork.categories[category]};
}

export async function generateMetadata(props:Props):Promise<Metadata> {
  const {site,category,page}=await pageData(props);
  const {title,description,canonical:customCanonical,shareImage}=page.seo;
  const canonical=customCanonical||new URL(previousWorkPath(category),siteOrigin()).href;
  const index=site.seo.index&&page.seo.index;
  const image=shareImage||site.seo.shareImage;
  return {
    metadataBase:new URL(siteOrigin()),title,description,alternates:{canonical},robots:{index,follow:index},
    openGraph:{type:'website',url:canonical,title,description,images:image?[image]:[]},
    twitter:{card:image?'summary_large_image':'summary',title,description,images:image?[image]:[]},
  };
}

export default async function PreviousWorkPage(props:Props) {
  const {site,category}=await pageData(props);
  return <PreviousWorkView site={site} category={category}/>;
}
