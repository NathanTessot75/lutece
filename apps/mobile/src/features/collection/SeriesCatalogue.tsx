import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';

import { listMonuments } from '@/db/monuments';
import { totalPoints } from '@/features/game/rarity';
import { useOpenMonument } from '@/features/monuments/useOpenMonument';
import { useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

import { useCaptures } from './CapturesProvider';
import { COLUMNS, CardRow, MARGIN, cardSize } from './CatalogueCard';
import { CatalogueHero } from './CatalogueHero';
import { type Entry, numberPlaces, rows } from './catalogue';

type Props = {
  /** Written at the top of the page when no navigation bar shows it. */
  title?: string;
  description: string;
  ids: readonly string[];
};

/** The places of a series, with their numbers in the collection, the captured ones in colour. */
export function SeriesCatalogue({ title, description, ids }: Props) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const open = useOpenMonument();
  const { width } = useWindowDimensions();
  const { captures, byMonument } = useCaptures();
  const [entries, setEntries] = useState<Entry[] | null>(null);

  const key = ids.join(',');
  useEffect(() => {
    let current = true;
    const wanted = new Set(key.split(','));
    // Numbered among all the places, as in the collection.
    void listMonuments(db).then((found) => {
      if (current) {
        setEntries(numberPlaces(found).filter((entry) => wanted.has(entry.monument.id)));
      }
    });
    return () => {
      current = false;
    };
  }, [db, key]);

  const places = new Set(ids);
  const points = totalPoints(captures.filter((capture) => places.has(capture.monumentId)));
  return (
    <FlatList
      data={rows(entries ?? [], COLUMNS)}
      keyExtractor={(row) => row[0].monument.id}
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: theme.background }}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        entries === null ? null : (
          <View style={styles.header}>
            {title !== undefined && (
              <Text style={[styles.pageTitle, { color: theme.text }]}>{title}</Text>
            )}
            <Text style={[styles.description, { color: theme.text }]}>{description}</Text>
            <CatalogueHero
              monuments={entries.map((entry) => entry.monument)}
              captured={byMonument}
              points={points}
              theme={theme}
            />
          </View>
        )
      }
      renderItem={({ item }) => (
        <CardRow
          entries={item}
          captures={byMonument}
          size={cardSize(width)}
          theme={theme}
          onOpen={open}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 32,
  },
  header: {
    paddingTop: 8,
    paddingBottom: 16,
    gap: 12,
  },
  // Below the button that lowers the sheet.
  pageTitle: {
    fontFamily: fonts.title,
    fontSize: 28,
    lineHeight: 34,
    marginTop: 60,
    marginHorizontal: MARGIN,
  },
  description: {
    fontSize: 16,
    lineHeight: 22,
    marginHorizontal: MARGIN,
  },
});
