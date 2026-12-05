import React, { useEffect, useState, useMemo } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Polyline, Polygon, Line } from 'react-native-svg';
import {
  getArrowDirectionFromCells,
  getArrowEscapePath,
  validateLevelArrows,
} from '../game/bentArrowEngine';

const DIR_VEC = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

function getFinalSegmentDirection(pts) {
  if (!Array.isArray(pts) || pts.length < 2) return null;
  const end = pts[pts.length - 1];
  for (let i = pts.length - 2; i >= 0; i--) {
    const dx = end[0] - pts[i][0];
    const dy = end[1] - pts[i][1];
    const len = Math.hypot(dx, dy);
    if (len > 0.001) {
      return { ux: dx / len, uy: dy / len, segLen: len };
    }
  }
  return null;
}

function getDynamicArrowHeadPoints(hx, hy, ux, uy, size) {
  const s = size;
  const px = -uy;
  const py = ux;
  const tipX = hx + ux * s * 1.15;
  const tipY = hy + uy * s * 1.15;
  const baseX = hx - ux * s * 0.45;
  const baseY = hy - uy * s * 0.45;
  const leftX = baseX + px * s * 0.85;
  const leftY = baseY + py * s * 0.85;
  const rightX = baseX - px * s * 0.85;
  const rightY = baseY - py * s * 0.85;
  return `${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`;
}

function slicePolyline(pts, startDist, endDist) {
  if (pts.length < 2) return pts;
  const segLens = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segLens.push(len);
    total += len;
  }

  const s = Math.max(0, Math.min(total, startDist));
  const e = Math.max(s, Math.min(total, endDist));
  if (e - s < 0.5) return [];

  const pointAt = (dist) => {
    let d = 0;
    for (let i = 0; i < segLens.length; i++) {
      const len = segLens[i];
      if (d + len >= dist || i === segLens.length - 1) {
        const t = len === 0 ? 0 : (dist - d) / len;
        return [
          pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t,
          pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t,
        ];
      }
      d += len;
    }
    return pts[pts.length - 1];
  };

  const result = [pointAt(s)];
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    acc += segLens[i];
    if (acc > s && acc < e) {
      result.push(pts[i + 1]);
    }
  }
  result.push(pointAt(e));
  return result;
}

export default function PuzzleBoard({
  gridSize,
  arrows,
  exitingId,
  blockedId,
  hintId,
  showGuides,
  showGrid = false,
  onTapArrow,
  boardSize,
}) {
  const [exitProgress, setExitProgress] = useState(0);
  const { width: viewportWidth } = useWindowDimensions();

  useEffect(() => {
    if (!exitingId) {
      setExitProgress(0);
      return;
    }
    let rafId;
    const duration = 320;
    const start = Date.now();

    const tick = () => {
      const raw = Math.min(1, (Date.now() - start) / duration);
      const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      setExitProgress(eased);
      if (raw < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [exitingId]);

  const validArrows = useMemo(() => validateLevelArrows(arrows, gridSize), [arrows, gridSize]);

  const boardDim = boardSize || Math.min(viewportWidth - 32, 420);
  const vb = 1000;
  const pad = 44;
  const inner = vb - pad * 2;
  const step = inner / gridSize;
  const cellCenter = (r, c) => [pad + (c + 0.5) * step, pad + (r + 0.5) * step];
  const strokeW = Math.max(5.5, Math.min(15, step * 0.18));
  const headSize = strokeW * 1.55;

  return (
    <View style={[styles.boardCard, { width: boardDim, height: boardDim }]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${vb} ${vb}`}>
        {showGrid && (
          <G pointerEvents="none" opacity={0.28}>
            {Array.from({ length: gridSize * gridSize }).map((_, index) => {
              const row = Math.floor(index / gridSize);
              const col = index % gridSize;
              const [x, y] = cellCenter(row, col);
              return <Circle key={`grid-${row}-${col}`} cx={x} cy={y} r={3.2} fill="#7d799b" />;
            })}
          </G>
        )}
        <G pointerEvents="none">
          {validArrows.map((arrow) => (
            <G
              key={`escape-dots-${arrow.id}`}
              opacity={showGuides ? 0.34 : 0.14}
            >
              {getArrowEscapePath(arrow, gridSize).map(([row, col], index) => {
                const [x, y] = cellCenter(row, col);
                return (
                  <Circle
                    key={`escape-dot-${arrow.id}-${index}`}
                    cx={x}
                    cy={y}
                    r={showGuides ? 3.6 : 2.6}
                    fill={showGuides ? arrow.color : '#d9dcf4'}
                  />
                );
              })}
            </G>
          ))}
        </G>
        {showGuides &&
          validArrows.map((arrow) => {
            const head = arrow.cells[arrow.cells.length - 1];
            const [hx, hy] = cellCenter(head[0], head[1]);
            const dirKey = getArrowDirectionFromCells(arrow.cells);
            if (!dirKey || !DIR_VEC[dirKey]) return null;
            const [dx, dy] = DIR_VEC[dirKey];
            const ex = dx === 0 ? hx : dx > 0 ? vb - 12 : 12;
            const ey = dy === 0 ? hy : dy > 0 ? vb - 12 : 12;
            return (
              <Line
                key={`guide-${arrow.id}`}
                x1={hx}
                y1={hy}
                x2={ex}
                y2={ey}
                stroke={arrow.color}
                strokeOpacity={0.32}
                strokeWidth={3.5}
                strokeDasharray="10 10"
                strokeLinecap="round"
              />
            );
          })}

        {validArrows.map((arrow) => {
          const isExiting = exitingId === arrow.id;
          const isBlocked = blockedId === arrow.id;
          const isHinted = hintId === arrow.id;

          let pts = arrow.cells.map(([r, c]) => cellCenter(r, c));
          const dirKey = getArrowDirectionFromCells(arrow.cells);
          if (!dirKey || !DIR_VEC[dirKey]) return null;
          const [dx, dy] = DIR_VEC[dirKey];

          if (isExiting) {
            const [hx, hy] = pts[pts.length - 1];
            const edgeX = dx === 0 ? hx : dx > 0 ? vb + 80 : -80;
            const edgeY = dy === 0 ? hy : dy > 0 ? vb + 80 : -80;
            const extPts = [...pts, [edgeX, edgeY]];

            let bodyLen = 0;
            for (let i = 0; i < pts.length - 1; i++) {
              bodyLen += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
            }
            const exitDist = Math.hypot(edgeX - hx, edgeY - hy);
            const travel = (bodyLen + exitDist) * exitProgress;
            pts = slicePolyline(extPts, travel, travel + bodyLen);
          }

          if (pts.length < 2) return null;

          const segDir = getFinalSegmentDirection(pts);
          if (!segDir) return null;

          const { ux, uy, segLen } = segDir;
          const [hx, hy] = pts[pts.length - 1];
          const trim = Math.min(headSize * 0.25, segLen * 0.5);
          const shaftPts = [
            ...pts.slice(0, -1),
            [hx - ux * trim, hy - uy * trim],
          ];
          const pointsStr = shaftPts.map(([x, y]) => `${x},${y}`).join(' ');
          const activeColor = isBlocked ? '#ef4444' : arrow.color;

          return (
            <G key={arrow.id} onPress={() => onTapArrow(arrow.id)}>
              <Polyline
                points={pointsStr}
                fill="none"
                stroke="rgba(0,0,0,0.01)"
                strokeWidth={Math.max(40, Math.min(58, step * 0.62))}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {isHinted && (
                <Polyline
                  points={pointsStr}
                  fill="none"
                  stroke="#facc15"
                  strokeWidth={strokeW + 12}
                  strokeOpacity={0.45}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              <Polyline
                points={pointsStr}
                fill="none"
                stroke={activeColor}
                strokeWidth={strokeW}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Polygon
                points={getDynamicArrowHeadPoints(hx, hy, ux, uy, headSize)}
                fill={activeColor}
              />
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  boardCard: {
    backgroundColor: '#0b122a',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(99, 102, 241, 0.24)',
    padding: 8,
    overflow: 'hidden',
  },
});
