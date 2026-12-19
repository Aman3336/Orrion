begin;
create schema if not exists orrion_private;
revoke all on schema orrion_private from public, anon, authenticated;
create extension if not exists pgcrypto with schema extensions;
create table if not exists orrion_private.admin_grants (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pin_hash text not null,
  attempts integer not null default 0,
  attempt_window timestamptz not null default now()
);
create table if not exists orrion_private.admin_unlocks (
  session_id uuid primary key,
  user_id uuid not null references orrion_private.admin_grants(user_id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists orrion_private.catalogue (
  id text primary key, name text not null, price integer not null check (price>0), image text
);
create table if not exists public.orrion_content (
  page text primary key check (page ~ '^[a-z][a-z0-9-]{1,45}$'),
  content jsonb not null check (jsonb_typeof(content)='object' and octet_length(content::text)<32000),
  updated_at timestamptz not null default now()
);
alter table public.orrion_content enable row level security;
drop policy if exists orrion_content_read on public.orrion_content;
create policy orrion_content_read on public.orrion_content for select to anon, authenticated using (true);
revoke all on public.orrion_content from anon, authenticated;
grant select on public.orrion_content to anon, authenticated;
grant select,insert,update on public.orrion_content to service_role;

create table if not exists public.orrion_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  request_id uuid not null,
  created_at timestamptz not null default now(),
  status text not null default 'Order placed' check (status in ('Order placed','Order Shipped','Order Cancelled','Order on the way','Order Delivered')),
  payment text not null check (payment in ('card','upi','wallet','cod')),
  address jsonb not null,
  items jsonb not null,
  total integer not null check (total>=0),
  unique(owner_id,request_id)
);
alter table public.orrion_orders enable row level security;
drop policy if exists orrion_orders_owner_read on public.orrion_orders;
create policy orrion_orders_owner_read on public.orrion_orders for select to authenticated using (owner_id=(select auth.uid()));
revoke all on public.orrion_orders from anon, authenticated;
grant select on public.orrion_orders to authenticated;
grant select,update on public.orrion_orders to service_role;

-- Callable only by the server, which derives the actor and session from Supabase Auth.
create or replace function public.orrion_admin_gate(actor uuid, session_key uuid, candidate text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare grant_row orrion_private.admin_grants;
begin
  if actor is null or session_key is null then return false; end if;
  if candidate is null then
    return exists(select 1 from orrion_private.admin_unlocks where session_id=session_key and user_id=actor and expires_at>now());
  end if;
  select * into grant_row from orrion_private.admin_grants where user_id=actor for update;
  if not found or candidate !~ '^[0-9]{6}$' then return false; end if;
  if grant_row.attempt_window<now()-interval '15 minutes' then
    update orrion_private.admin_grants set attempts=0,attempt_window=now() where user_id=actor;
    grant_row.attempts:=0;
  end if;
  if grant_row.attempts>=5 then return false; end if;
  if extensions.crypt(candidate,grant_row.pin_hash)<>grant_row.pin_hash then
    update orrion_private.admin_grants set attempts=attempts+1 where user_id=actor;
    return false;
  end if;
  update orrion_private.admin_grants set attempts=0,attempt_window=now() where user_id=actor;
  insert into orrion_private.admin_unlocks(session_id,user_id,expires_at) values(session_key,actor,now()+interval '30 minutes')
    on conflict(session_id) do update set expires_at=excluded.expires_at;
  return true;
end $$;
revoke all on function public.orrion_admin_gate(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.orrion_admin_gate(uuid,uuid,text) to service_role;

create or replace function public.orrion_can_delete_account(target uuid)
returns boolean language sql security definer set search_path='' as $$
  select not exists(select 1 from orrion_private.admin_grants where user_id=target)
$$;
revoke all on function public.orrion_can_delete_account(uuid) from public, anon, authenticated;
grant execute on function public.orrion_can_delete_account(uuid) to service_role;

create or replace function public.orrion_submit_order(request_key uuid, order_items jsonb, delivery_address jsonb, payment_type text, delivery_type text, promo_code text)
returns public.orrion_orders language plpgsql security definer set search_path='' as $$
declare buyer uuid:=auth.uid(); item jsonb; product orrion_private.catalogue; qty integer; lines jsonb:='[]'; subtotal integer:=0;
  saved public.orrion_orders;
begin
  if buyer is null then raise exception 'Sign in required'; end if;
  if request_key is null or jsonb_typeof(order_items) is distinct from 'array' then raise exception 'Invalid order'; end if;
  if jsonb_array_length(order_items) not between 1 and 30 then raise exception 'Invalid order'; end if;
  if payment_type is null or payment_type not in ('card','upi','wallet','cod') or delivery_type is null or delivery_type not in ('standard','express') then raise exception 'Invalid checkout options'; end if;
  if coalesce(char_length(delivery_address->>'name'),0) not between 1 and 70 or coalesce(char_length(delivery_address->>'street'),0) not between 1 and 140
     or coalesce(char_length(delivery_address->>'city'),0) not between 1 and 100 or coalesce(delivery_address->>'pin','') !~ '^[1-9][0-9]{5}$' then raise exception 'Invalid delivery address'; end if;
  select * into saved from public.orrion_orders where owner_id=buyer and request_id=request_key;
  if found then return saved; end if;
  for item in select * from jsonb_array_elements(order_items) loop
    select * into product from orrion_private.catalogue where id=item->>'id';
    if not found or coalesce(item->>'quantity','') !~ '^[1-9][0-9]?$' then raise exception 'Invalid order item'; end if;
    qty:=(item->>'quantity')::integer;
    subtotal:=subtotal+product.price*qty;
    lines:=lines || jsonb_build_array(jsonb_build_object('id',product.id,'name',product.name,'image',product.image,'price',product.price,'quantity',qty));
  end loop;
  insert into public.orrion_orders (owner_id,request_id,address,payment,items,total)
  values(buyer,request_key,jsonb_build_object('name',delivery_address->>'name','street',delivery_address->>'street','city',delivery_address->>'city','pin',delivery_address->>'pin'),payment_type,lines,
    subtotal-(case when upper(coalesce(promo_code,'')) in ('ORION10','ORRION10') then round(subtotal*0.10)::integer else 0 end)
    + case when delivery_type='express' then 99 when subtotal<=999 then 49 else 0 end)
  on conflict(owner_id,request_id) do nothing returning * into saved;
  if saved.id is null then select * into saved from public.orrion_orders where owner_id=buyer and request_id=request_key; end if;
  return saved;
end $$;
revoke all on function public.orrion_submit_order(uuid,jsonb,jsonb,text,text,text) from public,anon;
grant execute on function public.orrion_submit_order(uuid,jsonb,jsonb,text,text,text) to authenticated;
commit;
