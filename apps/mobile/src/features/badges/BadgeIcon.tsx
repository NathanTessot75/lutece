import { Image, StyleSheet, View } from 'react-native';

import type { Badge } from '@/features/game/badges';
import { Text } from '@/lib/typography';

import { BADGE_ART_FILES } from './badgeArtFiles';

type Props = {
  badge: Badge;
  /** The side of the square the drawing fits in. */
  size: number;
  /** In grey, as a badge still to win; a badge won or offered to win keeps its colours. */
  greyed: boolean;
};

/**
 * The icon of a badge: its drawing, alone on the page, in colour or in grey,
 * filling as much of its square as the pipeline says. A badge whose drawing
 * is not made yet shows its emoji.
 */
export function BadgeIcon({ badge, size, greyed }: Props) {
  const art = BADGE_ART_FILES[badge.slug];
  return (
    <View style={[styles.square, { width: size, height: size }]}>
      {art === undefined ? (
        <Text style={[{ fontSize: size * 0.55 }, greyed && styles.lockedEmoji]}>{badge.icon}</Text>
      ) : (
        <Image
          source={greyed ? art.locked : art.won}
          style={[
            { width: size * art.scale, height: size * art.scale },
            greyed && styles.lockedArt,
          ]}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  square: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedEmoji: { opacity: 0.3 },
  lockedArt: { opacity: 0.55 },
});
