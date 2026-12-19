import { loadInventoryRows, mergeInventory } from './inventory-data.js';

export async function loadCatalogue({url='/data/products.json',requireLive=false} = {}) {
  const [base, rows] = await Promise.all([
    fetch(url,{cache:requireLive?'no-cache':'default'}).then(response => {
      if (!response.ok) throw Error('Could not load the product catalogue.');
      return response.json();
    }),
    loadInventoryRows().catch(error => {
      if (requireLive) throw error;
      return [];
    }),
  ]);
  return {products:mergeInventory(base,rows),changed:rows.length>0};
}
