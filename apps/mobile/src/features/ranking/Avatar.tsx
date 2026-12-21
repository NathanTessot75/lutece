import { Image, StyleSheet, View } from 'react-native';

import { drawingOf } from '@/features/monuments/drawings';
import type { Theme } from '@/lib/theme';

import { pictureOf } from './pseudonym';

type Props = {
  /** The place whose drawing is the picture; none draws one from the name. */
  place: string | null;
  name: string;
  size: number;
  /** The colour of the ring, the gilding for the first; the card otherwise. */
  ring?: string;
  theme: Theme;
};

// The drawings are wider than high, the monument in their middle: drawn this
// much wider than the medallion, they fill it and lose only paper.
const ZOOM = 1.3;
const RING = 2.5;

/** The picture of a player: the drawing of a place in a round medallion. */
export function Avatar({ place, name, size, ring, theme }: Props) {
  const source = drawingOf(place ?? '') ?? drawingOf(pictureOf(name) ?? '');
  const inner = size - 2 * RING;
  return (
    <View
      style={[
        styles.medallion,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: ring ?? theme.surface,
          backgroundColor: theme.background,
        },
      ]}
    >
      {source !== null && (
        <Image
          source={source}
          style={{ width: inner * ZOOM, height: inner * ZOOM * 0.75 }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  medallion: {
    borderWidth: RING,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 6px rgba(107, 85, 50, 0.18)',
  },
});
