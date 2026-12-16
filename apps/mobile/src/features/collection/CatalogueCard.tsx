import { SymbolView } from 'expo-symbols';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import type { Capture } from '@/db/captures';
import { photoUri } from '@/features/capture/photos';
import { tierLabel } from '@/features/game/rarity';
import { drawingOf } from '@/features/monuments/drawings';
import type { Theme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { type Entry, formatNumber } from './catalogue';

/** The grid of the catalogue: three cards a row, between margins. */
export const COLUMNS = 3;
export const MARGIN = 16;
const GAP = 10;
// The photo sits in a slot within the card, its corners following the card's.
const RADIUS = 16;
const INSET = 4;
// A drawing keeps this share of the slot free all around it.
const DRAWING_MARGIN = 0.08;

/** The width of a card on a screen this wide. */
export function cardSize(width: number): number {
  return (width - 2 * MARGIN - (COLUMNS - 1) * GAP) / COLUMNS;
}

type CardProps = {
  entry: Entry;
  capture: Capture | undefined;
  size: number;
  theme: Theme;
  onOpen: (id: string) => void;
};

/**
 * A place of the catalogue: its drawing, veiled until it is captured. A
 * place without a drawing yet shows the player's photo once captured, a
 * pictogram before.
 */
function Card({ entry, capture, size, theme, onOpen }: CardProps) {
  const { monument, number } = entry;
  const tier = monument.rarityTier;
  const captured = capture !== undefined;
  const drawing = drawingOf(monument.id);
  const slot = size - 2 * INSET;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        { width: size, backgroundColor: theme.surface },
        pressed && styles.pressed,
      ]}
      onPress={() => onOpen(monument.id)}
      accessibilityRole="button"
      accessibilityLabel={[
        formatNumber(number),
        monument.title,
        captured ? 'capturé' : 'à capturer',
        tier && tierLabel(tier),
      ]
        .filter(Boolean)
        .join(', ')}
    >
      <View style={[styles.picture, { height: slot, backgroundColor: theme.background }]}>
        {drawing !== null ? (
          <View style={[StyleSheet.absoluteFill, { padding: slot * DRAWING_MARGIN }]}>
            <View style={styles.fill}>
              <Image
                source={drawing}
                style={styles.layer}
                resizeMode="contain"
                accessibilityIgnoresInvertColors
              />
              {!captured && (
                // The same drawing in one colour, laid over it: only the
                // monument is veiled, not the slot around it.
                <Image
                  source={drawing}
                  style={[styles.layer, { opacity: theme.veil.opacity }]}
                  tintColor={theme.veil.color}
                  resizeMode="contain"
                  accessibilityIgnoresInvertColors
                />
              )}
            </View>
          </View>
        ) : capture?.photoFile ? (
          <Image
            source={{ uri: photoUri(capture.photoFile) }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
        ) : (
          <SymbolView
            name="building.columns.fill"
            size={size * 0.38}
            tintColor={captured ? theme.captured : theme.separator}
            type="monochrome"
          />
        )}
        {captured && (
          <View style={[styles.seal, { backgroundColor: theme.captured }]}>
            <SymbolView
              name="checkmark"
              size={10}
              tintColor={theme.onCaptured}
              weight="bold"
              type="monochrome"
            />
          </View>
        )}
      </View>
      <View style={styles.label}>
        <View style={styles.numberLine}>
          <Text style={[styles.number, { color: theme.secondaryText }]}>{formatNumber(number)}</Text>
          {tier !== null && <View style={[styles.dot, { backgroundColor: theme.rarity[tier] }]} />}
        </View>
        <Text
          style={[styles.name, { color: captured ? theme.text : theme.secondaryText }]}
          numberOfLines={2}
        >
          {monument.title}
        </Text>
      </View>
      {/* Drawn over the card, so that the photo reaches its rounded corners. */}
      {captured && <View style={[styles.outline, { borderColor: theme.captured }]} />}
    </Pressable>
  );
}

type RowProps = {
  entries: readonly Entry[];
  captures: ReadonlyMap<string, Capture>;
  size: number;
  theme: Theme;
  onOpen: (id: string) => void;
};

/** A row of the catalogue, the last one of a list shorter. */
export function CardRow({ entries, captures, size, theme, onOpen }: RowProps) {
  return (
    <View style={styles.row}>
      {entries.map((entry) => (
        <Card
          key={entry.monument.id}
          entry={entry}
          capture={captures.get(entry.monument.id)}
          size={size}
          theme={theme}
          onOpen={onOpen}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: GAP,
    marginHorizontal: MARGIN,
    marginBottom: GAP,
  },
  card: {
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  outline: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: RADIUS,
    borderWidth: 2,
    pointerEvents: 'none',
  },
  pressed: {
    opacity: 0.75,
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  // An image sized by the slot, not by its file (which a bundled image is
  // otherwise), the veil lying exactly over the drawing.
  layer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  picture: {
    margin: INSET,
    marginBottom: 0,
    borderRadius: RADIUS - INSET,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seal: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 9,
    gap: 2,
  },
  numberLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  number: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  name: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '600',
    minHeight: 32,
  },
});
