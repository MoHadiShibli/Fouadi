import { router } from 'expo-router';

/** Opens a surah's details sheet. */
export function openSurah(surahId: number): void {
  router.push({ pathname: '/surah/[id]', params: { id: String(surahId) } });
}
