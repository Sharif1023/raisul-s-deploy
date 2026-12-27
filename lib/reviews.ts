import { z } from 'zod';
import { editableImage, editableLink } from './urls';

export const reviewKinds=['text','image','video'] as const;
const reviewSchema=z.object({
  id:z.uuid(),
  quote:z.string().trim().max(1800),
  name:z.string().trim().min(1).max(100),
  role:z.string().trim().max(160),
  rating:z.number().int().min(1).max(5).optional(),
  sample:z.boolean().default(false),
  kind:z.enum(reviewKinds).optional(),
  mediaUrl:editableImage.optional(),
  mediaAlt:z.string().trim().max(240).optional(),
  posterUrl:editableImage.optional(),
  photo:editableImage.optional(),
  project:z.string().trim().max(160).optional(),
  date:z.union([z.iso.date(),z.literal('')]).optional(),
  visible:z.boolean().optional(),
  href:editableLink.optional(),
}).superRefine((review,ctx)=>{
  if((review.kind??'text')==='text'&&!review.quote) {
    ctx.addIssue({code:'custom',path:['quote'],message:'Add the review text.'});
  }
  if(review.kind&&review.kind!=='text'&&!reviewMediaUrl(review)) {
    ctx.addIssue({code:'custom',path:['mediaUrl'],message:'Add an HTTPS media URL or a site path.'});
  }
});

export const reviewsSchema=z.object({
  eyebrow:z.string().trim().max(100),
  title:z.string().trim().min(1).max(180),
  intro:z.string().trim().max(600),
  items:z.array(reviewSchema).max(20),
}).superRefine((reviews,ctx)=>{
  if(new Set(reviews.items.map((review)=>review.id)).size!==reviews.items.length) {
    ctx.addIssue({code:'custom',path:['items'],message:'Review IDs must be unique.'});
  }
});

export type ClientReviews=z.infer<typeof reviewsSchema>;
export type ClientReview=ClientReviews['items'][number];

export function reviewMediaUrl(review:{mediaUrl?:string;href?:string}) {
  const url=review.mediaUrl||review.href||'';
  return editableImage.safeParse(url).success?url:'';
}

export function reviewVideoEmbed(source:string) {
  if(!source.startsWith('https://'))return;
  const url=new URL(source);
  const host=url.hostname.replace(/^www\./,'');
  if(['youtube.com','m.youtube.com','youtube-nocookie.com','youtu.be'].includes(host)) {
    const id=host==='youtu.be'?url.pathname.split('/')[1]:
      url.searchParams.get('v')??/^\/(?:embed|shorts|live)\/([^/]+)/.exec(url.pathname)?.[1];
    if(id&&/^[\w-]{11}$/.test(id))return 'https://www.youtube-nocookie.com/embed/'+id;
  }
  if(host==='vimeo.com'||host==='player.vimeo.com') {
    const match=/^\/(?:video\/)?(\d+)(?:\/([a-z\d]{6,64}))?\/?$/i.exec(url.pathname);
    if(!match)return;
    const [,id,pathHash]=match;
    const hash=pathHash??url.searchParams.get('h');
    const player=new URL('https://player.vimeo.com/video/'+id);
    if(hash!==null) {
      if(!/^[a-z\d]{6,64}$/i.test(hash))return;
      player.searchParams.set('h',hash);
    }
    player.searchParams.set('dnt','1');
    return player.href;
  }
}

// These are explicitly labelled examples until real client feedback is supplied.
export const initialReviews:ClientReviews={
  eyebrow:'Client reviews',
  title:'What our clients say',
  intro:'A few words about the experience of working together.',
  items:[
    {id:'754cbace-d510-4699-9f65-8bbd50637b36',quote:'Clear communication, thoughtful strategy and a smooth experience from start to finish.',name:'Sample client',role:'Example review',rating:5,sample:true},
    {id:'00adae1f-e469-47e0-afef-65f746d93f2b',quote:'Every step felt organized and easy to understand, with careful attention to the details that mattered.',name:'Sample client',role:'Example review',rating:5,sample:true},
    {id:'c23d22aa-bad4-45a3-a3c9-f3e2d6c6cb4f',quote:'A collaborative approach and dependable updates made the whole process feel straightforward.',name:'Sample client',role:'Example review',rating:5,sample:true},
  ],
};

export const newReviewPlaceholder='Add your client’s review here.';

export function newClientReview():ClientReviews['items'][number] {
  return {id:crypto.randomUUID(),quote:newReviewPlaceholder,name:'Client name',role:'',rating:5,sample:true};
}

export const originalSiteReviewImports: ClientReview[] = [
  {
    "id": "c8c32c41-bf08-4c52-9b16-421d0e7e1201",
    "name": "Jack Welch",
    "role": "Listed as CEO at Mondelez International",
    "quote": "The published testimonial describes a 35% improvement in conversion rates despite a limited advertising budget, alongside careful campaign optimization.",
    "kind": "text",
    "sample": false,
    "visible": true,
    "project": "Original website summary - unverified",
    "href": "https://raisulsmarketinglab.com/"
  },
  {
    "id": "c8c32c41-bf08-4c52-9b16-421d0e7e1202",
    "name": "Jeffn Garzik",
    "role": "Listed as Co-Founder at Bloq",
    "quote": "The published feedback reports improved lead generation, reduced lead acquisition costs and more relevant audience targeting.",
    "kind": "text",
    "sample": false,
    "visible": true,
    "project": "Original website summary - unverified",
    "href": "https://raisulsmarketinglab.com/"
  },
  {
    "id": "c8c32c41-bf08-4c52-9b16-421d0e7e1203",
    "name": "Jim Anderson",
    "role": "Listed as CEO at Beacon Software",
    "quote": "The website attributes improved traffic quality and a first-month return on ad spend of 6x to the Facebook advertising strategy.",
    "kind": "text",
    "sample": false,
    "visible": true,
    "project": "Original website summary - unverified",
    "href": "https://raisulsmarketinglab.com/"
  },
  {
    "id": "c8c32c41-bf08-4c52-9b16-421d0e7e1204",
    "name": "Alicia Stump",
    "role": "Listed as Head of Marketing at Kepler",
    "quote": "The published review reports a 40% reduction in acquisition costs together with increased conversions.",
    "kind": "text",
    "sample": false,
    "visible": true,
    "project": "Original website summary - unverified",
    "href": "https://raisulsmarketinglab.com/"
  }
];
