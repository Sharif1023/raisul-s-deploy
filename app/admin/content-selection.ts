import { can } from '../../lib/permissions';
import { caseStudiesKey } from '../../lib/case-studies';
import { isServiceSlug, serviceNames, serviceSlugs } from '../../lib/service-model';
import { isCalculatorKind, type CalculatorKind } from '../../lib/marketing-calculator';
import { isPreviousWorkCategory, type PreviousWorkCategory } from '../../lib/previous-work';
import type { User } from '../../lib/site';

export const calculatorPages=['marketing-calculator/roas','marketing-calculator/roi'] as const;
export const workPages=['previous-work/facebook-ads','previous-work/google-ads','previous-work/web-analytics'] as const;
export const pages=['home','about',...serviceSlugs,caseStudiesKey,...workPages,'blog','contact',...calculatorPages] as const;
export type ContentPage=typeof pages[number];
export type ContentMode='visual'|'fields'|'reviews'|'email'|'settings';
export type ContentSelection={page:ContentPage;mode:ContentMode};
export const modeLabels={visual:'Live editor',fields:'Content & sections',reviews:'Reviews',email:'Email',settings:'Page settings'} as const;

export function calculatorKindForPage(page:string):CalculatorKind|undefined {
  if(!page.startsWith('marketing-calculator/'))return undefined;
  const value=page.slice('marketing-calculator/'.length);
  return isCalculatorKind(value)?value:undefined;
}
export function workCategoryForPage(page:string):PreviousWorkCategory|undefined {
  if(!page.startsWith('previous-work/'))return undefined;
  const value=page.slice('previous-work/'.length);
  return isPreviousWorkCategory(value)?value:undefined;
}
export function contentPageLabel(page:ContentPage) {
  const kind=calculatorKindForPage(page);
  if(kind)return kind.toUpperCase()+' Calculator';
  const work=workCategoryForPage(page);
  if(work)return ({'facebook-ads':'Facebook Ads Work','google-ads':'Google Ads Work','web-analytics':'Web Analytics Work'} as const)[work];
  if(isServiceSlug(page))return serviceNames[page];
  return ({home:'Home',about:'About',blog:'Blog',contact:'Contact','case-studies':'Case Studies'} as Record<string,string>)[page];
}
export function contentPagePaths(page:ContentPage) {
  const live=page==='home'?'/':'/'+page;
  const kind=calculatorKindForPage(page);
  const category=workCategoryForPage(page);
  const preview=kind?'/preview?page=calculator&kind='+kind:category?'/preview?page=previous-work&category='+category:
    isServiceSlug(page)?'/preview?service='+page:page==='home'?'/preview':'/preview?page='+page;
  return {live,preview};
}
export function contentHash({page,mode}:ContentSelection) {
  return '#content/'+encodeURIComponent(page)+'/'+mode;
}
export function contentHashParts(hash:string) {
  const [tab,...parts]=hash.replace(/^#/,'').split('/');
  const mode=parts.length>1?parts.pop():undefined;
  let page=parts.join('/');
  try {page=decodeURIComponent(page);}catch {page='home';}
  return {tab,page,mode};
}

function canPreview(user:User) { return can(user,'content','appearance','publish'); }
export function allowedModes(user:User,page:ContentPage):ContentMode[] {
  const modes:ContentMode[]=[];
  if (canPreview(user)) modes.push('visual');
  if(calculatorKindForPage(page)) {
    if(user.role==='admin')modes.push('fields');
    return modes;
  }
  if (can(user,'content')||((page==='about'||page==='blog'||page===caseStudiesKey||isServiceSlug(page)||workCategoryForPage(page))&&can(user,'seo'))) modes.push('fields');
  if (page==='home'&&can(user,'content')) modes.push('reviews');
  if(user.role==='admin'&&(page==='home'||page==='contact'))modes.push('settings');
  if (page==='contact'&&user.role==='admin') modes.push('email');
  return modes;
}
export function contentSelection(user:User,page?:string,mode?:string):ContentSelection {
  if(page==='footer') {page='home';mode='fields';}
  const available=pages.filter((option)=>allowedModes(user,option).length);
  const selected=available.find((option)=>option===page)??available[0]??'home';
  const modes=allowedModes(user,selected);
  return {page:selected,mode:modes.find((option)=>option===mode)??modes[0]??'visual'};
}

