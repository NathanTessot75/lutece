import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/lib/theme';
import { Text, fonts } from '@/lib/typography';

import { ROUND_BUTTON, RoundButton } from './RoundButton';

/** The top of a page opened over the tabs, in place of the bar of iOS: the way back and its title. */
export function PageBar({ title }: { title: string }) {
  const theme = useTheme();
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View
      style={{
        paddingTop: top,
        backgroundColor: theme.background,
        // What scrolls fades under the bar, rather than being cut by a line.
        boxShadow: `0 4px 8px ${theme.background}`,
      }}
    >
      <View style={styles.line}>
        <RoundButton icon="chevron.left" label="Retour" onPress={back} />
        <Text
          style={[styles.title, { color: theme.text }]}
          numberOfLines={1}
          accessibilityRole="header"
        >
          {title}
        </Text>
        {/* As wide as the button, for the title to stand in the middle. */}
        <View style={styles.balance} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  title: {
    flex: 1,
    fontFamily: fonts.title,
    fontSize: 19,
    textAlign: 'center',
  },
  balance: {
    width: ROUND_BUTTON,
  },
});
