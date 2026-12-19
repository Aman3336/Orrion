begin;
create table if not exists public.orrion_inventory (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{1,39}$'),
  product jsonb check (product is null or (jsonb_typeof(product)='object' and octet_length(product::text)<56000)),
  revision uuid not null default gen_random_uuid()
);
alter table public.orrion_inventory enable row level security;
drop policy if exists orrion_inventory_read on public.orrion_inventory;
create policy orrion_inventory_read on public.orrion_inventory for select to anon, authenticated using (true);
revoke all on public.orrion_inventory from public, anon, authenticated;
grant select on public.orrion_inventory to anon, authenticated;
grant select, insert, update on public.orrion_inventory to service_role;
grant select, insert, update, delete on orrion_private.catalogue to service_role;

create or replace function public.orrion_save_inventory(sku text, record jsonb, checkout_image text, expected uuid, create_only boolean)
returns uuid language plpgsql security invoker set search_path='' as $$
declare current_revision uuid; saved uuid;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(lower(sku),0));
  select revision into current_revision from public.orrion_inventory where id=lower(sku);
  if current_revision is distinct from expected or (create_only and
    (current_revision is not null or exists(select 1 from orrion_private.catalogue where lower(id)=lower(sku)))) then
    return null;
  end if;
  if record is null then
    delete from orrion_private.catalogue where lower(id)=lower(sku);
  else
    insert into orrion_private.catalogue(id,name,price,image)
    values(sku,record->>'name',(record->>'price')::integer,checkout_image)
    on conflict(id) do update set name=excluded.name,price=excluded.price,image=excluded.image;
  end if;
  insert into public.orrion_inventory(id,product) values(lower(sku),record)
  on conflict(id) do update set product=excluded.product,revision=excluded.revision
  returning revision into saved;
  return saved;
end $$;
revoke all on function public.orrion_save_inventory(text,jsonb,text,uuid,boolean) from public, anon, authenticated;
grant execute on function public.orrion_save_inventory(text,jsonb,text,uuid,boolean) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('orrion-inventory-media','orrion-inventory-media',true,1800000,array['image/webp'])
on conflict (id) do nothing;
commit;
