import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import GameScreen from './src/screens/GameScreen';
import { loadSaveData } from './src/utils/storage';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Something went wrong</Text>
          <Text style={styles.errorText}>{this.state.error.message}</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [screen, setScreen] = useState('home');
  const [currentLevel, setCurrentLevel] = useState(1);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    loadSaveData()
      .then((data) => {
        if (data?.currentLevel) setCurrentLevel(data.currentLevel);
      })
      .finally(() => {
        setIsReady(true);
      });
  }, []);

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <SafeAreaView style={styles.root}>
          <StatusBar barStyle="light-content" />
          {!isReady ? (
            <View style={styles.home} />
          ) : screen === 'home' ? (
            <View style={styles.home}>
              <Text style={styles.logo}>ARROW ESCAPE</Text>
              <Text style={styles.subtitle}>Puzzle Game • React Native CLI</Text>
              <TouchableOpacity style={styles.playBtn} onPress={() => setScreen('game')}>
                <Text style={styles.playText}>PLAY LEVEL {currentLevel}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <GameScreen
              initialLevel={currentLevel}
              onHome={() => setScreen('home')}
              onLevelChange={setCurrentLevel}
            />
          )}
        </SafeAreaView>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#070b1a' },
  home: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  logo: { fontSize: 34, fontWeight: '900', color: '#f8fafc', letterSpacing: 2 },
  subtitle: { fontSize: 14, color: '#94a3b8', marginBottom: 20 },
  playBtn: {
    backgroundColor: '#38bdf8',
    paddingHorizontal: 36,
    paddingVertical: 16,
    borderRadius: 18,
  },
  playText: { color: '#070b1a', fontSize: 17, fontWeight: '900', letterSpacing: 1 },
  errorContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#070b1a' },
  errorTitle: { fontSize: 20, fontWeight: '800', color: '#f87171', marginBottom: 8 },
  errorText: { fontSize: 14, color: '#e2e8f0', textAlign: 'center' },
});
