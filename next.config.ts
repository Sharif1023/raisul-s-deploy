import type { NextConfig } from 'next';
import { secureSite,siteOrigin } from './lib/deployment';

const preferred=new URL(siteOrigin());
const hostname=preferred.hostname.toLowerCase();
const alternate=hostname.startsWith('www.')?hostname.slice(4):'www.'+hostname;
const redirectOtherHost=preferred.protocol==='https:' && !preferred.port && /^[a-z0-9.-]+$/.test(hostname)
  && hostname.includes('.') && !hostname.endsWith('.vercel.app') && !/^\d+\.\d+\.\d+\.\d+$/.test(hostname);
const preferredDomainRedirects:NonNullable<Awaited<ReturnType<NonNullable<NextConfig['redirects']>>>>=
  redirectOtherHost?[{source:'/:path*',has:[{type:'host',value:alternate.replaceAll('.','\\.')}],
    destination:'https://'+hostname+'/:path*',permanent:true}]:[];

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  outputFileTracingIncludes: {'/api/**/*':['./server/data/*.mmdb'] },
  images: {
    minimumCacheTTL: 86400,
    qualities: [75, 85],
    localPatterns: [
      { pathname: '/api/media/**', search: '' },
      { pathname: '/assets/**', search: '' }
    ],
  },
  async redirects() {
    return [
      ...preferredDomainRedirects,
      {source:'/admin/security-center',destination:'/admin#account/2fa',permanent:false},
      {source:'/admin/security',destination:'/admin#account/2fa',permanent:false},
      {source:'/facebook-ads',destination:'/facebook-ads-2',permanent:true},
      {source:'/services/facebook-ads',destination:'/facebook-ads-2',permanent:true},
      {source:'/services/google-ads',destination:'/google-ads',permanent:true},
      {source:'/services/web-analytics',destination:'/web-analytics',permanent:true},
    ];
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        { key: 'Content-Security-Policy', value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'" },
        ...(secureSite() ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }] : []),
      ],
    }, {
      source:'/assets/:path*',
      headers:[{key:'Cache-Control',value:'public, max-age=86400, stale-while-revalidate=604800'}],
    }];
  },
};
export default config;
