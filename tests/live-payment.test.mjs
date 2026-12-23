import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {checkout,notify} from '../lib/live-payment.js';

const id='11111111-1111-4111-8111-111111111111';
const buyer='22222222-2222-4222-8222-222222222222';
const body={action:'create',attempt:crypto.randomUUID(),items:[{id:'moon',quantity:1,color:'Warm Amber'}],
  address:{phone:'9999999999',street:'Road',city:'Delhi',pin:'110001',name:'Fixture'},
  method:'upi',promo:'ORRION10',delivery:'express',total:638};
function fixture(t) {
  Object.assign(process.env,{CASHFREE_LINKS_ENABLED:'true',CASHFREE_APP_ID:'fixture',CASHFREE_SECRET_KEY:'fixture',
    ORRION_PAYMENT_TOKEN:'a'.repeat(64),CASHFREE_ENV:'production',VERCEL_ENV:'production'});
  const ops=[];
  const state={ops,link:null};
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    if(url.endsWith('/auth/v1/user'))return Response.json({id:buyer});
    if(url.endsWith('/orrion-payments')){
      const {op,args}=JSON.parse(opts.body);
      ops.push({op,args});
      if(op==='settle') return Response.json({status:'paid',order:{payment:'cashfree',total:638}});
      return Response.json({id,amount:638,created:new Date().toISOString()});
    }
    if(!url.startsWith('https://api.cashfree.com/pg/links'))throw Error('Unexpected URL');
    if(opts.method==='POST'){
      if(state.denied) return Response.json({code:'PaymentLink_link_creation_api_failed'},{status:400});
      state.key=opts.headers['x-idempotency-key'];
      state.link={...JSON.parse(opts.body),link_amount_paid:0,link_status:'ACTIVE',link_url:'https://payments.cashfree.com/links/fixture'};
    }
    return state.link?Response.json(state.link):new Response(null,{status:404});
  });
  return state;
}
const post=(changes={},headers={})=>checkout(new Request('https://weorrion.com/api/checkout/',{
  method:'POST',headers:{origin:'https://weorrion.com',authorization:'Bearer fixture','content-type':'application/json',...headers},
  body:JSON.stringify({...body,...changes})}));
const webhook=(secret='fixture')=>{
  const raw=JSON.stringify({data:{link_id:'orrion_'+id}});
  const time=String(Date.now());
  return notify(new Request('https://weorrion.com/api/cashfree-notify/',{method:'POST',body:raw,
    headers:{'x-webhook-timestamp':time,'x-webhook-signature':createHmac('sha256',secret).update(time+raw).digest('base64')}}));
};
test('live requires production, correct origin, authentication and valid address',async t=>{
  const state=fixture(t);
  assert.equal((await post({},{origin:'https://example.org'})).status,403);
  assert.equal((await post({},{authorization:''})).status,401);
  assert.equal((await post({address:{}})).status,422);
  process.env.VERCEL_ENV='preview';
  assert.equal((await post()).status,503);
  assert.equal(state.ops.length,0);
});
test('server binds the payment to the authenticated buyer before creating an INR link',async t=>{
  const state=fixture(t);
  assert.equal((await (await post({owner:id})).json()).status,'pending');
  assert.equal(state.ops[0].args.owner,buyer);
  assert.equal(state.key,id);
  assert.equal(state.link.link_amount,638);
  assert.equal(state.link.link_currency,'INR');
  assert.equal(state.link.link_partial_payments,false);
  assert.equal(state.link.link_meta.notify_url,'https://weorrion.com/api/cashfree-notify/');
  assert.equal(state.link.customer_details.customer_phone,body.address.phone);
  assert.ok(!JSON.stringify(state.link).includes(body.address.street));
});
test('forged events, partial payments, mismatched currency and link IDs cannot settle',async t=>{
  const state=fixture(t);
  assert.equal((await webhook('wrong')).status,403);
  assert.equal(state.ops.length,0);
  await post();
  const paid={...state.link,link_status:'PAID',link_amount_paid:638};
  for(const changes of [{link_amount_paid:1},{link_currency:'USD'},{link_id:'wrong'},{link_amount:1}]){
    state.link={...paid,...changes};
    assert.equal((await webhook()).status,503);
  }
  assert.ok(!state.ops.some(x=>x.op==='settle'));
  state.link=paid;
  assert.equal((await webhook()).status,200);
  assert.deepEqual(state.ops.at(-1),{op:'settle',args:{id,paid:638}});
});
test('account restriction stops new links and preserves verification of an existing payment',async t=>{
  const state=fixture(t);
  state.denied=true;
  assert.deepEqual(await (await post()).json(),{error:'disabled'});
  state.denied=false;
  await post();
  delete process.env.CASHFREE_LINKS_ENABLED;
  assert.deepEqual(await (await post()).json(),{error:'disabled'});
  assert.equal((await (await post({action:'status'})).json()).status,'pending');
});
