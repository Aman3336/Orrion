import assert from 'node:assert/strict';
import test from 'node:test';
import {orderEmail,productImage,sendOrderEmail} from './template.mjs';
import {orderEmailWorker} from './worker.mjs';

const job = {
  id:21, order_id:'test-order', event:'confirmed', total:2999,
  payment:'cod', recipient:'customer@example.test', attempts:1,
  items:[
    {name:'Lamp <Warm>',image:'/assets/moon.webp',price:850,quantity:2},
    {name:'Mini Projector',image:'catalogue/projector',price:1299,quantity:1},
  ],
};

for (const [event,label] of [['confirmed','confirmed'],['shipped','has shipped'],['delivered','was delivered']]) {
  test(event+' renders snapshots, artwork and signature', () => {
    const message = orderEmail({...job,event});
    assert(message.subject.includes(label));
    assert(message.html.includes('Lamp &lt;Warm&gt;'));
    assert(!message.html.includes('Lamp <Warm>'));
    assert(message.html.includes('/assets/moon.webp'));
    assert(message.html.includes('/assets/catalogue/projector.webp'));
    assert(message.html.includes('Qty 2 · ₹850 each'));
    assert(message.text.includes('Qty 2 × ₹850 = ₹1,700'));
    assert(message.html.includes('Order total ₹2,999'));
    assert(message.html.includes('orrion-email-banner.jpg'));
    assert(message.html.includes('Raaz Srivastava'));
    assert(message.html.includes('CEO, ORRION'));
  });
}

test('image paths accept HTTPS and exclude insecure or tokenized URLs', () => {
  assert.equal(productImage('http://example.test/lamp.jpg'),null);
  assert.equal(productImage('https://example.test/lamp.jpg?token=secret'),null);
  assert.equal(productImage('/assets/../secret.png'),null);
  assert.equal(productImage('https://example.test/lamp.jpg'),'https://example.test/lamp.jpg');
});

test('sender records provider acceptance and uses a stable deduplication key', async () => {
  const keys=[];
  for (const attempt of [1,2]) {
    const result = await sendOrderEmail({...job,attempts:attempt},{
      apiKey:'test-key',from:'ORRION <test@example.test>',
      request:async (url,options) => {
        assert.equal(url,'https://api.resend.com/emails');
        assert.deepEqual(JSON.parse(options.body).to,['customer@example.test']);
        keys.push(options.headers['Idempotency-Key']);
        return Response.json({id:'accepted-test-id'});
      },
    });
    assert.deepEqual(result,{ok:true,id:'accepted-test-id'});
  }
  assert.equal(keys[0],keys[1]);
});

const cfg = {
  supabaseUrl:'https://project.example.test',serviceKey:'service-test-key',
  dispatchSecret:'test-only-not-a-real-dispatch-secret',apiKey:'provider-test-key',from:'test@example.test',
};
const dispatch = (secret=cfg.dispatchSecret) => new Request('https://project.example.test/dispatch',{
  method:'POST', headers:{'x-orrion-dispatch-secret':secret},
});
test('unauthorized dispatch and missing sender cannot claim orders', async () => {
  const fail = async () => assert.fail('Unexpected network request');
  assert.equal((await orderEmailWorker(cfg,fail)(dispatch('wrong'))).status,401);
  assert.equal((await orderEmailWorker({...cfg,apiKey:undefined},fail)(dispatch())).status,503);
});

for (const [status,retry] of [[429,true],[500,true],[422,false],[200,false]]) {
  test('worker records provider status '+status, async () => {
    let finish;
    const worker = orderEmailWorker(cfg,async (url,options) => {
      if (url.endsWith('orrion_claim_order_emails')) return Response.json([job]);
      if (url.endsWith('orrion_finish_order_email')) {
        finish=JSON.parse(options.body);
        return new Response(null,{status:204});
      }
      if (url === 'https://api.resend.com/emails') return Response.json({id:'mail-id'},{status});
      assert.fail('Unexpected route');
    });
    const res = await worker(dispatch());
    assert.deepEqual(await res.json(),{claimed:1,accepted:status===200?1:0});
    assert.equal(finish.claimed_attempt,1);
    assert.equal(finish.should_retry,retry);
    assert.equal(finish.message_id,status===200?'mail-id':null);
  });
}

test('missing verified recipient is recorded without contacting the provider', async () => {
  let finish;
  const worker=orderEmailWorker(cfg,async (url,options) => {
    if (url.endsWith('orrion_claim_order_emails')) return Response.json([{...job,recipient:null}]);
    assert(url.endsWith('orrion_finish_order_email'));
    finish=JSON.parse(options.body);
    return new Response(null,{status:204});
  });
  assert.equal((await worker(dispatch())).status,200);
  assert.equal(finish.error_code,'verified_recipient_unavailable');
  assert.equal(finish.should_retry,false);
});
