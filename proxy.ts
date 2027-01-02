import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { adminEntrySchema, defaultAdminEntry, reservedEntryPaths } from './lib/admin-entry';
import { adminEntryStatus } from './lib/server-admin-entry';
import { resolveBlogGone,resolveBlogRedirect } from './lib/blog';

export async function proxy(request:NextRequest) {
  const slug=request.nextUrl.pathname.match(/^\/blog\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/)?.[1];
  if(slug){
    try {
      const {published}=await import('./server/site-state');
      const blog=(await published()).blog;
      const to=resolveBlogRedirect(blog,slug);
      if(to){const destination=request.nextUrl.clone();destination.pathname='/blog/'+to;
        return NextResponse.redirect(destination,301);}
      if(resolveBlogGone(blog,slug))return new NextResponse('This article has been permanently removed.',{status:410,
        headers:{'Cache-Control':'public, max-age=300','X-Robots-Tag':'noindex'}});
    }catch(error){console.error('Blog redirect lookup failed:',error instanceof Error?error.name:'unknown');}
    return NextResponse.next();
  }
  if (request.nextUrl.pathname==='/admin/canvas' || request.nextUrl.pathname.startsWith('/admin/access/')) return administrationPage(request);
  const entry=request.nextUrl.pathname.slice(1).replace(/\/$/,'');
  if (reservedEntryPaths.has(entry)||!adminEntrySchema.safeParse(entry).success) return NextResponse.next();
  const match=await adminEntryStatus(entry);
  if (match===204) {
    if (entry===defaultAdminEntry) return administrationPage(request);
    const destination=request.nextUrl.clone();
    destination.pathname='/admin/access/'+entry;
    return administrationPage(request,destination);
  }
  if (entry===defaultAdminEntry) {
    const unavailable=match>=500;
    return new NextResponse(unavailable?'Administration is temporarily unavailable.':'Page not found.',{
      status:unavailable?503:404,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'},
    });
  }
  return NextResponse.next();
}

function administrationPage(request:NextRequest,destination?:URL) {
  const headers=new Headers({
    'Cache-Control':'private, no-store',
    'X-Robots-Tag':'noindex',
  });
  const requestHeaders=new Headers(request.headers);
  if (process.env.NODE_ENV==='production') {
    const nonce=randomBytes(16).toString('base64');
    const policy=[
      "default-src 'self'",
      `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
      "script-src-attr 'none'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' https: http: data: blob:",
      "media-src 'self' https: http: blob:",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'self'",
    ].join('; ');
    requestHeaders.set('Content-Security-Policy',policy);
    headers.set('Content-Security-Policy',policy);
  }
  const options={request:{headers:requestHeaders},headers};
  return destination?NextResponse.rewrite(destination,options):NextResponse.next(options);
}

export const config = { matcher:['/:entry([a-z0-9-]+)','/admin/canvas','/admin/access/:entry','/blog/:slug'] };
