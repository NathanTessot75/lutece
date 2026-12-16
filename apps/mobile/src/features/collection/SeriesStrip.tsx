import { SymbolView } from 'expo-symbols';
import { FlatList, Image, Pressable, StyleSheet, View } from 'react-native';

import type { Capture } from '@/db/captures';
import type { Groups } from '@/db/series';
import { photoUri } from '@/features/capture/photos';
import { countProgress, formatProgress, isComplete } from '@/features/game/progress';
import { type Theme, useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { latestPhoto } from './seriesCovers';

const WIDTH = 136;
const PHOTO = 88;

type Series = Groups['series'][number];

type CardProps = {
  series: Series;
  photo: string | null;
  captured: { has: (id: string) => boolean };
  theme: Theme;
  onPress: () => void;
};

/** A series: a photo of one of its places, its name and how far the player is. */
function SeriesCard({ series, photo, captured, theme, onPress }: CardProps) {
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
      <View style={[styles.photo, { backgroundColor: theme.background }]}>
        <SymbolView
          name="building.columns.fill"
          size={30}
          tintColor={theme.separator}
          type="monochrome"
        />
        {photo !== null && (
          <Image
            source={{ uri: photo }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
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
  /** The photo of the best-known place of each series, by slug. */
  covers: ReadonlyMap<string, string>;
  captures: readonly Capture[];
  captured: { has: (id: string) => boolean };
  onOpen: (slug: string) => void;
};

/** The series, side by side, each opening the page of its places. */
export function SeriesStrip({ series, covers, captures, captured, onOpen }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.strip}>
      <Text style={[styles.heading, { color: theme.secondaryText }]}>Séries</Text>
      <FlatList
        horizontal
        data={series}
        keyExtractor={(one) => one.slug}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Gap}
        renderItem={({ item }) => {
          // The player's own photo once they captured a place of the series.
          const own = latestPhoto(item.ids, captures);
          return (
            <SeriesCard
              series={item}
              photo={own === null ? (covers.get(item.slug) ?? null) : photoUri(own)}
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
  list: {
    paddingHorizontal: 16,
  },
  gap: {
    width: 10,
  },
  card: {
    width: WIDTH,
    borderRadius: 16,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.75,
  },
  photo: {
    height: PHOTO,
    alignItems: 'center',
    justifyContent: 'center',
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
