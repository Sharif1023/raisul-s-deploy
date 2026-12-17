export const vercelRuntime = process.env.VERCEL === '1';
export const functionRuntime = vercelRuntime || process.env.RML_RUNTIME === 'serverless';

function httpOrigin(value: string | undefined) {
  const url = value ? URL.parse(value.trim()) : null;
  if (!url || url.username || url.password) return undefined;
  if (url.protocol === 'https:' || (!vercelRuntime && url.protocol === 'http:')) return url.origin;
}

function vercelOrigin(domain: string | undefined) {
  return domain ? httpOrigin('https://' + domain.trim()) : undefined;
}

export function siteOrigin() {
  return httpOrigin(process.env.SITE_ORIGIN) ||
    (vercelRuntime && (vercelOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) || vercelOrigin(process.env.VERCEL_URL))) ||
    'http://localhost:3000';
}

export function secureSite() {
  return vercelRuntime || siteOrigin().startsWith('https://');
}

export function allowsSiteOrigin(source: string | undefined, host: string | undefined) {
  if (!source) return false;
  const canonical = siteOrigin();
  if (!vercelRuntime) return source === canonical;
  if (httpOrigin(source) !== source || new URL(source).host !== host?.toLowerCase()) return false;
  return source === canonical || [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
  ].some((domain) => vercelOrigin(domain) === source);
}
