import type { ViewStyle } from 'react-native';

// A brown of the stone in the shade, softer under a card than a black.
const SHADE = '#6B5532';

// Only the shadow, so that it goes on a text field as well as on a view.
type Shadow = Pick<ViewStyle, 'shadowColor' | 'shadowOpacity' | 'shadowRadius' | 'shadowOffset'>;

/** A card lifted off the stone: a soft, warm shadow under it rather than a line around it. */
export const RAISED: Shadow = {
  shadowColor: SHADE,
  shadowOpacity: 0.16,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
};

/** The same, closer to the stone, for the small things: a chip, a button. */
export const RAISED_LOW: Shadow = {
  shadowColor: SHADE,
  shadowOpacity: 0.12,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 3 },
};

/** The corners of a card across the width of the page. */
export const CARD_RADIUS = 24;

/** The corners of a smaller card: a tile, a row. */
export const TILE_RADIUS = 20;

/** Room around a horizontal list of raised cards for their shadow, which the list would otherwise cut. */
export const SHADOW_ROOM = 26;
