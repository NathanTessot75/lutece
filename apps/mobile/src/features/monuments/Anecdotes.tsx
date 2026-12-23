import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Capture } from '@/db/captures';
import type { MonumentDetails } from '@/db/monuments';
import { askedOf, quizPoints, readableOf } from '@/features/quiz/score';
import { CARD_RADIUS, RAISED } from '@/lib/surface';
import { useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

type Props = {
  monument: MonumentDetails;
  /** The capture of the monument by the player, if any. */
  capture: Capture | null;
};

/**
 * What is surprising about a place, a card for each story. Those that the quiz
 * asks about wait until it is played, their titles too: more than half of them
 * hold a word of the answer.
 */
export function Anecdotes({ monument, capture }: Props) {
  const theme = useTheme();
  const router = useRouter();
  const { anecdotes } = monument;
  // A place that cannot be captured will never have its quiz played.
  const locks = capture !== null ? capture.quizPoints === null : monument.readiness !== 'not_ready';
  const readable = readableOf(anecdotes, !locks);
  const locked = anecdotes.length - readable.length;
  const playable = capture !== null && locked > 0;
  const questions = askedOf(anecdotes).length;

  const waiting = locked > 0 && (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        styles.locked,
        { backgroundColor: theme.surface, borderColor: playable ? theme.gold : theme.separator },
        pressed && styles.pressed,
      ]}
      disabled={!playable}
      onPress={() => router.push({ pathname: '/quiz/[id]', params: { id: monument.id } })}
      accessibilityRole={playable ? 'button' : 'text'}
    >
      <SymbolView
        name="lock.fill"
        size={20}
        tintColor={playable ? theme.gold : theme.secondaryText}
      />
      <View style={styles.lockedText}>
        <Text style={[styles.lockedTitle, { color: theme.text }]}>
          {locked > 1 ? `${locked} anecdotes à débloquer` : 'Une anecdote à débloquer'}
        </Text>
        <Text style={[styles.hint, { color: theme.secondaryText }]}>
          {playable
            ? `Jouez le quiz : jusqu’à +${quizPoints(questions, questions)} points`
            : 'Capturez ce lieu, puis jouez le quiz'}
        </Text>
      </View>
      {playable && (
        <SymbolView name="chevron.right" size={16} tintColor={theme.gold} weight="semibold" />
      )}
    </Pressable>
  );

  return (
    <View style={styles.list}>
      {playable && waiting}
      {readable.map((told) => (
        <View key={told.title} style={[styles.card, { backgroundColor: theme.surface }]}>
          <Text style={[styles.title, { color: theme.text }]}>{told.title}</Text>
          <Text style={[styles.text, { color: theme.text }]}>{told.text}</Text>
        </View>
      ))}
      {!playable && waiting}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: 16,
    gap: 12,
  },
  card: {
    borderRadius: CARD_RADIUS,
    paddingHorizontal: 16,
    paddingVertical: 14,
    ...RAISED,
  },
  title: {
    fontFamily: fonts.title,
    fontSize: 19,
    lineHeight: 25,
    marginBottom: 4,
  },
  text: {
    fontSize: 16,
    lineHeight: 23,
  },
  // Waiting for the player, in the gilding of what is to be won once it can be.
  locked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1.5,
  },
  lockedText: {
    flex: 1,
  },
  lockedTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  hint: {
    fontSize: 15,
    lineHeight: 21,
  },
  pressed: {
    opacity: 0.75,
  },
});
