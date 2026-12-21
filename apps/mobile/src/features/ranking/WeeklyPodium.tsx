import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { formatPoints } from '@/features/game/rarity';
import { supabase } from '@/lib/supabase';
import { CARD_RADIUS, RAISED } from '@/lib/surface';
import { useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { Podium } from './Podium';

import { useRanking } from './RankingProvider';
import { type Standing, fetchLeaderboard } from './send';
import { formatWeekLeft, untilNextWeek } from './week';

// The time left is written to the hour.
const TICK_MS = 60_000;
const MARGIN = 16;
const PADDING = 16;

function ordinal(rank: number): string {
  return `${rank}${rank === 1 ? 'er' : 'e'}`;
}

/** Where the player stands this week, under the podium. */
function standingLine(standings: Standing[]): string {
  if (standings.length === 0) {
    return 'Personne n’a encore de points cette semaine : à vous de prendre la tête.';
  }
  const me = standings.find((standing) => standing.isMe);
  if (me === undefined) {
    return 'Capturez un lieu pour commencer.';
  }
  return `Vous êtes ${ordinal(me.rank)} avec ${formatPoints(me.points)}.`;
}

/** The three best players of the week, where the player stands, and the way to the leaderboards. */
export function WeeklyPodium() {
  const theme = useTheme();
  const router = useRouter();
  const { round } = useRanking();
  const [standings, setStandings] = useState<Standing[] | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [asked, setAsked] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const { width } = useWindowDimensions();

  useEffect(() => {
    if (supabase === null) {
      return;
    }
    let current = true;
    void fetchLeaderboard(supabase, null, 'week', 3)
      .then((found) => {
        if (current) {
          setStandings(found);
          setUnreachable(false);
        }
      })
      .catch(() => {
        if (current) {
          setUnreachable(true);
        }
      });
    return () => {
      current = false;
    };
  }, [round, asked]);
  // Back on the screen: the others may have captured meanwhile.
  useFocusEffect(
    useCallback(() => {
      setAsked((value) => value + 1);
      setNow(new Date());
    }, []),
  );
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const podium = (standings ?? []).filter((standing) => standing.rank <= 3).slice(0, 3);
  const left = formatWeekLeft(untilNextWeek(now));
  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.surface },
        pressed && styles.pressed,
      ]}
      onPress={() => router.push('/leaderboard')}
      accessibilityRole="button"
      accessibilityLabel={`Classement de la semaine, encore ${left}. ${podium
        .map((standing) => `${ordinal(standing.rank)} ${standing.username}, ${formatPoints(standing.points)}`)
        .join(' ; ')}`}
    >
      <Text style={[styles.kicker, { color: theme.rarity.légendaire }]}>
        {`CETTE SEMAINE · ENCORE ${left.toLocaleUpperCase('fr')}`}
      </Text>
      <Podium
        standings={podium}
        size="card"
        width={width - 2 * (MARGIN + PADDING)}
        bleed={PADDING}
        theme={theme}
      />
      {(unreachable || standings !== null) && (
        <Text style={[styles.line, { color: theme.secondaryText }]}>
          {unreachable
            ? 'Classement indisponible pour l’instant (pas de réseau ?).'
            : standingLine(standings ?? [])}
        </Text>
      )}
      <View style={[styles.footer, { borderTopColor: theme.separator }]}>
        <Text style={[styles.more, { color: theme.accent }]}>Tout le classement</Text>
        <SymbolView
          name="chevron.right"
          size={13}
          tintColor={theme.secondaryText}
          weight="semibold"
          type="monochrome"
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: MARGIN,
    borderRadius: CARD_RADIUS,
    ...RAISED,
    paddingTop: 14,
    paddingHorizontal: PADDING,
    gap: 12,
  },
  pressed: {
    opacity: 0.7,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  line: {
    fontSize: 14,
    lineHeight: 20,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
  },
  more: {
    fontSize: 16,
    fontWeight: '600',
  },
});
