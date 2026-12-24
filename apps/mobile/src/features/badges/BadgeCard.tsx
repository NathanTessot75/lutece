import { StyleSheet, View } from 'react-native';

import { DialogCard } from '@/features/dialog/DialogCard';
import { useDialog } from '@/features/dialog/DialogProvider';
import type { BadgeState } from '@/features/game/badges';
import { useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { BadgeIcon } from './BadgeIcon';

const ICON_SIZE = 132;

/** Where the player is with a badge not won: « 2/10 », « 3/7 jours », or « À gagner ». */
export function progressLine({ badge, measure }: BadgeState): string {
  // A badge won or not at once has no count to show.
  if (measure.goal === 1) {
    return 'À gagner';
  }
  const count = `${measure.reached}/${measure.goal}`;
  return badge.unit ? `${count} ${badge.unit}` : count;
}

/** A badge seen from close: its drawing, what it asks and how far the player is. */
export function BadgeCard({ state, greyed }: { state: BadgeState; greyed: boolean }) {
  const theme = useTheme();
  const { close } = useDialog();
  const { badge, measure, wonAt } = state;
  const won = wonAt !== null;
  return (
    <DialogCard title={badge.name} actions={[{ label: 'Fermer', onPress: close }]}>
      <View style={styles.icon}>
        <BadgeIcon badge={badge} size={ICON_SIZE} greyed={greyed} />
      </View>
      <Text style={[styles.condition, { color: theme.secondaryText }]}>{badge.condition}</Text>
      {!won && measure.goal > 1 && (
        <View style={[styles.track, { backgroundColor: theme.separator }]}>
          <View
            style={[
              styles.fill,
              {
                width: `${(measure.reached / measure.goal) * 100}%`,
                backgroundColor: theme.gold,
              },
            ]}
          />
        </View>
      )}
      <Text style={[styles.status, { color: theme.text }]}>
        {won ? 'Gagné' : progressLine(state)}
      </Text>
    </DialogCard>
  );
}

const styles = StyleSheet.create({
  icon: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  condition: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 4,
    marginHorizontal: 24,
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
  status: {
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
