import * as SplashScreen from 'expo-splash-screen';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';

import { listCaptures } from '@/db/captures';
import { usePlayerDatabase } from '@/db/PlayerDatabase';
import { getSetting, setSetting } from '@/db/settings';

import { Welcome } from './Welcome';

// Set once the player has gone through the pages of the first launch.
const WELCOMED = 'welcomed';
const LEAVE_MS = 450;

/**
 * The pages of the first launch, before anything of the app is drawn: the map
 * would ask for the position before they say why. Left on the way, they start
 * again at the next launch. A player who has captures already knows the game.
 */
export function WelcomeGate({ children }: { children: ReactNode }) {
  const db = usePlayerDatabase();
  const [stage, setStage] = useState<'unknown' | 'welcome' | 'app'>('unknown');

  useEffect(() => {
    let current = true;
    void Promise.all([getSetting(db, WELCOMED), listCaptures(db)])
      .then(([welcomed, captures]) => welcomed !== null || captures.length > 0)
      .catch(() => true)
      .then((known) => {
        if (current) {
          setStage(known ? 'app' : 'welcome');
        }
      });
    return () => {
      current = false;
    };
  }, [db]);

  // The launch screen stays up until there is something to see.
  useEffect(() => {
    if (stage !== 'unknown') {
      SplashScreen.hide();
    }
  }, [stage]);

  const enter = () => {
    void setSetting(db, WELCOMED, '1');
    setStage('app');
  };
  return (
    <>
      {stage === 'app' && children}
      {stage === 'welcome' && (
        <Animated.View exiting={FadeOut.duration(LEAVE_MS)} style={StyleSheet.absoluteFill}>
          <Welcome onDone={enter} />
        </Animated.View>
      )}
    </>
  );
}
