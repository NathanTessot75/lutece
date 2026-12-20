import { useIsFocused } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { type MonumentPlace, listAllPlaces } from '@/db/monuments';
import { useCaptures } from '@/features/collection/CapturesProvider';
import { tierLabel } from '@/features/game/rarity';
import { useOpenMonument } from '@/features/monuments/useOpenMonument';
import { SectionHeading } from '@/features/navigation/SectionHeading';
import { formatDistance } from '@/lib/format';
import { useLocationAccess, usePosition } from '@/lib/location';
import { RAISED, TILE_RADIUS } from '@/lib/surface';
import { useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { AROUND_M, nearby } from './nearby';

/** The closest place still to capture, and how many others lie around; nothing until the player is located. */
export function NearbyCard() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const open = useOpenMonument();
  const { byMonument } = useCaptures();
  const location = useLocationAccess();
  const focused = useIsFocused();
  const position = usePosition(focused && location.granted);
  const [places, setPlaces] = useState<MonumentPlace[] | null>(null);

  useEffect(() => {
    let current = true;
    void listAllPlaces(db).then((found) => {
      if (current) {
        setPlaces(found);
      }
    });
    return () => {
      current = false;
    };
  }, [db]);

  const found = places === null || position === null ? null : nearby(places, byMonument, position);
  if (found === null) {
    return null;
  }
  const { place, distanceM, others } = found;
  const detail = [
    place.rarityTier === null ? null : tierLabel(place.rarityTier),
    formatDistance(distanceM),
  ]
    .filter(Boolean)
    .join(' · ');
  const around =
    others === 0
      ? null
      : `et ${others} ${others > 1 ? 'autres lieux' : 'autre lieu'} à moins de ${formatDistance(AROUND_M)}`;
  return (
    <>
      <SectionHeading>Près de vous</SectionHeading>
      <Pressable
        style={({ pressed }) => [
          styles.row,
          { backgroundColor: theme.surface },
          pressed && styles.pressed,
        ]}
        onPress={() => open(place.id)}
        accessibilityRole="button"
        accessibilityLabel={[place.title, detail, around].filter(Boolean).join(', ')}
      >
        <View style={[styles.icon, { backgroundColor: theme.background }]}>
          <SymbolView name="location.fill" size={18} tintColor={theme.accent} type="monochrome" />
        </View>
        <View style={styles.text}>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
            {place.title}
          </Text>
          <Text style={[styles.detail, { color: theme.secondaryText }]}>{detail}</Text>
          {around !== null && (
            <Text style={[styles.detail, { color: theme.secondaryText }]}>{around}</Text>
          )}
        </View>
        <SymbolView
          name="chevron.right"
          size={13}
          tintColor={theme.secondaryText}
          type="monochrome"
        />
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    borderRadius: TILE_RADIUS,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...RAISED,
  },
  pressed: {
    opacity: 0.6,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
  },
  detail: {
    fontSize: 13,
  },
});
