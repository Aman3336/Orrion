import { inventoryAction } from './inventory.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const origin = 'https://orrion-viral-finds.timelesshawk2.chatgpt.site';
const cors = {
  'Access-Control-Allow-Origin':origin,
  'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Cache-Control':'no-store',
};
const json = (body:unknown,status=200) => Response.json(body,{status,headers:cors});
const idPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const statuses = ['Order Shipped','Order Cancelled','Order on the way','Order Delivered'];
async function server(path:string, method='GET', data?:unknown) {
  const response = await fetch(url+path,{
    method, headers:{apikey:secret, Authorization:'Bearer '+secret, 'Content-Type':'application/json', Prefer:'return=representation'},
    body:data===undefined ? undefined : JSON.stringify(data),
  });
  if (!response.ok) throw new Error('Service request failed');
  const raw = await response.text();
  return raw ? JSON.parse(raw) : null;
}
async function listUsers() {
  const users = [];
  for(let page=1; page<=100; page++) {
    const batch = (await server('/auth/v1/admin/users?per_page=100&page='+page)).users;
    for(const user of batch) users.push({
      id:user.id, email:user.email ?? '', phone:user.phone ?? user.user_metadata?.contact_phone ?? '',
      phoneVerified:Boolean(user.phone_confirmed_at), name:user.user_metadata?.display_name ?? '',
      createdAt:user.created_at,
    });
    if(batch.length<100) break;
  }
  return users;
}
function contentAllowed(content:unknown) {
  if (!content || typeof content!=='object'||Array.isArray(content)) return false;
  const {fields,blocks} = content as {fields?:Record<string,string>,blocks?:Array<{title:string,text:string,media:string}>};
  if (!fields || typeof fields!=='object' || Array.isArray(fields) || !Array.isArray(blocks) || blocks.length>30) return false;
  const usableMedia = (value:string) => value==='' || /^\/assets\/[a-z0-9/_\-.]+$/i.test(value) || /^https:\/\//i.test(value);
  return Object.entries(fields).every(([name,value])=>/^[a-z][a-z0-9_-]{1,55}$/.test(name)&&typeof value==='string'&&value.length<=500&&(!name.endsWith('-media')||usableMedia(value)))
    && blocks.every(block=>block && typeof block.title==='string' && block.title.length<=120 && typeof block.text==='string' && block.text.length<=1500
      && typeof block.media==='string' && block.media.length<=800 && usableMedia(block.media));
}
Deno.serve(async request => {
  if(request.method==='OPTIONS') return new Response(null,{headers:cors});
  if(request.method!=='POST') return json({error:'Method unavailable.'},405);
  const auth = request.headers.get('Authorization');
  try {
    let actor: string;
    let session: string;
    const bridge = request.headers.get('X-Orrion-Bridge');
    if (bridge) {
      if (!/^[0-9a-f]{64}$/.test(bridge)) return json({error:'Admin access denied.'},403);
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bridge));
      const key = Array.from(new Uint8Array(bytes), byte=>byte.toString(16).padStart(2,'0')).join('');
      actor = await server('/rest/v1/rpc/orrion_admin_bridge_owner','POST',{key_hash:key});
      if (!idPattern.test(actor??'')) return json({error:'Admin access denied.'},403);
      session = request.headers.get('X-Orrion-Session') ?? '';
    } else {
      if(!auth?.startsWith('Bearer ')) return json({error:'Admin access denied.'},401);
      const valid = await fetch(url+'/auth/v1/user',{headers:{apikey:secret,Authorization:auth}});
      if(!valid.ok) return json({error:'Admin access denied.'},401);
      actor = (await valid.json()).id;
      const payload = auth.slice(7).split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
      session = JSON.parse(atob(payload)).session_id;
    }
    if(!idPattern.test(session??'')) return json({error:'Session unavailable.'},401);
    const raw = await request.text();
    if(raw.length>2450000) return json({error:'Request too large.'},413);
    const body = JSON.parse(raw);
    if(raw.length>64000 && body.action!=='inventory-upload') return json({error:'Request too large.'},413);
    const gate = (candidate:string|null) => server('/rest/v1/rpc/orrion_admin_gate','POST',{actor,session_key:session,candidate});
    if(body.action==='unlock') {
      if(typeof body.pin!=='string'|| !/^\d{6}$/.test(body.pin)) return json({error:'Enter the six-digit passcode.'},400);
      return await gate(body.pin) ? json({unlocked:true}) : json({error:'Admin access denied or temporarily locked.'},403);
    }
    if(body.action==='lock') {
      await server('/rest/v1/rpc/orrion_admin_lock','POST',{actor,session_key:session});
      return json({locked:true});
    }
    if(!await gate(null)) return json({error:'Enter your passcode to unlock.'},401);
    if(['inventory-save','inventory-remove','inventory-upload'].includes(body.action)) {
      return await inventoryAction(body,json,server,url,secret);
    }
    if(body.action==='session') return json({unlocked:true});
    if(body.action==='users') return json({users:await listUsers()});
    if(body.action==='orders') return json({orders:await server('/rest/v1/orrion_orders?select=*&order=created_at.desc')});
    if(body.action==='status') {
      if(!idPattern.test(body.id??'')||!statuses.includes(body.status)) return json({error:'Invalid order or status.'},400);
      const rows = await server('/rest/v1/orrion_orders?id=eq.'+body.id,'PATCH',{status:body.status});
      return rows.length ? json({order:rows[0]}) : json({error:'Order not found.'},404);
    }
    if(body.action==='delete') {
      if(!idPattern.test(body.id??'')|| !await server('/rest/v1/rpc/orrion_can_delete_account','POST',{target:body.id})) return json({error:'This account cannot be deleted.'},403);
      await server('/auth/v1/admin/users/'+body.id,'DELETE');
      return json({deleted:true});
    }
    if(body.action==='save') {
      if(!/^[a-z][a-z0-9-]{1,45}$/.test(body.page??'')||!contentAllowed(body.content)) return json({error:'Check the page fields and media links.'},400);
      const response = await fetch(url+'/rest/v1/orrion_content?on_conflict=page',{
        method:'POST', headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},
        body:JSON.stringify({page:body.page,content:body.content,updated_at:new Date().toISOString()}),
      });
      if(!response.ok) throw new Error('Save failed');
      return json({saved:true});
    }
    return json({error:'Unknown action.'},400);
  } catch {
    return json({error:'The request could not be completed.'},500);
  }
});
