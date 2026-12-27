import rawFields from '../generated/fields.json';

export const homeHeroEyebrowField='n3.1.3.0.0.t0';
export const homeHeroCaseStudiesLinkField='n3.1.3.0.3.1.href';
export const homeIntroVideoField='home.hero.video';
export const homeIntroVideoLabelField='home.hero.videoLabel';
export const homeCaseStudyLabelField='home.hero.caseStudyLabel';
export const homeCaseStudyHrefField='home.hero.caseStudyHref';
export const mobileNavigationFields={
  home:'navigation.mobile.home',services:'navigation.mobile.services',
  about:'navigation.mobile.about',contact:'navigation.mobile.contact',
} as const;
// New IDs retain the current public copy while leaving historical generated edits intact.
export const managedContentFields={
  [homeCaseStudyLabelField]:{group:'home',kind:'text',value:'View case study',label:'Case study button text'},
  [homeCaseStudyHrefField]:{group:'home',kind:'link',value:'/case-studies',label:'Case study button destination'},
  [mobileNavigationFields.home]:{group:'header',kind:'text',value:'Home',label:'Mobile navigation · Home'},
  [mobileNavigationFields.services]:{group:'header',kind:'text',value:'Services',label:'Mobile navigation · Services'},
  [mobileNavigationFields.about]:{group:'header',kind:'text',value:'About',label:'Mobile navigation · About'},
  [mobileNavigationFields.contact]:{group:'header',kind:'text',value:'Contact',label:'Mobile navigation · Contact'},
} as const;
// Retain the saved recipient field after moving submission to the API.
export const enquiryEmailField='n3.19.0.0.1.action';

// These generated values belong to retired UI or are supplied by the live interface.
export const retiredHomeSections = new Set(['services','about','previous-work','contact']);
export const activeHomeSection=(id:string)=>!retiredHomeSections.has(id);
export function managedHomeLayout<T extends {id:string;enabled:boolean}>(layout:readonly T[], firstUpgrade:boolean):T[] {
  const next=layout.map(item=>retiredHomeSections.has(item.id)?{...item,enabled:false}:item);
  if(firstUpgrade){const pos=next.findIndex(item=>item.id==='why-me');if(pos>=0&&next.some(item=>item.id==='home')){const [advantage]=next.splice(pos,1);const hero=next.findIndex(item=>item.id==='home');next.splice(hero+(next[hero+1]?.id==='expertise'?2:1),0,advantage);}}
  return next;
}
export function managedBlockAnchors<T extends {after:string}>(blocks:readonly T[]):T[]{return blocks.map(block=>retiredHomeSections.has(block.after)?{...block,after:'why-me'}:block);}
const inactiveFields=new Set([
  homeIntroVideoField,homeIntroVideoLabelField, // The Home hero now uses the Case Studies action.
  'n3.17.0.0.0.t0','n3.17.0.0.2.t0', // Removed Advantage kicker and description.
  'n4.0.0.3.1.0.t0','n4.0.0.3.2.href','n4.0.0.3.2.t0', // Footer contact links come from Social profiles.
  'n3.7.1.1.2.t0',
  'n3.7.1.3.2.t0',
  'n3.7.1.5.2.t0',
  'n3.7.1.1.4.1.0.0.0.t0',
  'n3.7.1.1.4.1.0.0.1.t0',
  'n3.7.1.1.4.1.0.0.2.t0',
  'n3.7.1.1.4.1.0.0.3.t0',
  'n3.7.1.1.4.1.0.0.4.t0',
  'n3.7.1.3.4.1.0.0.0.t0',
  'n3.7.1.3.4.1.0.0.1.t0',
  'n3.7.1.3.4.1.0.0.2.t0',
  'n3.7.1.3.4.1.0.0.3.t0',
  'n3.7.1.3.4.1.0.0.4.t0',
  'n3.7.1.5.4.1.0.0.0.t0',
  'n3.7.1.5.4.1.0.0.1.t0',
  'n3.7.1.5.4.1.0.0.2.t0',
  'n3.7.1.5.4.1.0.0.3.t0',
  'n3.7.1.5.4.1.0.0.4.t0',
  'home.services.meta.logo.v2',
  'home.services.meta.logo',
  'n3.7.0.0.0.t0',
  'n3.7.0.1.href',
  'n3.7.0.1.0.t0',

  'n2.0.2.0.href', 'n2.0.2.0.0.t0',
  'n3.11.0.1.1.href','n3.11.0.1.1.0.t0',
  'n2.0.1.4.href','n2.0.1.4.t0','n2.1.4.href','n2.1.4.t0',
  enquiryEmailField, 'shared.contactEmail', 'n3.19.0.0.0.2.1.href', 'n4.0.0.3.1.href',
  homeHeroEyebrowField,
  homeHeroCaseStudiesLinkField, 'n3.1.3.0.3.1.0.t0',
  'n2.0.1.1.href', 'n2.1.1.href', // The Services menus use the configured service pages.
  'n2.0.2.1.title', 'n2.0.2.1.1.t0', // The theme switcher supplies its current labels.
  'n3.7.1.1.4.0.1.0.t0', 'n3.7.1.3.4.0.1.0.t0', 'n3.7.1.5.4.0.1.0.t0', // More/Less toggles.
  'n3.11.0.5.1.t0', // The carousel displays timing based on motion preferences.
  'n3.14.3.1.0.0.0.3.0.t0', 'n3.14.3.3.0.0.0.3.0.t0', 'n3.14.3.5.0.0.0.3.0.t0', // Read More/Show Less toggles.
  'n3.19.0.0.1.7.2.1.t0', 'n3.19.0.0.1.9.1.0.href', // The enquiry script sets the count and email draft URL.
]);
const retiredPrefixes=['n3.1.3.1.3.','n3.1.3.1.4.','n3.1.3.1.5.','n4.0.1.1.'];

export function visibleContentField(id:string) {
  const spec=(rawFields as Record<string,{group:string}>)[id];
  return (!spec||(activeHomeSection(spec.group)&&spec.group!=='work'))&&!inactiveFields.has(id)&&!retiredPrefixes.some((prefix)=>id.startsWith(prefix))&&
    !/^n3\.17\.0\.1\.\d+\.(?:0|3)\.t0$/.test(id); // Hidden Why Work With Me icons and numbers.
}
