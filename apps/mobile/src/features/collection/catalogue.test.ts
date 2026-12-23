import type { MonumentSummary, RarityTier } from '@/db/monuments';

import { type Line, chapters, formatNumber, neighbourhood, numberPlaces, rows } from './catalogue';

function place(
  id: string,
  title: string,
  arrondissement: number | null,
  rarityTier: RarityTier | null = 'commun',
): MonumentSummary {
  return {
    id,
    title,
    arrondissement,
    category: null,
    century: null,
    readiness: 'ready',
    rarityTier,
  };
}

const PLACES = [
  place('vosges', 'Place des Vosges', 4, 'rare'),
  place('chapelle', 'Sainte-Chapelle', 1, 'légendaire'),
  place('eustache', 'Église Saint-Eustache', 1),
  place('bourse', 'Bourse de commerce', 1),
  place('sully', 'Hôtel de Sully', 4, 'peu_commun'),
];

describe('numberPlaces', () => {
  it('numbers the places by arrondissement, then in alphabetical order', () => {
    expect(numberPlaces(PLACES).map(({ number, monument }) => [number, monument.id])).toEqual([
      [1, 'bourse'],
      [2, 'eustache'],
      [3, 'chapelle'],
      [4, 'sully'],
      [5, 'vosges'],
    ]);
  });

  it('writes a number on three digits', () => {
    expect(formatNumber(7)).toBe('N° 007');
    expect(formatNumber(394)).toBe('N° 394');
  });
});

describe('neighbourhood', () => {
  const lines = (around: Line[] | undefined) =>
    around?.map(({ chapter, row }) =>
      row === null ? chapter.arrondissement : row.map((entry) => entry.monument.id),
    );

  it('gives the row of a place, and the lines of the catalogue around it', () => {
    const around = neighbourhood(PLACES, new Set(), 'chapelle', 2);
    expect(lines(around?.above)).toEqual([1, ['bourse', 'eustache']]);
    expect(around?.row.map((entry) => entry.monument.id)).toEqual(['chapelle']);
    expect(lines(around?.below)).toEqual([4, ['sully', 'vosges']]);
    expect(around?.column).toBe(0);
    expect(neighbourhood(PLACES, new Set(), 'vosges', 2)?.column).toBe(1);
  });

  it('gives nothing for a place that is not in the catalogue', () => {
    expect(neighbourhood(PLACES, new Set(), 'eiffel', 3)).toBeNull();
  });
});

describe('chapters', () => {
  const entries = numberPlaces(PLACES);
  const captured = new Set(['chapelle', 'sully']);

  it('gathers the places by arrondissement, with how many are captured', () => {
    const all = chapters(entries, 'all', '', captured);
    expect(
      all.map(({ arrondissement, entries: kept, captured: count, total }) => [
        arrondissement,
        kept.length,
        count,
        total,
      ]),
    ).toEqual([
      [1, 3, 1, 3],
      [4, 2, 1, 2],
    ]);
  });

  it('keeps the places captured, or those to capture', () => {
    const ids = (filter: 'captured' | 'toCapture') =>
      chapters(entries, filter, '', captured).flatMap((chapter) =>
        chapter.entries.map((entry) => entry.monument.id),
      );
    expect(ids('captured')).toEqual(['chapelle', 'sully']);
    expect(ids('toCapture')).toEqual(['bourse', 'eustache', 'vosges']);
  });

  it('counts the places of a chapter whatever the filter', () => {
    const [first] = chapters(entries, 'toCapture', '', captured);
    expect([first.entries.length, first.captured, first.total]).toEqual([2, 1, 3]);
  });

  it('searches the names without minding accents nor case, and the numbers', () => {
    const found = (search: string) =>
      chapters(entries, 'all', search, captured).flatMap((chapter) =>
        chapter.entries.map((entry) => entry.monument.id),
      );
    expect(found('eglise')).toEqual(['eustache']);
    expect(found('  SULLY ')).toEqual(['sully']);
    expect(found('005')).toEqual(['vosges']);
    expect(found('tour')).toEqual([]);
  });
});

describe('rows', () => {
  it('cuts a list into rows, the last one shorter', () => {
    expect(rows([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([[1, 2, 3], [4, 5, 6], [7]]);
    expect(rows([], 3)).toEqual([]);
  });
});
