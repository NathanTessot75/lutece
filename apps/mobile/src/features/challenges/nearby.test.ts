import type { MonumentPlace } from '@/db/monuments';

import { nearby } from './nearby';

// Near the parvis of Notre-Dame; 0.001° of latitude is about 111 m.
const HERE = { latitude: 48.853, longitude: 2.347 };

function place(id: string, metresNorth: number, changes: Partial<MonumentPlace> = {}): MonumentPlace {
  return {
    id,
    title: id,
    arrondissement: 4,
    category: null,
    century: null,
    readiness: 'ready',
    rarityTier: 'commun',
    lat: HERE.latitude + metresNorth / 111_195,
    lon: HERE.longitude,
    ...changes,
  };
}

describe('nearby', () => {
  const places = [
    place('far', 900),
    place('close', 120),
    place('closer', 60, { readiness: 'not_ready' }),
    place('captured', 30),
    place('around', 450),
  ];

  it('finds the closest place still to capture, and the others around', () => {
    const found = nearby(places, new Set(['captured']), HERE);
    expect(found?.place.id).toBe('close');
    expect(found?.distanceM).toBeCloseTo(120, 0);
    expect(found?.others).toBe(1);
  });

  it('counts no place beyond the round of the player', () => {
    expect(nearby([place('far', 900)], new Set(), HERE)?.others).toBe(0);
  });

  it('has nothing once every place is captured', () => {
    expect(nearby(places, new Set(['far', 'close', 'captured', 'around']), HERE)).toBeNull();
  });
});
