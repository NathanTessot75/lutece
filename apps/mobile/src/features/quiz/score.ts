import type { Anecdote, QuizQuestion } from '@/db/monuments';
import { fnv1a32 } from '@/features/challenges/daily';

/** An anecdote that the quiz asks about. */
export type Asked = Anecdote & { question: QuizQuestion };

/** The anecdotes of a place that the quiz asks about, in order. */
export function askedOf(anecdotes: readonly Anecdote[]): Asked[] {
  return anecdotes.filter((told): told is Asked => told.question !== null);
}

/**
 * The anecdotes that a page may tell: all of them once the quiz is played, else
 * only those that give none of its answers away.
 */
export function readableOf(anecdotes: readonly Anecdote[], played: boolean): Anecdote[] {
  return anecdotes.filter((told) => played || told.question === null);
}

/** What a right answer brings, and what answering everything right adds. */
export const POINTS_PER_ANSWER = 5;
export const PERFECT_BONUS = 5;

/** The points of a quiz; the challenge of the day does not multiply them. */
export function quizPoints(rightAnswers: number, questions: number): number {
  const perfect = questions > 0 && rightAnswers === questions;
  return rightAnswers * POINTS_PER_ANSWER + (perfect ? PERFECT_BONUS : 0);
}

/** The answers in an order that does not tell the right one, the same at each visit. */
export function shuffledAnswers({ question, answer, wrong }: QuizQuestion): string[] {
  const rank = (text: string) => fnv1a32(`${question}:${text}`);
  return [answer, ...wrong].sort((first, second) => rank(first) - rank(second));
}

/** What to say of a score. */
export function scoreTitle(rightAnswers: number, questions: number): string {
  if (rightAnswers === questions) {
    return 'Sans faute !';
  }
  return `${rightAnswers} sur ${questions}`;
}
