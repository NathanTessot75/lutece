import { useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, SlideInDown } from 'react-native-reanimated';

import { type Anecdote, type MonumentSummary, getMonument } from '@/db/monuments';
import { useCaptures } from '@/features/collection/CapturesProvider';
import { useOpenMonument } from '@/features/monuments/useOpenMonument';
import { PhotoBackdrop } from '@/features/quiz/PhotoBackdrop';
import { Quiz } from '@/features/quiz/Quiz';
import { askedOf, quizPoints, scoreTitle } from '@/features/quiz/score';

import { Landing } from './Landing';
import { photoUri } from './photos';
import { Recap, RecapButton } from './Recap';

// The quiz rises from the bottom of the screen, over the collection.
const RISE_MS = 550;

type Props = {
  monument: MonumentSummary;
  photoFile: string | null;
  /** What the capture brought. */
  points: number;
  /** Whether it was the place of the day of the player, its points tripled. */
  daily: boolean;
  onContinue: () => void;
};

type Step =
  | { name: 'landing' }
  | { name: 'quiz' }
  /** The score of the quiz; none when it is left for later, or when there is none. */
  | { name: 'recap'; rightAnswers: number | null };

/**
 * The monument is in the collection: the photo jumps into its card, then the
 * quiz and what it all brought, over the same photo.
 */
export function Captured({ monument, photoFile, points, daily, onContinue }: Props) {
  const db = useSQLiteContext();
  const open = useOpenMonument();
  const { byMonument, recordQuiz } = useCaptures();
  const [step, setStep] = useState<Step>({ name: 'landing' });
  const [anecdotes, setAnecdotes] = useState<Anecdote[]>([]);
  const photo = photoFile === null ? null : photoUri(photoFile);

  useEffect(() => {
    let current = true;
    void getMonument(db, monument.id).then((details) => {
      if (current) {
        setAnecdotes(details?.anecdotes ?? []);
      }
    });
    return () => {
      current = false;
    };
  }, [db, monument.id]);

  const asked = askedOf(anecdotes);
  const finish = (rightAnswers: number) => {
    void recordQuiz({
      monumentId: monument.id,
      rightAnswers,
      questions: asked.length,
      points: quizPoints(rightAnswers, asked.length),
    });
    setStep({ name: 'recap', rightAnswers });
  };
  const score = step.name === 'recap' ? step.rightAnswers : null;
  const won = score === null ? 0 : quizPoints(score, asked.length);
  const gains = [{ label: daily ? 'Défi du jour' : 'Capture', value: `+${points}` }];
  if (asked.length > 0) {
    gains.push({ label: 'Quiz', value: score === null ? 'à faire, sur la fiche' : `+${won}` });
  }
  const covered = step.name !== 'landing';
  return (
    <>
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents={covered ? 'none' : 'auto'}
        accessibilityElementsHidden={covered}
      >
        <Landing
          monument={monument}
          photo={photo}
          points={points}
          daily={daily}
          captures={byMonument}
          hasQuiz={asked.length > 0}
          onQuiz={() => setStep({ name: 'quiz' })}
          onLater={() => setStep({ name: 'recap', rightAnswers: null })}
        />
      </View>
      {covered && (
        <Animated.View
          entering={SlideInDown.duration(RISE_MS).easing(Easing.out(Easing.cubic))}
          style={StyleSheet.absoluteFill}
        >
          <StatusBar style="light" />
          <PhotoBackdrop uri={photo} />
          {step.name === 'quiz' ? (
            <Quiz
              asked={asked}
              lastLabel="Voir le bilan"
              onDone={finish}
              onClose={() => setStep({ name: 'recap', rightAnswers: null })}
            />
          ) : (
            <Recap
              title={score === null ? monument.title : scoreTitle(score, asked.length)}
              gains={gains}
              total={points + won}
              captured={monument}
            >
              <RecapButton label="Continuer" first onPress={onContinue} />
              <RecapButton label="Voir la fiche" onPress={() => open(monument.id)} />
            </Recap>
          )}
        </Animated.View>
      )}
    </>
  );
}
