
import {
    normalizeServiceSections,
    initialServiceHeadings,
    type ServicePage,
    type ServiceSlug
} from './service-model';

export const serviceCopy = {
  "facebook-ads-2": {
    "title": "Facebook Ads",
    "intro": "As a Facebook Paid Ads Specialist, I provide end-to-end advertising solutions for E-commerce, B2B, and B2C businesses. My services include compelling ad copy and creative text development, strategic AI-optimized ad campaign setup, management, and optimization ensuring every dollar you spend delivers maximum value. I focus on data-driven, result-oriented strategies so you experience measurable business growth, not just campaign performance.",
    "items": [
      "Current Facebook ad campaign audit",
      "Full-funnel Facebook ads strategy",
      "AI optimized ad Campaign setup, management & optimization",
      "Scroll-stopping ad copy and creative text",
      "A/B testing, retargeting & lookalike strategy",
      "Upsell, cross-sell, dynamic ad, ROAS bidding strategy",
      "Pixel & Conversion API setup (GTM + GA4)",
      "Facebook Shop, Commerce Manager & Catalog setup",
      "GA4 & Pixel data analysis",
      "CRM lead automation",
      "Weekly performance reports"
    ],
    "closing": "Let's make your Facebook ads work likely they should - Predictable, Profitable, and Powerful."
  },
  "google-ads": {
    "title": "Google Ads",
    "intro": "As a Google Ads specialist, I help businesses achieve measurable growth through strategic campaign setup, management and optimization. My approach combines accurate conversion tracking and data analysis to improve sales, leads, appointment bookings and phone calls while maximizing your return on investment.",
    "items": [
      "Audit existing Google Ads campaigns",
      "Set up and optimize multiple campaigns",
      "ROI-focused campaign strategy",
      "Google Shopping and Merchant Center setup",
      "Conversion tracking with GTM and GA4",
      "Google Analytics 4 data analysis",
      "Landing page review and recommendations",
      "Weekly performance reporting"
    ],
    "closing": "Make your Google Ads more effective, measurable and profitable."
  },
  "web-analytics": {
    "title": "Web Analytics",
    "intro": "Reliable conversion data is essential for business growth. I specialize in Google Tag Manager (GTM) and Google Analytics 4 (GA4), helping businesses collect accurate event data and make informed marketing decisions.\n\nI provide tracking solutions for Shopify, WordPress, GoHighLevel, other CMS platforms and custom-built websites.",
    "items": [
      "GA4 setup and data stream configuration",
      "GTM setup and event implementation",
      "Server-side tracking setup",
      "Google Ads conversion tracking",
      "Meta Pixel and Conversions API",
      "Tracking pixels for TikTok, Pinterest, Snapchat, Microsoft Ads, LinkedIn and X",
      "Microsoft Clarity heatmaps and session recordings",
      "Custom events and e-commerce tracking",
      "Add to cart, purchase, scroll and form submission events",
      "Looker Studio reporting dashboards"
    ],
    "closing": "Turn your analytics data into meaningful business growth."
  }
};

export function applyServiceCopy(
    page: ServicePage,
    slug: ServiceSlug
): ServicePage {

    const data = serviceCopy[slug];

    const order = normalizeServiceSections(page.sectionOrder)
        .filter(item=>item.id!=='deliverables');

    return {
        ...page,
        title:data.title,
        intro:data.intro,
        deliverablesClosing:data.closing,

        headings:{
            ...initialServiceHeadings,
            ...page.headings,
            deliverables:'What You Will Get From Me'
        },

        deliverables:data.items.map(title=>({
            title,
            body:''
        })),

        sectionOrder:[
            {id:'deliverables',enabled:true},
            ...order
        ]
    };
}
