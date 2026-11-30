import test from 'node:test';
import assert from 'node:assert/strict';
import { handle } from '../server/access.js';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
const env = { APP_ORIGIN: 'https://dashboard.example.com', SUPABASE_URL: 'https://example.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'test-public-key' };
const sessionCookie = '__Host-mighty_session=example.test.token';
const req = (path, method='GET', body, extra={}) => new Request(env.APP_ORIGIN + path, { method, headers: { origin: env.APP_ORIGIN, 'content-type': 'application/json', ...extra }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const json = (value, status=200) => new Response(JSON.stringify(value), { status });
test('unconfigured deployment cannot return financial data', async () => {
  const r = await handle(req('/api/dashboard'), {}, () => { throw new Error('Must not call storage'); });
  assert.equal(r.status, 503);
});
test('anonymous requests cannot reach storage or read data', async () => {
  let calls=0; const r=await handle(req('/api/dashboard'),env,()=>{calls++;});
  assert.equal(r.status,401);assert.equal(calls,0);assert.match(r.headers.get('cache-control'),/no-store/);
});
test('forged cookies and expired tokens are denied', async () => {
  const r=await handle(req('/api/dashboard','GET',undefined,{cookie:sessionCookie}),env,async()=>json({},401));
  assert.equal(r.status,401);
});
test('authenticated users without permission cannot read the snapshot', async () => {
  const calls=[];const r=await handle(req('/api/dashboard','GET',undefined,{cookie:sessionCookie}),env,async url=>{calls.push(url);return json(url.endsWith('/user')?{id:'test-user'}:false);});
  assert.equal(r.status,401);assert.ok(!calls.some(url=>url.includes('/storage/')));
});
test('authorized request uses user token and private storage path', async () => {
  const snapshot={readDate:'2026-01-01',projects:[]};
  const r=await handle(req('/api/dashboard','GET',undefined,{cookie:sessionCookie}),env,async (url,options)=>{
    assert.equal(options.headers.Authorization,'Bearer example.test.token');
    if(url.endsWith('/user'))return json({id:'test-user'});
    if(url.includes('/rpc/'))return json(true);
    assert.match(url,/\/storage\/v1\/object\/authenticated\/finance\/dashboard\.json$/);return json(snapshot);
  });
  assert.equal(r.status,200);assert.deepEqual(await r.json(),snapshot);
});
test('login refuses a different origin before sending credentials', async () => {
  const r=await handle(req('/api/login','POST',{email:'test@example.com',password:'test-only'},{origin:'https://other.example.com'}),env,()=>{throw new Error('Must not send');});
  assert.equal(r.status,403);
});
test('wrong password never creates a session', async () => {
  const r=await handle(req('/api/login','POST',{email:'test@example.com',password:'test-only'}),env,async()=>json({},400));
  assert.equal(r.status,401);assert.equal(r.headers.get('set-cookie'),null);
});
test('successful login stores the token only in a protected short-lived cookie', async () => {
  const r=await handle(req('/api/login','POST',{email:'test@example.com',password:'test-only'}),env,async url=>{
    if(url.includes('/token?'))return json({access_token:'example.test.token',expires_in:7200});
    return json(url.endsWith('/user')?{id:'test-user'}:true);
  });
  assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true});
  for(const flag of ['HttpOnly','Secure','SameSite=Strict','Max-Age=3600'])assert.ok(r.headers.get('set-cookie').includes(flag));
});
test('logout expires the browser session', async () => {
  const r=await handle(req('/api/logout','POST',{}),env,async()=>{throw new Error('No provider call needed');});
  assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/Max-Age=0/);
});
test('large and malformed login bodies cannot be processed', async () => {
  const r=await handle(req('/api/login','POST',{email:'test@example.com',password:'x'.repeat(5000)}),env,()=>{throw new Error('No request expected');});
  assert.equal(r.status,413);
});
test('public files contain neither a snapshot nor client-side credentials', () => {
  assert.equal(existsSync('public/data.js'),false);
  assert.ok(!readdirSync('public').some(name=>name.endsWith('.json')));
  const html=readFileSync('public/index.html','utf8');assert.ok(!html.includes('src="data.js"'));assert.ok(html.includes('id="login-form"'));
  const app=readFileSync('public/access.js','utf8');assert.ok(!app.includes('localStorage'));assert.ok(!app.includes('SUPABASE_'));
});
