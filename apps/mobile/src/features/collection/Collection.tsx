import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';

import { type MonumentSummary, listMonuments } from '@/db/monuments';
import { listCoverCandidates } from '@/db/series';
import { totalPoints } from '@/features/game/rarity';
import { useOpenMonument } from '@/features/monuments/useOpenMonument';
import { HeaderArt } from '@/features/navigation/HeaderArt';
import { Stone, useStone } from '@/features/navigation/Stone';
import { useGroups } from '@/features/progress/useGroups';
import { formatArrondissement } from '@/lib/format';
import { RAISED_LOW } from '@/lib/surface';
import { useTabBarInsets } from '@/lib/tabBar';
import { type Theme, useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

import { useCaptures } from './CapturesProvider';
import { COLUMNS, CardRow, MARGIN, cardSize } from './CatalogueCard';
import { CatalogueHero } from './CatalogueHero';
import { type Filter, chapters, numberPlaces, rows } from './catalogue';
import { SeriesStrip } from './SeriesStrip';
import { chooseCovers } from './seriesCovers';

// The dome of the Institut de France, at the top of the collection.
const HEADER_ART: number = require('../../../assets/headers/collection.webp');

const FILTERS: readonly { filter: Filter; label: string }[] = [
  { filter: 'all', label: 'Tous' },
  { filter: 'captured', label: 'Capturés' },
  { filter: 'toCapture', label: 'À capturer' },
];

// A chosen filter takes the colour of what it shows: the slate for all, the
// green of what is captured, the gilding of what remains, as on the map.
function chosenColours(filter: Filter, theme: Theme): { background: string; color: string } {
  const colours: Record<Filter, { background: string; color: string }> = {
    all: { background: theme.accent, color: theme.onAccent },
    captured: { background: theme.captured, color: theme.onCaptured },
    toCapture: { background: theme.gold, color: theme.onGold },
  };
  return colours[filter];
}

type FiltersProps = {
  filter: Filter;
  onFilter: (filter: Filter) => void;
  search: string | null;
  onSearch: (search: string | null) => void;
  theme: Theme;
};

/** All the places, those captured or those to capture; and a search by name or number. */
function Filters({ filter, onFilter, search, onSearch, theme }: FiltersProps) {
  return (
    <View style={styles.filters}>
      <View style={styles.chips}>
        {FILTERS.map((one) => {
          const chosen = one.filter === filter;
          const colours = chosenColours(one.filter, theme);
          return (
            <Pressable
              key={one.filter}
              style={[styles.chip, { backgroundColor: chosen ? colours.background : theme.surface }]}
              onPress={() => onFilter(one.filter)}
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
            >
              <Text style={[styles.chipLabel, { color: chosen ? colours.color : theme.text }]}>
                {one.label}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          style={[
            styles.chip,
            styles.searchChip,
            { backgroundColor: search === null ? theme.surface : theme.accent },
          ]}
          onPress={() => onSearch(search === null ? '' : null)}
          accessibilityRole="button"
          accessibilityLabel={search === null ? 'Chercher un lieu' : 'Fermer la recherche'}
        >
          <SymbolView
            name="magnifyingglass"
            size={15}
            tintColor={search === null ? theme.text : theme.onAccent}
            weight="semibold"
            type="monochrome"
          />
        </Pressable>
      </View>
      {search !== null && (
        <View style={[styles.search, { backgroundColor: theme.surface }]}>
          <TextInput
            style={[styles.searchInput, { color: theme.text, fontFamily: fonts.regular }]}
            value={search}
            onChangeText={onSearch}
            placeholder="Nom ou numéro"
            placeholderTextColor={theme.secondaryText}
            autoFocus
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
          />
        </View>
      )}
    </View>
  );
}

/** Every place of the app, numbered like a catalogue, the captured ones in colour. */
export function Collection() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const router = useRouter();
  const tabBarInsets = useTabBarInsets();
  const stone = useStone();
  const open = useOpenMonument();
  const { width } = useWindowDimensions();
  const { captures, byMonument } = useCaptures();
  const groups = useGroups();
  const [monuments, setMonuments] = useState<MonumentSummary[] | null>(null);
  const [covers, setCovers] = useState<ReadonlyMap<string, string>>(new Map());
  const [filter, setFilter] = useState<Filter>('all');
  // Null while the search is closed.
  const [search, setSearch] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    void listMonuments(db).then((found) => {
      if (current) {
        setMonuments(found);
      }
    });
    void listCoverCandidates(db).then((found) => {
      if (current) {
        setCovers(chooseCovers(found));
      }
    });
    return () => {
      current = false;
    };
  }, [db]);

  const size = cardSize(width);
  const kept = chapters(numberPlaces(monuments ?? []), filter, search ?? '', byMonument);
  const sections = kept.map((chapter) => ({ chapter, data: rows(chapter.entries, COLUMNS) }));
  const empty =
    filter === 'captured' && !search
      ? 'Votre collection est vide. Approchez-vous d’un monument et capturez-le depuis l’onglet Photo.'
      : 'Aucun lieu ne correspond.';
  return (
    <Animated.SectionList
      sections={sections}
      keyExtractor={(row) => row[0].monument.id}
      contentInsetAdjustmentBehavior="automatic"
      {...tabBarInsets}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      // A pinned header would slide under the translucent navigation bar.
      stickySectionHeadersEnabled={false}
      style={{ backgroundColor: theme.background }}
      onScroll={stone.onScroll}
      scrollEventThrottle={16}
      ListHeaderComponent={
        monuments === null ? (
          <Stone offset={stone.offset} />
        ) : (
          <>
            <Stone offset={stone.offset} />
            <HeaderArt source={HEADER_ART} title="Collection" focus={0.576} />
            <CatalogueHero
              monuments={monuments}
              captured={byMonument}
              points={totalPoints(captures)}
              theme={theme}
            />
            {groups !== null && (
              <SeriesStrip
                series={groups.series}
                covers={covers}
                captured={byMonument}
                onOpen={(slug) => router.push({ pathname: '/series/[slug]', params: { slug } })}
              />
            )}
            <Filters
              filter={filter}
              onFilter={setFilter}
              search={search}
              onSearch={setSearch}
              theme={theme}
            />
          </>
        )
      }
      ListEmptyComponent={
        monuments === null ? null : (
          <Text style={[styles.empty, { color: theme.secondaryText }]}>{empty}</Text>
        )
      }
      renderSectionHeader={({ section: { chapter } }) => (
        <View style={styles.chapter}>
          <Text style={[styles.chapterTitle, { color: theme.text }]}>
            {chapter.arrondissement === null
              ? 'Hors des arrondissements'
              : formatArrondissement(chapter.arrondissement)}
          </Text>
          <Text style={[styles.chapterCount, { color: theme.secondaryText }]}>
            {chapter.captured} / {chapter.total}
          </Text>
        </View>
      )}
      renderItem={({ item }) => (
        <CardRow entries={item} captures={byMonument} size={size} theme={theme} onOpen={open} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  filters: {
    marginHorizontal: MARGIN,
    marginTop: 14,
    gap: 10,
  },
  chips: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    ...RAISED_LOW,
  },
  searchChip: {
    marginLeft: 'auto',
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  chipLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  search: {
    borderRadius: 14,
    paddingHorizontal: 14,
    ...RAISED_LOW,
  },
  searchInput: {
    fontSize: 16,
    paddingVertical: 11,
  },
  chapter: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginHorizontal: MARGIN,
    marginTop: 22,
    marginBottom: 10,
  },
  chapterTitle: {
    fontFamily: fonts.title,
    fontSize: 21,
    fontVariant: ['lining-nums'],
  },
  chapterCount: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  empty: {
    fontSize: 16,
    lineHeight: 23,
    marginHorizontal: MARGIN,
    marginTop: 24,
  },
});
