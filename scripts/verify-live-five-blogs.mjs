import {expectedSlugs} from './blog-production-guard.mjs';
const origin='https://raisul-marketing-lab.vercel.app';
const urls=['/blog', ...[...expectedSlugs].map(slug=>'/blog/'+slug)];
let failures=0;
for(const path of urls){
  const url=origin+path;
  try{
    const response=await fetch(url,{redirect:'follow',cache:'no-store',signal:AbortSignal.timeout(16000),headers:{'user-agent':'Raisul-Content-Verification/1.0'}});
    const html=await response.text();
    const ok=response.status===200 && html.includes('<html') &&
      (path==='/blog' || html.includes(path.split('/').pop()) || html.includes('BlogPosting'));
    console.log((ok?'OK  ':'FAIL')+' '+response.status+' '+url);
    if(!ok)failures++;
  }catch(error){console.log('CHECK UNAVAILABLE '+url+' '+error.message);failures++;}
}
if(failures){console.error('Public HTTP checks not fully verified; inspect the live Blog pages and Vercel runtime logs.');process.exitCode=1;}
else console.log('Public Blog listing and all 5 article routes are responding.');
