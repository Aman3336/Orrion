const store = 'https://orrion-viral-finds.timelesshawk2.chatgpt.site';
const copy = {
  confirmed: ['Your ORRION order is confirmed', 'Thanks for shopping with ORRION. We’ve received your order. Here’s what you picked.'],
  shipped: ['Your ORRION order has shipped', 'Your order is on its way. Here’s a look at what’s in your delivery.'],
  delivered: ['Your ORRION order was delivered', 'Your order has arrived. We hope you enjoy your finds.'],
};
const inr = new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:0});
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);

export function productImage(value) {
  if (typeof value !== 'string' || !value) return null;
  if (/^\/?(?:assets\/)?[a-z0-9_/-]+\.(?:png|jpe?g|webp)$/i.test(value)) {
    const path = value.replace(/^\/?(?:assets\/)?/, '');
    return store + '/assets/' + path;
  }
  if (/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i.test(value)) return store + '/assets/' + value + '.webp';
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash) return url.href;
  } catch { /* A missing or invalid image is replaced by text. */ }
  return null;
}

const payments = {
  cashfree:'Paid via Cashfree',
  cod:'Cash on delivery',
  card:'Card · demo payment',
  upi:'UPI · demo payment',
  wallet:'Wallet · demo payment',
};

export function orderEmail(job) {
  if (!Object.hasOwn(copy, job.event)) throw new Error('Unsupported event');
  const [subject, description] = copy[job.event];
  const id = '#ORR' + job.order_id;
  const items = job.items;
  const rows = items.map(item => {
    const src = productImage(item.image);
    const name = escape(item.name);
    return `<tr>
      <td width="58" valign="middle" style="padding:9px 10px 9px 0;border-bottom:1px solid #eee2de">${src ? `<img src="${escape(src)}" width="48" alt="" style="display:block;width:48px;height:auto;border-radius:7px">` : ''}</td>
      <td valign="middle" style="padding:9px 6px 9px 0;border-bottom:1px solid #eee2de;font-size:14px;line-height:20px"><strong>${name}</strong><br><span style="color:#654c59">Qty ${escape(item.quantity)} · ${inr.format(item.price)} each</span></td>
      <td align="right" valign="middle" style="padding:9px 0;border-bottom:1px solid #eee2de;font-size:14px;white-space:nowrap">${inr.format(item.price * item.quantity)}</td>
    </tr>`;
  }).join('');
  const method = payments[job.payment] ?? 'Not recorded';
  const text = [subject,description,'Order ID: '+id,...items.map(item =>
    `${item.name} — Qty ${item.quantity} × ${inr.format(item.price)} = ${inr.format(item.price * item.quantity)}`),
    'Order total: '+inr.format(job.total),'Payment method: '+method,'','Raaz Srivastava','CEO, ORRION',store].join('\n');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
  <body style="margin:0;background-color:#f7f1eb;color:#34212c;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="padding:22px 10px">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:550px;background-color:#fff;border:1px solid #eadfd8;border-radius:16px">
      <tr><td align="center" style="padding:20px;background-color:#fff9f3;border-radius:16px 16px 0 0">
        <img src="${store}/assets/bird.png" alt="ORRION bird logo" width="42" style="display:block;margin:0 auto 7px;height:auto">
        <strong style="font-size:20px;letter-spacing:4px;color:#48243f">ORRION</strong>
      </td></tr>
      <tr><td><img src="${store}/assets/orrion-email-banner.jpg" width="550" height="354" alt="ORRION gift box in a softly lit woodland setting" style="display:block;width:100%;height:auto"></td></tr>
      <tr><td style="padding:24px 20px">
        <h1 style="margin:0 0 12px;font-family:Georgia,serif;font-size:26px;line-height:32px;color:#48243f">${subject}</h1>
        <p style="margin:0 0 14px;font-size:15px;line-height:23px">${description}</p>
        <p style="margin:0 0 8px;font-size:13px;line-height:19px;overflow-wrap:anywhere"><strong>Order ID</strong> ${escape(id)}</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${rows}</table>
        <p style="margin:15px 0 5px;font-size:16px"><strong>Order total ${inr.format(job.total)}</strong></p>
        <p style="margin:0;font-size:13px;color:#654c59">Payment method: ${escape(method)}</p>
        <p style="margin:20px 0 0"><a href="${store}/account/" style="display:inline-block;background-color:#48243f;color:#fff;text-decoration:none;padding:11px 18px;border-radius:8px;font-weight:bold">View your account</a></p>
        <p style="margin:23px 0 3px;font-size:13px;color:#654c59">Warm regards,</p>
        <p style="margin:0;font-family:'Segoe Script','Brush Script MT',Georgia,cursive;font-style:italic;font-size:25px;color:#48243f">Raaz Srivastava</p>
        <p style="margin:3px 0 0;font-size:13px;color:#654c59">CEO, ORRION</p>
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
  return {subject,html,text};
}

export async function sendOrderEmail(job, {apiKey, from, request = fetch}) {
  const message = orderEmail(job);
  const response = await request('https://api.resend.com/emails', {
    method:'POST',
    headers:{
      Authorization:'Bearer ' + apiKey,
      'Content-Type':'application/json',
      'Idempotency-Key':'orrion/order/' + job.order_id + '/' + job.event,
    },
    body:JSON.stringify({from,to:[job.recipient],...message}),
    signal:AbortSignal.timeout(9000),
  });
  if (!response.ok) {
    return {ok:false,retryable:response.status === 429 || response.status >= 500,code:'provider_http_' + response.status};
  }
  const result = await response.json();
  return typeof result.id === 'string'
    ? {ok:true,id:result.id}
    : {ok:false,retryable:true,code:'provider_missing_message_id'};
}
