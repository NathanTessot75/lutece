import { Stack } from 'expo-router';

import { AvatarPicker } from '@/features/profile/AvatarPicker';

export default function AvatarScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Photo de profil', headerBackTitle: 'Retour' }} />
      <AvatarPicker />
    </>
  );
}
