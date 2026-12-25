-- Apply after orrion-admin.sql. Preserve order details for manual dispatch.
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
  if payment_type='cod' and coalesce(delivery_address->>'phone','') !~ '^[6-9][0-9]{9}$' then
    raise exception 'Invalid delivery mobile';
  end if;
  for item in select * from jsonb_array_elements(order_items) loop
    select * into product from orrion_private.catalogue where id=item->>'id';
    if not found or coalesce(item->>'quantity','') !~ '^[1-9][0-9]?$' then raise exception 'Invalid order item'; end if;
    if item ? 'variant' and (jsonb_typeof(item->'variant') not in ('string','null') or
        length(item->>'variant')>100 or item->>'variant' ~ '[[:cntrl:]]') then
      raise exception 'Invalid variant';
    end if;
    qty:=(item->>'quantity')::integer;
    subtotal:=subtotal+product.price*qty;
    lines:=lines || jsonb_build_array(jsonb_build_object('id',product.id,'name',product.name,'image',product.image,'price',product.price,'quantity',qty)
      || case when item ? 'variant' then jsonb_build_object('variant',item->'variant') else '{}'::jsonb end);
  end loop;
  insert into public.orrion_orders (owner_id,request_id,address,payment,items,total)
  values(buyer,request_key,jsonb_build_object('name',delivery_address->>'name','street',delivery_address->>'street','city',delivery_address->>'city','pin',delivery_address->>'pin',
    'phone',delivery_address->>'phone','delivery',delivery_type),payment_type,lines,
    subtotal-(case when upper(coalesce(promo_code,'')) in ('ORION10','ORRION10') then round(subtotal*0.10)::integer else 0 end)
    + case when delivery_type='express' then 99 when subtotal<=999 then 49 else 0 end)
  on conflict(owner_id,request_id) do nothing returning * into saved;
  if saved.id is null then select * into saved from public.orrion_orders where owner_id=buyer and request_id=request_key; end if;
  return saved;
end $$;
revoke all on function public.orrion_submit_order(uuid,jsonb,jsonb,text,text,text) from public,anon;
grant execute on function public.orrion_submit_order(uuid,jsonb,jsonb,text,text,text) to authenticated;
