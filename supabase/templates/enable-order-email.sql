-- Install after the sender and the matching dispatch secret are configured.
-- Run as postgres. For safety, confirm the named Vault entry exists without
-- printing its value, and set up the schedule in the same transaction.
begin;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name='orrion_email_dispatch_secret' and length(decrypted_secret)>=32)
  then raise exception 'Configure the order email dispatch secret in Vault first'; end if;
  if not exists (select 1 from vault.decrypted_secrets where name='orrion_email_gateway_jwt' and decrypted_secret like 'eyJ%.%.%')
  then raise exception 'Configure the legacy anon JWT in Vault first'; end if;
end;
$$;

select cron.schedule('orrion-order-email', '* * * * *', $schedule$
  select net.http_post(
    url:='https://xuddwqumwgxffjmdxkqs.supabase.co/functions/v1/orrion-order-email',
    headers:=jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets
        where name='orrion_email_gateway_jwt'),
      'X-Orrion-Dispatch-Secret', (select decrypted_secret from vault.decrypted_secrets
        where name='orrion_email_dispatch_secret')
    ),
    body:='{}'::jsonb,
    timeout_milliseconds:=100000
  );
$schedule$);
update orrion_private.email_settings set enabled=true where singleton;
commit;
