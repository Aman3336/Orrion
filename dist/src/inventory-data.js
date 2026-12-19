const skuPattern = /^[a-z][a-z0-9-]{1,39}$/i;
export const validSku = value => typeof value === 'string' && skuPattern.test(value);
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);

export function inventoryMedia(value) {
  if (typeof value !== 'string' || !value || value.length > 1200 || /[\s<>"'`\\]/.test(value)) return '';
  if (/^\/assets\/[a-z0-9_/.-]+$/i.test(value) && !value.split('/').includes('..')) return value;
  try {
    const link = new URL(value);
    return link.protocol === 'https:' && !link.username && !link.password ? link.href : '';
  } catch {
    return '';
  }
}

export const assetPath = asset => !asset ? '' : inventoryMedia(asset) || `/assets/${asset}.webp`;
export const listingPhoto = product => product.cover || product.media?.[0] || (product.gallery?.length ? product.gallery[0]+'-cover' : product.image);
export const countRatings = counts => {
  const total = counts.reduce((sum,count) => sum + count,0);
  const average = total ? (counts.reduce((sum,count,index) => sum + count * (5-index),0)/total).toFixed(1) : '';
  return {total,average};
};
export function mergeInventory(base, rows) {
  const products = new Map(base.map(product => [product.id.toLowerCase(),product]));
  for (const row of rows) {
    if (!row.product) products.delete(row.id);
    else products.set(row.id,{...row.product,inventoryRevision:row.revision});
  }
  return [...products.values()];
}

export async function loadInventoryRows() {
  const signal = AbortSignal.timeout(4500);
  const configResponse = await fetch('/data/account-config.json',{signal});
  if (!configResponse.ok) throw Error('Inventory connection unavailable.');
  const config = await configResponse.json();
  const endpoint = new URL('/rest/v1/orrion_inventory',config.url);
  endpoint.searchParams.set('select','id,product,revision');
  endpoint.searchParams.set('order','id.asc');
  const rows = [];
  for (let offset=0;;offset+=200) {
    endpoint.searchParams.set('offset',offset);
    endpoint.searchParams.set('limit',200);
    const response = await fetch(endpoint,{headers:{apikey:config.publishableKey},cache:'no-store',signal});
    if (!response.ok) throw Error('Inventory could not be loaded.');
    const batch = await response.json();
    rows.push(...batch);
    if (batch.length<200) return rows;
  }
}
