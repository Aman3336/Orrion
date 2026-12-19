begin;
create table if not exists orrion_private.admin_site_binding (
  singleton boolean primary key check (singleton),
  user_id uuid not null references orrion_private.admin_grants(user_id) on delete cascade,
  bridge_hash text not null check (bridge_hash ~ '^[0-9a-f]{64}$')
);

create or replace function public.orrion_admin_bridge_owner(key_hash text)
returns uuid language sql stable security invoker set search_path='' as $$
  select user_id from orrion_private.admin_site_binding
  where singleton and bridge_hash = key_hash;
$$;

create or replace function public.orrion_admin_lock(actor uuid, session_key uuid)
returns void language sql security invoker set search_path='' as $$
  delete from orrion_private.admin_unlocks where user_id=actor and session_id=session_key;
$$;

grant usage on schema orrion_private to service_role;
grant select on orrion_private.admin_site_binding to service_role;
grant select, delete on orrion_private.admin_unlocks to service_role;
revoke all on function public.orrion_admin_bridge_owner(text) from public, anon, authenticated;
revoke all on function public.orrion_admin_lock(uuid,uuid) from public, anon, authenticated;
grant execute on function public.orrion_admin_bridge_owner(text) to service_role;
grant execute on function public.orrion_admin_lock(uuid,uuid) to service_role;
commit;
