import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Vibration,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import PuzzleBoard from '../components/PuzzleBoard';
import { cacheLevel, loadCachedLevel, saveCurrentLevel } from '../utils/storage';
import {
  canBentArrowExit,
  findValidBentMoves,
  generateBentLevel,
} from '../game/bentArrowEngine';

const MAX_HEARTS = 3;

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

const safeVibrate = (pattern) => {
  try {
    Vibration.vibrate(pattern);
  } catch {
    // ignore if vibration permission or hardware is unavailable
  }
};

export default function GameScreen({ initialLevel = 1, onHome, onLevelChange }) {
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const initialLevelData = useRef(generateBentLevel(initialLevel)).current;
  const [levelNum, setLevelNum] = useState(initialLevel);
  const [levelData, setLevelData] = useState(initialLevelData);
  const [arrows, setArrows] = useState(initialLevelData.arrows);
  const [hearts, setHearts] = useState(MAX_HEARTS);
  const [hintsLeft, setHintsLeft] = useState(3);
  const [showGuides, setShowGuides] = useState(false);

  const [exitingId, setExitingId] = useState(null);
  const [blockedId, setBlockedId] = useState(null);
  const [hintId, setHintId] = useState(null);

  const [isComplete, setIsComplete] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [moves, setMoves] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [completionStats, setCompletionStats] = useState(null);
  const [boardArea, setBoardArea] = useState({ width: 0, height: 0 });

  const exitTimerRef = useRef(null);
  const blockTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      if (blockTimerRef.current) clearTimeout(blockTimerRef.current);
    };
  }, []);

  useEffect(() => {
    saveCurrentLevel(initialLevel);
    let cancelled = false;
    loadCachedLevel(initialLevel).then((cachedLevel) => {
      if (cancelled) return;
      if (cachedLevel?.arrows && cachedLevel.gridSize) {
        setLevelData(cachedLevel);
        setArrows(cachedLevel.arrows);
      } else {
        cacheLevel(initialLevelData);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [initialLevel, initialLevelData]);

  useEffect(() => {
    if (isComplete || isGameOver || isPaused) return undefined;
    const timer = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [startedAt, isComplete, isGameOver, isPaused]);

  const totalArrows = levelData.arrows.length;
  const remaining = arrows.length;
  const cleared = totalArrows - remaining;
  const progressPct = totalArrows > 0 ? Math.round((cleared / totalArrows) * 100) : 0;

  const loadLevel = useCallback((num) => {
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    if (blockTimerRef.current) clearTimeout(blockTimerRef.current);
    const next = generateBentLevel(num);
    cacheLevel(next);
    saveCurrentLevel(num);
    onLevelChange?.(num);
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
    setMoves(0);
    setMistakes(0);
    setStartedAt(Date.now());
    setElapsedSeconds(0);
    setCompletionStats(null);
  }, [onLevelChange]);

  const handleTapArrow = useCallback(
    (arrowId) => {
      if (isComplete || isGameOver || isPaused || exitingId) return;
      const { clear } = canBentArrowExit(arrows, arrowId, levelData.gridSize);

      if (clear) {
        const nextMoves = moves + 1;
        safeVibrate(15);
        setHintId(null);
        setMoves(nextMoves);
        setExitingId(arrowId);

        if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
        const willComplete = arrows.length === 1;
        exitTimerRef.current = setTimeout(() => {
          if (willComplete) {
            safeVibrate([0, 40, 40, 40]);
            saveCurrentLevel(levelNum + 1);
            onLevelChange?.(levelNum + 1);
            setCompletionStats({
              moves: nextMoves,
              timeSeconds: Math.max(
                elapsedSeconds,
                Math.floor((Date.now() - startedAt) / 1000)
              ),
            });
            setIsComplete(true);
          }
          setArrows((current) => {
            const next = current.filter((a) => a.id !== arrowId);
            return next;
          });
          setExitingId(null);
        }, 330);
      } else {
        safeVibrate([0, 30, 40, 30]);
        setBlockedId(arrowId);
        setMistakes((count) => count + 1);
        if (blockTimerRef.current) clearTimeout(blockTimerRef.current);
        blockTimerRef.current = setTimeout(() => setBlockedId(null), 320);

        setHearts((h) => {
          const nextH = h - 1;
          if (nextH <= 0) setIsGameOver(true);
          return Math.max(0, nextH);
        });
      }
    },
    [
      arrows,
      levelData.gridSize,
      isComplete,
      isGameOver,
      isPaused,
      exitingId,
      moves,
      elapsedSeconds,
      startedAt,
      levelNum,
      onLevelChange,
    ]
  );

  const handleHint = () => {
    if (isComplete || isGameOver || exitingId || hintsLeft <= 0) return;
    const valid = findValidBentMoves(arrows, levelData.gridSize);
    if (valid.length === 0) return;
    setHintsLeft((c) => Math.max(0, c - 1));
    setHintId(valid[0].id);
  };

  const handleBoardLayout = useCallback(({ nativeEvent: { layout } }) => {
    const width = Math.round(layout.width);
    const height = Math.round(layout.height);
    setBoardArea((current) => (
      current.width === width && current.height === height
        ? current
        : { width, height }
    ));
  }, []);

  const boardSize = boardArea.width && boardArea.height
    ? Math.min(boardArea.width, boardArea.height, 420)
    : Math.min(viewportWidth - 32, 420);

  if (isComplete) {
    const stats = completionStats || {
      moves,
      timeSeconds: elapsedSeconds,
    };
    const completionBoardSize = Math.min(viewportWidth * 0.68, 280, viewportHeight * 0.34);
    const starCount = mistakes === 0 ? 3 : mistakes === 1 ? 2 : 1;

    return (
      <SafeAreaView style={styles.completionContainer}>
        <View style={styles.completionTopBar}>
          <View style={styles.levelPill}>
            <Text style={styles.levelPillText}>Level {levelNum}</Text>
          </View>
          <View style={styles.themeButton}>
            <Text style={styles.themeButtonText}>☼</Text>
          </View>
        </View>
        <View style={styles.completionHeader}>
          <Text style={styles.completionTitle}>Board cleared!</Text>
          <View style={styles.starsRow}>
            {[0, 1, 2].map((star) => (
              <Text
                key={star}
                style={[styles.star, star === 1 && styles.starCenter, star >= starCount && styles.starMuted]}
              >
                ★
              </Text>
            ))}
          </View>
        </View>

        <View style={styles.completionBoardWrap}>
          <View style={styles.completionBoardShell}>
            <PuzzleBoard
              gridSize={levelData.gridSize}
              arrows={levelData.arrows}
              boardSize={completionBoardSize}
              exitingId={null}
              blockedId={null}
              hintId={null}
              showGuides={false}
              showGrid
              onTapArrow={() => {}}
            />
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{stats.moves}</Text>
            <Text style={styles.statLabel}>Moves</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValueAccent}>
              {mistakes === 0 ? '✓ Perfect' : mistakes}
            </Text>
            <Text style={styles.statLabel}>{mistakes === 0 ? 'No mistakes' : 'Mistakes'}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{formatTime(stats.timeSeconds)}</Text>
            <Text style={styles.statLabel}>Time</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.nextGameButton}
          onPress={() => loadLevel(levelNum + 1)}
          activeOpacity={0.86}
        >
          <Svg
            pointerEvents="none"
            style={styles.nextGameBackground}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <Defs>
              <LinearGradient id="nextGameGradient" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#4d8ff3" />
                <Stop offset="1" stopColor="#8645f4" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" rx="32" fill="url(#nextGameGradient)" />
          </Svg>
          <View style={styles.nextGameTextWrap}>
            <Text style={styles.nextGameTitle}>Next game</Text>
            <Text style={styles.nextGameSubtitle}>Level {levelNum + 1}</Text>
          </View>
          <Text style={styles.nextGameArrow}>→</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.completionHomeButton} onPress={onHome}>
          <Text style={styles.completionHomeText}>Home</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { paddingBottom: Math.max(8, insets.bottom * 0.35) }]}>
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

      <View style={styles.liveStatsRow}>
        <View style={styles.liveStatChip}>
          <Text style={styles.liveStatIcon}>◷</Text>
          <Text style={styles.liveStatValue}>{formatTime(elapsedSeconds)}</Text>
        </View>
        <View style={styles.liveStatChip}>
          <Text style={styles.liveStatLabel}>Moves</Text>
          <Text style={styles.liveStatValue}>{moves}</Text>
        </View>
        <View style={styles.liveThemeButton}>
          <Text style={styles.liveThemeIcon}>☼</Text>
        </View>
      </View>

      <View style={styles.boardWrap} onLayout={handleBoardLayout}>
        <PuzzleBoard
          gridSize={levelData.gridSize}
          arrows={arrows}
          boardSize={boardSize}
          exitingId={exitingId}
          blockedId={blockedId}
          hintId={hintId}
          showGuides={showGuides}
          showGrid
          onTapArrow={handleTapArrow}
        />
      </View>

      <View style={[styles.controlsBar, { marginBottom: Math.max(0, insets.bottom * 0.35) }]}>
        <TouchableOpacity
          style={[styles.ctrlBtn, styles.hintCtrl, hintsLeft === 0 && styles.ctrlBtnDisabled]}
          onPress={handleHint}
          disabled={hintsLeft === 0 || Boolean(exitingId) || isPaused || isGameOver}
          activeOpacity={0.78}
          accessibilityRole="button"
          accessibilityLabel="Use hint"
        >
          <Text style={styles.ctrlIcon}>✦</Text>
          <Text style={styles.ctrlText}>Hint</Text>
          <View style={styles.hintBadge}>
            <Text style={styles.hintBadgeText}>{hintsLeft}</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.ctrlBtn, styles.guidesCtrl, showGuides && styles.ctrlBtnActive]}
          onPress={() => setShowGuides((g) => !g)}
          activeOpacity={0.78}
          accessibilityRole="button"
          accessibilityLabel={showGuides ? 'Hide guides' : 'Show guides'}
        >
          <Text style={styles.ctrlIcon}>▣</Text>
          <Text style={styles.ctrlText}>Guides</Text>
          <View style={[styles.dot, showGuides && styles.dotActive]} />
        </TouchableOpacity>
      </View>

      <Modal transparent visible={isGameOver || isPaused} animationType="fade">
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
  container: { flex: 1, backgroundColor: '#080a17', paddingHorizontal: 20, paddingBottom: 8 },
  completionContainer: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#121126',
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 12,
  },
  completionTopBar: {
    width: '100%',
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelPill: {
    paddingHorizontal: 15,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#302b66',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.34)',
  },
  levelPillText: { color: '#b9b4ed', fontSize: 13, fontWeight: '700' },
  themeButton: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2b285d',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.26)',
  },
  themeButtonText: { color: '#f8f4d5', fontSize: 22, lineHeight: 24 },
  completionHeader: { alignItems: 'center', marginTop: 12 },
  completionTitle: { color: '#f8fafc', fontSize: 34, fontWeight: '900', letterSpacing: -0.8 },
  starsRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  star: {
    color: '#ffd34e',
    fontSize: 30,
    lineHeight: 36,
    textShadowColor: 'rgba(255, 190, 48, 0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  starCenter: {
    fontSize: 40,
    lineHeight: 46,
    marginHorizontal: 2,
    textShadowColor: 'rgba(255, 195, 48, 0.72)',
    textShadowRadius: 9,
  },
  starMuted: { color: '#514d71', textShadowRadius: 0 },
  completionBoardWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minHeight: 0,
  },
  completionBoardShell: {
    padding: 4,
    borderRadius: 26,
    backgroundColor: '#0d0d20',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.24)',
    shadowColor: '#050511',
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  statsRow: { flexDirection: 'row', width: '100%', gap: 9, marginBottom: 18 },
  statCard: {
    flex: 1,
    minHeight: 80,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#201e39',
    borderWidth: 1,
    borderColor: 'rgba(148, 143, 192, 0.25)',
    borderRadius: 18,
  },
  statValue: { color: '#f8fafc', fontSize: 22, fontWeight: '900' },
  statValueAccent: { color: '#43f3a6', fontSize: 17, fontWeight: '900' },
  statLabel: { color: '#aaa6d0', fontSize: 12, fontWeight: '600', marginTop: 4 },
  nextGameButton: {
    width: '100%',
    height: 68,
    borderRadius: 32,
    overflow: 'hidden',
    backgroundColor: '#6378f5',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    shadowColor: '#6d5df5',
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
    zIndex: 1,
  },
  nextGameBackground: { ...StyleSheet.absoluteFillObject, zIndex: 0 },
  nextGameTextWrap: {
    position: 'absolute',
    left: 20,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'flex-start',
    zIndex: 10,
    elevation: 10,
  },
  nextGameTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.2)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  nextGameSubtitle: { color: '#eeeaff', fontSize: 12, fontWeight: '600', marginTop: 2 },
  nextGameArrow: {
    position: 'absolute',
    right: 22,
    top: 12,
    color: '#fff',
    fontSize: 32,
    fontWeight: '300',
    zIndex: 10,
    elevation: 10,
  },
  completionHomeButton: {
    height: 40,
    minWidth: 92,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
  },
  completionHomeText: { color: '#bdb8e8', fontSize: 17, fontWeight: '800' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 6 },
  circleBtn: {
    width: 44, height: 44, borderRadius: 15,
    backgroundColor: '#171a32',
    borderWidth: 1, borderColor: 'rgba(126, 137, 210, 0.3)',
    alignItems: 'center', justifyContent: 'center',
  },
  circleBtnText: { color: '#f8fafc', fontSize: 21, fontWeight: '500' },
  headerCenter: { alignItems: 'center' },
  campaignText: { fontSize: 11, fontWeight: '800', letterSpacing: 2.4, color: '#9da4cc' },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  levelTitle: { fontSize: 22, fontWeight: '900', color: '#f8fafc' },
  diffBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.12)',
    borderWidth: 1, borderColor: 'rgba(52, 211, 153, 0.72)',
    paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999,
  },
  diffText: { fontSize: 10, fontWeight: '900', color: '#43f3a6' },
  statusCard: {
    backgroundColor: '#151a32',
    borderWidth: 1, borderColor: 'rgba(126, 137, 210, 0.28)',
    borderRadius: 22, padding: 14, gap: 10, marginTop: 2,
  },
  statusTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heartsRow: { flexDirection: 'row', gap: 6 },
  heart: { fontSize: 20 },
  heartLost: { opacity: 0.22 },
  arrowsLeft: { color: '#aeb5d8', fontSize: 14, fontWeight: '600' },
  arrowsCount: { color: '#f8fafc', fontSize: 23, fontWeight: '900' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressBg: { flex: 1, height: 8, borderRadius: 999, backgroundColor: '#202744', overflow: 'hidden', borderWidth: 1, borderColor: '#354064' },
  progressFill: { height: '100%', backgroundColor: '#707bff', borderRadius: 999 },
  progressPct: { color: '#f8fafc', fontSize: 13, fontWeight: '900', minWidth: 34, textAlign: 'right' },
  liveStatsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, marginBottom: 2 },
  liveStatChip: { height: 34, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 13, borderRadius: 18, backgroundColor: '#14172b', borderWidth: 1, borderColor: 'rgba(126, 137, 210, 0.3)' },
  liveStatIcon: { color: '#aab3df', fontSize: 17 },
  liveStatLabel: { color: '#aab3df', fontSize: 13, fontWeight: '700' },
  liveStatValue: { color: '#f0f2ff', fontSize: 14, fontWeight: '900' },
  liveThemeButton: { marginLeft: 'auto', width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#171a32', borderWidth: 1, borderColor: 'rgba(126, 137, 210, 0.3)' },
  liveThemeIcon: { color: '#f8f4d5', fontSize: 20 },
  boardWrap: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', marginVertical: 8 },
  controlsBar: {
    flexDirection: 'row', gap: 9, padding: 8,
    borderRadius: 24, backgroundColor: '#15172b',
    borderWidth: 1, borderColor: 'rgba(126, 137, 210, 0.28)',
  },
  ctrlBtn: {
    flex: 1, height: 54, borderRadius: 16,
    backgroundColor: '#1b203a',
    borderWidth: 1, borderColor: 'rgba(126, 137, 210, 0.34)',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  ctrlBtnDisabled: { opacity: 0.45 },
  hintCtrl: { backgroundColor: '#6473f6', borderColor: '#8290ff' },
  guidesCtrl: { backgroundColor: '#1b203a' },
  ctrlBtnActive: { backgroundColor: 'rgba(56,189,248,0.2)', borderColor: 'rgba(56,189,248,0.72)' },
  ctrlIcon: { color: '#d5f4ff', fontSize: 17, fontWeight: '900' },
  ctrlText: { color: '#f8fafc', fontSize: 15, fontWeight: '900' },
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
