import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isPromoCode } from '../dist/src/pricing.js';

const { url, publishableKey } = JSON.parse(readFileSync(new URL('../dist/data/account-config.json',import.meta.url)));
const links = 'https://api.cashfree.com/pg/links';
const methods = new Map([['card','cc,dc'],['wallet','app'],['upi','upi']]);
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const json = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const fail = (error,code=503) => json({error},code);
function enabled() {
  const env=process.env;
  return env.VERCEL_ENV==='production' && env.CASHFREE_ENV==='production' &&
    env.CASHFREE_APP_ID && env.CASHFREE_SECRET_KEY && !/^(TEST|cfsk_ma_test_)/i.test(env.CASHFREE_SECRET_KEY) &&
    /^[a-f0-9]{64}$/.test(env.ORRION_PAYMENT_TOKEN);
}
const send = (target,options) => fetch(target,{...options,redirect:'error',signal:AbortSignal.timeout(7500)});
async function database(op,args) {
  const res=await send(url+'/functions/v1/orrion-payments',{
    method:'POST',headers:{authorization:'Bearer '+process.env.ORRION_PAYMENT_TOKEN,'content-type':'application/json'},
    body:JSON.stringify({op,args})
  });
  if(!res.ok) throw Error('Payment storage unavailable');
  return res.json();
}
function validate(body) {
  const {method,delivery,promo,total,items,address}=body;
  if(!methods.has(method)||!['standard','express'].includes(delivery)||!(promo===''||isPromoCode(promo))||
     !Number.isSafeInteger(total)||total<1||!Array.isArray(items)||!items.length||items.length>30) return;
  const lines=[];
  for(const row of items) {
    if(typeof row?.id!=='string'||!row.id||row.id.length>100||!Number.isInteger(row.quantity)||
       row.quantity<1||row.quantity>99||(row.color!=null&&(typeof row.color!=='string'||row.color.length>80))) return;
    lines.push({id:row.id,quantity:row.quantity,color:row.color??null});
  }
  const shipping={};
  for(const [key,max] of Object.entries({name:70,street:140,city:100,pin:6,phone:10})) {
    const value=address?.[key];
    if(typeof value!=='string'||!value.trim()||value.length>max) return;
    shipping[key]=value.trim();
  }
  if(!/^[1-9]\d{5}$/.test(shipping.pin)||! /^[6-9]\d{9}$/.test(shipping.phone)) return;
  return {method,delivery,promo,total,items:lines,address:shipping};
}
async function provider(record,payload) {
  const id='orrion_'+record.id;
  const headers={'x-client-id':process.env.CASHFREE_APP_ID,'x-client-secret':process.env.CASHFREE_SECRET_KEY,
    'x-api-version':'2025-01-01','content-type':'application/json'};
  const read=()=>send(links+'/'+id,{headers});
  let response;
  if(payload) {
    const expiry=new Date(Date.parse(record.created)+30*60000);
    response=await read();
    // A retry first checks the immutable link. Never create a replacement after an ambiguous result.
    if(response.status===404 && expiry.getTime()>Date.now()) {
      response=await send(links,{method:'POST',headers:{...headers,'x-idempotency-key':record.id},
        body:JSON.stringify({
          link_id:id,link_amount:record.amount,link_currency:'INR',link_partial_payments:false,
          link_expiry_time:expiry.toISOString().slice(0,19)+'+00:00',
          link_purpose:'Orrion purchase '+record.id.slice(0,8),
          customer_details:{customer_phone:payload.address.phone,customer_name:payload.address.name},
          link_notify:{send_sms:false,send_email:false,send_whatsapp:false},link_auto_reminders:false,
          link_meta:{payment_methods:methods.get(payload.method),notify_url:'https://weorrion.com/api/cashfree-notify/'}
        })});
      if([409,422].includes(response.status)) response=await read();
    } else if(response.status===404) return {status:'closed'};
  } else response=await read();
  if(!response.ok) {
    const code=(await response.json().catch(()=>null))?.code;
    if(code==='PaymentLink_link_creation_api_failed') {
      console.warn('Cashfree payment link creation is disabled');
      return {error:'disabled'};
    }
    throw Error('Cashfree unavailable');
  }
  const link=await response.json();
  if(link.link_id!==id||link.link_currency!=='INR'||Number(link.link_amount)!==record.amount)
    throw Error('Wrong payment');
  if(link.link_status==='PAID'&&Number(link.link_amount_paid)===record.amount)
    return database('settle',{id:record.id,paid:record.amount});
  if(Number(link.link_amount_paid??0)!==0) throw Error('Partial payment');
  if(['CANCELLED','EXPIRED'].includes(link.link_status)) return database('close',{id:record.id});
  const target=new URL(link.link_url);
  if(link.link_status!=='ACTIVE'||target.origin!=='https://payments.cashfree.com'||target.username||target.password)
    throw Error('Unrecognized payment link');
  return {status:'pending',url:target.href};
}
export async function checkout(req) {
  if(!enabled()) return fail('disabled');
  if(req.headers.get('origin')!=='https://weorrion.com'||!/^application\/json\b/i.test(req.headers.get('content-type')))
    return fail('request',403);
  const authorization=req.headers.get('authorization');
  if(!authorization?.startsWith('Bearer ')) return fail('signin',401);
  try {
    const body=await req.json();
    if(!body||!['create','status'].includes(body.action)||typeof body.attempt!=='string'||
       !uuid.test(body.attempt)||JSON.stringify(body).length>12000) return fail('request',400);
    if(body.action==='create' && process.env.CASHFREE_LINKS_ENABLED!=='true') return fail('disabled');
    const payload=body.action==='create'?validate(body):undefined;
    if(body.action==='create'&&!payload) return fail('cart',422);
    const auth=await send(url+'/auth/v1/user',{headers:{apikey:publishableKey,authorization}});
    if(!auth.ok) return fail('signin',401);
    const user=await auth.json();
    if(!uuid.test(user.id)||user.is_anonymous) return fail('signin',401);
    const record=await database(payload?'prepare':'status',{owner:user.id,attempt:body.attempt,payload});
    if(record.error) return fail(record.error,record.error==='limit'?429:422);
    const result=record.status?record:await provider(record,payload);
    return result.error ? fail(result.error) : json(result);
  } catch { return fail('unavailable'); }
}

export async function notify(req) {
  if(!enabled()) return fail('disabled');
  const time=req.headers.get('x-webhook-timestamp');
  const signature=req.headers.get('x-webhook-signature');
  if(!/^\d{10,13}$/.test(time)||!signature) return fail('request',403);
  const bytes=Buffer.from(await req.arrayBuffer());
  if(bytes.length>65536) return fail('request',413);
  const expected=createHmac('sha256',process.env.CASHFREE_SECRET_KEY).update(time).update(bytes).digest();
  const supplied=Buffer.from(signature,'base64');
  if(supplied.length!==expected.length||!timingSafeEqual(expected,supplied)) return fail('request',403);
  try {
    const event=JSON.parse(bytes);
    const linkId=event.data?.link_id??event.link_id;
    if(typeof linkId!=='string'||!linkId.startsWith('orrion_')||!uuid.test(linkId.slice(7))) return json({ignored:true});
    // A signed notification is only a hint. Fetch the current link and settle under a row lock.
    const record=await database('lookup',{id:linkId.slice(7)});
    if(record.error) return json({ignored:true});
    if(!record.status) {
      const result=await provider(record);
      if(result.status==='pending') return fail('retry');
    }
    return json({received:true});
  } catch { return fail('retry'); }
}
