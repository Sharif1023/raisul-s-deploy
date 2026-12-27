import { z } from 'zod';
import { editableLink } from './urls';
import { defaultCalculatorGuide } from './calculator-guide-content';
import { calculatorInfo, calculatorKinds, type CalculatorKind } from './marketing-calculator';
import { calculatorLabelsSchema } from './calculator-labels';

const label = (value:string) => z.string().trim().min(1).max(180).default(value);
const color = (value:string) => z.string().regex(/^#[0-9a-f]{6}$/i).default(value);
const int = (value:number,min:number,max:number) => z.number().int().min(min).max(max).default(value);
const flag = (value=true) => z.boolean().default(value);
const prose = z.string().max(2500);
const currencyCodes = new Set<string>(["AED","AFN","ALL","AMD","AOA","ARS","AUD","AWG","AZN","BAM","BBD","BDT","BHD","BIF","BMD","BND","BOB","BRL","BSD","BTN","BWP","BYN","BZD","CAD","CDF","CHF","CLP","CNY","COP","CRC","CUP","CVE","CZK","DJF","DKK","DOP","DZD","EGP","ERN","ETB","EUR","FJD","FKP","GBP","GEL","GHS","GIP","GMD","GNF","GTQ","GYD","HKD","HNL","HTG","HUF","IDR","ILS","INR","IQD","IRR","ISK","JMD","JOD","JPY","KES","KGS","KHR","KMF","KPW","KRW","KWD","KYD","KZT","LAK","LBP","LKR","LRD","LSL","LYD","MAD","MDL","MGA","MKD","MMK","MNT","MOP","MRU","MUR","MVR","MWK","MXN","MYR","MZN","NAD","NGN","NIO","NOK","NPR","NZD","OMR","PAB","PEN","PGK","PHP","PKR","PLN","PYG","QAR","RON","RSD","RUB","RWF","SAR","SBD","SCR","SDG","SEK","SGD","SHP","SLE","SOS","SRD","SSP","STN","SYP","SZL","THB","TJS","TMT","TND","TOP","TRY","TTD","TWD","TZS","UAH","UGX","USD","UYU","UZS","VES","VND","VUV","WST","XAF","XCD","XCG","XOF","XPF","YER","ZAR","ZMW","ZWG"]);
const guideSection = z.object({ id:z.string().regex(/^[a-z0-9-]+$/).max(80), enabled:z.boolean().optional(), title:z.string().min(1).max(180), paragraphs:z.array(prose).max(12), formula:prose.optional(), example:prose.optional(), points:z.array(prose).max(24).optional() });
const guideSchema = z.object({faqPosition:z.number().int().min(0).max(12).optional(),sections:z.array(guideSection).max(12),faqs:z.array(z.object({question:z.string().min(1).max(240),answer:prose,enabled:z.boolean().optional()})).max(20)}).superRefine((value,ctx)=>{if(new Set(value.sections.map(s=>s.id)).size!==value.sections.length)ctx.addIssue({code:'custom',message:'Guide section IDs must be unique.'});});
function calculatorPage(kind:CalculatorKind){const schema=z.object({
  enabled:flag(), navLabel:label(kind.toUpperCase()), title:label(calculatorInfo[kind].title),
  full:label(calculatorInfo[kind].full), seoDescription:z.string().max(320).default(calculatorInfo[kind].description), index:flag(),
  guideVisible:flag(), guideHeading:label('Table of Contents'), guide:guideSchema.default(()=>structuredClone(defaultCalculatorGuide[kind])),
  faqHeading:label('FAQs'), formulaLabel:label('CALCULATION FORMULA'), exampleLabel:label('EXAMPLE'), guideTryLabel:label('Try the '+kind.toUpperCase()+' Calculator'),
  labels:calculatorLabelsSchema(kind),
  ctaVisible:flag(), ctaLabel:label('Book a Free Consultation'), ctaHref:editableLink.default('/contact'), ctaTitle:label('Turn better insights into better growth.'), ctaBody:prose.default('Need help improving your marketing performance?')
});return schema.default(()=>schema.parse({}));}
const exampleAmount = (value:number) => z.number().min(0).max(1e12).default(value);
const calculatorSchema = z.object({
  menuLabel:label('Marketing Calculator'), mobileLabel:label('Calculator'),
  defaultCurrency:z.string().refine(code=>currencyCodes.has(code),'Choose a supported currency.').default('BDT'),
  reportBrand:label("Raisul's Marketing Lab"), copyLabel:label('Copy Results'), imageLabel:label('Copy as Image'),
  copyEnabled:flag(), imageEnabled:flag(), currencyWidth:int(175,130,320),
  example:z.object({revenue:exampleAmount(50000),spend:exampleAmount(10000),investment:exampleAmount(35000),product:exampleAmount(20000),other:exampleAmount(5000)}).default({revenue:50000,spend:10000,investment:35000,product:20000,other:5000}),
  roas:calculatorPage('roas'), roi:calculatorPage('roi')
});
const websiteControlsObject = z.object({
  homeAiVisible:flag(), homeAiTitle:label("Ask AI about Raisul's Marketing Lab"),
  homeGrowthVisible:flag(), homeGrowthTitle:z.string().max(180).default(''),homeGrowthBody:prose.default(''),homeGrowthLabel:z.string().max(120).default(''),homeGrowthHref:editableLink.default(''),
  fixedConsultationVisible:flag(), fixedConsultationLabel:label('Book a Free Consultation'), bounceEnabled:flag(), bounceDistance:int(7,1,16), bounceDuration:int(600,200,1400),
  green:color('#0fb982'), greenText:color('#0a1b3a'), ctaRadius:int(28,12,40),
  advantageBackground:color('#ffffff'), advantageText:color('#111827'), advantageBody:color('#4b5563'),
  heroHeadingDark:color('#ffffff'), heroDescriptionDark:color('#e2e8f0'), pillButtons:flag(),
  contactWidth:int(1400,1000,1800), contactHeight:int(800,600,1000), contactInputHeight:int(54,44,70), contactCardPercent:int(58,50,68), contactCardColor:color('#ffffff'), contactRadius:int(32,16,48),
  bookingCopy:z.object({details:label('Details'),time:label('Pick a time'),confirmed:label('Confirmed'),next:label('Next: Pick a time'),review:label('Continue to review'),back:label('Back to details'),skip:label('Continue without booking'),backTimes:label('Back to times')}).default({details:'Details',time:'Pick a time',confirmed:'Confirmed',next:'Next: Pick a time',review:'Continue to review',back:'Back to details',skip:'Continue without booking',backTimes:'Back to times'}),
  motionVersion:z.literal(1).default(1),
  reviewSeconds:int(6,1,30), carouselAuto:flag(), carouselSeconds:int(2,1,20),
  calculators:calculatorSchema.default(()=>calculatorSchema.parse({}))
});
export const websiteControlsSchema = z.preprocess(value => {
  if (value && typeof value === 'object' && !Array.isArray(value) && !Object.hasOwn(value, 'motionVersion')) {
    // Legacy CSS/carousel timers forced these speeds regardless of saved values.
    return { ...value, motionVersion: 1, reviewSeconds: 6, carouselSeconds: 2 };
  }
  return value;
}, websiteControlsObject);
export type WebsiteControls = z.infer<typeof websiteControlsSchema>;
export type CalculatorPageControls = WebsiteControls['calculators']['roas'];
export type CalculatorControls = WebsiteControls['calculators'];
export const defaultWebsiteControls=():WebsiteControls=>websiteControlsSchema.parse({});
export function managedWebsiteControls(value:unknown):WebsiteControls { const parsed=websiteControlsSchema.safeParse(value??{});return parsed.success?parsed.data:defaultWebsiteControls(); }
export function enabledCalculators(settings:CalculatorControls){return calculatorKinds.filter(kind=>settings[kind].enabled);}
// Only validated hex colours, bounded numbers and fixed enum-like values become CSS.
export function websiteControlCss(s:WebsiteControls) {return {
  '--rml-managed-green':s.green,'--rml-managed-green-ink':s.greenText,'--rml-managed-cta-radius':s.ctaRadius+'px',
  '--rml-managed-adv-bg':s.advantageBackground,'--rml-managed-adv-ink':s.advantageText,'--rml-managed-adv-body':s.advantageBody,
  '--rml-managed-hero-heading':s.heroHeadingDark,'--rml-managed-hero-description':s.heroDescriptionDark,
  '--rml-managed-pill-radius':s.pillButtons?'999px':'10px',
  '--rml-managed-contact-width':s.contactWidth+'px','--rml-managed-contact-height':s.contactHeight+'px','--rml-managed-contact-input':s.contactInputHeight+'px',
  '--rml-managed-contact-left':(100-s.contactCardPercent)+'fr','--rml-managed-contact-right':s.contactCardPercent+'fr',
  '--rml-managed-contact-card':s.contactCardColor,'--rml-managed-contact-radius':s.contactRadius+'px',
  '--rml-managed-review-seconds':s.reviewSeconds+'s','--rml-managed-bounce':s.bounceEnabled?'rmlConsultationBounce':'none',
  '--rml-managed-bounce-duration':s.bounceDuration+'ms','--rml-managed-bounce-distance':(-s.bounceDistance)+'px',
  '--rml-managed-currency-width':s.calculators.currencyWidth+'px'
};}
