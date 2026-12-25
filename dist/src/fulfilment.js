// Keep dispatch manual. Only a single, confirmed COD consignment can use this brief.
export function dispatchIssue(order) {
  if (order.status !== 'Order placed') return 'No dispatch pending';
  if (order.payment !== 'cod') return 'Review payment separately';
  const a=order.address;
  if (!/^[6-9]\d{9}$/.test(a?.phone) || !/^[1-9]\d{5}$/.test(a?.pin) ||
      ![a.name,a.street,a.city].every(v=>typeof v==='string' && v.trim()) ||
      !['standard','express'].includes(a.delivery)) return 'Verify delivery details';
  if (!order.items?.length || order.items.some(i=>!i.id || !i.name || !Number.isSafeInteger(i.quantity) || i.quantity<1 || !Object.hasOwn(i,'variant'))) return 'Verify products and variants';
  if (!Number.isSafeInteger(order.total) || order.total<=0) return 'Verify amount';
  return '';
}

const line=value=>String(value).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
export function dispatchBrief(order) {
  if (dispatchIssue(order)) return '';
  const a=order.address;
  return [
    'ORRION · Order #ORR'+line(order.id),
    ...order.items.map(i=>[line(i.id),line(i.name),line(i.variant || 'Standard'),'Qty '+i.quantity].join(' | ')),
    'Deliver to '+line(a.name),
    [a.street,a.city,a.pin,'India'].map(line).join(', '),
    'Mobile +91 '+a.phone,
    'Delivery '+a.delivery,
    'Collect COD once for the whole order · INR '+order.total,
    'Please confirm acceptance and share the courier and tracking number.'
  ].join('\n');
}
