import { SymbolView } from 'expo-symbols';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { formatPoints } from '@/features/game/rarity';
import type { Theme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { Avatar } from './Avatar';
import { type Standing, canReport } from './send';

// Watercolours of the pipeline (`header_art`): a garland over the podium, the
// podium itself with its numbers, and a trophy on the block of the first.
const GARLAND: number = require('../../../assets/headers/guirlande.webp');
const PODIUM: number = require('../../../assets/headers/podium.webp');
const TROPHY: number = require('../../../assets/headers/trophee.webp');
const GARLAND_RATIO = 282 / 1000;
// The lowest pennant of the garland, as a fraction of its height.
const PENNANT_TIP = 200 / 282;
const PODIUM_RATIO = 449 / 1000;
const TROPHY_RATIO = 884 / 1000;

// The top of each block of the podium watercolour, by place, as a fraction of
// the image's height.
const BLOCK_TOPS = [161 / 449, 221 / 449, 256 / 449] as const;
// From one block centre to the next, as a fraction of the image.
const PITCH = 0.233;
// The watercolour is drawn a little wider than the podium's width, so its
// blocks leave room for the names; only its faint wash goes past the sides.
const SPREAD = 1.15;
// The cup within the trophy watercolour, as fractions of the image: the
// centre of its base, where the cup starts (just under what is above it) and
// where its base ends. Its pale wash around is left to overlap what is next
// to it.
const CUP = { centre: 396 / 884, top: 0.2, base: 812 / 1000 };

/** The podium of the leaderboard page, and the smaller one of the Défis card. */
export type PodiumSize = 'page' | 'card';

const SIZES = {
  page: { first: 84, other: 64, crown: 28, trophy: 190, name: 15, belowGarland: 14 },
  card: { first: 62, other: 48, crown: 22, trophy: 174, name: 14, belowGarland: 10 },
} as const;

// A longer name takes two lines: on one, it would be too small to read.
const ONE_LINE_NAME = 13;

// The places from left to right: the second, the first, the third.
const ORDER = [1, 0, 2] as const;

type ColumnProps = {
  place: 0 | 1 | 2;
  standing: Standing | undefined;
  size: PodiumSize;
  /** The width of the column: from one block centre to the next. */
  width: number;
  /** Called with the player once touched; the podium is not touched without it. */
  onPlayer?: (standing: Standing) => void;
  /** How high the column's block rises above the bottom of the watercolour. */
  rise: number;
  theme: Theme;
};

function Column({ place, standing, onPlayer, size, width, rise, theme }: ColumnProps) {
  const sizes = SIZES[size];
  const first = place === 0;
  const touched =
    onPlayer !== undefined && standing !== undefined && canReport(standing)
      ? () => onPlayer(standing)
      : undefined;
  return (
    <Pressable
      style={[styles.column, { width, paddingBottom: rise }, first && styles.firstColumn]}
      onPress={touched}
      disabled={touched === undefined}
      accessible={touched !== undefined}
    >
      {first && <SymbolView name="crown.fill" size={sizes.crown} tintColor={theme.gold} />}
      {standing === undefined ? (
        <View
          style={[
            styles.empty,
            {
              width: first ? sizes.first : sizes.other,
              height: first ? sizes.first : sizes.other,
              borderRadius: sizes.first,
              borderColor: theme.separator,
            },
          ]}
        />
      ) : (
        <Avatar
          place={standing.avatar}
          name={standing.username}
          size={first ? sizes.first : sizes.other}
          ring={first ? theme.gold : undefined}
          theme={theme}
        />
      )}
      <Text
        // The names of the second and third shrink before they reach the
        // block of the first, which rises beside them.
        style={[
          styles.name,
          { color: theme.text, fontSize: sizes.name, maxWidth: first ? '100%' : '80%' },
        ]}
        numberOfLines={(standing?.username.length ?? 0) > ONE_LINE_NAME ? 2 : 1}
        adjustsFontSizeToFit
        minimumFontScale={0.55}
      >
        {standing?.username ?? '—'}
      </Text>
      {standing?.isMe === true && (
        <View style={[styles.me, { backgroundColor: theme.gold }]}>
          <Text style={[styles.meLabel, { color: theme.onGold }]}>Vous</Text>
        </View>
      )}
      <Text
        style={[styles.points, { color: theme.secondaryText }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {standing === undefined ? ' ' : formatPoints(standing.points)}
      </Text>
      {first && (
        // Standing on the block of the first, its base on the block's top.
        <Image
          source={TROPHY}
          style={{
            width: sizes.trophy * TROPHY_RATIO,
            height: sizes.trophy,
            marginTop: -sizes.trophy * CUP.top,
            marginBottom: -sizes.trophy * (1 - CUP.base),
            transform: [{ translateX: sizes.trophy * TROPHY_RATIO * (0.5 - CUP.centre) }],
          }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      )}
    </Pressable>
  );
}

type Props = {
  /** The leaderboard from its first; only the first three stand on the podium. */
  standings: readonly Standing[];
  onPlayer?: (standing: Standing) => void;
  size: PodiumSize;
  /** The width the podium has, for its garland and its watercolour. */
  width: number;
  /** How far the garland reaches past each side: to the screen's or the card's edges. */
  bleed: number;
  theme: Theme;
};

/** The three best players on the watercolour podium, under a garland, the trophy before the first. */
export function Podium({ standings, onPlayer, size, width, bleed, theme }: Props) {
  const three = standings.slice(0, 3);
  const garland = (width + 2 * bleed) * GARLAND_RATIO;
  const art = width * SPREAD;
  const artHeight = art * PODIUM_RATIO;
  return (
    // The crown of the first hangs a little under the lowest pennants.
    <View style={[styles.podium, { paddingTop: garland * PENNANT_TIP + SIZES[size].belowGarland }]}>
      <Image
        source={GARLAND}
        style={[styles.garland, { left: -bleed, width: width + 2 * bleed, height: garland }]}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
      <Image
        source={PODIUM}
        style={[styles.art, { left: (width - art) / 2, width: art, height: artHeight }]}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
      <View style={styles.columns}>
        {ORDER.map((place) => (
          <Column
            key={place}
            place={place}
            standing={three[place]}
            onPlayer={onPlayer}
            size={size}
            width={art * PITCH}
            rise={artHeight * (1 - BLOCK_TOPS[place])}
            theme={theme}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  podium: {
    alignSelf: 'stretch',
  },
  garland: {
    position: 'absolute',
    top: 0,
    pointerEvents: 'none',
  },
  art: {
    position: 'absolute',
    bottom: 0,
    pointerEvents: 'none',
  },
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  column: {
    alignItems: 'center',
    gap: 3,
  },
  firstColumn: {
    zIndex: 1,
  },
  empty: {
    borderWidth: 2,
    borderStyle: 'dashed',
  },
  name: {
    marginTop: 4,
    fontWeight: '700',
    textAlign: 'center',
  },
  me: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 1,
  },
  meLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  points: {
    maxWidth: '86%',
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    marginBottom: 6,
  },
});
