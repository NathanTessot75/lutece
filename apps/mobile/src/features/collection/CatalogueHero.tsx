import { StyleSheet, View } from 'react-native';

import type { MonumentSummary } from '@/db/monuments';
import { formatPoints } from '@/features/game/rarity';
import { formatCount } from '@/lib/format';
import { CARD_RADIUS, RAISED } from '@/lib/surface';
import type { Theme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

import { MARGIN } from './CatalogueCard';

type Props = {
  monuments: readonly MonumentSummary[];
  captured: { has: (id: string) => boolean };
  points: number;
  theme: Theme;
};

/** How much of these places is captured, and the points they brought. */
export function CatalogueHero({ monuments, captured, points, theme }: Props) {
  const total = monuments.length;
  const count = monuments.filter((monument) => captured.has(monument.id)).length;
  return (
    <View style={[styles.hero, { backgroundColor: theme.surface }]}>
      <View style={styles.heroLine}>
        <Text style={[styles.heroCount, { color: theme.text }]}>{formatCount(count)}</Text>
        <Text style={[styles.heroTotal, { color: theme.secondaryText }]}>
          / {formatCount(total)} {total > 1 ? 'lieux capturés' : 'lieu capturé'}
        </Text>
        <Text style={[styles.heroPoints, { color: theme.rarity.légendaire }]}>
          {formatPoints(points)}
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: theme.separator }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${total === 0 ? 0 : (count / total) * 100}%`,
              backgroundColor: theme.captured,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginHorizontal: MARGIN,
    marginTop: 4,
    borderRadius: CARD_RADIUS,
    padding: 16,
    gap: 10,
    ...RAISED,
  },
  heroLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  // Lining figures, should the title face draw old-style ones by default.
  heroCount: {
    fontFamily: fonts.title,
    fontSize: 34,
    lineHeight: 40,
    fontVariant: ['lining-nums'],
  },
  heroTotal: {
    flex: 1,
    fontSize: 15,
  },
  heroPoints: {
    fontSize: 15,
    fontWeight: '700',
  },
  track: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
  },
});
