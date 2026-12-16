import type { ImageSourcePropType } from 'react-native';

import { DRAWING_FILES } from './drawingFiles';

/**
 * The drawing of a place, cut out of its paper, if it has one yet. The
 * pipeline (`drawings`) writes the list; the places without a drawing keep
 * a sheet of paper or a pictogram until theirs are made.
 */
export function drawingOf(placeId: string): ImageSourcePropType | null {
  return DRAWING_FILES[placeId] ?? null;
}
