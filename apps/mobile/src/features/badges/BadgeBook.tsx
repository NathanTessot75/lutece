import { Alert, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { type BadgeState, FAMILIES } from '@/features/game/badges';
import { RAISED, TILE_RADIUS } from '@/lib/surface';
import { type Theme, useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { BadgeIcon } from './BadgeIcon';
import { useBadgeBook } from './useBadgeBook';

const COLUMNS = 3;
const GAP = 10;
const SIDE = 16;
const ICON_SIZE = 76;

/** Where the player is with a badge not won: « 2/10 », « 3/7 jours », or « À gagner ». */
export function progressLine({ badge, measure }: BadgeState): string {
  // A badge won or not at once has no count to show.
  if (measure.goal === 1) {
    return 'À gagner';
  }
  const count = `${measure.reached}/${measure.goal}`;
  return badge.unit ? `${count} ${badge.unit}` : count;
}

/** A badge: its icon, its name and where the player is; touched, its condition. */
export function BadgeTile({
  state,
  width,
  theme,
}: {
  state: BadgeState;
  width: number;
  theme: Theme;
}) {
  const { badge, wonAt } = state;
  const won = wonAt !== null;
  const status = won ? 'Gagné' : progressLine(state);
  return (
    <Pressable
      style={[styles.tile, { width, backgroundColor: theme.surface }]}
      onPress={() => Alert.alert(badge.name, `${badge.condition}\n\n${status}`)}
      accessibilityRole="button"
      accessibilityLabel={`${badge.name}, ${won ? status : `à gagner, ${status}`}`}
    >
      <BadgeIcon badge={badge} size={ICON_SIZE} greyed={!won} />
      <Text
        style={[styles.name, { color: won ? theme.text : theme.secondaryText }]}
        numberOfLines={2}
      >
        {badge.name}
      </Text>
      <Text style={[styles.status, { color: won ? theme.accent : theme.secondaryText }]}>
        {status}
      </Text>
    </Pressable>
  );
}

/** Every badge, by family: those won in colour, the others greyed. */
export function BadgeBook() {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const states = useBadgeBook();
  if (states === null) {
    return <View style={[styles.screen, { backgroundColor: theme.background }]} />;
  }
  const tileWidth = (width - 2 * SIDE - (COLUMNS - 1) * GAP) / COLUMNS;
  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.background }]}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    >
      {FAMILIES.map(({ family, name }) => {
        const members = states.filter((state) => state.badge.family === family);
        return (
          <View key={family}>
            <Text style={[styles.section, { color: theme.secondaryText }]}>{name}</Text>
            <View style={styles.grid}>
              {members.map((state) => (
                <BadgeTile key={state.badge.slug} state={state} width={tileWidth} theme={theme} />
              ))}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: SIDE, paddingBottom: 32 },
  section: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    paddingTop: 24,
    paddingBottom: 8,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: {
    alignItems: 'center',
    borderRadius: TILE_RADIUS,
    ...RAISED,
    paddingVertical: 12,
    paddingHorizontal: 6,
    gap: 4,
  },
  // A little air under the tall drawings, which fill their square to the bottom.
  name: { fontSize: 13, fontWeight: '600', textAlign: 'center', marginTop: 4 },
  status: { fontSize: 12, textAlign: 'center' },
});
