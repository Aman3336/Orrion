// Filled at deployment with the SHA-256 digest of a random Vercel-only bearer token.
const digest = 'REPLACE_WITH_TOKEN_DIGEST';
Deno.serve(async req => {
  const token = req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if (req.method !== 'POST' || !token) return new Response(null,{status:403});
  const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  const actual = Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
  if (actual !== digest) return new Response(null,{status:403});
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const response = await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/orrion_payment',{
    method:'POST', headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json'},
    body:await req.text(),redirect:'error'
  });
  if (!response.ok) return new Response(null,{status:502});
  return Response.json(await response.json(),{headers:{'cache-control':'no-store'}});
});
