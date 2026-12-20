import { useIsFocused } from 'expo-router';
import { type SFSymbol, SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { distanceBetween } from '@/features/capture/geometry';
import { pointsFor, tierLabel } from '@/features/game/rarity';
import { drawingOf } from '@/features/monuments/drawings';
import { useOpenMonument } from '@/features/monuments/useOpenMonument';
import { formatDistance } from '@/lib/format';
import { useLocationAccess, usePosition } from '@/lib/location';
import { CARD_RADIUS, RAISED } from '@/lib/surface';
import { useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

import { DAILY_MULTIPLIER, formatTimeLeft, untilMidnight } from './daily';
import { useDailyChallenge } from './DailyChallengeProvider';

// The time left is written to the minute.
const TICK_MS = 30_000;
// The drawing sits in a slot this far inside the card, its corners following the card's.
const ART_INSET = 6;

function Chip({ icon, text, gold = false }: { icon?: SFSymbol; text: string; gold?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.chip, { backgroundColor: gold ? theme.gold : theme.background }]}>
      {icon !== undefined && (
        <SymbolView
          name={icon}
          size={13}
          tintColor={gold ? theme.onGold : theme.secondaryText}
          type="monochrome"
        />
      )}
      <Text style={[styles.chipText, { color: gold ? theme.onGold : theme.text }]}>{text}</Text>
    </View>
  );
}

/** The place of the day: what it is, what it brings, and how long is left. */
export function DailyCard() {
  const theme = useTheme();
  const open = useOpenMonument();
  const { place, done, ready } = useDailyChallenge();
  const location = useLocationAccess();
  const focused = useIsFocused();
  const position = usePosition(focused && location.granted);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  if (!ready) {
    return null;
  }
  if (place === null) {
    return (
      <View style={[styles.card, styles.body, { backgroundColor: theme.surface }]}>
        <Text style={[styles.kicker, { color: theme.accent }]}>DÉFI DU JOUR</Text>
        <Text style={[styles.title, { color: theme.text }]}>Vous avez tout capturé.</Text>
      </View>
    );
  }

  const usual = pointsFor(place.rarityTier);
  const points = usual * DAILY_MULTIPLIER;
  const drawing = drawingOf(place.id);
  const away =
    position === null
      ? null
      : distanceBetween(position, { latitude: place.lat, longitude: place.lon });
  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.surface },
        pressed && styles.pressed,
      ]}
      onPress={() => open(place.id)}
      accessibilityRole="button"
      accessibilityLabel={
        done
          ? `Défi du jour réussi : ${place.title}`
          : `Défi du jour : ${place.title}, ${points} points, encore ${formatTimeLeft(untilMidnight(now))}`
      }
    >
      <View style={[styles.art, { backgroundColor: theme.background }]}>
        {drawing !== null ? (
          // In colour, captured or not: the place is an invitation.
          <Image
            source={drawing}
            style={styles.drawing}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
          />
        ) : (
          <SymbolView
            name="building.columns.fill"
            size={64}
            tintColor={theme.separator}
            type="monochrome"
          />
        )}
      </View>
      <View style={styles.body}>
        <Text style={[styles.kicker, { color: theme.accent }]}>
          {done
            ? 'DÉFI DU JOUR · RÉUSSI'
            : `DÉFI DU JOUR · ENCORE ${formatTimeLeft(untilMidnight(now)).toLocaleUpperCase('fr')}`}
        </Text>
        <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
          {place.title}
        </Text>
        <View style={styles.chips}>
          {done ? (
            <Chip icon="checkmark.seal.fill" text="Revenez demain" gold />
          ) : (
            // The usual points of the place, tripled: « 3 × 50 points ».
            <Chip text={`${DAILY_MULTIPLIER}\u00a0×\u00a0${usual}\u00a0points`} gold />
          )}
          {place.rarityTier !== null && <Chip icon="sparkles" text={tierLabel(place.rarityTier)} />}
          {away !== null && <Chip icon="location.fill" text={formatDistance(away)} />}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    borderRadius: CARD_RADIUS,
    ...RAISED,
  },
  pressed: {
    opacity: 0.85,
  },
  // The drawing in a slot inside the card, as on the cards of the collection.
  art: {
    height: 150,
    margin: ART_INSET,
    marginBottom: 0,
    borderRadius: CARD_RADIUS - ART_INSET,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Sized by the slot, not by its file (which a bundled image is otherwise).
  drawing: {
    width: '100%',
    height: '100%',
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 6,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 23,
    lineHeight: 29,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
