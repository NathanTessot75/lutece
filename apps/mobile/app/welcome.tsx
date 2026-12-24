import { useRouter } from 'expo-router';

import { Welcome } from '@/features/welcome/Welcome';

/** The pages of the first launch, seen again from Profil. */
export default function WelcomeScreen() {
  const router = useRouter();
  return <Welcome onDone={() => router.back()} onClose={() => router.back()} />;
}
