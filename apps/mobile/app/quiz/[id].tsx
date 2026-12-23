import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type MonumentDetails, getMonument } from '@/db/monuments';
import { photoUri } from '@/features/capture/photos';
import { Recap, RecapButton } from '@/features/capture/Recap';
import { useCaptures } from '@/features/collection/CapturesProvider';
import { PhotoBackdrop } from '@/features/quiz/PhotoBackdrop';
import { Quiz } from '@/features/quiz/Quiz';
import { askedOf, quizPoints, scoreTitle } from '@/features/quiz/score';

/** The quiz of a captured place, left for later. */
export default function QuizScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const router = useRouter();
  const { byMonument, recordQuiz } = useCaptures();
  const [monument, setMonument] = useState<MonumentDetails | null>(null);
  const [score, setScore] = useState<number | null>(null);

  useEffect(() => {
    let current = true;
    void getMonument(db, id).then((found) => {
      if (current) {
        setMonument(found);
      }
    });
    return () => {
      current = false;
    };
  }, [db, id]);

  const file = byMonument.get(id)?.photoFile ?? null;
  const asked = askedOf(monument?.anecdotes ?? []);
  const finish = (rightAnswers: number) => {
    setScore(rightAnswers);
    void recordQuiz({
      monumentId: id,
      rightAnswers,
      questions: asked.length,
      points: quizPoints(rightAnswers, asked.length),
    });
  };
  const won = quizPoints(score ?? 0, asked.length);
  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <PhotoBackdrop uri={file === null ? null : photoUri(file)} />
      {score !== null && monument !== null ? (
        <Recap
          title={scoreTitle(score, asked.length)}
          gains={[{ label: 'Quiz', value: `+${won}` }]}
          total={won}
          captured={null}
        >
          <RecapButton label="Continuer" first onPress={() => router.back()} />
        </Recap>
      ) : (
        asked.length > 0 && (
          <Quiz
            asked={asked}
            lastLabel="Voir le bilan"
            onDone={finish}
            onClose={() => router.back()}
          />
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
  },
});
