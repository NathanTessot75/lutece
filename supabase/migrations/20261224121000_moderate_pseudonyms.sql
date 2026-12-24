-- Players see the pseudonyms of the others: the server refuses the insulting
-- ones, and a player may report another, whose name they no longer see.

-- The words refused, without accents or capitals. Some are refused inside a
-- longer word, the others only alone: « con » is an insult, « Falcon » is not.
-- The app has the same list (apps/mobile/src/features/ranking/blockedWords.ts).
create table public.blocked_words (
  word text primary key,
  inside boolean not null
);

alter table public.blocked_words enable row level security;

insert into public.blocked_words (word, inside) values
  ('asshole', true), ('bamboula', true), ('bitch', true), ('bougnoul', true),
  ('branleur', true), ('chinetoque', true), ('conard', true), ('conasse', true),
  ('connard', true), ('connasse', true), ('couille', true), ('encule', true),
  ('faggot', true), ('fuck', true), ('hitler', true), ('nigga', true),
  ('nigger', true), ('niquetamere', true), ('partouze', true), ('pedophile', true),
  ('petasse', true), ('pouffiasse', true), ('putain', true), ('salope', true),
  ('sodomi', true), ('tafiole', true), ('tarlouze', true), ('violeur', true),
  ('youpin', true),
  ('admin', false), ('administrateur', false), ('batard', false), ('bicot', false),
  ('bite', false), ('bites', false), ('bordel', false), ('chatte', false),
  ('chier', false), ('con', false), ('conne', false), ('cons', false),
  ('cul', false), ('cunt', false), ('daesh', false), ('fdp', false),
  ('gouine', false), ('jihad', false), ('kkk', false), ('merde', false),
  ('moderateur', false), ('nazi', false), ('nazis', false), ('negre', false),
  ('negro', false), ('nique', false), ('niquer', false), ('ntm', false),
  ('paki', false), ('pd', false), ('pede', false), ('penis', false),
  ('porno', false), ('pussy', false), ('pute', false), ('putes', false),
  ('rapist', false), ('shit', false), ('slut', false), ('suce', false),
  ('tapette', false), ('terroriste', false), ('viol', false), ('violer', false),
  ('whore', false);

-- A text without accents or capitals.
create function public.plain_letters(input text)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select regexp_replace(lower(normalize(input, nfkd)), U&'[\0300-\036F]', '', 'g')
$$;

-- Whether a pseudonym holds one of the words refused. Each word is read with
-- its digits as the letters they stand for (« p0rno »), without the number
-- that ends it (« con75 »), and with its repeated letters once; a number alone
-- stays a number. Letters written apart are read together (« p.u.t.e »).
create function public.is_insulting(input text)
returns boolean
language sql
stable
strict
set search_path = ''
as $$
  with written as (
    select regexp_split_to_table(public.plain_letters(input), '[^a-z0-9@$]+') as word
  ),
  read as (
    select translate(word, '0134578@$', 'oieastbas') as word from written where word ~ '[a-z]'
    union
    select translate(regexp_replace(word, '[0-9]+$', ''), '0134578@$', 'oieastbas')
      from written where word ~ '[a-z]'
    union
    select regexp_replace(public.plain_letters(input), '[^a-z]+', '', 'g')
      where public.plain_letters(input) ~ '^([a-z][^a-z0-9]+)+[a-z][^a-z0-9]*$'
  ),
  heard as (
    select word from read
    union
    select regexp_replace(word, '(.)\1+', '\1', 'g') from read
  )
  select exists (
    select 1 from heard h
    join public.blocked_words b
      on h.word = b.word or (b.inside and strpos(h.word, b.word) > 0)
  )
$$;

create function public.refuse_insults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_insulting(new.username) then
    raise exception 'This pseudonym is refused' using errcode = 'LU001';
  end if;
  return new;
end;
$$;

create trigger profiles_refuse_insults
  before insert or update of username on public.profiles
  for each row execute function public.refuse_insults();

revoke execute on function public.plain_letters from public, anon, authenticated;
revoke execute on function public.is_insulting from public, anon, authenticated;
revoke execute on function public.refuse_insults from public, anon, authenticated;

-- What the leaderboard calls a player by, to report them: not their account.
alter table public.profiles add column public_id uuid not null default gen_random_uuid();
create unique index profiles_public_id_key on public.profiles (public_id);

-- The pseudonyms that players reported, for the developer to look at in the
-- dashboard. A player reports the same pseudonym of another once.
create table public.reports (
  id bigint generated always as identity primary key,
  reporter uuid not null references auth.users (id) on delete cascade,
  reported uuid not null references public.profiles (id) on delete cascade,
  username text not null,
  created_at timestamptz not null default now(),
  -- Filled by hand once looked at.
  handled_at timestamptz,
  constraint reports_once unique (reporter, reported, username)
);

create index reports_reported_idx on public.reports (reported);

alter table public.reports enable row level security;

create function public.report_player(player uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  -- A player who reports everyone is not listened to any more that day.
  if (select count(*) from public.reports
      where reporter = me and created_at > now() - interval '1 day') >= 20 then
    return;
  end if;
  insert into public.reports (reporter, reported, username)
    select me, p.id, p.username from public.profiles p
    where p.public_id = player and p.id <> me
    on conflict on constraint reports_once do nothing;
end;
$$;

revoke execute on function public.report_player from public, anon;
grant execute on function public.report_player to authenticated;

-- The leaderboard says who each player is, to report them, and hides from a
-- player the pseudonyms they reported. Old apps read the columns they know.
drop function public.leaderboard(smallint, integer, boolean);

-- The best players of Paris, or of an arrondissement by what they earned in
-- it, of all time or of the week, and the player who asks wherever they
-- stand.
create function public.leaderboard(
  in_arrondissement smallint default null,
  size integer default 50,
  weekly boolean default false
)
returns table (
  rank bigint, username text, points bigint, captures bigint, is_me boolean, avatar uuid,
  player uuid, hidden boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with scores as (
    select p.id, p.public_id, p.username, p.avatar,
      sum(e.points) as points, sum(e.captures) as captures
    from public.earnings() e
    join public.profiles p on p.id = e.user_id
    join public.places pl on pl.id = e.monument_id
    where (in_arrondissement is null or pl.arrondissement = in_arrondissement)
      and (not weekly or e.earned_at >= public.week_start(now()))
    group by p.id, p.public_id, p.username, p.avatar
  ),
  ranked as (
    select rank() over (order by s.points desc) as rank, s.*,
      exists (
        select 1 from public.reports r
        where r.reporter = (select auth.uid()) and r.reported = s.id and r.username = s.username
      ) as hidden
    from scores s
  )
  select r.rank, case when r.hidden then 'Joueur masqué' else r.username end,
    r.points, r.captures, r.id = (select auth.uid()),
    case when r.hidden then null else r.avatar end, r.public_id, r.hidden
  from ranked r
  where r.rank <= size or r.id = (select auth.uid())
  order by r.rank, r.username;
$$;

revoke execute on function public.leaderboard from public, anon;
grant execute on function public.leaderboard to authenticated;
