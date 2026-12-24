import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';

import { RoundButton } from '@/features/navigation/RoundButton';

/** Lowers the sheet of a page: a round button with a chevron pointing down. */
export function CloseSheetButton() {
  const router = useRouter();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return <RoundButton icon="chevron.down" label="Fermer" onPress={close} style={styles.button} />;
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    top: 14,
    left: 16,
  },
});
