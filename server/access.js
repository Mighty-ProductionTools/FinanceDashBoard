const COOKIE = '__Host-mighty_session';
const jwtPattern = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const timeout = () => AbortSignal.timeout(12000);
const clearCookie = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

function reply(status, body, cookie) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store', 'Vercel-CDN-Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (cookie) headers['Set-Cookie'] = cookie;
  return new Response(JSON.stringify(body), { status, headers });
}
function config(env) {
  try {
    const origin = new URL(env.APP_ORIGIN), base = new URL(env.SUPABASE_URL);
    if (origin.protocol !== 'https:' || base.protocol !== 'https:' || !base.hostname.endsWith('.supabase.co') || !env.SUPABASE_PUBLISHABLE_KEY) return null;
    return { origin: origin.origin, base: base.origin, key: env.SUPABASE_PUBLISHABLE_KEY };
  } catch { return null; }
}
function readToken(request) {
  const cookie = request.headers.get('cookie') || '';
  const token = cookie.split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  return token && token.length < 8000 && jwtPattern.test(token) ? token : null;
}
function headers(c, token) {
  return { apikey: c.key, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}
async function isAllowed(c, token, fetcher) {
  const user = await fetcher(c.base + '/auth/v1/user', { headers: headers(c, token), signal: timeout() });
  if (!user.ok) return false;
  const identity = await user.json();
  if (!identity?.id) return false;
  const permission = await fetcher(c.base + '/rest/v1/rpc/can_read_dashboard', { method: 'POST', headers: headers(c, token), body: '{}', signal: timeout() });
  return permission.ok && await permission.json() === true;
}

// No local password, bypass flag or public snapshot. Missing setup fails closed.
export async function handle(request, env, fetcher) {
  const route = new URL(request.url).pathname;
  const c = config(env);
  if (!c) return reply(503, { error: 'El acceso todavía no está configurado. Contacta al administrador.' });
  if (['POST', 'DELETE', 'PUT', 'PATCH'].includes(request.method) && request.headers.get('origin') !== c.origin) return reply(403, { error: 'Solicitud no permitida.' });
  try {
    if (route === '/api/login' && request.method === 'POST') {
      if (!request.headers.get('content-type')?.startsWith('application/json')) return reply(415, { error: 'Solicitud no válida.' });
      const reader = request.body?.getReader();
      if (!reader) return reply(400, { error: 'Introduce tu correo y contraseña.' });
      let size = 0, chunks = [];
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 4096) { await reader.cancel(); return reply(413, { error: 'Solicitud demasiado grande.' }); }
        chunks.push(value);
      }
      let input;
      try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return reply(400, { error: 'Solicitud no válida.' }); }
      const email = typeof input?.email === 'string' ? input.email.trim() : '';
      if (!email || email.length > 254 || typeof input?.password !== 'string' || !input.password || input.password.length > 1024) return reply(400, { error: 'Introduce tu correo y contraseña.' });
      const response = await fetcher(c.base + '/auth/v1/token?grant_type=password', { method: 'POST', headers: headers(c), body: JSON.stringify({ email, password: input.password }), signal: timeout() });
      if (response.status === 429) return reply(429, { error: 'Demasiados intentos. Espera unos minutos antes de volver a intentar.' });
      if (!response.ok) return reply(401, { error: 'No se pudo iniciar sesión con esos datos.' });
      const session = await response.json();
      if (!jwtPattern.test(session?.access_token || '') || !Number.isFinite(session.expires_in) || session.expires_in <= 0 || !await isAllowed(c, session.access_token, fetcher)) return reply(403, { error: 'Esta cuenta no tiene acceso al dashboard.' });
      const seconds = Math.min(3600, Math.floor(session.expires_in));
      return reply(200, { ok: true }, `${COOKIE}=${session.access_token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${seconds}`);
    }
    if (route === '/api/logout' && request.method === 'POST') return reply(200, { ok: true }, clearCookie);
    if (route === '/api/dashboard' && request.method === 'GET') {
      const token = readToken(request);
      if (!token || !await isAllowed(c, token, fetcher)) return reply(401, { error: 'Inicia sesión para consultar el dashboard.' }, clearCookie);
      const stored = await fetcher(c.base + '/storage/v1/object/authenticated/finance/dashboard.json', { headers: headers(c, token), signal: timeout() });
      if (stored.status === 403 || stored.status === 401) return reply(403, { error: 'No tienes acceso a estos datos.' });
      if (!stored.ok) return reply(503, { error: 'La lectura financiera todavía no está disponible.' });
      const snapshot = await stored.json();
      if (!snapshot || !Array.isArray(snapshot.projects) || !/^\d{4}-\d{2}-\d{2}$/.test(snapshot.readDate || '')) return reply(503, { error: 'La lectura financiera no tiene el formato esperado.' });
      return reply(200, snapshot);
    }
    return reply(404, { error: 'Ruta no disponible.' });
  } catch { return reply(503, { error: 'No fue posible conectar. Intenta de nuevo en unos minutos.' }); }
}
