
import type { ServicePage, ServiceSlug } from './service-model';

export const referenceServiceCopy = {
  "facebook-ads-2": {
    "intro": "I provide complete Facebook and Instagram advertising solutions for E-commerce, B2B and B2C businesses. My services combine strategic AI-powered campaigns, compelling ad copy, creative testing and continuous optimization to improve business ROI.",
    "consultationTitle": "Let's Talk",
    "consultationBody": "Make your Facebook advertising more predictable, profitable and effective.",
    "consultationLabel": "Book a Meeting",
    "deliverables": [
      {
        "title": "Facebook Ads campaign audit",
        "body": "Review your existing campaigns and identify areas for improvement."
      },
      {
        "title": "Full-funnel Facebook Ads strategy",
        "body": "Plan advertising across every stage of the customer journey."
      },
      {
        "title": "AI-powered campaign optimization",
        "body": "Set up, manage and optimize advertising campaigns using AI-assisted tools."
      },
      {
        "title": "Ad copy and creative development",
        "body": "Develop engaging advertising messages and creative concepts."
      },
      {
        "title": "A/B testing and audience targeting",
        "body": "Test campaigns, retarget audiences and build relevant lookalike audiences."
      },
      {
        "title": "Advanced e-commerce strategies",
        "body": "Upselling, cross-selling, dynamic advertising and ROAS-based bidding."
      },
      {
        "title": "Pixel and Conversions API",
        "body": "Implement conversion measurement using Meta Pixel, CAPI, GTM and GA4."
      },
      {
        "title": "Facebook commerce setup",
        "body": "Configure Facebook Shop, Commerce Manager and product catalogs."
      },
      {
        "title": "GA4 and Pixel analysis",
        "body": "Analyze conversion and audience data for informed decisions."
      },
      {
        "title": "CRM lead automation",
        "body": "Connect advertising leads with CRM automation workflows."
      },
      {
        "title": "Weekly performance reporting",
        "body": "Receive regular updates on campaign performance."
      }
    ]
  },
  "google-ads": {
    "intro": "I build and manage data-driven Google Ads campaigns focused on real business conversions. Through accurate analytics and continuous optimization, campaigns are aligned with online sales, appointment bookings, phone calls and lead generation.",
    "consultationTitle": "Let's Talk",
    "consultationBody": "Reduce wasted advertising spend and scale your campaigns through clear, measurable decisions.",
    "consultationLabel": "Book a Meeting",
    "deliverables": [
      {
        "title": "Google Ads campaign audit",
        "body": "Evaluate existing campaigns and identify optimization opportunities."
      },
      {
        "title": "Campaign setup and optimization",
        "body": "Create, manage and improve multiple Google Ads campaigns."
      },
      {
        "title": "ROI-focused campaign planning",
        "body": "Develop campaign strategies around meaningful business returns."
      },
      {
        "title": "Google Shopping and Merchant Center",
        "body": "Configure Shopping campaigns and Merchant Center."
      },
      {
        "title": "Conversion tracking",
        "body": "Implement conversion measurement through GTM and GA4."
      },
      {
        "title": "GA4 data analysis",
        "body": "Use analytics insights to support business decisions."
      },
      {
        "title": "Landing page review",
        "body": "Review landing pages and recommend improvements."
      },
      {
        "title": "Weekly campaign reporting",
        "body": "Provide regular campaign performance updates."
      }
    ]
  },
  "web-analytics": {
    "intro": "Accurate conversion data is essential for business growth. I specialize in Google Tag Manager and Google Analytics 4, helping businesses collect reliable data and make informed marketing decisions. Tracking solutions support Shopify, WordPress, GoHighLevel and custom-built websites.",
    "consultationTitle": "Let's Talk",
    "consultationBody": "Turn your website and marketing data into actionable insights for business growth.",
    "consultationLabel": "Book a Meeting",
    "deliverables": [
      {
        "title": "Google Analytics 4 setup",
        "body": "Configure GA4 properties and appropriate data streams."
      },
      {
        "title": "Google Tag Manager setup",
        "body": "Implement the tags and events required for accurate measurement."
      },
      {
        "title": "Server-side tracking",
        "body": "Configure server-side event collection."
      },
      {
        "title": "Google Ads conversion tracking",
        "body": "Implement conversion measurement for Google advertising."
      },
      {
        "title": "Meta Pixel and Conversions API",
        "body": "Configure Facebook advertising events and server-side signals."
      },
      {
        "title": "Multi-platform pixel tracking",
        "body": "Implement events for TikTok, Pinterest, Snapchat, Bing Ads, LinkedIn and Twitter/X."
      },
      {
        "title": "Microsoft Clarity",
        "body": "Configure heatmaps and session recordings."
      },
      {
        "title": "Custom and e-commerce events",
        "body": "Track add-to-cart actions, purchases, scrolling, form submissions and other relevant events."
      },
      {
        "title": "Looker Studio dashboards",
        "body": "Build clear client-facing analytics reports."
      }
    ]
  }
};

export function applyReferenceServiceCopy(
    page: ServicePage,
    slug: ServiceSlug
): ServicePage {

    const order = page.sectionOrder
        .filter(item => item.id !== 'deliverables')
        .map(item => ({
            ...item,
            enabled: item.id === 'offerings'
                ? false
                : item.enabled
        }));

    const heroIndex = order.findIndex(
        item => item.id === 'hero'
    );

    order.splice(heroIndex + 1, 0, {
        id: 'deliverables',
        enabled: true
    });

    return {
        ...page,
        ...structuredClone(referenceServiceCopy[slug]),
        headings: {
            ...page.headings,
            deliverables: 'What You Will Get From Me'
        },
        sectionOrder: order
    };
}
