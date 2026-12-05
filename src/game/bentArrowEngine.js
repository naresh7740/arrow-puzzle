// Bent-Arrow Puzzle Engine, Solvability Validator & Level Generator

export const ARROW_COLORS = [
  '#4ade80', // green
  '#2dd4bf', // teal
  '#38bdf8', // cyan
  '#60a5fa', // blue
  '#a78bfa', // purple
  '#f472b6', // pink
  '#a3e635', // lime
  '#fb923c', // orange
];

const DIRS = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

const DIR_KEYS = ['up', 'down', 'left', 'right'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDifficultyForLevel(levelNumber) {
  if (levelNumber <= 5) return 'EASY';
  if (levelNumber <= 10) return 'MEDIUM';
  if (levelNumber <= 15) return 'HARD';
  if (levelNumber <= 20) return 'EXPERT';
  return 'MASTER';
}

export function getTargetArrowCount(levelNumber) {
  return Math.min(28, 6 + Math.floor((Math.max(1, levelNumber) - 1) / 5) * 2);
}

export function getArrowDirectionFromCells(cells) {
  if (!Array.isArray(cells) || cells.length < 2) return null;
  const [pr, pc] = cells[cells.length - 2];
  const [hr, hc] = cells[cells.length - 1];
  const dr = hr - pr;
  const dc = hc - pc;
  if (dr === -1 && dc === 0) return 'up';
  if (dr === 1 && dc === 0) return 'down';
  if (dr === 0 && dc === -1) return 'left';
  if (dr === 0 && dc === 1) return 'right';
  return null;
}

function isInsideGrid(r, c, gridSize) {
  return r >= 0 && r < gridSize && c >= 0 && c < gridSize;
}

function isArrowShapeValid(arrow, gridSize) {
  if (!arrow || !Array.isArray(arrow.cells) || arrow.cells.length < 2) {
    return false;
  }

  const seen = new Set();
  for (let i = 0; i < arrow.cells.length; i++) {
    const cell = arrow.cells[i];
    if (!Array.isArray(cell) || cell.length !== 2) return false;
    const [r, c] = cell;
    if (!Number.isInteger(r) || !Number.isInteger(c)) return false;
    if (!isInsideGrid(r, c, gridSize)) return false;

    const key = `${r},${c}`;
    if (seen.has(key)) return false;
    seen.add(key);

    if (i > 0) {
      const [pr, pc] = arrow.cells[i - 1];
      if (Math.abs(r - pr) + Math.abs(c - pc) !== 1) return false;
    }
  }

  const derivedDir = getArrowDirectionFromCells(arrow.cells);
  return derivedDir !== null && (!arrow.dir || arrow.dir === derivedDir);
}

export function getArrowEscapePath(arrow, gridSize) {
  if (!isArrowShapeValid(arrow, gridSize)) return [];

  const dir = getArrowDirectionFromCells(arrow.cells);
  const [dr, dc] = DIRS[dir];
  const [headR, headC] = arrow.cells[arrow.cells.length - 1];
  const path = [];
  let r = headR + dr;
  let c = headC + dc;

  while (isInsideGrid(r, c, gridSize)) {
    path.push([r, c]);
    r += dr;
    c += dc;
  }

  return path;
}

export function isArrowEscapePathClear(arrow, gridSize) {
  if (!isArrowShapeValid(arrow, gridSize)) return false;

  const ownBody = new Set(
    arrow.cells.slice(0, -1).map(([r, c]) => `${r},${c}`)
  );
  return getArrowEscapePath(arrow, gridSize).every(
    ([r, c]) => !ownBody.has(`${r},${c}`)
  );
}

export function isValidArrow(arrow, gridSize) {
  return isArrowEscapePathClear(arrow, gridSize);
}

export function validateLevelArrows(arrows, gridSize) {
  if (!Array.isArray(arrows)) return [];
  const occupied = new Set();
  const validArrows = [];

  for (const arrow of arrows) {
    if (!isValidArrow(arrow, gridSize)) continue;

    let overlaps = false;
    for (const [r, c] of arrow.cells) {
      if (occupied.has(`${r},${c}`)) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;

    for (const [r, c] of arrow.cells) {
      occupied.add(`${r},${c}`);
    }

    const derivedDir = getArrowDirectionFromCells(arrow.cells);
    validArrows.push(
      arrow.dir === derivedDir ? arrow : { ...arrow, dir: derivedDir }
    );
  }

  return validArrows;
}

export function canBentArrowExit(arrows, arrowId, gridSize) {
  const target = arrows.find((a) => a.id === arrowId);
  if (!target || !isValidArrow(target, gridSize)) {
    return { clear: false, blockerId: arrowId, reason: 'invalid-arrow' };
  }

  const dir = getArrowDirectionFromCells(target.cells);
  if (!dir || !DIRS[dir]) {
    return { clear: false, blockerId: arrowId, reason: 'invalid-direction' };
  }

  const occupied = new Map();
  for (const arrow of arrows) {
    if (arrow.id === arrowId) continue;
    for (const [r, c] of arrow.cells) {
      occupied.set(`${r},${c}`, arrow.id);
    }
  }

  for (const [r, c] of getArrowEscapePath(target, gridSize)) {
    const key = `${r},${c}`;
    if (occupied.has(key)) {
      return { clear: false, blockerId: occupied.get(key), reason: 'blocked' };
    }
  }

  return { clear: true, blockerId: null, reason: null };
}

export function findValidBentMoves(arrows, gridSize) {
  return arrows.filter((a) => canBentArrowExit(arrows, a.id, gridSize).clear);
}

export function isPuzzleSolvable(arrows, gridSize) {
  if (!Array.isArray(arrows)) return false;
  const validated = validateLevelArrows(arrows, gridSize);
  if (validated.length !== arrows.length) return false;

  let remaining = [...arrows];
  while (remaining.length > 0) {
    const movable = remaining.find((a) => canBentArrowExit(remaining, a.id, gridSize).clear);
    if (!movable) return false;
    remaining = remaining.filter((a) => a.id !== movable.id);
  }
  return true;
}

export function generateBentLevel(levelNumber) {
  const rand = mulberry32(levelNumber * 2654435761 + 1013904223);
  const gridSize = levelNumber <= 10 ? 8 : levelNumber <= 30 ? 10 : 12;
  const targetArrows = getTargetArrowCount(levelNumber);

  const occupied = new Set();
  const arrows = [];
  let attempts = 0;
  const maxAttempts = 800;

  while (arrows.length < targetArrows && attempts < maxAttempts) {
    attempts++;
    const hr = Math.floor(rand() * gridSize);
    const hc = Math.floor(rand() * gridSize);
    if (occupied.has(`${hr},${hc}`)) continue;

    const shuffledDirs = [...DIR_KEYS].sort(() => rand() - 0.5);
    let chosenDir = null;

    for (const dir of shuffledDirs) {
      const [dr, dc] = DIRS[dir];
      const neckR = hr - dr;
      const neckC = hc - dc;
      if (
        neckR < 0 ||
        neckR >= gridSize ||
        neckC < 0 ||
        neckC >= gridSize ||
        occupied.has(`${neckR},${neckC}`)
      ) {
        continue;
      }

      let r = hr + dr;
      let c = hc + dc;
      let rayClear = true;
      while (r >= 0 && r < gridSize && c >= 0 && c < gridSize) {
        if (occupied.has(`${r},${c}`)) {
          rayClear = false;
          break;
        }
        r += dr;
        c += dc;
      }
      if (rayClear) {
        chosenDir = dir;
        break;
      }
    }

    if (!chosenDir) continue;

    const [hdr, hdc] = DIRS[chosenDir];
    const neckR = hr - hdr;
    const neckC = hc - hdc;

    const desiredLen = 3 + Math.floor(rand() * 6);
    const cells = [
      [neckR, neckC],
      [hr, hc],
    ];
    const localUsed = new Set([`${hr},${hc}`, `${neckR},${neckC}`]);

    let curR = neckR;
    let curC = neckC;

    for (let step = 2; step < desiredLen; step++) {
      const candidates = [];
      for (const dir of DIR_KEYS) {
        const [dr, dc] = DIRS[dir];
        const nr = curR + dr;
        const nc = curC + dc;
        if (
          nr >= 0 &&
          nr < gridSize &&
          nc >= 0 &&
          nc < gridSize &&
          !occupied.has(`${nr},${nc}`) &&
          !localUsed.has(`${nr},${nc}`)
        ) {
          candidates.push({ nr, nc });
        }
      }

      if (candidates.length === 0) break;
      const chosen = candidates[Math.floor(rand() * candidates.length)];
      cells.unshift([chosen.nr, chosen.nc]);
      localUsed.add(`${chosen.nr},${chosen.nc}`);
      curR = chosen.nr;
      curC = chosen.nc;
    }

    const candidate = {
      id: `arrow-${levelNumber}-${arrows.length + 1}`,
      cells,
      dir: chosenDir,
      color: ARROW_COLORS[arrows.length % ARROW_COLORS.length],
    };

    // Validate the complete shape before reserving its cells. This rejects
    // bodies that cross their own forward escape path.
    if (!isValidArrow(candidate, gridSize)) continue;

    for (const [r, c] of cells) {
      occupied.add(`${r},${c}`);
    }

    arrows.push(candidate);
  }

  const validatedArrows = validateLevelArrows(arrows, gridSize);

  if (
    validatedArrows.length !== arrows.length ||
    !isPuzzleSolvable(validatedArrows, gridSize)
  ) {
    return {
      id: levelNumber,
      gridSize,
      arrows: [],
      difficulty: getDifficultyForLevel(levelNumber),
      rewardCoins: 25 + (levelNumber % 5) * 5,
    };
  }

  return {
    id: levelNumber,
    gridSize,
    arrows: validatedArrows,
    difficulty: getDifficultyForLevel(levelNumber),
    rewardCoins: 25 + (levelNumber % 5) * 5,
  };
}
