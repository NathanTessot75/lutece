import { DefaultTheme } from 'expo-router';

import type { RarityTier } from '@/db/monuments';

import { fonts } from './typography';

export type Theme = {
  background: string;
  surface: string;
  text: string;
  secondaryText: string;
  separator: string;
  /** What the app invites to touch: buttons, links, what is chosen. */
  accent: string;
  onAccent: string;
  /** What is won: a capture, its points, a reward. */
  gold: string;
  onGold: string;
  /** What remains to capture. */
  pending: string;
  /** What is captured, and what is written on it. */
  captured: string;
  onCaptured: string;
  /**
   * The places on the map: to capture, in the gilding, softer than the slate
   * on the map (decision of 19 December 2026), captured, and what is drawn
   * on them.
   */
  mapToCapture: string;
  mapCaptured: string;
  onMap: string;
  /** What can only be looked at. */
  muted: string;
  /**
   * Each tier of rarity, readable as text on the surface and the background:
   * grey, blue, violet and gold, the scale that players know from other games
   * (decision of 19 December 2026). None is the green of what is captured.
   */
  rarity: Record<RarityTier, string>;
  /** What lies over the drawing of a place not yet captured, and how much it hides. */
  veil: { color: string; opacity: number };
};

// The palette of the art direction (16 November 2026): the stone of Paris,
// the ink of its texts, the slate and zinc of its roofs, the gilding of its
// gates, and the verdigris of its copper.
const LIMESTONE = '#F2EDE3';
const POLISHED_STONE = '#FBF8F2';
const INK = '#24272B';
const SLATE = '#2E4050';
const VERDIGRIS = '#43705F';
const GILDING = '#C9A24A';
const NIGHT_STONE = '#16181B';
const LAMPLIGHT = '#D9B45F';

const LIGHT: Theme = {
  background: LIMESTONE,
  surface: POLISHED_STONE,
  text: INK,
  secondaryText: '#6B6358',
  separator: '#E2D9C9',
  accent: SLATE,
  onAccent: POLISHED_STONE,
  gold: GILDING,
  onGold: INK,
  pending: SLATE,
  captured: VERDIGRIS,
  onCaptured: POLISHED_STONE,
  mapToCapture: GILDING,
  mapCaptured: VERDIGRIS,
  onMap: POLISHED_STONE,
  muted: '#C9C0B2',
  rarity: {
    commun: '#6F675C',
    peu_commun: '#2366B0',
    rare: '#7244AE',
    légendaire: '#946000',
  },
  veil: { color: '#FFFFFF', opacity: 0.65 },
};

/** Paris at night, stone under the street lamps: the screens shown dark on
 * purpose, the camera and a victory. */
export const NIGHT: Theme = {
  background: NIGHT_STONE,
  surface: '#24282D',
  text: '#EEE7DA',
  secondaryText: '#A79F93',
  separator: '#34393F',
  accent: LAMPLIGHT,
  onAccent: NIGHT_STONE,
  gold: LAMPLIGHT,
  onGold: NIGHT_STONE,
  pending: '#9DB3C4',
  captured: '#9EC3B2',
  onCaptured: NIGHT_STONE,
  mapToCapture: '#3B5A78',
  mapCaptured: '#3E7A63',
  onMap: '#EEE7DA',
  muted: '#4A5057',
  rarity: {
    commun: '#B8AFA2',
    peu_commun: '#7FB0E8',
    rare: '#B996E8',
    légendaire: '#F0C14B',
  },
  veil: { color: '#0B0C0E', opacity: 0.8 },
};

/**
 * The colours of the app: the light ones whatever the appearance of the
 * phone (decision of 19 December 2026). Only the camera and a victory are
 * shown at night, in the colours of NIGHT.
 */
export function useTheme(): Theme {
  return LIGHT;
}

/** The navigation bars and tab bar in the colours and faces of the app. */
export function useNavigationTheme(): typeof DefaultTheme {
  return {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      primary: LIGHT.accent,
      background: LIGHT.background,
      card: LIGHT.background,
      text: LIGHT.text,
      border: LIGHT.separator,
    },
    fonts: {
      regular: { fontFamily: fonts.regular, fontWeight: 'normal' },
      medium: { fontFamily: fonts.medium, fontWeight: 'normal' },
      bold: { fontFamily: fonts.bold, fontWeight: 'normal' },
      heavy: { fontFamily: fonts.heavy, fontWeight: 'normal' },
    },
  };
}
