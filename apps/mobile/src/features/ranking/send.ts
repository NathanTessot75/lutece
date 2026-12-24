import type { SupabaseClient } from '@supabase/supabase-js';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  type RankStatus,
  forgetRanked,
  listUnranked,
  listUnrankedQuizzes,
  markQuizRanked,
  markRanked,
} from '@/db/ranking';
import { challengeSeed } from '@/features/challenges/seed';
import { signedInPlayer } from '@/lib/supabase';

import { isInsulting } from './insults';

// The version of the text the player agreed to; a new text, a new version.
export const LEADERBOARD_CONSENT_VERSION = '2026-10-19';

// Errors of Postgres the app expects (supabase/migrations).
const NOT_A_PSEUDONYM = '23514';
// A place that the server does not know yet: its seed is older than the bundle.
const NO_PLACE = 'P0002';
const INSULT = 'LU001';
// The answer to a function that an older server does not have.
const NO_FUNCTION = 'PGRST202';

const WRONG_LENGTH = 'Votre pseudo doit compter de 3 à 20 caractères.';
const NOT_ACCEPTED = 'Ce pseudo n’est pas accepté. Choisissez-en un autre.';

/** Why a pseudonym was not kept, in words for the player. */
export class PseudonymRefused extends Error {}

/** A row of the leaderboard. */
export type Standing = {
  rank: number;
  username: string;
  points: number;
  captures: number;
  isMe: boolean;
  /** The place whose drawing is the player's picture; none if they have not one. */
  avatar: string | null;
  /** What the server calls the player by, to report them; none from an older server. */
  player: string | null;
  /** Whether the player who asks reported this name, and no longer sees it. */
  hidden: boolean;
};

/** Whether the player who looks at the leaderboard may report another. */
export function canReport({ isMe, hidden, player }: Standing): boolean {
  return !isMe && !hidden && player !== null;
}

/** Why the server would refuse a pseudonym, before asking it; none if it may take it. */
export function pseudonymProblem(username: string): string | null {
  // In characters, as the server counts them: an emoji is one.
  const { length } = [...username];
  if (length < 3 || length > 20) {
    return WRONG_LENGTH;
  }
  return isInsulting(username) ? NOT_ACCEPTED : null;
}

/** Join the leaderboards under a pseudonym, or change it; with a picture when joining. */
export async function joinLeaderboards(
  client: SupabaseClient,
  username: string,
  avatar: string | null = null,
): Promise<void> {
  const id = await signedInPlayer(client);
  const { error } = await client
    .from('profiles')
    .upsert(avatar === null ? { id, username } : { id, username, avatar });
  if (error?.code === NOT_A_PSEUDONYM) {
    throw new PseudonymRefused(WRONG_LENGTH);
  }
  if (error?.code === INSULT) {
    throw new PseudonymRefused(NOT_ACCEPTED);
  }
  if (error) {
    throw error;
  }
}

/** Whether the server still has the profile of the player. */
async function isIn(client: SupabaseClient, id: string): Promise<boolean> {
  const { data, error } = await client.from('profiles').select('id').eq('id', id).maybeSingle();
  if (error) {
    throw error;
  }
  return data !== null;
}

/**
 * Send the player's picture, then every capture and quiz that the leaderboards
 * have not received yet, the oldest first. Stops at the first failure, or when
 * the player leaves: the rest waits for the next attempt.
 */
export async function sendRankings(
  client: SupabaseClient,
  db: SQLiteDatabase,
  keepGoing: () => boolean,
  username: string,
  avatar: string | null = null,
): Promise<void> {
  const id = await signedInPlayer(client);
  // The server lost the player, or their session was lost and this is a new
  // account: they come back under their name, and send everything again.
  if (!(await isIn(client, id))) {
    if (!keepGoing()) {
      return;
    }
    // Forgotten first: were the app closed in between, sending twice does no
    // harm, while a capture taken for sent would never leave.
    await forgetRanked(db);
    await joinLeaderboards(client, username, avatar);
  }
  // The picture is sent at each round, so that a change made offline arrives.
  // A server that does not know it (an older server, a place it lacks) keeps
  // the one it has: the captures go all the same.
  if (avatar !== null) {
    await client.from('profiles').update({ avatar }).eq('id', id);
  }
  // The server draws the place of the day from the seed of the player: it
  // receives it once, before the captures it counts. A server that does not
  // know the daily challenge yet answers with an error, which changes nothing.
  await client
    .from('profiles')
    .update({ challenge_seed: await challengeSeed(db) })
    .eq('id', id)
    .is('challenge_seed', null);
  for (const capture of await listUnranked(db)) {
    if (!keepGoing()) {
      return;
    }
    const { data, error } = await client.rpc('submit_capture', {
      capture_id: capture.id,
      monument: capture.monumentId,
      taken_at: capture.capturedAt,
      lat: capture.lat,
      lon: capture.lon,
      accuracy_m: capture.gpsAccuracyM,
      heading_deg: capture.headingDeg,
      heading_level: capture.headingLevel,
      geo_score: capture.geoScore,
      image_score: capture.imageScore,
      chosen_by_player: capture.chosenByPlayer === 1,
    });
    if (error?.code === NO_PLACE) {
      continue;
    }
    if (error) {
      throw error;
    }
    await markRanked(db, capture.id, data as RankStatus);
  }
  for (const quiz of await listUnrankedQuizzes(db)) {
    if (!keepGoing()) {
      return;
    }
    const { error } = await client.rpc('submit_quiz', {
      monument: quiz.monumentId,
      right_answers: quiz.rightAnswers,
      played_at: quiz.answeredAt,
    });
    if (error?.code === NO_FUNCTION) {
      return;
    }
    if (error?.code === NO_PLACE) {
      continue;
    }
    if (error) {
      throw error;
    }
    await markQuizRanked(db, quiz.monumentId);
  }
}

/** Tell the developer about the name of a player, which the one who tells no longer sees. */
export async function reportPlayer(client: SupabaseClient, player: string): Promise<void> {
  await signedInPlayer(client);
  const { error } = await client.rpc('report_player', { player });
  if (error) {
    throw error;
  }
}

/** Leave the leaderboards: the server deletes the profile and the captures with it. */
export async function leaveLeaderboards(client: SupabaseClient, db: SQLiteDatabase): Promise<void> {
  const id = await signedInPlayer(client);
  const { error } = await client.from('profiles').delete().eq('id', id);
  if (error) {
    throw error;
  }
  await forgetRanked(db);
}

type StandingRow = {
  rank: number;
  username: string;
  points: number;
  captures: number;
  is_me: boolean;
  avatar?: string | null;
  player?: string;
  hidden?: boolean;
};

/** What a leaderboard counts: the captures since Monday midnight in Paris, or all. */
export type Period = 'week' | 'all';

/**
 * The best players of Paris, or of an arrondissement, of the week or of all
 * time, and the player wherever they stand.
 */
export async function fetchLeaderboard(
  client: SupabaseClient,
  arrondissement: number | null,
  period: Period,
  size = 50,
): Promise<Standing[]> {
  await signedInPlayer(client);
  const { data, error } = await client.rpc('leaderboard', {
    in_arrondissement: arrondissement,
    size,
    weekly: period === 'week',
  });
  if (error) {
    throw error;
  }
  return (data as StandingRow[]).map((row) => ({
    rank: Number(row.rank),
    username: row.username,
    points: Number(row.points),
    captures: Number(row.captures),
    isMe: row.is_me,
    avatar: row.avatar ?? null,
    player: row.player ?? null,
    hidden: row.hidden ?? false,
  }));
}
