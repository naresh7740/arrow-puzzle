import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'arrow_puzzle_rn_save_v1';

export const DEFAULT_SAVE = {
  currentLevel: 1,
  coins: 100,
  hintsLeft: 3,
  completedLevels: {},
  cachedLevels: {},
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

export async function loadCachedLevel(levelNumber) {
  const save = await loadSaveData();
  return save.cachedLevels?.[String(levelNumber)] || null;
}

export async function saveCurrentLevel(levelNumber) {
  if (!Number.isInteger(levelNumber) || levelNumber < 1) return;
  const save = await loadSaveData();
  await saveGameData({
    ...save,
    currentLevel: levelNumber,
  });
}

export async function cacheLevel(levelData) {
  if (!levelData || !Number.isInteger(levelData.id)) return;
  const save = await loadSaveData();
  await saveGameData({
    ...save,
    cachedLevels: {
      ...save.cachedLevels,
      [String(levelData.id)]: levelData,
    },
  });
}
