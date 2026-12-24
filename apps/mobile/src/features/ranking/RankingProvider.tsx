import { type ReactNode, createContext, use, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { type RankCounts, countRanked } from '@/db/ranking';
import { usePlayerDatabase } from '@/db/PlayerDatabase';
import { getSetting, setSetting } from '@/db/settings';
import { useCaptures } from '@/features/collection/CapturesProvider';
import { supabase } from '@/lib/supabase';

import { randomAvatar } from './pseudonym';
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
// The pseudonym chosen without network, until the server has it.
const WANTED = 'leaderboard_wanted';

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
  /** Join under this pseudonym as soon as there is a network. */
  joinLater: (username: string) => Promise<void>;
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
  const called = useRef('');
  const picture = useRef<string | null>(null);
  // The pseudonym of a player who joins once there is a network.
  const wanted = useRef<string | null>(null);
  const running = useRef<Promise<void> | null>(null);
  // Something new came while sending: one more round once it is over.
  const again = useRef(false);

  const refresh = async () => setCounts(await countRanked(db));

  const run = async (client: NonNullable<typeof supabase>) => {
    setSending(true);
    try {
      do {
        again.current = false;
        await sendRankings(client, db, () => taking.current, called.current, picture.current);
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

  const enter = async (name: string) => {
    wanted.current = null;
    taking.current = true;
    called.current = name;
    await setSetting(db, USERNAME, name);
    await setSetting(db, CONSENT, LEADERBOARD_CONSENT_VERSION);
    await setSetting(db, WANTED, '');
    setUsername(name);
  };

  // The pseudonym was chosen without network, and joins with the first there is.
  const joinAsWanted = async (client: NonNullable<typeof supabase>) => {
    const chosen = wanted.current;
    if (chosen === null) {
      return;
    }
    wanted.current = null;
    try {
      await joinLeaderboards(client, chosen, picture.current);
    } catch (error) {
      if (error instanceof PseudonymRefused) {
        // Asked again it would be refused again: the player chooses another.
        await setSetting(db, WANTED, '');
      } else {
        wanted.current = chosen;
      }
      return;
    }
    await enter(chosen);
  };

  useEffect(() => {
    void Promise.all([
      getSetting(db, CONSENT),
      getSetting(db, USERNAME),
      getSetting(db, AVATAR),
      getSetting(db, WANTED),
    ]).then(async ([agreed, name, place, waiting]) => {
      taking.current = agreed === LEADERBOARD_CONSENT_VERSION && Boolean(name);
      called.current = name ?? '';
      setUsername(taking.current ? name : null);
      // A player in before the pictures gets one, sent with the next captures.
      const chosen = place ?? (taking.current ? randomAvatar() : null);
      if (chosen !== null && chosen !== place) {
        await keepAvatar(chosen);
      } else {
        picture.current = chosen;
        setAvatar(chosen);
      }
      if (!taking.current && waiting && supabase !== null) {
        wanted.current = waiting;
        await joinAsWanted(supabase);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per database
  }, [db]);

  // A new capture, a quiz just played, or the app back in front: send what waits.
  const joined = username !== null;
  const played = captures.filter((capture) => capture.quizPoints !== null).length;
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
      if (state === 'active' && supabase !== null) {
        void joinAsWanted(supabase);
      }
    });
    return () => watching.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send reads the latest state
  }, [joined, captures.length, played]);

  const join = async (name: string) => {
    if (supabase === null) {
      return;
    }
    const place = picture.current ?? randomAvatar();
    await joinLeaderboards(supabase, name, place);
    if (place !== null) {
      await keepAvatar(place);
    }
    await enter(name);
  };
  const joinLater = async (name: string) => {
    if (taking.current) {
      return;
    }
    wanted.current = name;
    await setSetting(db, WANTED, name);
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
    called.current = name;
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
        joinLater,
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
