import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'prefs.v1';

export type Prefs = { project?: string | null; equipment_unit?: string | null; activity?: string | null };

export async function loadPrefs(): Promise<Prefs> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) || '{}') as Prefs;
  } catch {
    return {};
  }
}

export async function savePrefs(p: Prefs) {
  const current = await loadPrefs();
  await AsyncStorage.setItem(KEY, JSON.stringify({ ...current, ...p }));
}
