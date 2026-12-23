import { Tabs } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { PAGES, Page, PagerProvider, SWIPED } from '@/features/navigation/Pager';
import { TabBar } from '@/features/navigation/TabBar';
import { TabBarHostContext } from '@/lib/tabBar';
import { NIGHT, useTheme } from '@/lib/theme';

// The pages that follow the finger must be there before it moves: once the app
// is open, they are made ready one after the other.
const READY_EVERY_MS = 700;

export default function TabsLayout() {
  const phone = useTheme();
  // A screen shown at night asks for its colours.
  const [night, setNight] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [ready, setReady] = useState(0);
  const theme = night ? NIGHT : phone;
  const host = useMemo(() => ({ setNight, setHidden }), []);
  useEffect(() => {
    if (ready === SWIPED.length) {
      return;
    }
    const timer = setTimeout(() => setReady(ready + 1), READY_EVERY_MS);
    return () => clearTimeout(timer);
  }, [ready]);
  return (
    <TabBarHostContext value={host}>
      <PagerProvider>
        <Tabs
          tabBar={(props) => (hidden ? null : <TabBar {...props} theme={theme} />)}
          // The pages slide by themselves: none is taken away while another moves.
          detachInactiveScreens={false}
          screenLayout={(props) => <Page {...props} />}
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: 'transparent' },
            // Without a transition, the tabs would hide the page that slides away.
            transitionSpec: { animation: 'timing', config: { duration: 0 } },
          }}
        >
          {PAGES.map((name) => {
            const turn = (SWIPED as readonly string[]).indexOf(name);
            return (
              <Tabs.Screen
                key={name}
                name={name}
                options={{ lazy: turn === -1 || turn >= ready }}
              />
            );
          })}
        </Tabs>
      </PagerProvider>
    </TabBarHostContext>
  );
}
