import { DRAWN_PLACES } from '@/features/monuments/drawings';

// Figures of the streets of Paris: the pseudonym of a player until they
// choose one, followed by a number.
const WORDS = [
  'Flâneur',
  'Badaud',
  'Gavroche',
  'Arpenteur',
  'Promeneur',
  'Lutécien',
  'Bouquiniste',
  'Gargouille',
  'Réverbère',
  'Moineau',
  'Titi',
  'Vadrouilleur',
] as const;

/** A pseudonym drawn at random, « Flâneur 4821 »: from 3 to 20 characters, as the server wants. */
export function randomPseudonym(random: () => number = Math.random): string {
  const word = WORDS[Math.floor(random() * WORDS.length)];
  const number = 10 + Math.floor(random() * 9990);
  return `${word} ${number}`;
}

/** The drawing of a place drawn at random, for the picture of a new player. */
export function randomAvatar(random: () => number = Math.random): string | null {
  return DRAWN_PLACES[Math.floor(random() * DRAWN_PLACES.length)] ?? null;
}

/**
 * The picture of a player who has none: the drawing of a place drawn from
 * their pseudonym, so that it stays the same from one screen to the next.
 */
export function pictureOf(username: string): string | null {
  let hash = 0;
  for (const character of username) {
    hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0;
  }
  return DRAWN_PLACES[hash % DRAWN_PLACES.length] ?? null;
}
