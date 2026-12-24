import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  type SharedValue,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { MessageCard } from '@/features/dialog/DialogCard';
import { useDialog } from '@/features/dialog/DialogProvider';
import { formatPoints } from '@/features/game/rarity';
import { supabase } from '@/lib/supabase';
import { RAISED, RAISED_LOW, TILE_RADIUS } from '@/lib/surface';
import { type Theme, useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

import { Avatar } from './Avatar';
import { Podium } from './Podium';
import { useRanking } from './RankingProvider';
import {
  type Period,
  PseudonymRefused,
  type Standing,
  canReport,
  fetchLeaderboard,
  pseudonymProblem,
  reportPlayer,
} from './send';

const ARRONDISSEMENTS = Array.from({ length: 20 }, (_, index) => index + 1);
const PERIODS: { value: Period; label: string }[] = [
  { value: 'week', label: 'Semaine' },
  { value: 'all', label: 'Général' },
];

// The spring of the tab bar's selection, so that both move alike; held from
// going past its half, which would take it out of the pill.
const SLIDE = { damping: 18, stiffness: 240, mass: 0.9, overshootClamping: true };
// Between the edge of the pill and its cursor.
const PERIODS_INSET = 3;

/** A period's name, in the colour of the cursor as it comes over it, or of the pill once it leaves. */
function PeriodLabel({
  label,
  place,
  at,
  theme,
}: {
  label: string;
  place: number;
  at: SharedValue<number>;
  theme: Theme;
}) {
  const colour = useAnimatedStyle(() => ({
    color: interpolateColor(
      Math.min(Math.abs(at.get() - place), 1),
      [0, 1],
      [theme.onAccent, theme.text],
    ),
  }));
  return <Animated.Text style={[styles.periodLabel, colour]}>{label}</Animated.Text>;
}

/** The week or all time, as two halves of a pill; the cursor slides to the one chosen. */
function PeriodSwitch({
  period,
  onChange,
  theme,
}: {
  period: Period;
  onChange: (period: Period) => void;
  theme: Theme;
}) {
  const [width, setWidth] = useState(0);
  const slot = width > 0 ? (width - 2 * PERIODS_INSET) / PERIODS.length : 0;
  const chosen = PERIODS.findIndex(({ value }) => value === period);
  // Where the cursor stands, counted in periods from the first.
  const at = useSharedValue(chosen);
  useEffect(() => {
    at.set(withSpring(chosen, SLIDE));
  }, [chosen, at]);
  const cursor = useAnimatedStyle(() => ({ transform: [{ translateX: at.get() * slot }] }));

  return (
    <View
      style={[styles.periods, { backgroundColor: theme.surface }]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {slot > 0 && (
        <Animated.View
          style={[styles.periodCursor, { width: slot, backgroundColor: theme.accent }, cursor]}
        />
      )}
      {PERIODS.map(({ value, label }, place) => (
        <Pressable
          key={value}
          style={styles.period}
          onPress={() => onChange(value)}
          accessibilityRole="button"
          accessibilityState={{ selected: value === period }}
        >
          <PeriodLabel label={label} place={place} at={at} theme={theme} />
        </Pressable>
      ))}
    </View>
  );
}

function Section({ title, children, theme }: { title: string; children: string; theme: Theme }) {
  return (
    <View style={styles.section}>
      <Text style={[styles.heading, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.note, { color: theme.secondaryText }]}>{children}</Text>
    </View>
  );
}

/** What taking part means, a pseudonym, and the switch to join. */
function Join({ theme }: { theme: Theme }) {
  const { join } = useRanking();
  const [name, setName] = useState('');
  const [joining, setJoining] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = () => {
    const username = name.trim();
    const refused = pseudonymProblem(username);
    if (refused !== null) {
      setProblem(refused);
      return;
    }
    setJoining(true);
    setProblem(null);
    join(username)
      .catch((error: unknown) =>
        setProblem(
          error instanceof PseudonymRefused
            ? error.message
            : 'Impossible de rejoindre les classements pour l’instant (pas de réseau ?).',
        ),
      )
      .finally(() => setJoining(false));
  };

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={[styles.lead, { color: theme.text }]}>
        Comparez vos points avec ceux des autres joueurs, pour tout Paris et par arrondissement.
        C’est facultatif.
      </Text>
      <Section title="Ce qui part" theme={theme}>
        Pour chaque capture : le monument, l’heure, votre position et ce que Lutèce a mesuré, pour
        vérifier que vous étiez sur place. Pas vos photos : elles ne partent que si vous
        contribuez. Vos captures déjà faites partent aussi.
      </Section>
      <Section title="Qui voit quoi" theme={theme}>
        Les autres joueurs voient votre nom, votre photo de profil et vos points, jamais où ni
        quand vous avez capturé. Le développeur de Lutèce voit tout, pour vérifier les captures
        douteuses : elles ne comptent qu’une fois validées.
      </Section>
      <Section title="Sans compte" theme={theme}>
        Votre inscription est liée à ce téléphone : si vous en changez ou si vous supprimez l’app,
        vous repartez de zéro. Vous pouvez quitter les classements quand vous voulez, votre nom
        et vos captures sont alors effacés du serveur.
      </Section>
      <TextInput
        style={[styles.input, { backgroundColor: theme.surface, color: theme.text }]}
        value={name}
        onChangeText={setName}
        placeholder="Votre pseudo"
        placeholderTextColor={theme.secondaryText}
        selectionColor={theme.accent}
        maxLength={20}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="done"
        onSubmitEditing={submit}
        editable={!joining}
        accessibilityLabel="Votre pseudo"
      />
      {problem !== null && <Text style={[styles.problem, { color: theme.accent }]}>{problem}</Text>}
      <Pressable
        style={[styles.button, { backgroundColor: theme.accent, opacity: joining ? 0.6 : 1 }]}
        onPress={submit}
        disabled={joining}
        accessibilityRole="button"
      >
        <Text style={[styles.buttonLabel, { color: theme.onAccent }]}>
          {joining ? 'Inscription…' : 'Rejoindre les classements'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

/** A player under the podium: their place, their picture, their pseudonym and points. */
function Row({
  standing,
  onPlayer,
  theme,
}: {
  standing: Standing;
  onPlayer: (standing: Standing) => void;
  theme: Theme;
}) {
  return (
    <Pressable
      style={[
        styles.row,
        { backgroundColor: theme.surface, borderColor: standing.isMe ? theme.gold : theme.surface },
      ]}
      onPress={() => onPlayer(standing)}
      disabled={!canReport(standing)}
    >
      <Text style={[styles.rank, { color: theme.text }]}>{standing.rank}</Text>
      <Avatar place={standing.avatar} name={standing.username} size={46} theme={theme} />
      <View style={styles.who}>
        <Text style={[styles.username, { color: theme.text }]} numberOfLines={1}>
          {standing.username}
        </Text>
        <Text style={[styles.points, { color: theme.secondaryText }]}>
          {formatPoints(standing.points)}
        </Text>
      </View>
      {standing.isMe && (
        <View style={[styles.me, { backgroundColor: theme.gold }]}>
          <Text style={[styles.meLabel, { color: theme.onGold }]}>Vous</Text>
        </View>
      )}
    </Pressable>
  );
}

/**
 * The leaderboard of Paris or of an arrondissement, of the week or of all
 * time, and the player's own standing.
 */
function Board({ theme }: { theme: Theme }) {
  const { counts, sending, failed, retry, leave, round } = useRanking();
  const { open } = useDialog();
  const [period, setPeriod] = useState<Period>('week');
  const [scope, setScope] = useState<number | null>(null);
  const [standings, setStandings] = useState<Standing[] | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [asked, setAsked] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const { width } = useWindowDimensions();

  useEffect(() => {
    if (supabase === null) {
      return;
    }
    let current = true;
    void fetchLeaderboard(supabase, scope, period)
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
  }, [scope, period, round, asked]);
  // Back on the screen: the others may have captured meanwhile.
  useFocusEffect(useCallback(() => setAsked((value) => value + 1), []));

  const choosePeriod = (value: Period) => {
    setPeriod(value);
    // The standings of the other period would show under the new title.
    setStandings(null);
  };

  const confirmLeave = () =>
    open(
      <MessageCard
        title="Quitter les classements ?"
        message="Votre pseudo, vos captures et vos quiz seront effacés du serveur. Votre collection reste sur le téléphone."
        confirm={{
          label: 'Quitter',
          onPress: () => {
            setLeaving(true);
            leave()
              .catch(() =>
                open(
                  <MessageCard
                    title="Impossible de quitter"
                    message="Le serveur n’a pas répondu. Réessayez plus tard."
                  />,
                ),
              )
              .finally(() => setLeaving(false));
          },
        }}
      />,
    );

  const report = ({ username, player }: Standing) =>
    open(
      <MessageCard
        title="Signaler ce joueur ?"
        message={`Si le pseudo « ${username} » est déplacé, dites-le au développeur de Lutèce. Vous ne le verrez plus.`}
        confirm={{
          label: 'Signaler',
          onPress: () => {
            if (supabase === null || player === null) {
              return;
            }
            reportPlayer(supabase, player)
              .then(() => setAsked((value) => value + 1))
              .catch(() =>
                open(
                  <MessageCard
                    title="Signalement impossible"
                    message="Le serveur n’a pas répondu. Vérifiez votre connexion et réessayez."
                  />,
                ),
              );
          },
        }}
      />,
    );

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.board}
    >
      <PeriodSwitch period={period} onChange={choosePeriod} theme={theme} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scopes}
      >
        {[null, ...ARRONDISSEMENTS].map((value) => {
          const chosen = value === scope;
          return (
            <Pressable
              key={value ?? 'paris'}
              style={[styles.scope, { backgroundColor: chosen ? theme.accent : theme.surface }]}
              onPress={() => setScope(value)}
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
            >
              <Text style={[styles.scopeLabel, { color: chosen ? theme.onAccent : theme.text }]}>
                {value === null ? 'Paris' : `${value}${value === 1 ? 'er' : 'e'}`}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {unreachable ? (
        <View style={styles.message}>
          <Text style={[styles.note, { color: theme.secondaryText }]}>
            Classement indisponible pour l’instant (pas de réseau ?).
          </Text>
          <Pressable onPress={() => setAsked((value) => value + 1)} accessibilityRole="button" hitSlop={8}>
            <Text style={[styles.action, { color: theme.accent }]}>Réessayer</Text>
          </Pressable>
        </View>
      ) : standings === null ? (
        <Text style={[styles.message, styles.note, { color: theme.secondaryText }]}>Chargement…</Text>
      ) : standings.length === 0 ? (
        <Text style={[styles.message, styles.note, { color: theme.secondaryText }]}>
          {period === 'week'
            ? 'Personne n’a encore de capture comptée ici cette semaine.'
            : 'Personne n’a encore de capture comptée ici.'}
        </Text>
      ) : (
        <View style={styles.standings}>
          <Podium
            standings={standings}
            onPlayer={report}
            size="page"
            width={width - 32}
            bleed={16}
            theme={theme}
          />
          {/* Two players may have the same name and the same points. */}
          {standings.slice(3).map((standing, index) => (
            <Row key={index} standing={standing} onPlayer={report} theme={theme} />
          ))}
        </View>
      )}
      {period === 'week' &&
        !unreachable &&
        standings !== null &&
        standings.length > 0 &&
        !standings.some((standing) => standing.isMe) && (
          <Text style={[styles.message, styles.note, { color: theme.secondaryText }]}>
            Capturez un lieu pour commencer.
          </Text>
        )}

      <View style={styles.footer}>
        {!unreachable && standings?.some(canReport) === true && (
          <Text style={[styles.note, { color: theme.secondaryText }]}>
            Un pseudo déplacé ? Touchez le joueur pour le signaler.
          </Text>
        )}
        {counts.pending_review > 0 && (
          <Text style={[styles.note, { color: theme.secondaryText }]}>
            Une capture en attente compte dès que le développeur de Lutèce la valide.
          </Text>
        )}
        {failed !== null && !sending && (
          <View style={styles.section}>
            <Text style={[styles.note, { color: theme.secondaryText }]}>
              Le dernier envoi a échoué (pas de réseau ?). Lutèce réessaiera à votre retour dans l’app.
            </Text>
            <Pressable onPress={retry} accessibilityRole="button" hitSlop={8}>
              <Text style={[styles.action, { color: theme.accent }]}>Réessayer</Text>
            </Pressable>
          </View>
        )}
        <Pressable
          style={[styles.button, styles.leave, { backgroundColor: theme.surface }]}
          onPress={confirmLeave}
          disabled={leaving}
          accessibilityRole="button"
        >
          <Text style={[styles.action, { color: theme.accent }]}>
            {leaving ? 'Départ…' : 'Quitter les classements'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

/** The leaderboards: joining them first, then the standings. */
export function Leaderboard() {
  const theme = useTheme();
  const { available, username } = useRanking();
  if (!available) {
    return (
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        <Text style={[styles.note, { color: theme.secondaryText }]}>
          Cette version de Lutèce n’a pas de classement : elle ne connaît aucun serveur.
        </Text>
      </ScrollView>
    );
  }
  return username === null ? <Join theme={theme} /> : <Board theme={theme} />;
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  lead: { fontSize: 16, lineHeight: 22 },
  section: { gap: 4 },
  heading: { fontSize: 15, fontWeight: '600' },
  note: { fontSize: 14, lineHeight: 20 },
  input: {
    borderRadius: 14,
    ...RAISED_LOW,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.regular,
    fontSize: 17,
    marginTop: 8,
  },
  problem: { fontSize: 14 },
  button: { alignItems: 'center', borderRadius: TILE_RADIUS, paddingVertical: 14 },
  buttonLabel: { fontSize: 17, fontWeight: '600' },
  board: { paddingBottom: 32 },
  periods: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 999,
    padding: PERIODS_INSET,
    ...RAISED_LOW,
  },
  periodCursor: {
    position: 'absolute',
    top: PERIODS_INSET,
    bottom: PERIODS_INSET,
    left: PERIODS_INSET,
    borderRadius: 999,
  },
  period: { flex: 1, alignItems: 'center', borderRadius: 999, paddingVertical: 8 },
  periodLabel: { fontSize: 15, fontFamily: fonts.semibold },
  scopes: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  scope: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, ...RAISED_LOW },
  scopeLabel: { fontSize: 15, fontWeight: '600' },
  message: { paddingHorizontal: 16, paddingVertical: 12, gap: 6 },
  standings: { paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: TILE_RADIUS,
    borderWidth: 2,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...RAISED_LOW,
  },
  rank: {
    minWidth: 28,
    fontFamily: fonts.title,
    fontSize: 21,
    fontVariant: ['lining-nums', 'tabular-nums'],
  },
  who: { flex: 1 },
  username: { fontSize: 16, fontWeight: '700' },
  points: { fontSize: 14, marginTop: 1, fontVariant: ['tabular-nums'] },
  me: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 },
  meLabel: { fontSize: 12, fontWeight: '700' },
  footer: { paddingHorizontal: 16, paddingTop: 20, gap: 8 },
  action: { fontSize: 17 },
  leave: { marginTop: 8, ...RAISED },
});
