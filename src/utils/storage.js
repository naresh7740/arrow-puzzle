import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'arrow_puzzle_rn_save_v1';

export const DEFAULT_SAVE = {
  currentLevel: 1,
  coins: 100,
  hintsLeft: 99,
  completedLevels: {},
  soundEnabled: true,
};

export async function loadSaveData() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SAVE;
    return { ...DEFAULT_SAVE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SAVE;
  }
}

export async function saveGameData(data) {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}
