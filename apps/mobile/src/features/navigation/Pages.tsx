import {
  type TabNavigationState,
  TabRouter,
  type TabRouterOptions,
  withLayoutContext,
} from 'expo-router';
import type { BottomTabNavigationEventMap } from 'expo-router/js-tabs';
import { type ParamListBase, useNavigationBuilder } from 'expo-router/react-navigation';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Page, PagerProvider, SWIPED } from './Pager';
import type { TabBarProps } from './TabBar';

// The pages that a finger slides must be there before it moves: once the app
// is open, they are made ready one after the other. The map and the camera are
// made when they come.
const READY_EVERY_MS = 700;

type Props = {
  id?: string;
  children: ReactNode;
  tabBar: (props: TabBarProps) => ReactNode;
};

/**
 * The tabs of the app, side by side. Those of Expo put the page in front over
 * the others each time it changes: iOS then loses the finger that is on them,
 * and lays the large title of a page that slides away out without its margin.
 * Here, nothing moves but the slide.
 */
function PagesNavigator({ id, children, tabBar }: Props) {
  const { state, navigation, descriptors, NavigationContent } = useNavigationBuilder<
    TabNavigationState<ParamListBase>,
    TabRouterOptions,
    Record<string, never>,
    object,
    BottomTabNavigationEventMap
  >(TabRouter, { id, children });
  const insets = useSafeAreaInsets();
  const [ready, setReady] = useState(0);
  useEffect(() => {
    if (ready === SWIPED.length) {
      return;
    }
    const timer = setTimeout(() => setReady(ready + 1), READY_EVERY_MS);
    return () => clearTimeout(timer);
  }, [ready]);
  return (
    <NavigationContent>
      <View style={styles.pages}>
        <PagerProvider>
          {state.routes.map((route, index) => (
            <Page
              key={route.key}
              name={route.name}
              focused={index === state.index}
              ready={(SWIPED.slice(0, ready) as string[]).includes(route.name)}
              goTo={navigation.navigate}
            >
              {descriptors[route.key].render()}
            </Page>
          ))}
        </PagerProvider>
      </View>
      {tabBar({ state, navigation, insets })}
    </NavigationContent>
  );
}

export const Pages = withLayoutContext(PagesNavigator);

const styles = StyleSheet.create({
  pages: {
    flex: 1,
    overflow: 'hidden',
  },
});
