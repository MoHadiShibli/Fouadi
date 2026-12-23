import { router } from 'expo-router';

import { DeclareScreen } from '@/features/declare/DeclareScreen';

export default function Declare() {
  return <DeclareScreen onSaved={() => router.back()} />;
}
