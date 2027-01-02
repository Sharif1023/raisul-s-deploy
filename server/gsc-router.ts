import {Router, type Express} from 'express';
import {z} from 'zod';
import {allow,limit} from './security';
import {gscAdminSettings,saveGscAdminSettings} from './gsc-admin-config';
import {cachedInspection,disconnectGsc,finishGscOAuth,gscBlogKeywords,gscOverview,gscProperties,
  gscStatus,gscDimensions,gscSitemaps,inspectBlog,selectGscProperty,startGscOAuth} from './gsc-service';

const slugSchema=z.string().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const administrator=allow('admin');

// Google redirects from another origin: the admin SameSite=Strict cookie is absent.
// The callback is authenticated instead by a short-lived single-use OAuth state
// created only after a signed-in administrator started the flow.
export function mountGscOAuthCallback(app:Express){
  app.get('/api/admin/gsc/callback',limit(30,10*60*1000),async(req,res)=>{
    const state=typeof req.query.state==='string'?req.query.state:'';
    const code=typeof req.query.code==='string'?req.query.code:'';
    let result='error';
    try{
      if(!req.query.error){
        await finishGscOAuth(state,code);
        result='connected';
      }
    }catch(error){
      // Do not echo authorization code, tokens, error details or state to the page.
      console.error('Search Console OAuth callback failed:',(error as Error).name);
    }
    // A manual same-site click is intentional. The admin's SameSite=Strict cookie
    // can be omitted on Google's cross-site redirect chain.
    const completed=result==='connected';
    res.set('Cache-Control','no-store').status(completed?200:400).type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Search Console connection</title></head>
<body style="background:#f4f6fb;color:#162038;font:16px system-ui;padding:48px 16px"><main style="max-width:520px;margin:0 auto;padding:30px;background:white;border-radius:16px;border:1px solid #dde4ef">
<h1 style="font-size:24px">${completed?'Google account connected':'Could not finish Google authorization'}</h1>
<p>${completed?'Return to the Admin Panel to select your verified Search Console property.':'Check your Google OAuth configuration, then try again from the Admin Panel.'}</p>
<p><a href="/admin?gsc=${result}#gsc" style="display:inline-block;background:#2529b7;color:white;text-decoration:none;padding:11px 16px;border-radius:9px">Return to Admin Panel</a></p>
</main></body></html>`);
  });
}
export function gscRouter(){
  const router=Router();
  router.get('/status',async(_req,res)=>res.json(await gscStatus()));
  router.get('/settings',administrator,limit(40,60*1000),async(_req,res)=>{
    res.set('Cache-Control','private, no-store').json(await gscAdminSettings());
  });
  router.post('/settings',administrator,limit(12,10*60*1000),async(req,res)=>{
    const body=z.object({
      clientId:z.string().trim().min(20).max(300),
      clientSecret:z.string().max(1800).optional(),
      publicOrigin:z.string().trim().min(12).max(255),
    }).strict().parse(req.body);
    res.set('Cache-Control','private, no-store').json(await saveGscAdminSettings(body,req.adminUser!.id));
  });
  router.get('/connect',administrator,limit(8,10*60*1000),async(req,res)=>{
    const authUrl=await startGscOAuth(req.adminUser!.id);
    res.set('Cache-Control','no-store').redirect(302,authUrl);
  });
  router.get('/properties',administrator,limit(45,60*60*1000),async(_req,res)=>{
    res.json({properties:await gscProperties()});
  });
  router.post('/property',administrator,limit(20,10*60*1000),async(req,res)=>{
    const body=z.object({property:z.string().min(1).max(512)}).parse(req.body);
    await selectGscProperty(body.property,req.adminUser!.id);
    res.json(await gscStatus());
  });
  router.post('/disconnect',administrator,limit(10,10*60*1000),async(req,res)=>{
    await disconnectGsc(req.adminUser!.id);
    res.json(await gscStatus());
  });
  router.get('/overview',limit(30,60*1000),async(_req,res)=>{
    res.json(await gscOverview(false));
  });
  router.post('/sync',administrator,limit(10,10*60*1000),async(_req,res)=>{
    res.json(await gscOverview(true));
  });
  router.get('/dimensions',limit(20,60*1000),async(_req,res)=>res.json(await gscDimensions()));
  router.get('/sitemaps',limit(20,60*1000),async(_req,res)=>res.json(await gscSitemaps()));
  router.post('/details/sync',administrator,limit(6,10*60*1000),async(_req,res)=>{
    // One refresh fetches Search Analytics dimensions and submitted sitemaps.
    const [dimensions,sitemaps]=await Promise.all([gscDimensions(true),gscSitemaps(true)]);
    res.json({dimensions,sitemaps});
  });
  router.get('/post/:slug/queries',limit(45,60*1000),async(req,res)=>{
    const slug=slugSchema.parse(req.params.slug);
    res.json(await gscBlogKeywords(slug));
  });
  router.get('/post/:slug/index',limit(45,60*1000),async(req,res)=>{
    const slug=slugSchema.parse(req.params.slug);
    res.json(await cachedInspection(slug));
  });
  router.post('/post/:slug/index',administrator,limit(40,60*60*1000),async(req,res)=>{
    const slug=slugSchema.parse(req.params.slug);
    res.json(await inspectBlog(slug));
  });
  return router;
}
