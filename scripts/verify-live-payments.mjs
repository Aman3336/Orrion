// Read-only deployment checks. Use a random, nonexistent reference, never a customer order.
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
const {url}=JSON.parse(await readFile(new URL('../dist/data/account-config.json',import.meta.url),'utf8'));
const id=randomUUID();
const lookup=await fetch(url+'/functions/v1/orrion-payments',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{'content-type':'application/json',authorization:'Bearer '+process.env.ORRION_PAYMENT_TOKEN},
  body:JSON.stringify({op:'lookup',args:{id}})
});
if (!lookup.ok || (await lookup.json()).error!=='missing')
  throw Error('Order service check failed, HTTP '+lookup.status);
console.log('Order service authenticated');
const payment=await fetch('https://api.cashfree.com/pg/links/orrion_'+id,{
  redirect:'error',signal:AbortSignal.timeout(15000),
  headers:{'x-client-id':process.env.CASHFREE_APP_ID,'x-client-secret':process.env.CASHFREE_SECRET_KEY,
    'x-api-version':'2025-01-01','content-type':'application/json'}
});
if (payment.status!==404 || !(await payment.json()).code)
  throw Error('Cashfree link lookup check failed, HTTP '+payment.status);
console.log('Cashfree production lookup returned expected missing-link response');
