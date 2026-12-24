import { BLOCKED_ALONE, BLOCKED_INSIDE } from './blockedWords';

// The digits and signs that stand for letters in « p0rno ».
const LETTERS: Record<string, string> = {
  0: 'o',
  1: 'i',
  3: 'e',
  4: 'a',
  5: 's',
  7: 't',
  8: 'b',
  '@': 'a',
  $: 's',
};

function asLetters(word: string): string {
  return word.replace(/[0134578@$]/g, (sign) => LETTERS[sign]);
}

/**
 * Whether a pseudonym holds one of the words refused, as the server reads it
 * (`is_insulting`): each word with its digits as letters, without the number
 * that ends it, with its repeated letters once; letters written apart together.
 */
export function isInsulting(pseudonym: string): boolean {
  const plain = pseudonym
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036F]/g, '');
  const read = plain
    .split(/[^a-z0-9@$]+/)
    // A number alone stays a number.
    .filter((word) => /[a-z]/.test(word))
    .flatMap((word) => [asLetters(word), asLetters(word.replace(/[0-9]+$/, ''))]);
  if (/^([a-z][^a-z0-9]+)+[a-z][^a-z0-9]*$/.test(plain)) {
    read.push(plain.replace(/[^a-z]+/g, ''));
  }
  const heard = read.flatMap((word) => [word, word.replace(/(.)\1+/g, '$1')]);
  return heard.some(
    (word) =>
      BLOCKED_ALONE.includes(word) || BLOCKED_INSIDE.some((blocked) => word.includes(blocked)),
  );
}
