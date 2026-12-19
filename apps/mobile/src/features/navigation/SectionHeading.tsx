import { StyleSheet } from 'react-native';

import { useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

/** The small capitals over a section of a page. */
export function SectionHeading({ children }: { children: string }) {
  const theme = useTheme();
  return <Text style={[styles.heading, { color: theme.secondaryText }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  heading: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    paddingHorizontal: 32,
    paddingTop: 14,
  },
});
