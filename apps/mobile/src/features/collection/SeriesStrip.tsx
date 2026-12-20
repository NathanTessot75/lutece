import { SymbolView } from 'expo-symbols';
import {
  FlatList,
  Image,
  type ImageSourcePropType,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import type { Groups } from '@/db/series';
import { countProgress, formatProgress, isComplete } from '@/features/game/progress';
import { drawingOf } from '@/features/monuments/drawings';
import { RAISED, SHADOW_ROOM, TILE_RADIUS } from '@/lib/surface';
import { type Theme, useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

const WIDTH = 136;
const PICTURE = 88;
const RADIUS = TILE_RADIUS;
// The drawing sits in a slot inside the card, as on the cards of the catalogue.
const INSET = 4;

type Series = Groups['series'][number];

type CardProps = {
  series: Series;
  drawing: ImageSourcePropType | null;
  captured: { has: (id: string) => boolean };
  theme: Theme;
  onPress: () => void;
};

/** A series: the drawing of one of its places, its name and how far the player is. */
function SeriesCard({ series, drawing, captured, theme, onPress }: CardProps) {
  const progress = countProgress(series.ids, captured);
  const complete = isComplete(progress);
  const share = progress.total === 0 ? 0 : progress.captured / progress.total;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.surface },
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${series.name}, ${progress.captured} sur ${progress.total}`}
    >
      <View style={[styles.picture, { backgroundColor: theme.background }]}>
        {drawing !== null ? (
          <Image
            source={drawing}
            style={styles.drawing}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        ) : (
          <SymbolView
            name="building.columns.fill"
            size={30}
            tintColor={theme.separator}
            type="monochrome"
          />
        )}
      </View>
      <View style={styles.label}>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
          {series.name}
        </Text>
        <Text style={[styles.count, { color: complete ? theme.accent : theme.secondaryText }]}>
          {complete ? '✓ ' : ''}
          {formatProgress(progress)}
        </Text>
        <View style={[styles.track, { backgroundColor: theme.separator }]}>
          <View
            style={[
              styles.fill,
              { width: `${share * 100}%`, backgroundColor: complete ? theme.gold : theme.pending },
            ]}
          />
        </View>
      </View>
    </Pressable>
  );
}

type Props = {
  series: Groups['series'];
  /** The place whose drawing stands for each series, by slug. */
  covers: ReadonlyMap<string, string>;
  captured: { has: (id: string) => boolean };
  onOpen: (slug: string) => void;
};

/** The series, side by side, each opening the page of its places. */
export function SeriesStrip({ series, covers, captured, onOpen }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.strip}>
      <Text style={[styles.heading, { color: theme.secondaryText }]}>Séries</Text>
      <FlatList
        horizontal
        data={series}
        keyExtractor={(one) => one.slug}
        showsHorizontalScrollIndicator={false}
        style={styles.scroller}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Gap}
        renderItem={({ item }) => {
          const cover = covers.get(item.slug);
          return (
            <SeriesCard
              series={item}
              drawing={cover === undefined ? null : drawingOf(cover)}
              captured={captured}
              theme={theme}
              onPress={() => onOpen(item.slug)}
            />
          );
        }}
      />
    </View>
  );
}

function Gap() {
  return <View style={styles.gap} />;
}

const styles = StyleSheet.create({
  strip: {
    marginTop: 18,
    gap: 8,
  },
  heading: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginHorizontal: 16,
  },
  scroller: {
    marginVertical: -SHADOW_ROOM,
  },
  list: {
    paddingHorizontal: 16,
    paddingVertical: SHADOW_ROOM,
  },
  gap: {
    width: 10,
  },
  card: {
    width: WIDTH,
    borderRadius: RADIUS,
    ...RAISED,
  },
  pressed: {
    opacity: 0.75,
  },
  picture: {
    height: PICTURE,
    margin: INSET,
    marginBottom: 0,
    borderRadius: RADIUS - INSET,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Sized by the slot, not by its file (which a bundled image is otherwise).
  drawing: {
    width: '100%',
    height: '100%',
  },
  label: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 4,
  },
  name: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    minHeight: 36,
  },
  count: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
});
