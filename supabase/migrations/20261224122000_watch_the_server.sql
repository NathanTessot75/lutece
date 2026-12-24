-- Keep the server in good health.

-- A player whose session was lost comes back with a new account and sends
-- their captures again: their identifiers are taken by the account before.
-- They get new ones, instead of being refused for ever.
create function public.free_capture_id()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.captures where id = new.id) then
    new.id := gen_random_uuid();
  end if;
  return new;
end;
$$;

revoke execute on function public.free_capture_id from public, anon, authenticated;

create trigger captures_free_id
  before insert on public.captures
  for each row execute function public.free_capture_id();

-- What .github/workflows/server.yml asks several times a day: that the
-- database answers, and whether something waits for the developer. Numbers
-- only, for anyone who asks.
create function public.health()
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'places', (select count(*) from public.places where capturable),
    'captures_to_review',
      (select count(*) from public.captures where status = 'pending_review'),
    'reports_to_read', (select count(*) from public.reports where handled_at is null)
  )
$$;

revoke execute on function public.health from public;
grant execute on function public.health to anon, authenticated;
