import { StyleSheet, View } from 'react-native';

import type { MonumentSummary, RarityTier } from '@/db/monuments';
import { formatPoints, tierLabel } from '@/features/game/rarity';
import { formatCount } from '@/lib/format';
import type { Theme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

import { countByTier } from './catalogue';
import { MARGIN } from './CatalogueCard';

const TIERS: readonly RarityTier[] = ['commun', 'peu_commun', 'rare', 'légendaire'];

type Props = {
  monuments: readonly MonumentSummary[];
  captured: { has: (id: string) => boolean };
  points: number;
  theme: Theme;
};

/** How much of these places is captured, in all and by rarity, and the points they brought. */
export function CatalogueHero({ monuments, captured, points, theme }: Props) {
  const total = monuments.length;
  const count = monuments.filter((monument) => captured.has(monument.id)).length;
  const tiers = countByTier(monuments, captured);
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
      <View style={styles.tiers}>
        {/* A series may hold no place of a tier. */}
        {TIERS.filter((tier) => tiers[tier].total > 0).map((tier) => (
          <View
            key={tier}
            style={styles.tier}
            accessible
            accessibilityLabel={`${tierLabel(tier)} : ${tiers[tier].captured} sur ${tiers[tier].total}`}
          >
            <View style={[styles.dot, { backgroundColor: theme.rarity[tier] }]} />
            <Text style={[styles.tierCount, { color: theme.secondaryText }]}>
              {tiers[tier].captured}/{tiers[tier].total}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginHorizontal: MARGIN,
    marginTop: 4,
    borderRadius: 20,
    padding: 16,
    gap: 10,
  },
  heroLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  // Playfair draws old-style figures: « 1er » would read « ıer ».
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
  tiers: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tier: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tierCount: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
});
