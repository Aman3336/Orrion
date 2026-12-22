import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/cashfree.js';

const fixture = {
  action:'create',attempt:'11111111-1111-4111-8111-111111111111',
  items:[{id:'moon',quantity:1,color:'Warm Amber'}],
  method:'upi',delivery:'standard',promo:'',total:648
};
const url = 'https://payments-test.cashfree.com/links/example';
const configure = () => Object.assign(process.env, {
  VERCEL_ENV:'preview',CASHFREE_ENV:'sandbox',
  CASHFREE_APP_ID:'TEST123',CASHFREE_SECRET_KEY:'cfsk_ma_test_fixture'
});
async function request(body={}, opts={}) {
  const res = {
    setHeader(name,value) { assert.equal(name,'Cache-Control'); assert.match(value,/no-store/); },
    status(code) { this.code=code; return this; },
    json(data) { this.data=data; }
  };
  await handler({method:'POST',headers:{'content-type':'application/json'},body:{...fixture,...body},...opts},res);
  return res;
}
function mockProvider(t, callback) {
  configure();
  return t.mock.method(globalThis,'fetch', async (path,options) => {
    const payload = options.body && JSON.parse(options.body);
    const link = {
      link_id:payload?.link_id ?? path.split('/').pop(),link_amount:payload?.link_amount ?? 648,
      link_currency:'INR',link_url:url,link_status:'ACTIVE',link_amount_paid:0
    };
    return callback ? callback(link,payload) : Response.json(link);
  });
}
test('sandbox is isolated from live credentials, cross-site requests, and production',async t=>{
  const fetch = mockProvider(t);
  for (const [key,value,error] of [
    ['VERCEL_ENV','production','disabled'],['CASHFREE_ENV','production','disabled'],
    ['CASHFREE_APP_ID','','missing_keys'],['CASHFREE_SECRET_KEY','','missing_keys'],
    ['CASHFREE_SECRET_KEY','cfsk_ma_prod_dummy','test_keys_required']
  ]) {
    configure();
    process.env[key]=value;
    assert.equal((await request()).data.error,error);
  }
  configure();
  assert.equal((await request({},{method:'GET'})).code,405);
  assert.equal((await request({},{headers:{'sec-fetch-site':'cross-site','content-type':'application/json'}})).code,403);
  assert.equal(fetch.mock.callCount(),0);
});
test('rejects invalid carts and tampered prices before contacting Cashfree',async t=>{
  const fetch = mockProvider(t);
  for (const bad of [{items:[]},{total:1},{method:'cod'},{attempt:'wrong'},{delivery:'free'},{promo:'fake'},
      ...[{id:'invalid'},{quantity:0},{quantity:1.5},{quantity:100},{color:'fake'}]
        .map(item=>({items:[{...fixture.items[0],...item}]}))]) {
    assert.equal((await request(bad)).code,422);
  }
  assert.equal(fetch.mock.callCount(),0);
});
test('creates an INR link with server pricing and no shopper contact details',async t=>{
  const fetch = mockProvider(t);
  const body = {delivery:'express',promo:'ORRION10',total:638,phone:'private'};
  assert.deepEqual((await request(body)).data,{status:'pending',url});
  const [path,options] = fetch.mock.calls[0].arguments;
  assert.equal(path,'https://sandbox.cashfree.com/pg/links');
  assert.equal(options.headers['x-idempotency-key'],fixture.attempt);
  const payload=JSON.parse(options.body);
  assert.equal(payload.link_amount,638);
  assert.equal(payload.link_currency,'INR');
  assert.equal(payload.link_partial_payments,false);
  assert.equal(payload.link_meta.payment_methods,'upi');
  assert.ok(Object.values(payload.link_notify).every(v=>v===false));
  assert.ok(!options.body.includes('private'));
});
test('repeated creation looks up the same link and confirms only a complete payment',async t=>{
  const fetch = mockProvider(t,(link,body)=>body ? new Response(null,{status:409}) :
    Response.json({...link,link_status:'PAID',link_amount_paid:648}));
  const {data} = await request();
  const [post,get] = fetch.mock.calls.map(call=>call.arguments);
  assert.equal(get[0],post[0]+'/'+JSON.parse(post[1].body).link_id);
  assert.equal(data.status,'paid');
  assert.equal(data.order.sandbox,true);
  assert.equal(data.order.total,648);
  assert.equal(data.order.number,(await request({action:'status'})).data.order.number);
});
test('refuses wrong links, underpayments, unknown states and untrusted URLs',async t=>{
  let response;
  mockProvider(t,link=>Response.json({...link,...response}));
  for(response of [{link_id:'other'},{link_amount:1},{link_currency:'USD'},
      {link_status:'PAID',link_amount_paid:647},{link_amount_paid:30},{link_status:'UNKNOWN'},
      {link_url:'https://payments-test.cashfree.com.invalid/'},{link_url:'http://payments-test.cashfree.com/'}]){
    assert.equal((await request({action:'status'})).code,502);
  }
  for (const link_status of ['CANCELLED','EXPIRED']) {
    response={link_status};
    assert.deepEqual((await request({action:'status'})).data,{status:'closed'});
  }
});
test('does not return raw provider errors to the browser',async t=>{
  mockProvider(t,()=>new Response('sensitive details',{status:401}));
  assert.deepEqual((await request()).data,{error:'credentials'});
});
