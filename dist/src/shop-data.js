let cached;
export function getShopClient() {
  return cached ??= (async()=>{
    try {
      const response=await fetch('/data/account-config.json',{cache:'no-store'});
      if(!response.ok) return null;
      const config=await response.json();
      if(!config.publishableKey?.startsWith('sb_publishable_')||new URL(config.url).protocol!=='https:')return null;
      const {createClient}=await import('../vendor/supabase-auth.js');
      return createClient(config.url,config.publishableKey,{auth:{flowType:'pkce',storageKey:'orrion-auth'}});
    } catch {return null;}
  })();
}
export function customerOrder(row) {
  return {number:row.id,payment:row.payment,total:row.total,items:row.items,status:row.status,createdAt:row.created_at};
}
export async function listCustomerOrders(client) {
  client ??= await getShopClient();
  if(!client || !(await client.auth.getSession()).data.session) return [];
  const result=await client.from('orrion_orders').select('id,payment,total,items,status,created_at').order('created_at',{ascending:false});
  return result.error ? [] : result.data.map(customerOrder);
}
export async function submitCustomerOrder(payload) {
  const client=await getShopClient();
  if(!client || !(await client.auth.getSession()).data.session) return null;
  const result=await client.rpc('orrion_submit_order',payload);
  if(result.error) throw new Error('The order couldn’t be saved. Please try again.');
  return customerOrder(result.data);
}

let orderSubscription;
let listeningUser;

export async function listenForCustomerOrders(onChange) {
  const client=await getShopClient();
  if (!client) return;
  const {data:{session}}=await client.auth.getSession();
  const owner=session?.user?.id;
  if (owner===listeningUser) return;
  if (orderSubscription) await client.removeChannel(orderSubscription);
  listeningUser=owner;
  orderSubscription=owner ? client.channel('orrion-orders-'+owner)
    .on('postgres_changes',{
      event:'UPDATE',schema:'public',table:'orrion_orders',filter:'owner_id=eq.'+owner,
    },onChange)
    .subscribe() : undefined;
}
