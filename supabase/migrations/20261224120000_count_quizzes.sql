-- The points of the quizzes count in the leaderboards. The app sends how many
-- answers were right; the server knows how many questions a place asks, gives
-- the points, and counts them while the capture of the place counts.

-- How many questions the quiz of a place asks: none for the memorials.
alter table public.places add column questions smallint not null default 3;

create table public.quizzes (
  user_id uuid not null,
  monument_id uuid not null,
  answered_at timestamptz not null,
  right_answers smallint not null,
  points integer not null,
  received_at timestamptz not null default now(),
  primary key (user_id, monument_id),
  -- Goes with the capture it follows, when the player leaves.
  foreign key (user_id, monument_id)
    references public.captures (user_id, monument_id) on delete cascade
);

alter table public.quizzes enable row level security;

create policy "Players read their own quizzes"
  on public.quizzes for select to authenticated
  using (user_id = (select auth.uid()));

-- Keep the answers of a player to the quiz of a place they captured, and give
-- the points they are worth. Sent twice, a quiz keeps its first result.
create function public.submit_quiz(
  monument uuid,
  right_answers integer,
  played_at timestamptz
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  player uuid := auth.uid();
  taken_at timestamptz;
  asked integer;
  good integer;
  earned integer;
begin
  select c.captured_at, p.questions into taken_at, asked
    from public.captures c
    join public.places p on p.id = c.monument_id
    where c.user_id = player and c.monument_id = monument;
  if not found then
    raise exception 'No capture of %', monument using errcode = 'P0002';
  end if;
  good := least(greatest(right_answers, 0), asked);
  -- As the app counts them (apps/mobile/src/features/quiz/score.ts).
  earned := good * 5 + case when asked > 0 and good = asked then 5 else 0 end;
  insert into public.quizzes (user_id, monument_id, answered_at, right_answers, points)
    values (
      player, monument,
      -- After the capture, and not in the future.
      greatest(taken_at, least(played_at, now())),
      good, earned
    )
    on conflict (user_id, monument_id) do nothing;
  select q.points into earned
    from public.quizzes q where q.user_id = player and q.monument_id = monument;
  return earned;
end;
$$;

revoke execute on function public.submit_quiz from public, anon;
grant execute on function public.submit_quiz to authenticated;

-- What each player earned, and when: accepted captures, and their quizzes.
create function public.earnings()
returns table (
  user_id uuid, monument_id uuid, points integer, earned_at timestamptz, captures integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.user_id, c.monument_id, c.points, c.captured_at, 1
  from public.captures c
  where c.status = 'accepted'
  union all
  select q.user_id, q.monument_id, q.points, q.answered_at, 0
  from public.quizzes q
  join public.captures c using (user_id, monument_id)
  where c.status = 'accepted'
$$;

revoke execute on function public.earnings from public, anon, authenticated;

-- The best players of Paris, or of an arrondissement by what they earned in
-- it, of all time or of the week, and the player who asks wherever they
-- stand.
create or replace function public.leaderboard(
  in_arrondissement smallint default null,
  size integer default 50,
  weekly boolean default false
)
returns table (
  rank bigint, username text, points bigint, captures bigint, is_me boolean, avatar uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  with scores as (
    select p.id, p.username, p.avatar, sum(e.points) as points, sum(e.captures) as captures
    from public.earnings() e
    join public.profiles p on p.id = e.user_id
    join public.places pl on pl.id = e.monument_id
    where (in_arrondissement is null or pl.arrondissement = in_arrondissement)
      and (not weekly or e.earned_at >= public.week_start(now()))
    group by p.id, p.username, p.avatar
  ),
  ranked as (
    select rank() over (order by s.points desc) as rank, s.*
    from scores s
  )
  select r.rank, r.username, r.points, r.captures, r.id = (select auth.uid()), r.avatar
  from ranked r
  where r.rank <= size or r.id = (select auth.uid())
  order by r.rank, r.username;
$$;
