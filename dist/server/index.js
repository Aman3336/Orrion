const adminPath = '/api/orrion-admin';
const cookieName = '__Host-orrion-admin';
const sessionPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const edgeUrl = 'https://xuddwqumwgxffjmdxkqs.supabase.co/functions/v1/orrion-admin';
const json = (data, status) => Response.json(data, { status, headers: {'Cache-Control': 'no-store'} });
const cookie = (value, age) => `${cookieName}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${age}`;

async function admin(request, env, url) {
  if (request.method !== 'POST') return json({error: 'Method unavailable.'}, 405);
  if (request.headers.get('Origin') !== url.origin || !request.headers.get('Content-Type')?.startsWith('application/json')) {
    return json({error: 'Open the admin panel to continue.'}, 403);
  }
  const email = request.headers.get('oai-authenticated-user-email')?.toLowerCase();
  if (!request.headers.get('oai-authenticated-user-id') || !email || email !== env.ORRION_ADMIN_OWNER) {
    return json({error: 'Admin access is reserved for the site owner.'}, 403);
  }
  if (!env.ORRION_ADMIN_BRIDGE) return json({error: 'Admin access is unavailable.'}, 503);
  if (Number(request.headers.get('Content-Length')) > 2450000) return json({error: 'Request too large.'}, 413);
  const raw = await request.text();
  if (raw.length > 2450000) return json({error: 'Request too large.'}, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({error: 'Invalid request.'}, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({error: 'Invalid request.'}, 400);
  if (raw.length > 64000 && body.action !== 'inventory-upload') return json({error: 'Request too large.'}, 413);
  const token = request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-orrion-admin=([^;]+)/)?.[1];
  const unlocking = body.action === 'unlock';
  const locking = body.action === 'lock';
  const session = unlocking ? crypto.randomUUID() : token;
  if (!sessionPattern.test(session ?? '')) return json({error: 'Enter your passcode to unlock.'}, 401);
  try {
    const result = await fetch(edgeUrl,{
      method: 'POST',
      headers: {'Content-Type':'application/json','X-Orrion-Bridge':env.ORRION_ADMIN_BRIDGE,'X-Orrion-Session':session},
      body: JSON.stringify(body),
    });
    const headers = new Headers({'Content-Type':'application/json','Cache-Control':'no-store'});
    if (result.ok && unlocking) headers.set('Set-Cookie', cookie(session, 1800));
    if (locking || (!unlocking && result.status === 401)) headers.set('Set-Cookie',cookie('',0));
    return new Response(result.body, {status:result.status,headers});
  } catch {
    return json({error:'Admin access is temporarily unavailable.'},502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === adminPath) return admin(request, env, url);
    const asset = await env.ASSETS.fetch(request);
    // Static product media only; keep account, inventory and API requests
    // uncached. Repeated visits can reuse a decoded image immediately.
    if (asset.ok && ['GET','HEAD'].includes(request.method) && /^\/assets\/.*\.(?:webp|png|jpg|jpeg|svg|avif)$/i.test(url.pathname)) {
      const headers = new Headers(asset.headers);
      headers.set('Cache-Control','private, max-age=3600');
      return new Response(asset.body,{status:asset.status,statusText:asset.statusText,headers});
    }
    if (asset.status !== 404 || !['GET','HEAD'].includes(request.method) || !/^\/products\/[a-z0-9-]{2,40}\/?$/i.test(url.pathname)) return asset;
    const listing = await env.ASSETS.fetch(new Request(new URL('/products/',url), request));
    return new Response(listing.body,{status:listing.status,headers:listing.headers});
  },
};
