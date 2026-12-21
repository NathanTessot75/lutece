import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { type MonumentSummary, listMonumentsByIds } from '@/db/monuments';
import { useCaptures } from '@/features/collection/CapturesProvider';
import { drawingOf } from '@/features/monuments/drawings';
import { Avatar } from '@/features/ranking/Avatar';
import { useRanking } from '@/features/ranking/RankingProvider';
import { useTabBarInsets } from '@/lib/tabBar';
import { useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

const COLUMNS = 3;
const MARGIN = 16;
const GAP = 12;

/**
 * The picture of the player, taken from the drawings of the places they have
 * captured: each capture brings one more. The one they have stays offered,
 * though it came at random.
 */
export function AvatarPicker() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const router = useRouter();
  const tabBarInsets = useTabBarInsets();
  const { width } = useWindowDimensions();
  const { captures } = useCaptures();
  const { avatar, chooseAvatar, username } = useRanking();
  const [places, setPlaces] = useState<MonumentSummary[] | null>(null);

  // The captured places first, the most recent first, then the picture held.
  const ids = [
    ...new Set([...captures.map((capture) => capture.monumentId).reverse(), avatar ?? '']),
  ].filter((id) => id !== '' && drawingOf(id) !== null);
  const key = ids.join(',');
  useEffect(() => {
    let current = true;
    void listMonumentsByIds(db, key === '' ? [] : key.split(',')).then((found) => {
      if (current) {
        const byId = new Map(found.map((place) => [place.id, place]));
        setPlaces(key.split(',').flatMap((id) => byId.get(id) ?? []));
      }
    });
    return () => {
      current = false;
    };
  }, [db, key]);

  const size = (width - 2 * MARGIN - (COLUMNS - 1) * GAP) / COLUMNS;
  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      {...tabBarInsets}
    >
      <Text style={[styles.lead, { color: theme.secondaryText }]}>
        {captures.length === 0
          ? 'Capturez un lieu pour prendre son dessin comme photo de profil.'
          : 'Prenez le dessin d’un lieu que vous avez capturé. Chaque capture en ajoute un.'}
      </Text>
      <View style={styles.grid}>
        {(places ?? []).map((place) => {
          const chosen = place.id === avatar;
          return (
            <Pressable
              key={place.id}
              style={({ pressed }) => [styles.cell, { width: size }, pressed && styles.pressed]}
              onPress={() => {
                void chooseAvatar(place.id).then(() => router.back());
              }}
              accessibilityRole="button"
              accessibilityLabel={place.title}
              accessibilityState={{ selected: chosen }}
            >
              <View>
                <Avatar
                  place={place.id}
                  name={username ?? ''}
                  size={size - 8}
                  ring={chosen ? theme.gold : undefined}
                  theme={theme}
                />
                {chosen && (
                  <View style={[styles.check, { backgroundColor: theme.gold }]}>
                    <SymbolView
                      name="checkmark"
                      size={13}
                      weight="bold"
                      tintColor={theme.onGold}
                      type="monochrome"
                    />
                  </View>
                )}
              </View>
              <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
                {place.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: MARGIN,
    paddingTop: 8,
    gap: 18,
  },
  lead: {
    fontSize: 15,
    lineHeight: 21,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    rowGap: 18,
  },
  cell: {
    alignItems: 'center',
    gap: 6,
  },
  pressed: {
    opacity: 0.7,
  },
  check: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 13,
    lineHeight: 17,
    textAlign: 'center',
  },
});
