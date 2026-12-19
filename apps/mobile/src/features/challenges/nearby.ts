import type { MonumentPlace } from '@/db/monuments';
import { type Coordinates, distanceBetween } from '@/features/capture/geometry';

/** How far around the player the places are counted. */
export const AROUND_M = 500;

export type Nearby = {
  /** The closest place still to capture, and how far it is. */
  place: MonumentPlace;
  distanceM: number;
  /** How many other places to capture lie within AROUND_M. */
  others: number;
};

/** The closest place still to capture, and how many others lie around the player; none when all are captured. */
export function nearby(
  places: readonly MonumentPlace[],
  captured: { has: (id: string) => boolean },
  position: Coordinates,
): Nearby | null {
  const left = places
    .filter((place) => place.readiness !== 'not_ready' && !captured.has(place.id))
    .map((place) => ({
      place,
      distanceM: distanceBetween(position, { latitude: place.lat, longitude: place.lon }),
    }))
    .sort((a, b) => a.distanceM - b.distanceM);
  if (left.length === 0) {
    return null;
  }
  const [closest, ...rest] = left;
  return { ...closest, others: rest.filter((one) => one.distanceM <= AROUND_M).length };
}
