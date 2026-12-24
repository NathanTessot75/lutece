const COVER: number = require('../../../assets/welcome/cover.webp');
const MAP: number = require('../../../assets/welcome/map.webp');
const REWARDS: number = require('../../../assets/welcome/rewards.webp');
const POSITION: number = require('../../../assets/welcome/position.webp');
const READY: number = require('../../../assets/welcome/ready.webp');
const OPERA: number = require('../../../assets/welcome/opera.webp');
const SACRE_COEUR: number = require('../../../assets/welcome/sacrecoeur.webp');
const NOTRE_DAME: number = require('../../../assets/welcome/notredame.webp');
const PANTHEON: number = require('../../../assets/welcome/pantheon.webp');
const INVALIDES: number = require('../../../assets/welcome/invalides.webp');

/** The watercolours of the pages of the first launch, which the pipeline writes (`welcome_art`). */
export const PICTURES = {
  /** The Eiffel Tower behind the name of the app, over the whole screen. */
  cover: COVER,
  /** A map of Paris, true to the ground. */
  map: MAP,
  /** An album of monuments on the table of a café, medals and a cup beside it. */
  rewards: REWARDS,
  /** The map unfolded on the same table, a pin in it. */
  position: POSITION,
  /** The Pont Alexandre-III behind the last page, over the whole screen. */
  ready: READY,
} as const;

/** Places under their sky, to show in a circle. */
export const MEDALS = {
  opera: OPERA,
  sacreCoeur: SACRE_COEUR,
  notreDame: NOTRE_DAME,
  pantheon: PANTHEON,
  invalides: INVALIDES,
} as const;

/** The place whose drawing in the collection tells how one is captured: Notre-Dame. */
export const CAPTURED_PLACE = '45e3eb96-55b4-5ddc-8caa-b3219e0969e1';
