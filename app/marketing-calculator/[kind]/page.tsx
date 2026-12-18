import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { publicSite,siteOrigin } from '../../../lib/server-api';
import { palettesFor } from '../../../lib/site';
import { calculatorPath,isCalculatorKind } from '../../../lib/marketing-calculator';
import { CalculatorPageView } from '../calculator-page-view';
export const dynamic='force-dynamic';
type Props={params:Promise<{kind:string}>};
async function data(params:Props['params']){
 const {kind}=await params;
 if(!isCalculatorKind(kind))notFound();
 const site=await publicSite();
 if(!site.websiteControls.calculators[kind].enabled)notFound();
 return {kind,site};
}
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const {kind,site}=await data(params);
 const info=site.websiteControls.calculators[kind];
 const title=info.title+" | Raisul's Marketing Lab";
 const canonical=new URL(calculatorPath(kind),siteOrigin()).href;
 return {title,description:info.seoDescription,alternates:{canonical},robots:{index:site.seo.index&&info.index,follow:site.seo.index&&info.index},icons:{icon:site.seo.favicon||site.fields['shared.logo']||'/assets/images/logo.png'},openGraph:{type:'website',title,description:info.seoDescription,url:canonical}};
}
export async function generateViewport():Promise<Viewport>{
 const {appearance}=await publicSite();
 return {themeColor:palettesFor(appearance)[appearance.theme].modes[appearance.mode].colors.canvas};
}
export default async function Page({params}:Props){const {kind,site}=await data(params);return <CalculatorPageView site={site} kind={kind}/>;}
