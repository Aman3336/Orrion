import test from 'node:test';
import assert from 'node:assert/strict';
import { dispatchBrief } from '../dist/src/fulfilment.js';
import { POST } from '../api/orrion-admin.js';
const order={id:'test',payment:'cod',status:'Order placed',total:648,
  items:[{id:'moon',name:'Moon Lamp',variant:'Soft White',quantity:1}],
  address:{name:'Test',street:'Example\nStreet',city:'Delhi',pin:'110001',phone:'9000000000',delivery:'standard'},
  email:'private@example.org',owner_id:'private-id'};
test('one COD collection with the chosen variant and no account details',()=>{
  const brief=dispatchBrief(order);
  assert.match(brief,/Soft White/);
  assert.match(brief,/INR 648/);
  assert.match(brief,/Example Street/);
  assert.doesNotMatch(brief,/private/);
});
test('withhold incomplete, closed or non-COD dispatches',()=>{
  for(const patch of [{status:'Order Shipped'},{status:'Order Cancelled'},{payment:'card'},{address:{}},{total:0},{items:[{id:'a',name:'Test',quantity:1}]}])
    assert.equal(dispatchBrief({...order,...patch}),'');
});
test('admin requires user authentication and never forwards bridge credentials',async t=>{
  const req=extra=>new Request('https://example.org/api/orrion-admin/',{method:'POST',headers:{'Content-Type':'application/json',...extra},body:'{"action":"session"}'});
  assert.equal((await POST(req({}))).status,401);
  const mock=t.mock.method(globalThis,'fetch',async()=>Response.json({error:'locked'},{status:401}));
  const result=await POST(req({authorization:'Bearer example','X-Orrion-Bridge':'ignore'}));
  assert.equal(result.status,401);
  const headers=new Headers(mock.mock.calls[0].arguments[1].headers);
  assert.equal(headers.has('x-orrion-bridge'),false);
  assert.equal(headers.get('Authorization'),'Bearer example');
});
