import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { type BadgeState, withinReach } from '@/features/game/badges';
import { SectionHeading } from '@/features/navigation/SectionHeading';
import { CARD_RADIUS, RAISED } from '@/lib/surface';
import { type Theme, useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { progressLine } from './BadgeBook';
import { useBadgeBook } from './useBadgeBook';

const SHOWN = 3;

function Row({ state, following, theme }: { state: BadgeState; following: boolean; theme: Theme }) {
  const { badge, measure } = state;
  const status = progressLine(state);
  const share = measure.goal === 0 ? 0 : measure.reached / measure.goal;
  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        following && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator },
        pressed && styles.pressed,
      ]}
      onPress={() => Alert.alert(badge.name, `${badge.condition}\n\n${status}`)}
      accessibilityRole="button"
      accessibilityLabel={`${badge.name}, ${badge.condition} ${status}`}
    >
      <View style={[styles.icon, { backgroundColor: theme.background }]}>
        <Text style={styles.emoji}>{badge.icon}</Text>
      </View>
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
            {badge.name}
          </Text>
          <Text style={[styles.status, { color: theme.secondaryText }]}>{status}</Text>
        </View>
        <Text style={[styles.condition, { color: theme.secondaryText }]} numberOfLines={2}>
          {badge.condition}
        </Text>
        {measure.goal > 1 && (
          <View style={[styles.track, { backgroundColor: theme.separator }]}>
            <View style={[styles.fill, { width: `${share * 100}%`, backgroundColor: theme.gold }]} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

/** The badges the player is closest to winning, and what each asks. */
export function WithinReach() {
  const theme = useTheme();
  const states = useBadgeBook();
  if (states === null) {
    return null;
  }
  const shown = withinReach(states, SHOWN);
  if (shown.length === 0) {
    return null;
  }
  return (
    <>
      <SectionHeading>À portée</SectionHeading>
      <View style={[styles.card, { backgroundColor: theme.surface }]}>
        {shown.map((state, index) => (
          <Row key={state.badge.slug} state={state} following={index > 0} theme={theme} />
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    borderRadius: CARD_RADIUS,
    paddingHorizontal: 14,
    ...RAISED,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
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
  emoji: {
    fontSize: 22,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  name: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  status: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  condition: {
    fontSize: 13,
    lineHeight: 17,
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 6,
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
});
