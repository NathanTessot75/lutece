import type { ReferenceVector } from '@/db/monuments';

/** The cosine between the vector of a photo, of length 1, and a reference vector. */
export function cosine(vector: Float32Array, reference: ReferenceVector): number {
  let sum = 0;
  for (let index = 0; index < vector.length; index++) {
    sum += vector[index] * reference.levels[index];
  }
  return sum * reference.scale;
}

/**
 * How much a photo looks like a place: the best cosine with the reference
 * photos of the place (SPEC §6.1). None when the place has no reference photo.
 */
export function likeness(
  vector: Float32Array,
  references: readonly ReferenceVector[],
): number | null {
  if (references.length === 0) {
    return null;
  }
  return Math.max(...references.map((reference) => cosine(vector, reference)));
}

/** What a photo says of a place. */
export type Look = {
  /** How much the photo looks like the place. */
  likeness: number;
  /** 1 for the place of the app the photo looks most like; places as alike share a rank. */
  rank: number;
};

/** How much a photo looks like each place that has reference photos, and how it ranks among them all. */
export function lookAtAll(
  vector: Float32Array,
  references: ReadonlyMap<string, readonly ReferenceVector[]>,
): Map<string, Look> {
  const scores: [string, number][] = [];
  for (const [id, photos] of references) {
    const found = likeness(vector, photos);
    if (found !== null) {
      scores.push([id, found]);
    }
  }
  scores.sort((first, second) => second[1] - first[1]);
  const looks = new Map<string, Look>();
  let rank = 0;
  scores.forEach(([id, score], index) => {
    if (index === 0 || score < scores[index - 1][1]) {
      rank = index + 1;
    }
    looks.set(id, { likeness: score, rank });
  });
  return looks;
}
