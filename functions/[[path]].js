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
async function analytics(env, days, path) {
  const end = new Date();
  const start = new Date(end.getTime() - (days - 1) * 86400000);
  const startDate = start.toISOString().slice(0,10), endDate = end.toISOString().slice(0,10);
  const pathFilter = path ? `,requestPath:${JSON.stringify(path)}` : '';
  const filter = `siteTag:"${SITE}",date_geq:"${startDate}",date_leq:"${endDate}",bot:0,requestPath_notlike:"/admin%"${pathFilter}`;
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
const REPO_API = 'https://api.github.com/repos/JoeSteve90/thestephenojo';
const blogPath = p => /^blog\/post-[a-z0-9-]+\.html$/.test(p);
const htmlEscape = v => String(v).replace(/[&<>"']/g, ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const text64 = text => {const a = new TextEncoder().encode(text);let b='';for (let i=0;i<a.length;i+=0x8000)b+=String.fromCharCode(...a.subarray(i,i+0x8000));return btoa(b)};
const un64 = str => new TextDecoder().decode(Uint8Array.from(atob(str.replace(/\s/g,'')),c=>c.charCodeAt(0)));
async function gh(env, path, options={}) {
  const res=await fetch(REPO_API+path,{...options,headers:{'Accept':'application/vnd.github+json','Authorization':`Bearer ${env.GITHUB_BLOG_TOKEN}`,'X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json','User-Agent':'stephen-portfolio-admin'}});
  if (!res.ok) {if(res.status===409||res.status===422)throw new Error('The repository changed. Refresh and try again.');if(res.status===401||res.status===403)throw new Error('GitHub access needs to be configured or renewed.');throw new Error('GitHub is temporarily unavailable.');}
  return res.json();
}
async function repoFile(env,path,ref) {const r=await gh(env,`/contents/${path}?ref=${encodeURIComponent(ref)}`);return un64(r.content);}
function buildCards(posts) {return posts.map(p=>`        <a href="${htmlEscape(p.path.slice(5))}" class="blog-card reveal">\n          <div class="blog-meta"><span class="blog-tag">${htmlEscape(p.category)}</span><span>${htmlEscape(p.date || 'Draft')}</span></div>\n          <h2>${htmlEscape(p.title)}</h2>\n          <p class="blog-excerpt">${htmlEscape(p.summary)}</p>\n          <span class="read-more">Read more &rarr;</span>\n        </a>`).join('\n\n') || '        <p>New articles are coming soon.</p>';}
function buildArticle(template,p,body) {
 const parts=body.trim().split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);
 const content=parts.map(s=>s.startsWith('## ')?`      <h2>${htmlEscape(s.slice(3).replace(/\n/g,' '))}</h2>`:`      <p>${htmlEscape(s).replace(/\n/g,'<br />')}</p>`).join('\n\n');
 const replacements={TITLE:htmlEscape(p.title),SUMMARY:htmlEscape(p.summary),CATEGORY:htmlEscape(p.category),DATE:htmlEscape(p.date),READ_TIME:`${Math.max(1,Math.ceil(body.trim().split(/\s+/).length/200))} min read`,BODY:content};
 return template.replace(/\{\{(TITLE|SUMMARY|CATEGORY|DATE|READ_TIME|BODY)\}\}/g,(_,key)=>replacements[key]);
}
async function getBlogState(env) {const ref=await gh(env,'/git/ref/heads/main');const head=ref.object.sha;const commit=await gh(env,`/git/commits/${head}`);const [json,index,template]=await Promise.all(['blog/posts.json','blog/index.html','blog/post-template.txt'].map(p=>repoFile(env,p,head)));const posts=JSON.parse(json);if(!Array.isArray(posts)||posts.some(p=>!blogPath(p.path)))throw new Error('The blog index needs attention.');return {head,tree:commit.tree.sha,posts,index,template};}
async function saveBlog(env,action,input) {
 const s=await getBlogState(env);let files=[],posts=s.posts;
 if(action==='create') {
  const title=String(input.title||'').trim(),summary=String(input.summary||'').trim(),category=String(input.category||'').trim(),body=String(input.body||'').trim();
  if(!title||title.length>120||!summary||summary.length>240||!category||category.length>40||!body||body.length>40000)throw new Error('Add a title, category, summary and article within the indicated limits.');
  const slug=title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80).replace(/-+$/,'');
  const path=`blog/post-${slug}.html`;if(!slug||!blogPath(path))throw new Error('The title needs letters or numbers.');if(posts.some(p=>p.path===path))throw new Error('A post with this URL already exists. Change the title.');
  const check=await fetch(`${REPO_API}/contents/${path}?ref=${encodeURIComponent(s.head)}`,{headers:{'Accept':'application/vnd.github+json','Authorization':`Bearer ${env.GITHUB_BLOG_TOKEN}`,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'stephen-portfolio-admin'}});if(check.status!==404)throw new Error(check.ok?'A file with this URL already exists. Change the title.':'Unable to verify the post URL.');
  const p={path,title,summary,category,date:new Date().toISOString().slice(0,10),legacy:false};posts=[p,...posts];files.push({path,content:buildArticle(s.template,p,body)});
 } else {
  const path=input.path;if(!blogPath(path)||!posts.some(p=>p.path===path))throw new Error('Post not found. Refresh and try again.');posts=posts.filter(p=>p.path!==path);files.push({path,deleted:true});
 }
 const begin='<!-- BLOG-CARDS:START -->',end='<!-- BLOG-CARDS:END -->';const a=s.index.indexOf(begin),b=s.index.indexOf(end);if(a<0||b<a||s.index.indexOf(begin,a+1)!==-1||s.index.indexOf(end,b+1)!==-1)throw new Error('The blog page needs attention.');
 const index=s.index.slice(0,a+begin.length)+'\n'+buildCards(posts)+'\n        '+s.index.slice(b);files.push({path:'blog/index.html',content:index},{path:'blog/posts.json',content:JSON.stringify(posts,null,2)+'\n'});
 const tree=[];for(const f of files){if(f.deleted)tree.push({path:f.path,mode:'100644',type:'blob',sha:null});else{const blob=await gh(env,'/git/blobs',{method:'POST',body:JSON.stringify({content:text64(f.content),encoding:'base64'})});tree.push({path:f.path,mode:'100644',type:'blob',sha:blob.sha});}}
 const newTree=await gh(env,'/git/trees',{method:'POST',body:JSON.stringify({base_tree:s.tree,tree})});const commit=await gh(env,'/git/commits',{method:'POST',body:JSON.stringify({message:action==='create'?`Publish blog: ${input.title.trim().slice(0,100)}`:'Delete blog post',tree:newTree.sha,parents:[s.head]})});await gh(env,'/git/refs/heads/main',{method:'PATCH',body:JSON.stringify({sha:commit.sha,force:false})});return {posts,commit:commit.sha};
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
    const path=url.searchParams.get('path');
    if (path && !/^\/blog\/post-[a-z0-9-]+\.html$/.test(path)) return json({error:'Invalid post'},400);
    try { return json(await analytics(context.env, days, path)); } catch (_) { return json({error:'Analytics is temporarily unavailable. Please try again later.'},502); }
  }
  if (url.pathname === '/admin/blogs') {
    if (!context.env.GITHUB_BLOG_TOKEN) return json({error:'GitHub publishing is not configured.'},503);
    if (context.request.method === 'GET') {try {const state=await getBlogState(context.env);return json({posts:state.posts});}catch(e){return json({error:e.message},502)}}
    if (!['POST','DELETE'].includes(context.request.method)) return json({error:'Method not allowed'},405);
    if (context.request.headers.get('Origin') !== url.origin || !context.request.headers.get('Content-Type')?.startsWith('application/json')) return json({error:'Invalid request'},403);
    try {const input=await context.request.json(); return json(await saveBlog(context.env,context.request.method==='POST'?'create':'delete',input));} catch(e) {return json({error:e.message || 'Unable to update the blog.'},400);}
  }
  if (url.pathname === '/admin') return Response.redirect(`${url.origin}/admin/`, 302);
  const response = await context.next();
  const headers = new Headers(response.headers); headers.set('Cache-Control','private, no-store'); headers.set('X-Robots-Tag','noindex, nofollow'); headers.set('X-Content-Type-Options','nosniff');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
