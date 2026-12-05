import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Vibration,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import PuzzleBoard from '../components/PuzzleBoard';
import {
  canBentArrowExit,
  findValidBentMoves,
  generateBentLevel,
} from '../game/bentArrowEngine';

const MAX_HEARTS = 3;

const safeVibrate = (pattern) => {
  try {
    Vibration.vibrate(pattern);
  } catch {
    // ignore if vibration permission or hardware is unavailable
  }
};

export default function GameScreen({ initialLevel = 1, onHome }) {
  const [levelNum, setLevelNum] = useState(initialLevel);
  const [levelData, setLevelData] = useState(() => generateBentLevel(initialLevel));
  const [arrows, setArrows] = useState(() => levelData.arrows);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [hintsLeft, setHintsLeft] = useState(99);
  const [showGuides, setShowGuides] = useState(false);

  const [exitingId, setExitingId] = useState(null);
  const [blockedId, setBlockedId] = useState(null);
  const [hintId, setHintId] = useState(null);

  const [isComplete, setIsComplete] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const exitTimerRef = useRef(null);
  const blockTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      if (blockTimerRef.current) clearTimeout(blockTimerRef.current);
    };
  }, []);

  const totalArrows = levelData.arrows.length;
  const remaining = arrows.length;
  const cleared = totalArrows - remaining;
  const progressPct = totalArrows > 0 ? Math.round((cleared / totalArrows) * 100) : 0;

  const loadLevel = useCallback((num) => {
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    if (blockTimerRef.current) clearTimeout(blockTimerRef.current);
    const next = generateBentLevel(num);
    setLevelNum(num);
    setLevelData(next);
    setArrows(next.arrows);
    setHearts(MAX_HEARTS);
    setExitingId(null);
    setBlockedId(null);
    setHintId(null);
    setIsComplete(false);
    setIsGameOver(false);
    setIsPaused(false);
  }, []);

  const handleTapArrow = useCallback(
    (arrowId) => {
      if (isComplete || isGameOver || isPaused || exitingId) return;
      const { clear } = canBentArrowExit(arrows, arrowId, levelData.gridSize);

      if (clear) {
        safeVibrate(15);
        setHintId(null);
        setExitingId(arrowId);

        if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
        exitTimerRef.current = setTimeout(() => {
          setArrows((current) => {
            const next = current.filter((a) => a.id !== arrowId);
            if (next.length === 0) {
              safeVibrate([0, 40, 40, 40]);
              setIsComplete(true);
            }
            return next;
          });
          setExitingId(null);
        }, 330);
      } else {
        safeVibrate([0, 30, 40, 30]);
        setBlockedId(arrowId);
        if (blockTimerRef.current) clearTimeout(blockTimerRef.current);
        blockTimerRef.current = setTimeout(() => setBlockedId(null), 320);

        setHearts((h) => {
          const nextH = h - 1;
          if (nextH <= 0) setIsGameOver(true);
          return Math.max(0, nextH);
        });
      }
    },
    [arrows, levelData.gridSize, isComplete, isGameOver, isPaused, exitingId]
  );

  const handleHint = () => {
    if (isComplete || isGameOver || exitingId || hintsLeft <= 0) return;
    const valid = findValidBentMoves(arrows, levelData.gridSize);
    if (valid.length === 0) return;
    setHintsLeft((c) => Math.max(0, c - 1));
    setHintId(valid[0].id);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.circleBtn} onPress={onHome}>
          <Text style={styles.circleBtnText}>‹</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.campaignText}>CAMPAIGN</Text>
          <View style={styles.levelRow}>
            <Text style={styles.levelTitle}>Level {levelNum}</Text>
            <View style={styles.diffBadge}>
              <Text style={styles.diffText}>{levelData.difficulty}</Text>
            </View>
          </View>
        </View>
        <TouchableOpacity style={styles.circleBtn} onPress={() => setIsPaused(true)}>
          <Text style={styles.circleBtnText}>❚❚</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statusCard}>
        <View style={styles.statusTop}>
          <View style={styles.heartsRow}>
            {Array.from({ length: MAX_HEARTS }).map((_, i) => (
              <Text key={i} style={[styles.heart, i >= hearts && styles.heartLost]}>
                ❤️
              </Text>
            ))}
          </View>
          <Text style={styles.arrowsLeft}>
            <Text style={styles.arrowsCount}>{remaining}</Text> arrows left
          </Text>
        </View>
        <View style={styles.progressRow}>
          <View style={styles.progressBg}>
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>
          <Text style={styles.progressPct}>{progressPct}%</Text>
        </View>
      </View>

      <View style={styles.boardWrap}>
        <PuzzleBoard
          gridSize={levelData.gridSize}
          arrows={arrows}
          exitingId={exitingId}
          blockedId={blockedId}
          hintId={hintId}
          showGuides={showGuides}
          onTapArrow={handleTapArrow}
        />
      </View>

      <View style={styles.controlsBar}>
        <TouchableOpacity style={styles.ctrlBtn} onPress={handleHint}>
          <Text style={styles.ctrlText}>💡 Hint</Text>
          <View style={styles.hintBadge}>
            <Text style={styles.hintBadgeText}>{hintsLeft}</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.ctrlBtn, showGuides && styles.ctrlBtnActive]}
          onPress={() => setShowGuides((g) => !g)}
        >
          <Text style={styles.ctrlText}>↳ Guides</Text>
          <View style={[styles.dot, showGuides && styles.dotActive]} />
        </TouchableOpacity>
      </View>

      <Modal transparent visible={isComplete || isGameOver || isPaused} animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {isComplete ? `Level ${levelNum} Complete!` : isGameOver ? 'Game Over' : 'Paused'}
            </Text>
            <Text style={styles.modalSub}>
              {isComplete
                ? `Lives: ${hearts}/3`
                : isGameOver
                ? 'Out of hearts!'
                : `Level ${levelNum} • ${levelData.difficulty}`}
            </Text>
            <TouchableOpacity
              style={styles.modalPrimary}
              onPress={() => {
                if (isComplete) loadLevel(levelNum + 1);
                else if (isGameOver) loadLevel(levelNum);
                else setIsPaused(false);
              }}
            >
              <Text style={styles.modalPrimaryText}>
                {isComplete ? 'Next Level' : isGameOver ? 'Retry' : 'Resume'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalSecondary}
              onPress={() => {
                if (isPaused) loadLevel(levelNum);
                else onHome?.();
              }}
            >
              <Text style={styles.modalSecondaryText}>{isPaused ? 'Restart' : 'Home'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#070b1a', paddingHorizontal: 16, paddingBottom: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  circleBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center', justifyContent: 'center',
  },
  circleBtnText: { color: '#f8fafc', fontSize: 18, fontWeight: '700' },
  headerCenter: { alignItems: 'center' },
  campaignText: { fontSize: 10, fontWeight: '700', letterSpacing: 2, color: '#94a3b8' },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  levelTitle: { fontSize: 20, fontWeight: '800', color: '#f8fafc' },
  diffBadge: {
    backgroundColor: 'rgba(192,38,211,0.18)',
    borderWidth: 1, borderColor: 'rgba(232,121,249,0.45)',
    paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999,
  },
  diffText: { fontSize: 10, fontWeight: '800', color: '#e879f9' },
  statusCard: {
    backgroundColor: 'rgba(15,23,42,0.75)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 18, padding: 14, gap: 10, marginTop: 6,
  },
  statusTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heartsRow: { flexDirection: 'row', gap: 6 },
  heart: { fontSize: 18 },
  heartLost: { opacity: 0.22 },
  arrowsLeft: { color: '#cbd5e1', fontSize: 14, fontWeight: '600' },
  arrowsCount: { color: '#f8fafc', fontSize: 16, fontWeight: '800' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressBg: { flex: 1, height: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#38bdf8', borderRadius: 999 },
  progressPct: { color: '#e2e8f0', fontSize: 13, fontWeight: '700', minWidth: 34, textAlign: 'right' },
  boardWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  controlsBar: {
    flexDirection: 'row', gap: 12, padding: 10,
    borderRadius: 22, backgroundColor: 'rgba(15,23,42,0.75)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  ctrlBtn: {
    flex: 1, height: 48, borderRadius: 16,
    backgroundColor: 'rgba(30,41,59,0.85)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  ctrlBtnActive: { backgroundColor: 'rgba(56,189,248,0.2)', borderColor: 'rgba(56,189,248,0.5)' },
  ctrlText: { color: '#f8fafc', fontSize: 15, fontWeight: '700' },
  hintBadge: { backgroundColor: '#facc15', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  hintBadgeText: { color: '#0f172a', fontSize: 12, fontWeight: '900' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#64748b' },
  dotActive: { backgroundColor: '#38bdf8' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalCard: { width: '100%', maxWidth: 340, backgroundColor: '#0f172a', borderRadius: 24, padding: 24, alignItems: 'center', gap: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  modalTitle: { color: '#f8fafc', fontSize: 22, fontWeight: '800' },
  modalSub: { color: '#94a3b8', fontSize: 14, textAlign: 'center' },
  modalPrimary: { width: '100%', height: 48, borderRadius: 14, backgroundColor: '#38bdf8', alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  modalPrimaryText: { color: '#0f172a', fontSize: 16, fontWeight: '800' },
  modalSecondary: { width: '100%', height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  modalSecondaryText: { color: '#e2e8f0', fontSize: 15, fontWeight: '700' },
});
