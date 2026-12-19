import type { ReferenceVector } from '@/db/monuments';

import { cosine, likeness, lookAtAll } from './likeness';

function reference(levels: number[], rank = 1): ReferenceVector {
  const length = Math.hypot(...levels);
  return { rank, scale: 1 / length, levels: Int8Array.from(levels) };
}

describe('likeness', () => {
  const east = Float32Array.from([1, 0, 0]);

  it('is the cosine with the reference vector, its bytes scaled', () => {
    expect(cosine(east, reference([127, 0, 0]))).toBeCloseTo(1);
    expect(cosine(east, reference([0, 127, 0]))).toBeCloseTo(0);
    expect(cosine(east, reference([90, 90, 0]))).toBeCloseTo(Math.SQRT1_2);
    expect(cosine(east, reference([-127, 0, 0]))).toBeCloseTo(-1);
  });

  it('is the best cosine with the reference photos of a place', () => {
    const photos = [reference([0, 127, 0], 1), reference([90, 90, 0], 2), reference([0, 0, 1], 3)];
    expect(likeness(east, photos)).toBeCloseTo(Math.SQRT1_2);
    expect(likeness(east, [])).toBeNull();
  });
});

describe('lookAtAll', () => {
  const east = Float32Array.from([1, 0, 0]);

  it('ranks the places from the one the photo looks most like', () => {
    const looks = lookAtAll(
      east,
      new Map([
        ['north', [reference([0, 127, 0])]],
        ['east', [reference([0, 127, 0]), reference([127, 0, 0])]],
        ['northeast', [reference([90, 90, 0])]],
        ['bare', []],
      ]),
    );
    expect(looks.get('east')?.rank).toBe(1);
    expect(looks.get('east')?.likeness).toBeCloseTo(1);
    expect(looks.get('northeast')?.rank).toBe(2);
    expect(looks.get('north')?.rank).toBe(3);
    // A place without a reference photo is not ranked.
    expect(looks.has('bare')).toBe(false);
  });

  it('gives places as alike the same rank', () => {
    const looks = lookAtAll(
      east,
      new Map([
        ['left', [reference([90, 90, 0])]],
        ['right', [reference([90, -90, 0])]],
        ['behind', [reference([-127, 0, 0])]],
      ]),
    );
    expect([looks.get('left')?.rank, looks.get('right')?.rank, looks.get('behind')?.rank]).toEqual([
      1, 1, 3,
    ]);
  });
});
