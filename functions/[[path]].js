const ISSUER = 'https://little-grass-f6ac.cloudflareaccess.com';
const AUDIENCE = '29ba18a81e38a9069e07b5a91e7d04657157ed5908ea990fa00d6203ce4ccec9';
const OWNER = 'officialstephenojo@gmail.com';
const ACCOUNT = 'd2a0c07d9f86d4111094001b550162ad';
const SITE = 'f03c61b0ad5244f0bdc3745e145c8ae1';
const HOSTS = new Set(['thestephenojo.com', 'www.thestephenojo.com']);
const decode = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
const parse = s => JSON.parse(new TextDecoder().decode(decode(s)));

async function authorized(request) {
  if (!HOSTS.has(new URL(request.url).hostname)) return false;
  try {
    const jwt = request.headers.get('Cf-Access-Jwt-Assertion');
    if (!jwt || jwt.length > 12000) return false;
    const parts = jwt.split('.');
    if (parts.length !== 3) return false;
    const header = parse(parts[0]);
    const payload = parse(parts[1]);
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== 'RS256' || !header.kid || payload.iss !== ISSUER || !Array.isArray(payload.aud) || !payload.aud.includes(AUDIENCE) || payload.email?.toLowerCase() !== OWNER || typeof payload.exp !== 'number' || payload.exp <= now || (payload.nbf && payload.nbf > now)) return false;
    const response = await fetch(`${ISSUER}/cdn-cgi/access/certs`);
    if (!response.ok) return false;
    const { keys } = await response.json();
    const jwk = keys?.find(k => k.kid === header.kid && k.kty === 'RSA');
    if (!jwk) return false;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  } catch (_) { return false; }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {status, headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
async function analytics(env, days) {
  const end = new Date();
  const start = new Date(end.getTime() - (days - 1) * 86400000);
  const startDate = start.toISOString().slice(0,10), endDate = end.toISOString().slice(0,10);
  const filter = `siteTag:"${SITE}",date_geq:"${startDate}",date_leq:"${endDate}",bot:0,requestPath_notlike:"/admin%"`;
  const fields = {countries:'countryName', devices:'deviceType', operatingSystems:'userAgentOS', browsers:'userAgentBrowser', pages:'requestPath', sources:'refererHost'};
  const breakdowns = Object.entries(fields).map(([key, dim]) => `${key}:rumPageloadEventsAdaptiveGroups(filter:{${filter}},limit:20,orderBy:[count_DESC]){count dimensions{${dim}}}`).join('\n');
  const query = `query { viewer { accounts(filter:{accountTag:"${ACCOUNT}"}) { daily:rumPageloadEventsAdaptiveGroups(filter:{${filter}},limit:31,orderBy:[date_ASC]) { count sum { visits } avg { sampleInterval } dimensions { date } } ${breakdowns} } } }`;
  const response = await fetch('https://api.cloudflare.com/client/v4/graphql', {method:'POST', headers:{'Content-Type':'application/json','Authorization':`Bearer ${env.CF_ANALYTICS_TOKEN}`}, body:JSON.stringify({query})});
  if (!response.ok) throw new Error('Analytics service unavailable');
  const data = await response.json();
  if (data.errors?.length || !data.data?.viewer?.accounts?.[0]) throw new Error('Analytics data unavailable');
  const result = data.data.viewer.accounts[0];
  return { startDate, endDate, daily:result.daily, ...Object.fromEntries(Object.entries(fields).map(([key,dim])=>[key,result[key].map(row=>({label:row.dimensions[dim] || '', count:row.count}))])) };
}
export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.pathname !== '/admin' && !url.pathname.startsWith('/admin/')) return context.next();
  if (!await authorized(context.request)) return new Response('Access denied', {status:403,headers:{'Cache-Control':'no-store'}});
  if (url.pathname === '/admin/api') {
    if (context.request.method !== 'GET') return json({error:'Method not allowed'},405);
    const days = Number(url.searchParams.get('days') || 7);
    if (![1,7,30].includes(days)) return json({error:'Invalid date range'},400);
    if (!context.env.CF_ANALYTICS_TOKEN) return json({error:'Analytics is not configured.'},503);
    try { return json(await analytics(context.env, days)); } catch (_) { return json({error:'Analytics is temporarily unavailable. Please try again later.'},502); }
  }
  if (url.pathname === '/admin') return Response.redirect(`${url.origin}/admin/`, 302);
  const response = await context.next();
  const headers = new Headers(response.headers); headers.set('Cache-Control','private, no-store'); headers.set('X-Robots-Tag','noindex, nofollow'); headers.set('X-Content-Type-Options','nosniff');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
