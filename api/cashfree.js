import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { checkoutPricing, isPromoCode } from '../dist/src/pricing.js';

// Price only the catalog in this immutable preview. Reject any changed live prices.
const catalog = new Map(JSON.parse(readFileSync(
  new URL('../dist/data/products.json', import.meta.url), 'utf8'
)).map(p => [p.id, p]));
const modes = new Map([['card','cc,dc'], ['upi','upi'], ['wallet','app']]);
const endpoint = 'https://sandbox.cashfree.com/pg/links';
const idPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function quote(body) {
  const { attempt, items, promo, delivery, method, total } = body;
  if (typeof attempt !== 'string' || !idPattern.test(attempt) ||
      !modes.has(method) || !['standard','express'].includes(delivery) ||
      (promo !== '' && !isPromoCode(promo)) ||
      !Array.isArray(items) || !items.length || items.length > 30) return;
  const lines = [];
  for (const item of items) {
    const p = catalog.get(item?.id);
    if (!p || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) return;
    const color = item.color ?? null;
    if (p.colors?.length ? !p.colors.includes(color) : color !== null) return;
    lines.push({ id:p.id, name:p.name, color, quantity:item.quantity, price:p.price });
  }
  const amount = checkoutPricing(lines, id => catalog.get(id), promo, delivery).total;
  if (total !== amount || !Number.isSafeInteger(amount) || amount <= 0) return;
  // Reconstruct the link from the original request, never from a caller-supplied payment ID.
  const digest = createHash('sha256').update(JSON.stringify([attempt,lines,promo,delivery,method,amount])).digest('hex');
  return { id:'orrion_test_' + digest.slice(0,32), lines, amount };
}

export default async function cashfree(req, res) {
  res.setHeader('Cache-Control','private, no-store');
  const fail = (status, error) => res.status(status).json({error});
  const { VERCEL_ENV, CASHFREE_ENV, CASHFREE_APP_ID:appId, CASHFREE_SECRET_KEY:secret } = process.env;
  if (VERCEL_ENV !== 'preview' || CASHFREE_ENV !== 'sandbox') return fail(404,'disabled');
  if (req.method !== 'POST') return fail(405,'method');
  if (req.headers['sec-fetch-site'] === 'cross-site' ||
      !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return fail(403,'request');
  if (!appId || !secret) return fail(503,'missing_keys');
  if (!/^(?:TEST|cfsk_ma_test_)/i.test(secret) || /prod/i.test(appId.slice(0,5))) return fail(503,'test_keys_required');
  const body = req.body;
  if (!body || !['create','status'].includes(body.action) || JSON.stringify(body).length > 12000)
    return fail(400,'request');
  const order = quote(body);
  if (!order) return fail(422,'cart');
  const { id, amount, lines } = order;
  const headers = {
    'x-client-id':appId, 'x-client-secret':secret, 'x-api-version':'2025-01-01',
    'content-type':'application/json'
  };
  const fetchLink = () => fetch(endpoint + '/' + id, { headers, signal:AbortSignal.timeout(8000), redirect:'error' });
  try {
    let response;
    if (body.action === 'create') {
      response = await fetch(endpoint, {
        method:'POST', headers:{...headers,'x-idempotency-key':body.attempt},
        signal:AbortSignal.timeout(8000), redirect:'error',
        body:JSON.stringify({
          link_id:id, link_amount:amount, link_currency:'INR', link_partial_payments:false,
          link_purpose:'Orrion test order ' + id.slice(-10),
          // This preview uses synthetic customer data and never messages a real shopper.
          customer_details:{customer_phone:'9999999999',customer_name:'Orrion Test'},
          link_notify:{send_sms:false,send_email:false,send_whatsapp:false},
          link_auto_reminders:false, link_meta:{ payment_methods:modes.get(body.method) }
        })
      });
      if (response.status === 409 || response.status === 422) response = await fetchLink();
    } else response = await fetchLink();
    if ([401,403].includes(response.status)) return fail(502,'credentials');
    if (!response.ok) return fail(502,'unavailable');
    const link = await response.json();
    if (link.link_id !== id || link.link_currency !== 'INR' || Number(link.link_amount) !== amount)
      return fail(502,'mismatch');
    if (link.link_status === 'PAID') {
      if (Number(link.link_amount_paid) !== amount) return fail(502,'mismatch');
      return res.status(200).json({status:'paid', order:{
        number:'T'+id.slice(-10).toUpperCase(), sandbox:true, payment:body.method,
        total:amount, items:lines, createdAt:link.link_created_at || new Date().toISOString()
      }});
    }
    if (['CANCELLED','EXPIRED'].includes(link.link_status))
      return res.status(200).json({status:'closed'});
    if (link.link_status !== 'ACTIVE' || Number(link.link_amount_paid) > 0) return fail(502,'unverified');
    const url = new URL(link.link_url);
    if (url.origin !== 'https://payments-test.cashfree.com' || url.username || url.password)
      return fail(502,'unverified');
    return res.status(200).json({status:'pending', url:url.href});
  } catch {
    return fail(502,'unavailable');
  }
}
