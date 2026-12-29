import { useLocalSearchParams } from 'expo-router';

import { MonumentMap } from '@/features/map/MonumentMap';

export default function MapScreen() {
  const { place, asked } = useLocalSearchParams<{ place?: string; asked?: string }>();
  return <MonumentMap wantedId={place ?? null} asked={asked ?? null} />;
}
