import { StyleSheet, View } from 'react-native';

import { formatArrondissement } from '@/lib/format';
import type { Theme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

import { MARGIN } from './CatalogueCard';
import type { Chapter } from './catalogue';

/** The arrondissement that the rows under it belong to, with how much of it is captured. */
export function ChapterHeading({ chapter, theme }: { chapter: Chapter; theme: Theme }) {
  return (
    <View style={styles.chapter}>
      <Text style={[styles.title, { color: theme.text }]}>
        {chapter.arrondissement === null
          ? 'Hors des arrondissements'
          : formatArrondissement(chapter.arrondissement)}
      </Text>
      <Text style={[styles.count, { color: theme.secondaryText }]}>
        {chapter.captured} / {chapter.total}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chapter: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginHorizontal: MARGIN,
    marginTop: 22,
    marginBottom: 10,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 21,
    fontVariant: ['lining-nums'],
  },
  count: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
