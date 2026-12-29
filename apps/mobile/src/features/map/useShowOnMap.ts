import { useRouter } from 'expo-router';

/** Lower the pages that are up and show a monument on the map, its pin selected. */
export function useShowOnMap(): (id: string) => void {
  const router = useRouter();
  return (id) =>
    // The time makes a second request for the same monument a new one.
    router.dismissTo({ pathname: '/', params: { place: id, asked: String(Date.now()) } });
}
