import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Linking, Pressable, SectionList, StyleSheet, View } from 'react-native';

import { type PhotoCredit, listPhotoCredits } from '@/db/monuments';
import { formatCount } from '@/lib/format';
import { TILE_RADIUS } from '@/lib/surface';
import { useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { DRAWING_CREDITS } from './drawingCredits';

type Credit = PhotoCredit & { drawn: boolean };
type Place = { title: string; data: Credit[] };

/**
 * The photos of the places, gathered by place in alphabetical order, each place
 * with the photo it was drawn from.
 */
function byPlace(credits: readonly PhotoCredit[]): Place[] {
  const places = new Map<string, Place>();
  for (const credit of credits) {
    const place = places.get(credit.monumentId) ?? { title: credit.title, data: [] };
    const drawn = DRAWING_CREDITS[credit.monumentId]?.pageUrl === credit.pageUrl;
    place.data.push({ ...credit, drawn });
    places.set(credit.monumentId, place);
  }
  for (const [monumentId, source] of Object.entries(DRAWING_CREDITS)) {
    const place = places.get(monumentId);
    if (place !== undefined && !place.data.some((credit) => credit.drawn)) {
      const rank = place.data.length + 1;
      place.data.push({ monumentId, title: place.title, rank, ...source, drawn: true });
    }
  }
  return [...places.values()].sort((a, b) => a.title.localeCompare(b.title, 'fr'));
}

/** Who took each photo of Wikimedia Commons that Lutèce uses, and under which licence. */
export function PhotoCredits() {
  const theme = useTheme();
  const db = useSQLiteContext();
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [count, setCount] = useState(0);

  useEffect(() => {
    void listPhotoCredits(db).then((credits) => {
      setCount(credits.length);
      setPlaces(byPlace(credits));
    });
  }, [db]);

  return (
    <SectionList
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      sections={places ?? []}
      keyExtractor={(credit) => `${credit.monumentId}-${credit.rank}`}
      stickySectionHeadersEnabled={false}
      ListHeaderComponent={
        <Text style={[styles.lead, { color: theme.text }]}>
          {places === null
            ? ' '
            : `${formatCount(count)} photos de Wikimedia Commons, lieu par lieu. Touchez-en une pour voir sa page, avec sa licence complète.`}
        </Text>
      }
      renderSectionHeader={({ section }) => (
        <Text style={[styles.place, { color: theme.secondaryText }]}>{section.title}</Text>
      )}
      renderItem={({ item, index, section }) => (
        <Pressable
          style={({ pressed }) => [
            styles.photo,
            { backgroundColor: theme.surface, borderColor: theme.separator },
            index === 0 && styles.first,
            index > 0 && styles.following,
            index === section.data.length - 1 && styles.last,
            pressed && styles.pressed,
          ]}
          onPress={() => void Linking.openURL(item.pageUrl)}
          accessibilityRole="link"
        >
          <View style={styles.photoText}>
            <Text style={[styles.author, { color: theme.text }]} numberOfLines={2}>
              {item.author ?? 'Auteur inconnu'}
            </Text>
            <Text style={[styles.licence, { color: theme.secondaryText }]}>
              {item.licence ?? 'Licence sur Commons'}
              {item.drawn && ' · photo du dessin'}
            </Text>
          </View>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 40,
  },
  lead: {
    fontSize: 15,
    lineHeight: 21,
    padding: 16,
    paddingBottom: 0,
  },
  place: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    paddingHorizontal: 32,
    paddingTop: 20,
    paddingBottom: 6,
  },
  photo: {
    marginHorizontal: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  // The corners of the other cards, without their shadow: each row would
  // cast it on the one above.
  first: {
    borderTopLeftRadius: TILE_RADIUS,
    borderTopRightRadius: TILE_RADIUS,
  },
  following: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  last: {
    borderBottomLeftRadius: TILE_RADIUS,
    borderBottomRightRadius: TILE_RADIUS,
  },
  pressed: {
    opacity: 0.7,
  },
  photoText: {
    gap: 1,
  },
  author: {
    fontSize: 15,
  },
  licence: {
    fontSize: 13,
  },
});
