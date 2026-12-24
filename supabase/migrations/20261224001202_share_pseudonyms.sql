-- Two players may have the same pseudonym: the server knows them by their
-- account, and the leaderboard tells the player who asks which row is theirs.
drop index public.profiles_username_key;
