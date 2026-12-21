-- A picture for each player: the drawing of a place of the app, chosen in
-- the app, shown next to the pseudonym on the podium and in the leaderboard.
-- A place that leaves the app leaves the player without a picture; the app
-- then draws one from their pseudonym.
alter table public.profiles
  add column avatar uuid references public.places (id) on delete set null;

-- The leaderboard gives the picture of each player. Old apps read the columns
-- they know.
drop function public.leaderboard(smallint, integer, boolean);

-- The best players of Paris, or of an arrondissement by the captures made in
-- it, of all time or of the week, and the player who asks wherever they
-- stand. Accepted captures only.
create function public.leaderboard(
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
    select p.id, p.username, p.avatar, sum(c.points) as points, count(*) as captures
    from public.captures c
    join public.profiles p on p.id = c.user_id
    join public.places pl on pl.id = c.monument_id
    where c.status = 'accepted'
      and (in_arrondissement is null or pl.arrondissement = in_arrondissement)
      and (not weekly or c.captured_at >= public.week_start(now()))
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

revoke execute on function public.leaderboard from public, anon;
grant execute on function public.leaderboard to authenticated;
