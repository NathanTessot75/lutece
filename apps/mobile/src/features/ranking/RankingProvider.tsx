import { type ReactNode, createContext, use, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { type RankCounts, countRanked } from '@/db/ranking';
import { usePlayerDatabase } from '@/db/PlayerDatabase';
import { getSetting, setSetting } from '@/db/settings';
import { useCaptures } from '@/features/collection/CapturesProvider';
import { supabase } from '@/lib/supabase';

import { randomAvatar, randomPseudonym } from './pseudonym';
import {
  LEADERBOARD_CONSENT_VERSION,
  PseudonymRefused,
  joinLeaderboards,
  leaveLeaderboards,
  sendRankings,
} from './send';

// The version of the text the player agreed to, their pseudonym and the
// place whose drawing is their picture. The consent is empty once the player
// has left, and missing while they have never been in nor left.
const CONSENT = 'leaderboard_consent';
const USERNAME = 'leaderboard_username';
const AVATAR = 'leaderboard_avatar';
// Pseudonyms drawn before giving up until the next launch, should each be taken.
const DRAWS = 5;

type Ranking = {
  /** Whether this build knows a server to send to. */
  available: boolean;
  /** The pseudonym of a player who agreed to the current text; none otherwise. */
  username: string | null;
  /** The place whose drawing is the player's picture. */
  avatar: string | null;
  /** Take the drawing of a place as picture. */
  chooseAvatar: (place: string) => Promise<void>;
  join: (username: string) => Promise<void>;
  /** Change the pseudonym of a player already in. */
  rename: (username: string) => Promise<void>;
  leave: () => Promise<void>;
  counts: RankCounts;
  sending: boolean;
  /** Why the last attempt failed; none when it worked. */
  failed: string | null;
  retry: () => void;
  /** Grows each time captures reach the server, to fetch the leaderboard again. */
  round: number;
};

const RankingContext = createContext<Ranking | null>(null);

const NO_COUNTS: RankCounts = { accepted: 0, pending_review: 0, rejected: 0, waiting: 0 };

/** Send the captures of a player who takes part in the leaderboards. */
export function RankingProvider({ children }: { children: ReactNode }) {
  const db = usePlayerDatabase();
  const { captures } = useCaptures();
  const [username, setUsername] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [counts, setCounts] = useState<RankCounts>(NO_COUNTS);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  // Read while sending: the player may leave on the way.
  const taking = useRef(false);
  const picture = useRef<string | null>(null);
  // A player who has never been in nor left: the app puts them in.
  const undecided = useRef(false);
  const running = useRef<Promise<void> | null>(null);
  // Something new came while sending: one more round once it is over.
  const again = useRef(false);

  const refresh = async () => setCounts(await countRanked(db));

  const run = async (client: NonNullable<typeof supabase>) => {
    setSending(true);
    try {
      do {
        again.current = false;
        await sendRankings(client, db, () => taking.current, picture.current);
      } while (again.current && taking.current);
      setFailed(null);
    } catch (error) {
      setFailed(error instanceof Error ? error.message : String(error));
    } finally {
      running.current = null;
      setSending(false);
      setRound((value) => value + 1);
      await refresh();
    }
  };
  const send = () => {
    if (supabase === null || !taking.current) {
      return;
    }
    if (running.current !== null) {
      again.current = true;
      return;
    }
    running.current = run(supabase);
  };

  const keepAvatar = async (place: string) => {
    picture.current = place;
    setAvatar(place);
    await setSetting(db, AVATAR, place);
  };

  // Every player is in the leaderboards from the start, under a pseudonym
  // and a picture drawn at random, which they change in Profil; one who left
  // stays out. Without the network, the next launch tries again.
  const joinOnTheirBehalf = async (client: NonNullable<typeof supabase>) => {
    undecided.current = false;
    const place = picture.current ?? randomAvatar();
    for (let draw = 0; draw < DRAWS; draw += 1) {
      const name = randomPseudonym();
      try {
        await joinLeaderboards(client, name, place);
      } catch (error) {
        if (error instanceof PseudonymRefused) {
          continue;
        }
        undecided.current = true;
        return;
      }
      if (place !== null) {
        await keepAvatar(place);
      }
      await setSetting(db, USERNAME, name);
      await setSetting(db, CONSENT, LEADERBOARD_CONSENT_VERSION);
      taking.current = true;
      setUsername(name);
      return;
    }
  };

  useEffect(() => {
    void Promise.all([
      getSetting(db, CONSENT),
      getSetting(db, USERNAME),
      getSetting(db, AVATAR),
    ]).then(async ([agreed, name, place]) => {
      taking.current = agreed === LEADERBOARD_CONSENT_VERSION && Boolean(name);
      setUsername(taking.current ? name : null);
      // A player in before the pictures gets one, sent with the next captures.
      const chosen = place ?? (taking.current ? randomAvatar() : null);
      if (chosen !== null && chosen !== place) {
        await keepAvatar(chosen);
      } else {
        picture.current = chosen;
        setAvatar(chosen);
      }
      if (agreed === null && supabase !== null) {
        await joinOnTheirBehalf(supabase);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per database
  }, [db]);

  // A new capture, or the app back in front: send what waits.
  const joined = username !== null;
  useEffect(() => {
    void countRanked(db).then((found) => {
      setCounts(found);
      if (joined) {
        send();
      }
    });
    const watching = AppState.addEventListener('change', (state) => {
      if (state === 'active' && joined) {
        send();
      }
      if (state === 'active' && undecided.current && supabase !== null) {
        void joinOnTheirBehalf(supabase);
      }
    });
    return () => watching.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send reads the latest state
  }, [joined, captures.length]);

  const join = async (name: string) => {
    if (supabase === null) {
      return;
    }
    const place = picture.current ?? randomAvatar();
    await joinLeaderboards(supabase, name, place);
    if (place !== null) {
      await keepAvatar(place);
    }
    await setSetting(db, USERNAME, name);
    await setSetting(db, CONSENT, LEADERBOARD_CONSENT_VERSION);
    taking.current = true;
    setUsername(name);
  };
  // Kept on the phone at once, sent with the next round of captures.
  const chooseAvatar = async (place: string) => {
    await keepAvatar(place);
    send();
  };
  // The upsert that joins renames a player already in.
  const rename = async (name: string) => {
    if (supabase === null) {
      return;
    }
    await joinLeaderboards(supabase, name);
    await setSetting(db, USERNAME, name);
    setUsername(name);
  };
  const leave = async () => {
    taking.current = false;
    // What is on its way arrives first, then goes with the rest.
    await running.current;
    if (supabase !== null) {
      await leaveLeaderboards(supabase, db);
    }
    await setSetting(db, CONSENT, '');
    setUsername(null);
    await refresh();
  };

  return (
    <RankingContext
      value={{
        available: supabase !== null,
        username,
        avatar,
        chooseAvatar,
        join,
        rename,
        leave,
        counts,
        sending,
        failed,
        retry: send,
        round,
      }}
    >
      {children}
    </RankingContext>
  );
}

export function useRanking(): Ranking {
  const ranking = use(RankingContext);
  if (ranking === null) {
    throw new Error('useRanking must be used under a RankingProvider');
  }
  return ranking;
}
