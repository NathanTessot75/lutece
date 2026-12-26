import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NIGHT } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

import { type Asked, POINTS_PER_ANSWER, shuffledAnswers } from './score';

// Glass over the photo: the night, half transparent.
const GLASS = 'rgba(36, 40, 45, 0.78)';
const RIGHT = NIGHT.captured;
const MISSED = '#E8A08F';

type Props = {
  asked: readonly Asked[];
  /** What the button after the last question says. */
  lastLabel: string;
  onDone: (rightAnswers: number) => void;
  /** Leave the quiz for later. */
  onClose: () => void;
};

/** The questions of a place, one at a time; each answer, right or wrong, tells its anecdote. */
export function Quiz({ asked, lastLabel, onDone, onClose }: Props) {
  const theme = NIGHT;
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [rightAnswers, setRightAnswers] = useState(0);
  const { question, title, text } = asked[index];
  const right = chosen === question.answer;
  const last = index === asked.length - 1;
  // Once an answer is known, leaving and coming back would be a second try.
  const untouched = index === 0 && chosen === null;

  // On a short screen the anecdote ends under the button: the page goes down
  // to it by itself, and back up for the next question.
  const page = useRef<ScrollView>(null);
  const follow = () => {
    if (chosen === null) {
      page.current?.scrollTo({ y: 0, animated: false });
    } else {
      page.current?.scrollToEnd();
    }
  };

  const answer = (choice: string) => {
    const good = choice === question.answer;
    setChosen(choice);
    if (good) {
      setRightAnswers(rightAnswers + 1);
    }
    void Haptics.notificationAsync(
      good ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    );
  };
  const goOn = () => {
    if (last) {
      onDone(rightAnswers);
      return;
    }
    setChosen(null);
    setIndex(index + 1);
  };

  return (
    <View style={[styles.page, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.top}>
        <View
          style={styles.steps}
          accessible
          accessibilityLabel={`Question ${index + 1} sur ${asked.length}`}
        >
          {asked.map((one, step) => (
            <View
              key={one.question.question}
              style={[
                styles.step,
                { backgroundColor: step <= index ? theme.gold : 'rgba(238, 231, 218, 0.25)' },
              ]}
            />
          ))}
        </View>
        {untouched && (
          <Animated.View exiting={FadeOut.duration(150)}>
            <Pressable
              onPress={onClose}
              hitSlop={14}
              accessibilityRole="button"
              accessibilityLabel="Plus tard"
            >
              <SymbolView name="xmark" size={18} tintColor={theme.text} weight="semibold" />
            </Pressable>
          </Animated.View>
        )}
      </View>
      <ScrollView
        ref={page}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={follow}
      >
        <Animated.View key={index} entering={FadeInDown.duration(300)} style={styles.question}>
          <Text style={[styles.asked, { color: theme.text }]}>{question.question}</Text>
          {shuffledAnswers(question).map((choice) => {
            const isRight = chosen !== null && choice === question.answer;
            const isMissed = choice === chosen && !right;
            return (
              <Pressable
                key={choice}
                style={({ pressed }) => [
                  styles.choice,
                  isRight && { borderColor: RIGHT },
                  isMissed && { borderColor: MISSED },
                  chosen !== null && !isRight && !isMissed && styles.other,
                  pressed && styles.pressed,
                ]}
                disabled={chosen !== null}
                onPress={() => answer(choice)}
                accessibilityRole="button"
                accessibilityLabel={
                  isRight ? `${choice}, bonne réponse` : isMissed ? `${choice}, raté` : choice
                }
              >
                <Text style={[styles.choiceText, { color: theme.text }]}>{choice}</Text>
                {(isRight || isMissed) && (
                  <SymbolView
                    name={isRight ? 'checkmark.circle.fill' : 'xmark.circle.fill'}
                    size={20}
                    tintColor={isRight ? RIGHT : MISSED}
                    type="monochrome"
                  />
                )}
              </Pressable>
            );
          })}
        </Animated.View>
        {chosen !== null && (
          <Animated.View entering={FadeInDown.duration(350).delay(150)} style={styles.told}>
            <Text style={[styles.verdict, { color: right ? RIGHT : MISSED }]}>
              {right ? `Bien vu ! +${POINTS_PER_ANSWER} points` : 'Raté ! Voici l’histoire'}
            </Text>
            <Text style={[styles.toldTitle, { color: theme.text }]}>{title}</Text>
            <Text style={[styles.toldText, { color: theme.text }]}>{text}</Text>
          </Animated.View>
        )}
      </ScrollView>
      {chosen !== null && (
        <Animated.View entering={FadeIn.delay(350)}>
          <Pressable
            style={[styles.button, { backgroundColor: theme.accent }]}
            onPress={goOn}
            accessibilityRole="button"
          >
            <Text style={[styles.buttonLabel, { color: theme.onAccent }]}>
              {last ? lastLabel : 'Question suivante'}
            </Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    paddingHorizontal: 20,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    height: 22,
  },
  steps: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
  },
  step: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },
  content: {
    paddingTop: 20,
    paddingBottom: 20,
    gap: 16,
  },
  question: {
    gap: 10,
  },
  asked: {
    fontFamily: fonts.title,
    fontSize: 24,
    lineHeight: 31,
    marginBottom: 10,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(238, 231, 218, 0.16)',
    backgroundColor: GLASS,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  other: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
  choiceText: {
    flex: 1,
    fontSize: 17,
    lineHeight: 22,
  },
  told: {
    borderRadius: 20,
    backgroundColor: GLASS,
    padding: 16,
    gap: 6,
  },
  verdict: {
    fontSize: 15,
    fontWeight: '700',
  },
  toldTitle: {
    fontFamily: fonts.title,
    fontSize: 20,
    lineHeight: 26,
  },
  toldText: {
    fontSize: 16,
    lineHeight: 23,
  },
  button: {
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 15,
  },
  buttonLabel: {
    fontSize: 17,
    fontWeight: '600',
  },
});
