-- Only the payment service can create or settle a pending purchase.
create table orrion_private.cashfree_checkouts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  attempt uuid not null,
  created_at timestamptz not null default now(),
  payload jsonb not null,
  items jsonb not null,
  amount integer not null check (amount > 0),
  order_id uuid unique references public.orrion_orders(id),
  closed boolean not null default false,
  unique(owner_id,attempt)
);
alter table orrion_private.cashfree_checkouts enable row level security;
revoke all on orrion_private.cashfree_checkouts from public,anon,authenticated;
grant select,insert,update on orrion_private.cashfree_checkouts to service_role;
alter table public.orrion_orders drop constraint orrion_orders_payment_check,
  add constraint orrion_orders_payment_check check (payment in ('card','upi','wallet','cod','cashfree'));
-- orrion_submit_order accepts only the old payment types. It cannot claim a verified payment.
create function public.orrion_payment(op text, args jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  c orrion_private.cashfree_checkouts;
  o public.orrion_orders;
  payload jsonb := args->'payload';
  buyer uuid := (args->>'owner')::uuid;
  product orrion_private.catalogue;
  item jsonb;
  lines jsonb := '[]';
  subtotal integer := 0;
  qty integer;
  amount_due integer;
begin
  if op = 'prepare' then
    if buyer is null or jsonb_typeof(payload->'items') is distinct from 'array' or
      jsonb_array_length(payload->'items') not between 1 and 30 then raise exception 'bad cart'; end if;
    perform pg_advisory_xact_lock(hashtextextended(buyer::text,1));
    select * into c from orrion_private.cashfree_checkouts
      where owner_id=buyer and attempt=(args->>'attempt')::uuid;
    if found then
      if c.payload is distinct from payload then return '{"error":"changed"}'; end if;
    else
      if (select count(*) from orrion_private.cashfree_checkouts
          where owner_id=buyer and created_at>now()-interval '10 minutes') >= 5 then return '{"error":"limit"}'; end if;
      for item in select * from jsonb_array_elements(payload->'items') loop
        select * into product from orrion_private.catalogue where id=item->>'id';
        if not found or coalesce(item->>'quantity','') !~ '^[1-9][0-9]?$' then return '{"error":"cart"}'; end if;
        qty:=(item->>'quantity')::integer;
        subtotal:=subtotal+product.price*qty;
        lines:=lines||jsonb_build_array(jsonb_build_object('id',product.id,'name',product.name,
          'price',product.price,'image',product.image,'quantity',qty,'color',item->>'color'));
      end loop;
      amount_due:=subtotal - case when payload->>'promo' in ('ORRION10','ORION10') then round(subtotal*0.10)::integer else 0 end
        + case when payload->>'delivery'='express' then 99 when subtotal<=999 then 49 else 0 end;
      if amount_due is distinct from (payload->>'total')::integer or amount_due<=0 then return '{"error":"cart"}'; end if;
      insert into orrion_private.cashfree_checkouts(owner_id,attempt,payload,items,amount)
        values(buyer,(args->>'attempt')::uuid,payload,lines,amount_due) returning * into c;
    end if;
  elsif op='status' then
    select * into c from orrion_private.cashfree_checkouts
      where owner_id=buyer and attempt=(args->>'attempt')::uuid;
  elsif op in ('lookup','settle','close') then
    select * into c from orrion_private.cashfree_checkouts where id=(args->>'id')::uuid for update;
  else raise exception 'invalid operation';
  end if;
  if c.id is null then return '{"error":"missing"}'; end if;
  if op='settle' and c.order_id is null then
    if c.amount is distinct from (args->>'paid')::integer then raise exception 'payment mismatch'; end if;
    insert into public.orrion_orders(owner_id,request_id,address,payment,items,total)
      values(c.owner_id,gen_random_uuid(),(c.payload->'address')||jsonb_build_object(
        'delivery',c.payload->>'delivery','method',c.payload->>'method','link','orrion_'||c.id),
        'cashfree',c.items,c.amount) returning id into c.order_id;
    update orrion_private.cashfree_checkouts set order_id=c.order_id where id=c.id;
  elsif op='close' and c.order_id is null then
    update orrion_private.cashfree_checkouts set closed=true where id=c.id;
    c.closed:=true;
  end if;
  if c.order_id is not null then
    select * into strict o from public.orrion_orders where id=c.order_id;
    return jsonb_build_object('status','paid','order',jsonb_build_object('number',o.id,'payment',o.payment,
      'total',o.total,'items',o.items,'status',o.status,'createdAt',o.created_at));
  end if;
  if c.closed then return '{"status":"closed"}'; end if;
  return jsonb_build_object('id',c.id,'amount',c.amount,'created',c.created_at);
end $$;
revoke all on function public.orrion_payment(text,jsonb) from public,anon,authenticated;
grant execute on function public.orrion_payment(text,jsonb) to service_role;
