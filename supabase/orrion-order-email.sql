create table if not exists orrion_private.email_settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
insert into orrion_private.email_settings default values on conflict do nothing;

create table if not exists orrion_private.order_email_outbox (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orrion_orders(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  event text not null check (event in ('confirmed','shipped','delivered')),
  items jsonb not null,
  total integer not null,
  payment text not null,
  created_at timestamptz not null default now(),
  available_at timestamptz not null default now(),
  lease_until timestamptz,
  attempts integer not null default 0,
  sent_at timestamptz,
  failed_at timestamptz,
  provider_id text,
  last_error text,
  unique(order_id,event)
);
alter table orrion_private.email_settings enable row level security;
alter table orrion_private.order_email_outbox enable row level security;
revoke all on orrion_private.email_settings, orrion_private.order_email_outbox from public, anon, authenticated;
create index if not exists order_email_outbox_ready_idx
  on orrion_private.order_email_outbox (available_at,id) where sent_at is null and failed_at is null;

create or replace function orrion_private.enqueue_order_email() returns trigger
language plpgsql security definer set search_path = '' as $$
declare next_event text;
begin
  if new.owner_id is null or not exists (
      select 1 from orrion_private.email_settings where singleton and enabled
  ) then return new; end if;

  if tg_op = 'INSERT' then
    next_event := 'confirmed';
  elsif old.status is distinct from new.status then
    next_event := case new.status
      when 'Order Shipped' then 'shipped'
      when 'Order on the way' then 'shipped'
      when 'Order Delivered' then 'delivered'
    end;
  end if;
  if next_event is null then return new; end if;

  insert into orrion_private.order_email_outbox(order_id,owner_id,event,items,total,payment)
    values(new.id,new.owner_id,next_event,new.items,new.total,new.payment)
    on conflict(order_id,event) do nothing;
  return new;
end;
$$;
revoke all on function orrion_private.enqueue_order_email() from public, anon, authenticated;
drop trigger if exists orrion_order_email_events on public.orrion_orders;
create trigger orrion_order_email_events after insert or update of status on public.orrion_orders
for each row execute function orrion_private.enqueue_order_email();

create or replace function public.orrion_claim_order_emails()
returns table(id bigint, order_id uuid, event text, items jsonb, total integer, payment text, recipient text, attempts integer)
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from orrion_private.email_settings where singleton and enabled) then return; end if;

  -- Stop retrying well within the provider's 24-hour deduplication window.
  update orrion_private.order_email_outbox q
    set failed_at=now(), last_error=coalesce(q.last_error,'retry_window_expired')
    where q.sent_at is null and q.failed_at is null
      and (q.lease_until is null or q.lease_until <= now())
      and (q.created_at < now() - interval '20 hours' or q.attempts >= 8);

  return query
  with due as (
    select q.id
      from orrion_private.order_email_outbox q
      where q.sent_at is null and q.failed_at is null and q.available_at <= now()
        and (q.lease_until is null or q.lease_until <= now())
        and not exists (
          select 1 from orrion_private.order_email_outbox earlier
          where earlier.order_id=q.order_id and earlier.id<q.id
            and earlier.sent_at is null and earlier.failed_at is null
        )
      order by q.id limit 10
      for update of q skip locked
  ), claimed as (
    update orrion_private.order_email_outbox q
      set attempts=q.attempts+1, lease_until=now()+interval '3 minutes'
      from due where due.id=q.id
      returning q.*
  )
  select q.id,q.order_id,q.event,q.items,q.total,q.payment,
    case when u.email_confirmed_at is not null then u.email::text end,q.attempts
    from claimed q join auth.users u on u.id=q.owner_id;
end;
$$;

create or replace function public.orrion_finish_order_email(
  email_job_id bigint, claimed_attempt integer, message_id text, error_code text, should_retry boolean
) returns void language sql security definer set search_path = '' as $$
  update orrion_private.order_email_outbox q
    set lease_until=null,
        sent_at=case when message_id is not null then now() end,
        failed_at=case when message_id is null and (not should_retry or q.attempts>=8) then now() end,
        available_at=case when should_retry then now()+make_interval(mins=>least(60, 2 ^ least(q.attempts,6))::integer) else q.available_at end,
        provider_id=message_id,
        last_error=left(error_code,80)
    where q.id=email_job_id and q.attempts=claimed_attempt
      and q.sent_at is null and q.failed_at is null;
$$;

revoke all on function public.orrion_claim_order_emails() from public, anon, authenticated;
revoke all on function public.orrion_finish_order_email(bigint,integer,text,text,boolean) from public, anon, authenticated;
grant execute on function public.orrion_claim_order_emails() to service_role;
grant execute on function public.orrion_finish_order_email(bigint,integer,text,text,boolean) to service_role;
