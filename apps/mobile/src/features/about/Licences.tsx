import { FlatList, StyleSheet, View } from 'react-native';

import { useTheme } from '@/lib/theme';
import { Text } from '@/lib/typography';

import { SourceRow } from './Prose';
import { type Licence, LICENCES } from './softwareLicences';

function Entry({ licence, works, text }: Licence) {
  const theme = useTheme();
  return (
    <View style={styles.entry}>
      <Text style={[styles.licence, { color: theme.text }]} accessibilityRole="header">
        {licence}
      </Text>
      {works.map(({ names, copyright }) => (
        <View key={names}>
          <Text style={[styles.names, { color: theme.text }]}>{names}</Text>
          {copyright !== '' && (
            <Text style={[styles.small, { color: theme.secondaryText }]}>{copyright}</Text>
          )}
        </View>
      ))}
      <Text style={[styles.small, styles.text, { color: theme.secondaryText }]}>{text}</Text>
    </View>
  );
}

/** The licences of the software, the fonts and the model in the app, which must come with it. */
export function Licences() {
  const theme = useTheme();
  return (
    <FlatList
      data={LICENCES}
      keyExtractor={(_, index) => String(index)}
      renderItem={({ item }) => <Entry {...item} />}
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      ListFooterComponent={
        <SourceRow
          source={{
            name: 'Composants d’ONNX Runtime',
            url: 'https://github.com/microsoft/onnxruntime/blob/main/ThirdPartyNotices.txt',
          }}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 28,
  },
  entry: {
    gap: 8,
  },
  licence: {
    fontSize: 17,
    fontWeight: '600',
  },
  names: {
    fontSize: 14,
    fontWeight: '600',
  },
  small: {
    fontSize: 12,
    lineHeight: 17,
  },
  text: {
    marginTop: 4,
  },
});
