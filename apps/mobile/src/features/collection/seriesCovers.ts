import type { Capture } from '@/db/captures';
import type { CoverCandidate } from '@/db/series';

/**
 * Where the best-known place of a series stands badly for it (the Bataclan
 * for the cafés, the musée d'Orsay for the stations, the Invalides for the
 * hospitals), or its photo does (the Concorde under works, the Parc des
 * Princes seen from a street).
 */
const CHOSEN: Readonly<Record<string, string>> = {
  'places-et-jardins': '843329e1-48ae-5d38-83cc-6fbb0d58c2c1', // Place des Vosges
  gares: '7ec11b6f-4bf4-5450-8efe-6025549c15a3', // Gare de Paris-Nord
  cafes: '7a54c0e3-a087-5324-aee7-37d73030586b', // Café de Flore
  hopitaux: '09598b1b-e3ce-5735-9bf8-db03589f4b8b', // Hôpital de la Salpêtrière
  stades: 'd9218921-aa4e-50a1-9961-6664503e6a7d', // Stade Roland-Garros
};

/** The photo that stands for each series: of the place chosen for it, else of its best-known place. */
export function chooseCovers(
  candidates: readonly CoverCandidate[],
  chosen: Readonly<Record<string, string>> = CHOSEN,
): Map<string, string> {
  const covers = new Map<string, string>();
  for (const candidate of candidates) {
    // The candidates come the best known first.
    if (candidate.id === chosen[candidate.slug] || !covers.has(candidate.slug)) {
      covers.set(candidate.slug, candidate.thumbUrl);
    }
  }
  return covers;
}

/** The photo of the latest capture of a place of the series, if any has one. */
export function latestPhoto(ids: readonly string[], captures: readonly Capture[]): string | null {
  const places = new Set(ids);
  // The captures come newest first.
  const found = captures.find(
    (capture) => places.has(capture.monumentId) && capture.photoFile !== null,
  );
  return found?.photoFile ?? null;
}
