-- The pseudonyms refused, the players reported, and the health of the server.
-- Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

-- What reads as an insult, and what only looks like one.
select ok(public.is_insulting(name), format('« %s » is refused', name))
from unnest(array['Con', 'con75', 'S4lope', 'Énculé', 'Connnnard', 'p.u.t.e', 'Jean-Con']) as name;
select ok(not public.is_insulting(name), format('« %s » is accepted', name))
from unnest(array['Nathan', 'Falcon', 'Dominique', 'Flâneur 8173', 'Montenegro']) as name;

truncate public.captures, public.profiles cascade;
insert into auth.users (id, aud, role, is_anonymous)
values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', true),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', true),
  ('33333333-3333-4333-8333-333333333333', 'authenticated', 'authenticated', true);
insert into public.places (id, title, location, footprint, arrondissement, rarity_tier, bundle_version)
values (
  '00000000-0000-4000-8000-000000000001', 'Lieu',
  extensions.st_geogfromtext('SRID=4326;POINT(2.35 48.85)'),
  extensions.st_geogfromtext(
    'SRID=4326;MULTIPOLYGON(((2.3495 48.8495, 2.3505 48.8495, 2.3505 48.8505, 2.3495 48.8505, 2.3495 48.8495)))'),
  4, 'commun', 'test'
);
insert into public.profiles (id, username)
values ('22222222-2222-4222-8222-222222222222', 'Béa'), ('33333333-3333-4333-8333-333333333333', 'Marc');
insert into public.captures (id, user_id, monument_id, captured_at, lat, lon, gps_accuracy_m, points, status, distance_m)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222',
  '00000000-0000-4000-8000-000000000001', now(), 48.85, 2.35, 5, 10, 'accepted', 0);

set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "is_anonymous": true}';

select throws_ok($$ insert into public.profiles (username) values ('Salope') $$, 'LU001', null,
  'A player does not join under an insult');
select lives_ok($$ insert into public.profiles (username) values ('Nathan') $$, 'but does under a name');
select throws_ok($$ update public.profiles set username = 'Gros con' $$, 'LU001', null,
  'and does not take an insult afterwards');

-- The capture of a phone whose account changed: its identifier is taken.
select is(public.submit_capture('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '00000000-0000-4000-8000-000000000001', now(), 48.85, 2.35, 10), 'accepted',
  'A capture whose identifier is taken is kept under another');

select lives_ok(
  $$ select public.report_player(player) from public.leaderboard() where username = 'Béa' $$,
  'A player reports another');
select results_eq(
  $$ select username, hidden, is_me from public.leaderboard() order by username $$,
  $$ values ('Joueur masqué', true, false), ('Nathan', false, true) $$,
  'and no longer sees their name');
select lives_ok($$ select public.report_player(player) from public.leaderboard() $$,
  'Reporting again, or oneself, changes nothing');
select is_empty($$ select * from public.reports $$, 'Players do not read the reports');

set local request.jwt.claims to '{"sub": "33333333-3333-4333-8333-333333333333", "role": "authenticated", "is_anonymous": true}';
select ok(exists (select 1 from public.leaderboard() where username = 'Béa'), 'The others still see the name');

reset role;
select is((select count(*) from public.reports), 1::bigint, 'One report waits for the developer');

set local role anon;
select is((public.health() ->> 'reports_to_read')::integer, 1, 'and the health of the server says so, to anyone');
select throws_ok($$ select * from public.leaderboard() $$, '42501', null, 'who reads nothing else');

select * from finish();
rollback;
