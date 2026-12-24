-- The points of the quizzes in the leaderboards. Run with `supabase test db`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

truncate public.captures, public.profiles cascade;
insert into auth.users (id, aud, role, is_anonymous)
values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', true),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', true);
insert into public.profiles (id, username)
values
  ('11111111-1111-4111-8111-111111111111', 'Nathan'),
  ('22222222-2222-4222-8222-222222222222', 'Béa');

create function pg_temp.id(n integer) returns uuid language sql as $$
  select format('00000000-0000-4000-8000-%s', lpad(n::text, 12, '0'))::uuid
$$;

create function pg_temp.place(n integer, arrondissement smallint, questions smallint)
returns void language sql as $$
  insert into public.places (id, title, location, footprint, arrondissement, rarity_tier, questions, bundle_version)
  values (
    pg_temp.id(n), 'Lieu',
    extensions.st_geogfromtext('SRID=4326;POINT(2.35 48.85)'),
    extensions.st_geogfromtext(
      'SRID=4326;MULTIPOLYGON(((2.3495 48.8495, 2.3505 48.8495, 2.3505 48.8505, 2.3495 48.8505, 2.3495 48.8495)))'),
    arrondissement, 'commun', questions, 'test'
  )
$$;

select pg_temp.place(1, 4::smallint, 3::smallint);
select pg_temp.place(2, 7::smallint, 3::smallint);
-- A memorial, without a quiz.
select pg_temp.place(3, 4::smallint, 0::smallint);
select pg_temp.place(4, 4::smallint, 3::smallint);

create function pg_temp.capture(player uuid, n integer, taken_at timestamptz, status text)
returns void language sql as $$
  insert into public.captures (id, user_id, monument_id, captured_at, lat, lon,
    gps_accuracy_m, points, status, distance_m)
  values (extensions.gen_random_uuid(), player, pg_temp.id(n), taken_at, 48.85, 2.35, 5, 10, status, 0)
$$;

-- Nathan captured the first and the memorial a month ago, the second waits for
-- a review; Béa captured the first.
select pg_temp.capture('11111111-1111-4111-8111-111111111111', 1, now() - interval '30 days', 'accepted');
select pg_temp.capture('11111111-1111-4111-8111-111111111111', 2, now() - interval '30 days', 'pending_review');
select pg_temp.capture('11111111-1111-4111-8111-111111111111', 3, now() - interval '30 days', 'accepted');
select pg_temp.capture('22222222-2222-4222-8222-222222222222', 1, now() - interval '30 days', 'accepted');

set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "is_anonymous": true}';

select throws_ok(
  $$ select public.submit_quiz(pg_temp.id(4), 3, now()) $$,
  'P0002', null, 'No quiz without a capture'
);
select is(public.submit_quiz(pg_temp.id(1), 3, now()), 20, 'Three right answers bring 20 points');
select is(public.submit_quiz(pg_temp.id(1), 0, now()), 20, 'Sent twice, a quiz keeps its first result');
select is(public.submit_quiz(pg_temp.id(2), 2, now()), 10, 'Two right answers bring 10 points');
select is(public.submit_quiz(pg_temp.id(3), 3, now()), 0, 'A place without questions brings nothing');
select throws_ok(
  $$ insert into public.quizzes (user_id, monument_id, answered_at, right_answers, points)
     values (auth.uid(), pg_temp.id(4), now(), 3, 1000) $$,
  '42501', null, 'A player gives themselves no points'
);
select throws_ok(
  $$ select * from public.earnings() $$,
  '42501', null, 'Who earned what, and when, stays on the server'
);
select results_eq(
  $$ select username, points, captures from public.leaderboard() $$,
  $$ values ('Nathan', 40::bigint, 2::bigint), ('Béa', 10::bigint, 1::bigint) $$,
  'The quiz of an accepted capture counts, not that of a capture to review'
);
select results_eq(
  $$ select username, points from public.leaderboard(4::smallint) $$,
  $$ values ('Nathan', 40::bigint), ('Béa', 10::bigint) $$,
  'A quiz counts in the arrondissement of its place'
);
select results_eq(
  $$ select username, points, captures from public.leaderboard(weekly => true) $$,
  $$ values ('Nathan', 20::bigint, 0::bigint) $$,
  'A quiz counts in the week it is played, even long after the capture'
);

set local request.jwt.claims to '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated", "is_anonymous": true}';
select is_empty($$ select * from public.quizzes $$, 'A player does not read the quizzes of the others');
select is(public.submit_quiz(pg_temp.id(1), 12, now() + interval '1 year'), 20,
  'No more right answers than questions');
select ok((select answered_at <= now() from public.quizzes), 'and never in the future');

reset role;
update public.captures set status = 'accepted' where status = 'pending_review';
set local role authenticated;
select is((select points from public.leaderboard() where username = 'Nathan'), 60::bigint,
  'A capture accepted after a review brings its quiz with it');

set local request.jwt.claims to '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated", "is_anonymous": true}';
select lives_ok($$ delete from public.profiles where id = auth.uid() $$, 'A player leaves');
reset role;
select is((select count(*) from public.quizzes), 1::bigint, 'and their quizzes go with them');

select * from finish();
rollback;
