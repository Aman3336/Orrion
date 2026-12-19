import {sendOrderEmail} from './template.mjs';

async function acceptsSecret(provided, expected) {
  if (!provided || !expected || provided.length > 256 || expected.length < 32) return false;
  const encode = new TextEncoder();
  const [a,b] = await Promise.all([provided,expected].map(value => crypto.subtle.digest('SHA-256',encode.encode(value))));
  const left = new Uint8Array(a);
  const right = new Uint8Array(b);
  let difference = 0;
  for (let i=0; i<left.length; i++) difference |= left[i] ^ right[i];
  return difference === 0;
}

export function orderEmailWorker(config, request = fetch) {
  const respond = (body,status=200) => Response.json(body,{status});
  async function rpc(name, args) {
    const response = await request(config.supabaseUrl + '/rest/v1/rpc/' + name, {
      method:'POST',
      headers:{apikey:config.serviceKey, Authorization:'Bearer '+config.serviceKey,'Content-Type':'application/json'},
      body:JSON.stringify(args),
      signal:AbortSignal.timeout(9000),
    });
    if (!response.ok) throw new Error('order_email_rpc_failed');
    return name === 'orrion_claim_order_emails' ? response.json() : null;
  }

  return async function handle(req) {
    if (req.method !== 'POST') return respond({error:'method_not_allowed'},405);
    if (!(await acceptsSecret(req.headers.get('x-orrion-dispatch-secret'), config.dispatchSecret))) {
      return respond({error:'unauthorized'},401);
    }
    if (!config.supabaseUrl || !config.serviceKey || !config.apiKey || !config.from) {
      return respond({error:'sender_not_configured'},503);
    }

    try {
      const jobs = await rpc('orrion_claim_order_emails',{});
      let accepted = 0;
      // A single worker batch stays within the provider's default sending rate.
      for (const job of jobs) {
        let result = {ok:false,retryable:false,code:'verified_recipient_unavailable'};
        if (job.recipient) {
          try { result = await sendOrderEmail(job,{apiKey:config.apiKey,from:config.from,request}); }
          catch { result = {ok:false,retryable:true,code:'provider_request_failed'}; }
        }
        await rpc('orrion_finish_order_email',{
          email_job_id:job.id, claimed_attempt:job.attempts,
          message_id:result.id ?? null, error_code:result.code ?? null,
          should_retry:result.retryable === true,
        });
        if (result.ok) accepted++;
      }
      return respond({claimed:jobs.length,accepted});
    } catch {
      return respond({error:'dispatch_failed'},503);
    }
  };
}
