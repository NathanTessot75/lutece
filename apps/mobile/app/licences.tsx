import { Stack } from 'expo-router';

import { Licences } from '@/features/about/Licences';

export default function LicencesScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Licences' }} />
      <Licences />
    </>
  );
}
