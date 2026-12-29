import { Redirect, Stack } from 'expo-router';

import { CollectSettings } from '@/features/collect/CollectSettings';
import { COLLECT_AVAILABLE } from '@/features/collect/available';

/** Reached at lutece://collect: nothing in the app leads there, and the published app does not have it. */
export default function CollectScreen() {
  if (!COLLECT_AVAILABLE) {
    return <Redirect href="/" />;
  }
  return (
    <>
      <Stack.Screen options={{ title: 'Mode collecte' }} />
      <CollectSettings />
    </>
  );
}
