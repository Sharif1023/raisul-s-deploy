/** Security checks shared by the five-article production publishing tools. */
export const expectedArticles = Object.freeze({
  'google-ads-strategy-increase-roi': 'c92aae12-ba41-58b4-8fb2-5ce171b74027',
  'facebook-ads-strategies-ecommerce-sales': '9b6a9acc-a7fe-56ab-ac5c-0488a0086ef3',
  'facebook-ads-funnel-strategy': 'b86768d4-e948-5034-a2c2-3bdcd133e848',
  'high-converting-landing-page': '5d003a10-743c-5671-8e8d-e3e570662d4e',
  'what-is-google-analytics-4': 'd397ecf5-bd31-549d-bc80-3d3d697e9b1d',
});
export const expectedSlugs = new Set(Object.keys(expectedArticles));
const localHosts = new Set(['127.0.0.1', 'localhost', '::1', 'host.docker.internal']);
function required(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw Error(name + ' is required.');
  return value.trim();
}
export function cleanOrigin(input) {
  let value;
  try { value = new URL(required(input, 'Live URL')); }
  catch { throw Error('Live URL must be a full HTTPS origin.'); }
  if (value.protocol !== 'https:' || value.username || value.password || value.pathname !== '/' ||
      value.search || value.hash || localHosts.has(value.hostname.toLowerCase()) || !value.hostname.includes('.')) {
    throw Error('Live URL must be a public HTTPS origin, without a path or query.');
  }
  return value.origin;
}
export function assertProductionTarget(env, expected) {
  const host=required(env.DB_HOST,'DB_HOST').toLowerCase();
  const database=required(env.DB_NAME,'DB_NAME');
  required(env.DB_USER,'DB_USER');
  if (!env.DB_PASSWORD) throw Error('DB_PASSWORD must be set in this process.');
  const port=Number(env.DB_PORT);
  if (!Number.isInteger(port) || port<1 || port>65535) throw Error('DB_PORT must be a valid port.');
  if (localHosts.has(host) || !host.endsWith('.tidbcloud.com')) throw Error('TiDB Cloud host is required, never localhost.');
  if ((env.DB_DIALECT || '').toLowerCase()!=='tidb' || env.DB_SSL!=='true') throw Error('Use TiDB dialect with DB_SSL=true.');
  if (env.VERCEL_ENV && env.VERCEL_ENV!=='production') throw Error('Unexpected Vercel environment.');
  if (host!==required(expected.host,'Expected host').toLowerCase() || database!==required(expected.database,'Expected database')) {
    throw Error('Production database name/host do not match the explicitly approved target.');
  }
  const origin=cleanOrigin(env.SITE_ORIGIN);
  if (origin!==cleanOrigin(expected.origin)) throw Error('SITE_ORIGIN does not match the approved production website.');
  return {host,database,origin,port};
}
export function assertLocalSource(env) {
  const host=required(env.DB_HOST,'Local DB_HOST').toLowerCase();
  const database=required(env.DB_NAME,'Local DB_NAME');
  required(env.DB_USER,'Local DB_USER');
  if (!Object.hasOwn(env,'DB_PASSWORD')) throw Error('Local DB_PASSWORD is not set.');
  if (!localHosts.has(host)||/raisul_marketing_lab_clean|production/i.test(database)||
      (env.DB_DIALECT||'').toLowerCase()==='tidb'||env.VERCEL||env.VERCEL_ENV) {
    throw Error('The localhost export refuses remote, production and TiDB connections.');
  }
  if (env.SITE_ORIGIN) {
    let url;
    try {url = new URL(env.SITE_ORIGIN);} catch {throw Error('Invalid local SITE_ORIGIN.');}
    if(!localHosts.has(url.hostname.toLowerCase()))throw Error('The localhost SITE_ORIGIN is not local.');
  }
  return {host,database};
}
export function validateFivePosts(posts) {
  if (!Array.isArray(posts)||posts.length!==5) throw Error('Exactly five client blog posts are required.');
  const found=new Set();
  for (const post of posts) {
    if (!post || typeof post!=='object' || !Object.hasOwn(expectedArticles,post.slug) ||
        post.id!==expectedArticles[post.slug] || found.has(post.slug)) {
      throw Error('Unexpected, duplicate, or modified client article ID/slug.');
    }
    if (post.published!==true || (post.status && post.status!=='published')) {
      throw Error('All five source articles must be published, not draft/scheduled/archived.');
    }
    const srcs=[post.image,post.imageVariants?.landscape,post.imageVariants?.square];
    if (srcs.some(src=>typeof src==='string'&&/^(?:data:|blob:|\/api\/media\/|https?:\/\/(?:localhost|127\.0\.0\.1|host\.docker\.internal)(?::\d+)?(?:\/|$))/i.test(src))) {
      throw Error('Source uses an environment-specific image URL. Copy that media to production first.');
    }
    if (post.bodyRich) {
      const contents=JSON.stringify(post.bodyRich);
      if (/\/(?:api\/media\/)|https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\//i.test(contents)) {
        throw Error('A rich-text image or link points to local-only media. Export cannot be published as-is.');
      }
    }
    found.add(post.slug);
  }
  if (found.size!==expectedSlugs.size) throw Error('One or more client articles are missing.');
  return posts;
}
export function assertReadySchema(history) {
  const versions=new Map(history.map(x=>[Number(x.version), x]));
  for (const n of [16,17,18]) {
    if (!versions.get(n)?.applied_at) throw Error('Production schema migration '+n+' is not complete. No blog changes allowed.');
  }
}
export function blogChangeSummary(currentBlog, nextPosts) {
  const current=new Set(currentBlog.posts.map(post=>post.slug));
  const target=new Set(nextPosts.map(post=>post.slug));
  return {existing:currentBlog.posts.length,newCount:nextPosts.length,
    replaced:[...current].filter(x=>!target.has(x)).sort(),
    retained:[...target].filter(x=>current.has(x)).sort(),
    inserted:[...target].filter(x=>!current.has(x)).sort()};
}
