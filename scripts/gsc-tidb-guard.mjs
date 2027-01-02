/** Pure, dependency-free guard for authorizing the GSC-only production migration. */
const localHosts = new Set(['localhost','127.0.0.1','::1','host.docker.internal']);
const requireText = (value, name) => {
  if (!value || typeof value !== 'string' || !value.trim()) throw Error(name + ' is required.');
  return value.trim();
};
export function publicOrigin(value) {
  let url;
  try { url = new URL(requireText(value, 'SITE_ORIGIN')); }
  catch { throw Error('SITE_ORIGIN must be an absolute HTTPS URL.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      !url.hostname.includes('.') || localHosts.has(url.hostname.toLowerCase())) {
    throw Error('Production SITE_ORIGIN must be a public HTTPS origin with no path, query or fragment.');
  }
  return url.origin;
}
export function assertGscTidbTarget(env, expected) {
  const host = requireText(env.DB_HOST, 'DB_HOST').toLowerCase();
  const database = requireText(env.DB_NAME, 'DB_NAME');
  const user = requireText(env.DB_USER, 'DB_USER');
  const origin = publicOrigin(env.SITE_ORIGIN);
  if (!user || !Object.hasOwn(env, 'DB_PASSWORD') || !env.DB_PASSWORD) throw Error('Production DB credentials are incomplete.');
  if (localHosts.has(host)) throw Error('Production database may not point to localhost.');
  if ((env.DB_DIALECT || '').toLowerCase() !== 'tidb') throw Error('DB_DIALECT=tidb is required for TiDB production.');
  if (env.DB_SSL !== 'true') throw Error('DB_SSL=true is required to verify encrypted TiDB connections.');
  if (env.VERCEL_ENV && env.VERCEL_ENV !== 'production') throw Error('Refusing a non-production Vercel environment.');
  if (host !== requireText(expected.host, 'Expected production host').toLowerCase()) throw Error('Production DB_HOST does not match the explicitly approved host.');
  if (database !== requireText(expected.database, 'Expected production database')) throw Error('Production DB_NAME does not match the explicitly approved database.');
  if (origin !== publicOrigin(expected.origin)) throw Error('SITE_ORIGIN does not match the explicitly approved live website.');
  return { host, database, origin, port: Number(env.DB_PORT || 3306) };
}
export function assertGscMigrationHistory(history, definitions) {
  const source = new Map(definitions.map(({version, name, sql, checksum}) => [version, {name, checksum}]));
  if (!definitions.some(({version}) => version === 17) || !definitions.some(({version}) => version === 18))
    throw Error('Migration 017 and 018 are missing from the project.');
  const applied = new Map(history.map(row => [Number(row.version), row]));
  for (const row of history) {
    const version = Number(row.version);
    const match = source.get(version);
    if (!match || match.name !== row.name || match.checksum !== row.checksum || !row.applied_at)
      throw Error('Migration history conflict or interrupted migration at version ' + version + '. No production changes made.');
  }
  for (let version = 1; version <= 16; version++) {
    if (!applied.has(version)) throw Error('Production schema version ' + version + ' has not been applied. GSC-only upgrade stops without changing unrelated schema.');
  }
  return [17, 18].filter(version => !applied.has(version));
}
