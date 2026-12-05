jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(),
    setItem: jest.fn(),
  },
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { cacheLevel, loadCachedLevel } from '../src/utils/storage';

test('caches and loads generated levels from persistent storage', async () => {
  AsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify({ cachedLevels: {} }));
  AsyncStorage.setItem.mockResolvedValueOnce(undefined);

  const level = { id: 4, gridSize: 8, arrows: [] };
  await cacheLevel(level);

  const saved = JSON.parse(AsyncStorage.setItem.mock.calls[0][1]);
  expect(saved.cachedLevels['4']).toEqual(level);

  AsyncStorage.getItem.mockResolvedValueOnce(JSON.stringify(saved));
  await expect(loadCachedLevel(4)).resolves.toEqual(level);
});
