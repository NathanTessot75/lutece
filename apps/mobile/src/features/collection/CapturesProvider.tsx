import { useSQLiteContext } from 'expo-sqlite';
import { type ReactNode, createContext, use, useEffect, useState } from 'react';

import {
  type Capture,
  type NewCapture,
  type QuizResult,
  listCaptures,
  saveCapture,
  saveQuiz,
} from '@/db/captures';
import { usePlayerDatabase } from '@/db/PlayerDatabase';
import { fillMissingPoints } from '@/features/game/points';

type Captures = {
  /** What the player has captured, the latest first. */
  captures: Capture[];
  /** The capture of each captured monument, by its identifier. */
  byMonument: ReadonlyMap<string, Capture>;
  /** Record a capture; every screen that shows captures follows. */
  record: (capture: NewCapture) => Promise<void>;
  /** Record the answers to a quiz, whose points count with those of the capture. */
  recordQuiz: (result: QuizResult) => Promise<void>;
};

const CapturesContext = createContext<Captures | null>(null);

/** Hold the captures of the player for the map, the pages and the collection. */
export function CapturesProvider({ children }: { children: ReactNode }) {
  const db = usePlayerDatabase();
  const bundle = useSQLiteContext();
  const [captures, setCaptures] = useState<Capture[]>([]);

  useEffect(() => {
    let current = true;
    void fillMissingPoints(db, bundle)
      .then(() => listCaptures(db))
      .then((found) => {
        if (current) {
          setCaptures(found);
        }
      });
    return () => {
      current = false;
    };
  }, [db, bundle]);

  const record = async (capture: NewCapture) => {
    await saveCapture(db, capture);
    setCaptures(await listCaptures(db));
  };
  const recordQuiz = async (result: QuizResult) => {
    await saveQuiz(db, result);
    setCaptures(await listCaptures(db));
  };
  const byMonument = new Map(captures.map((capture) => [capture.monumentId, capture]));
  return (
    <CapturesContext value={{ captures, byMonument, record, recordQuiz }}>
      {children}
    </CapturesContext>
  );
}

export function useCaptures(): Captures {
  const captures = use(CapturesContext);
  if (captures === null) {
    throw new Error('useCaptures must be used under a CapturesProvider');
  }
  return captures;
}
