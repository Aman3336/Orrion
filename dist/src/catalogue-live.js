import { loadInventoryRows, mergeInventory } from './inventory-data.js';

export async function loadCatalogue({url='/data/products.json',requireLive=false,deferInventory=false} = {}) {
  const catalogue = fetch(url,{cache:requireLive?'no-cache':'default'}).then(response => {
    if (!response.ok) throw Error('Could not load the product catalogue.');
    return response.json();
  });
  const inventory = loadInventoryRows().catch(error => {
    if (requireLive) throw error;
    return [];
  });
  // Never defer admin, detail or checkout requests. Browsing can hydrate
  // from the snapshot while the inventory service is still responding.
  if (deferInventory && !requireLive) {
    const base = await catalogue;
    return {products:base, changed:false, refresh:inventory.then(rows =>
      rows.length ? mergeInventory(base,rows) : null)};
  }
  const [base,rows] = await Promise.all([catalogue,inventory]);
  return {products:mergeInventory(base,rows),changed:rows.length>0};
}
