import { useFonts } from 'expo-font';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { Suspense, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { BUNDLE_ASSET, BUNDLE_DATABASE_NAME, removeStaleBundles } from '@/db/bundle';
import { PlayerDatabaseProvider } from '@/db/PlayerDatabase';
import { DailyChallengeProvider } from '@/features/challenges/DailyChallengeProvider';
import { CollectProvider } from '@/features/collect/CollectProvider';
import { CapturesProvider } from '@/features/collection/CapturesProvider';
import { ContributeProvider } from '@/features/contribute/ContributeProvider';
import { DialogProvider } from '@/features/dialog/DialogProvider';
import { PageBar } from '@/features/navigation/PageBar';
import { RankingProvider } from '@/features/ranking/RankingProvider';
import { WelcomeGate } from '@/features/welcome/WelcomeGate';
import { useNavigationTheme, useTheme } from '@/lib/theme';
import { FONT_ASSETS } from '@/lib/typography';

// The launch screen stays up while the faces and the database load, instead of a
// spinner, then fades into the first screen (WelcomeGate lifts it).
void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 300, fade: true });

/** The bar of a group page, hidden when it rises as a sheet. */
function groupOptions({ route }: { route: { params?: object } }) {
  const params = route.params as { sheet?: string } | undefined;
  return { headerShown: params?.sheet !== '1' };
}

/** Under the launch screen, until there is something to show. */
function Loading() {
  const theme = useTheme();
  return <View style={[styles.root, { backgroundColor: theme.background }]} />;
}

export default function RootLayout() {
  const navigationTheme = useNavigationTheme();
  const [fontsLoaded, fontsFailed] = useFonts(FONT_ASSETS);
  useEffect(() => {
    try {
      removeStaleBundles();
    } catch {
      // Old copies only take room: they will go at the next start.
    }
  }, []);
  // Without its faces, the app would show its first screen in the system font.
  if (!fontsLoaded && !fontsFailed) {
    return <Loading />;
  }
  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={navigationTheme}>
        <Suspense fallback={<Loading />}>
          <SQLiteProvider
            databaseName={BUNDLE_DATABASE_NAME}
            assetSource={{ assetId: BUNDLE_ASSET }}
            useSuspense
          >
            <PlayerDatabaseProvider>
              <CapturesProvider>
                <CollectProvider>
                  <ContributeProvider>
                    <RankingProvider>
                      <DailyChallengeProvider>
                        <WelcomeGate>
                          <DialogProvider>
                            <Stack
                              screenOptions={{
                                header: ({ options }) => <PageBar title={options.title ?? ''} />,
                              }}
                            >
                              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                              {/* The page of a monument rises from the bottom, over what showed it. */}
                              <Stack.Screen
                                name="monument/[id]"
                                options={{ presentation: 'modal', headerShown: false }}
                              />
                              <Stack.Screen
                                name="quiz/[id]"
                                options={{ presentation: 'fullScreenModal', headerShown: false }}
                              />
                              <Stack.Screen
                                name="welcome"
                                options={{ presentation: 'fullScreenModal', headerShown: false }}
                              />
                              {/* Opened from the page of a monument, a group rises as a sheet:
                                  its own button lowers it, without a bar. */}
                              <Stack.Screen name="series/[slug]" options={groupOptions} />
                              <Stack.Screen name="arrondissement/[number]" options={groupOptions} />
                            </Stack>
                          </DialogProvider>
                        </WelcomeGate>
                      </DailyChallengeProvider>
                    </RankingProvider>
                  </ContributeProvider>
                </CollectProvider>
              </CapturesProvider>
            </PlayerDatabaseProvider>
          </SQLiteProvider>
        </Suspense>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
