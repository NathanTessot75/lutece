import type { CoverCandidate } from '@/db/series';
import { drawingOf } from '@/features/monuments/drawings';

/**
 * The place whose drawing stands for each series. Mostly its best-known
 * place, but not where that one stands badly for it (the Bataclan for the
 * cafés, the musée d'Orsay for the stations, the Invalides for the
 * hospitals) or where another drawing reads better (the clock tower of the
 * gare de Lyon, the Grande synagogue). A series added later takes the
 * drawing of its best-known place.
 */
const CHOSEN: Readonly<Record<string, string>> = {
  ponts: '5151313c-12e6-502d-9856-39481fe0b52f', // Pont Neuf
  fontaines: '936ef559-98e7-51a7-aa2d-c9f0ec5e5248', // Fontaine des Innocents
  'passages-couverts': '0de3840a-24b4-5dd5-ae3b-f873dbbcdff3', // Galerie Vivienne
  gares: '3d34369a-0296-541f-802e-5ccdbc4aca09', // Gare de Lyon
  'places-et-jardins': '843329e1-48ae-5d38-83cc-6fbb0d58c2c1', // Place des Vosges
  eglises: '45e3eb96-55b4-5ddc-8caa-b3219e0969e1', // Cathédrale Notre-Dame
  cultes: '027bea1c-368b-56d8-ada2-50f8ac395500', // Grande synagogue
  couvents: '19359dcc-b5e8-59a6-b120-a811772c81f9', // Palais abbatial de Saint-Germain-des-Prés
  'hotels-particuliers': 'dc05a449-a70b-5aed-a755-178fa606fad9', // Palais de l'Élysée
  'hotels-du-marais': 'dfc0a4e1-2d03-54e2-be1a-17c99bf45919', // Musée Carnavalet
  theatres: '51b3bef0-865a-57f4-ad8d-10093a57dc2b', // Opéra Garnier
  'cabarets-et-salles': 'a76df9a1-cae2-5873-b79a-7c3a674c1b75', // Moulin Rouge
  cafes: '7a54c0e3-a087-5324-aee7-37d73030586b', // Café de Flore
  'grands-magasins': 'c34f5a58-d37f-5a60-95fe-05ec88e3b6cd', // La Samaritaine
  musees: '12a45b02-2711-52ee-b26b-b0aec61665e9', // Centre Pompidou
  'monuments-et-statues': '26d0f8a9-210d-5e5c-a5fc-b8c8ace4f9b3', // Tour Eiffel
  'portes-et-barrieres': '3327c0a2-5edc-53f8-bae3-6958e8832bcc', // Porte Saint-Denis
  ecoles: 'dd17d671-e2a2-5e7b-bafc-3837f40c4b82', // École normale supérieure
  hopitaux: '09598b1b-e3ce-5735-9bf8-db03589f4b8b', // Hôpital de la Salpêtrière
  stades: '4a52aa89-f074-5ed6-8434-d09ab30230d4', // Parc des Princes
  cimetieres: 'd16a2da5-24d7-5c7e-bbf2-45b50d3ce1bf', // Cimetière du Père-Lachaise
};

/**
 * The place whose drawing stands for each series, by slug: the place chosen
 * for it, else its best-known place that has a drawing.
 */
export function chooseCovers(
  candidates: readonly CoverCandidate[],
  chosen: Readonly<Record<string, string>> = CHOSEN,
  hasDrawing: (id: string) => boolean = (id) => drawingOf(id) !== null,
): Map<string, string> {
  const covers = new Map<string, string>();
  for (const candidate of candidates) {
    if (!hasDrawing(candidate.id)) {
      continue;
    }
    // The candidates come the best known first.
    if (candidate.id === chosen[candidate.slug] || !covers.has(candidate.slug)) {
      covers.set(candidate.slug, candidate.id);
    }
  }
  return covers;
}
