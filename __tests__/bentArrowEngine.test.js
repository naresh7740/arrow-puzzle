import {
  canBentArrowExit,
  getDifficultyForLevel,
  getTargetArrowCount,
  generateBentLevel,
  getArrowEscapePath,
  isArrowEscapePathClear,
  isPuzzleSolvable,
  isValidArrow,
} from '../src/game/bentArrowEngine';

const selfBlockingArrows = [
  {
    id: 'up',
    dir: 'up',
    cells: [[1, 1], [1, 0], [2, 0], [3, 0], [3, 1], [2, 1]],
  },
  {
    id: 'down',
    dir: 'down',
    cells: [[2, 1], [2, 0], [1, 0], [0, 0], [0, 1], [1, 1]],
  },
  {
    id: 'left',
    dir: 'left',
    cells: [[1, 1], [0, 1], [0, 2], [0, 3], [1, 3], [1, 2]],
  },
  {
    id: 'right',
    dir: 'right',
    cells: [[1, 3], [2, 3], [2, 2], [2, 1], [1, 1], [1, 2]],
  },
];

test.each(selfBlockingArrows)('rejects self-blocking $id arrows', (arrow) => {
  expect(isArrowEscapePathClear(arrow, 4)).toBe(false);
  expect(isValidArrow(arrow, 4)).toBe(false);
  expect(canBentArrowExit([arrow], arrow.id, 4).clear).toBe(false);
});

test('checks the complete escape path to the board boundary', () => {
  const arrow = { id: 'right', dir: 'right', cells: [[2, 0], [2, 1]] };

  expect(getArrowEscapePath(arrow, 5)).toEqual([[2, 2], [2, 3], [2, 4]]);
});

test.each([
  { id: 'up', dir: 'up', cells: [[3, 1], [2, 1]] },
  { id: 'down', dir: 'down', cells: [[1, 1], [2, 1]] },
  { id: 'left', dir: 'left', cells: [[1, 3], [1, 2]] },
  { id: 'right', dir: 'right', cells: [[1, 1], [1, 2]] },
])('accepts valid $id arrows', (arrow) => {
  expect(isValidArrow(arrow, 5)).toBe(true);
  expect(isArrowEscapePathClear(arrow, 5)).toBe(true);
});

test('accepts complex multi-bend arrows whose body stays clear of its exit path', () => {
  const arrow = {
    id: 'complex-right',
    dir: 'right',
    cells: [[0, 0], [0, 1], [1, 1], [1, 0], [2, 0], [2, 1], [2, 2]],
  };

  expect(isValidArrow(arrow, 5)).toBe(true);
  expect(getArrowEscapePath(arrow, 5)).toEqual([[2, 3], [2, 4]]);
});

test('preserves blocking interactions between different arrows', () => {
  const arrows = [
    { id: 'target', dir: 'right', cells: [[1, 0], [1, 1]] },
    { id: 'blocker', dir: 'down', cells: [[0, 2], [1, 2]] },
  ];

  expect(canBentArrowExit(arrows, 'target', 4)).toMatchObject({
    clear: false,
    blockerId: 'blocker',
    reason: 'blocked',
  });
});

test('generated levels contain valid, solvable arrows', () => {
  for (let level = 1; level <= 100; level += 1) {
    const generated = generateBentLevel(level);
    expect(generated.arrows.every((arrow) => isValidArrow(arrow, generated.gridSize))).toBe(true);
    expect(isPuzzleSolvable(generated.arrows, generated.gridSize)).toBe(true);
  }
});

test('raises difficulty and target arrow count every five levels', () => {
  expect(getDifficultyForLevel(1)).toBe('EASY');
  expect(getDifficultyForLevel(5)).toBe('EASY');
  expect(getDifficultyForLevel(6)).toBe('MEDIUM');
  expect(getDifficultyForLevel(11)).toBe('HARD');
  expect(getDifficultyForLevel(16)).toBe('EXPERT');
  expect(getDifficultyForLevel(21)).toBe('MASTER');

  expect(getTargetArrowCount(1)).toBe(6);
  expect(getTargetArrowCount(5)).toBe(6);
  expect(getTargetArrowCount(6)).toBe(8);
  expect(getTargetArrowCount(11)).toBe(10);
  expect(getTargetArrowCount(21)).toBe(14);
});

test('generated arrow counts increase at each five-level boundary', () => {
  for (const level of [1, 6, 11, 16, 21, 26]) {
    const generated = generateBentLevel(level);
    expect(generated.arrows.length).toBe(getTargetArrowCount(level));
  }
});
