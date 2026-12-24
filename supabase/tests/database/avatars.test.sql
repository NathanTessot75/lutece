-- The pictures of the players: who sets them, and what the leaderboard shows.
-- Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

truncate public.captures, public.profiles cascade;
insert into auth.users (id, aud, role, is_anonymous)
values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', true),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', true);

create function pg_temp.place(n integer)
returns uuid language sql as $$
  insert into public.places (id, title, location, footprint, arrondissement, rarity_tier, bundle_version)
  values (
    format('00000000-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid, 'Lieu',
    extensions.st_geogfromtext('SRID=4326;POINT(2.35 48.85)'),
    extensions.st_geogfromtext(
      'SRID=4326;MULTIPOLYGON(((2.3495 48.8495, 2.3505 48.8495, 2.3505 48.8505, 2.3495 48.8505, 2.3495 48.8495)))'),
    4::smallint, 'commun', 'test'
  )
  returning id
$$;

select pg_temp.place(1);
select pg_temp.place(2);

-- Nathan joins with the drawing of the first place.
set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "is_anonymous": true}';
insert into public.profiles (username, avatar)
values ('Nathan', '00000000-0000-4000-8000-000000000001');
select is(
  (select avatar from public.profiles),
  '00000000-0000-4000-8000-000000000001'::uuid,
  'A player joins with a picture'
);
update public.profiles set avatar = '00000000-0000-4000-8000-000000000002';
select is(
  (select avatar from public.profiles),
  '00000000-0000-4000-8000-000000000002'::uuid,
  'and changes it'
);
select throws_ok(
  $$ update public.profiles set avatar = '00000000-0000-4000-8000-000000000099' $$,
  '23503', null, 'The picture is the drawing of a place the server knows'
);

-- Béa joins without a picture; each has an accepted capture.
reset role;
insert into public.profiles (id, username)
values ('22222222-2222-4222-8222-222222222222', 'Béa');
insert into public.captures (id, user_id, monument_id, captured_at, lat, lon,
  gps_accuracy_m, points, status, distance_m)
values
  (extensions.gen_random_uuid(), '11111111-1111-4111-8111-111111111111',
   '00000000-0000-4000-8000-000000000001', now(), 48.85, 2.35, 5, 50, 'accepted', 0),
  (extensions.gen_random_uuid(), '22222222-2222-4222-8222-222222222222',
   '00000000-0000-4000-8000-000000000002', now(), 48.85, 2.35, 5, 10, 'accepted', 0);

-- Béa tries to take Nathan's picture away.
set local role authenticated;
set local request.jwt.claims to '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated", "is_anonymous": true}';
update public.profiles set avatar = null where id = '11111111-1111-4111-8111-111111111111';

select results_eq(
  $$ select rank, username, avatar, is_me from public.leaderboard() $$,
  $$ values (1::bigint, 'Nathan'::text, '00000000-0000-4000-8000-000000000002'::uuid, false),
            (2, 'Béa', null, true) $$,
  'The leaderboard gives the picture of each player, and only its owner changes it'
);

-- A place that leaves the app leaves its players without a picture.
reset role;
delete from public.captures;
delete from public.places where id = '00000000-0000-4000-8000-000000000002';
select is(
  (select avatar from public.profiles where username = 'Nathan'),
  null, 'A place that goes takes its picture with it'
);
select is(
  (select count(*)::integer from public.profiles), 2, 'but not the players'
);

select * from finish();
rollback;
