import type { Capture } from '@/db/captures';

import { chooseCovers, latestPhoto } from './seriesCovers';

function candidate(slug: string, id: string) {
  return { slug, id, thumbUrl: `https://commons/${id}.jpg` };
}

function capture(monumentId: string, photoFile: string | null): Capture {
  return {
    monumentId,
    capturedAt: '2026-11-18T10:00:00Z',
    photoFile,
    points: 10,
    latitude: 48.85,
    longitude: 2.35,
  };
}

describe('chooseCovers', () => {
  const candidates = [
    candidate('gares', 'orsay'),
    candidate('gares', 'nord'),
    candidate('ponts', 'pont-neuf'),
    candidate('ponts', 'pont-marie'),
  ];

  it('takes the best-known place of each series', () => {
    expect(chooseCovers(candidates, {})).toEqual(
      new Map([
        ['gares', 'https://commons/orsay.jpg'],
        ['ponts', 'https://commons/pont-neuf.jpg'],
      ]),
    );
  });

  it('takes the place chosen for a series, wherever it comes', () => {
    const covers = chooseCovers(candidates, { gares: 'nord', ponts: 'pont-neuf' });
    expect(covers.get('gares')).toBe('https://commons/nord.jpg');
    expect(covers.get('ponts')).toBe('https://commons/pont-neuf.jpg');
  });

  it('falls back on the best known when the chosen place has no photo', () => {
    expect(chooseCovers(candidates, { gares: 'est' }).get('gares')).toBe(
      'https://commons/orsay.jpg',
    );
  });
});

describe('latestPhoto', () => {
  const captures = [
    capture('pont-marie', null),
    capture('nord', 'nord.jpg'),
    capture('pont-neuf', 'pont-neuf.jpg'),
    capture('orsay', 'orsay.jpg'),
  ];

  it('takes the latest capture of the series that has a photo', () => {
    expect(latestPhoto(['pont-neuf', 'pont-marie'], captures)).toBe('pont-neuf.jpg');
    expect(latestPhoto(['orsay', 'nord'], captures)).toBe('nord.jpg');
  });

  it('has none before a capture with a photo', () => {
    expect(latestPhoto(['pont-marie'], captures)).toBeNull();
    expect(latestPhoto(['est'], captures)).toBeNull();
  });
});
