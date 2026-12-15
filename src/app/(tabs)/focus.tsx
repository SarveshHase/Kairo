import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import {
  CheckCircle2,
  Lock,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { ProgressRing } from '@/components/ProgressRing';
import { SoundMixerModal } from '@/components/SoundMixerModal';
import {
  Card,
  Chip,
  PrimaryButton,
  ScreenContainer,
  SectionHeader,
  SettingSwitchRow,
} from '@/components/ui';
import { ambientAudio } from '@/services/ambientAudio';
import { hapticImpact, hapticSuccess, hapticWarning } from '@/services/haptics';
import {
  cancelFocusNotification,
  scheduleFocusCompleteNotification,
} from '@/services/notifications';
import { formatTimerClock } from '@/services/rulesEngine';
import { FOCUS_TAGS, useKairoStore } from '@/store/useKairoStore';
import { useKairoTheme } from '@/theme/ThemeProvider';
import type { FocusMode } from '@/types/kairo';

export default function FocusTimerScreen() {
  const theme = useKairoTheme();
  const mode = useKairoStore((s) => s.activeFocusMode);
  const activeTimer = useKairoStore((s) => s.activeTimer);
  const pomodoroWorkMinutes = useKairoStore((s) => s.pomodoroWorkMinutes);
  const pomodoroBreakMinutes = useKairoStore((s) => s.pomodoroBreakMinutes);
  const countdownMinutes = useKairoStore((s) => s.countdownMinutes);
  const focusTag = useKairoStore((s) => s.focusTag);
  const strictMode = useKairoStore((s) => s.strictMode);
  const sounds = useKairoStore((s) => s.sounds);
  const sessions = useKairoStore((s) => s.sessions);

  const setFocusConfig = useKairoStore((s) => s.setFocusConfig);
  const startTimerSession = useKairoStore((s) => s.startTimerSession);
  const pauseTimerSession = useKairoStore((s) => s.pauseTimerSession);
  const resumeTimerSession = useKairoStore((s) => s.resumeTimerSession);
  const advanceToPomodoroBreak = useKairoStore((s) => s.advanceToPomodoroBreak);
  const clearActiveTimer = useKairoStore((s) => s.clearActiveTimer);
  const recordFocusSession = useKairoStore((s) => s.recordFocusSession);
  const clearStrictLock = useKairoStore((s) => s.clearStrictLock);
  const updateStrictMode = useKairoStore((s) => s.updateStrictMode);

  const [soundModalOpen, setSoundModalOpen] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isRunning = activeTimer?.isRunning ?? false;
  const isPaused = activeTimer?.isPaused ?? false;
  const isBreakPhase = activeTimer?.isBreakPhase ?? false;
  const standaloneStrictLocked = Boolean(
    strictMode.activeUntilTimestamp && strictMode.activeUntilTimestamp > nowMs
  );
  const effectiveStrict =
    standaloneStrictLocked ||
    (activeTimer && activeTimer.isRunning ? activeTimer.strictMode : strictMode.enabled);

  // Refresh standalone strict lock clock even when timer is idle
  useEffect(() => {
    if (!strictMode.activeUntilTimestamp) return;
    const id = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(id);
  }, [strictMode.activeUntilTimestamp]);

  const idleTargetSeconds = useMemo(() => {
    if (mode === 'pomodoro') return pomodoroWorkMinutes * 60;
    if (mode === 'countdown') return countdownMinutes * 60;
    return 0;
  }, [mode, pomodoroWorkMinutes, countdownMinutes]);

  const remainingSeconds = useMemo(() => {
    if (!activeTimer) return idleTargetSeconds;
    if (activeTimer.mode === 'stopwatch') return 0;
    if (activeTimer.isPaused) {
      return activeTimer.pausedRemainingSeconds ?? activeTimer.targetSeconds;
    }
    if (activeTimer.endTimestampMs) {
      return Math.max(0, Math.ceil((activeTimer.endTimestampMs - nowMs) / 1000));
    }
    return activeTimer.targetSeconds;
  }, [activeTimer, idleTargetSeconds, nowMs]);

  const elapsedSeconds = useMemo(() => {
    if (!activeTimer || activeTimer.mode !== 'stopwatch') return 0;
    if (activeTimer.isPaused) return activeTimer.stopwatchAccumulatedSeconds;
    return (
      activeTimer.stopwatchAccumulatedSeconds +
      Math.max(0, Math.floor((nowMs - activeTimer.startedAtMs) / 1000))
    );
  }, [activeTimer, nowMs]);

  const completePhase = useCallback(() => {
    if (!activeTimer) return;
    hapticSuccess();
    cancelFocusNotification().catch(() => {});
    const now = Date.now();

    if (!activeTimer.isBreakPhase) {
      recordFocusSession({
        mode: activeTimer.mode,
        tag: activeTimer.tag,
        startedAt: activeTimer.startedAtMs,
        endedAt: now,
        durationSeconds: activeTimer.targetSeconds,
        completed: true,
        strictMode: activeTimer.strictMode,
      });
      clearStrictLock();
      if (activeTimer.mode === 'pomodoro') {
        const breakSecs = pomodoroBreakMinutes * 60;
        advanceToPomodoroBreak(breakSecs);
        scheduleFocusCompleteNotification({
          endTimestampMs: now + breakSecs * 1000,
          tag: activeTimer.tag,
          isBreak: true,
        }).catch(() => {});
        return;
      }
    }

    clearActiveTimer();
  }, [
    activeTimer,
    pomodoroBreakMinutes,
    recordFocusSession,
    clearStrictLock,
    advanceToPomodoroBreak,
    clearActiveTimer,
  ]);

  // Keep screen awake while running
  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (isRunning) {
      activateKeepAwakeAsync('kairo-focus').catch(() => {});
    } else {
      deactivateKeepAwake('kairo-focus').catch(() => {});
    }
    return () => {
      deactivateKeepAwake('kairo-focus').catch(() => {});
    };
  }, [isRunning]);

  // Sync ambient sound engine
  useEffect(() => {
    ambientAudio.syncTracks(sounds, audioEnabled).catch(() => {});
  }, [sounds, audioEnabled]);

  useEffect(() => {
    return () => {
      ambientAudio.stopAll();
    };
  }, []);

  // Persisted wall-clock ticker (survives screen lock, app close, and full phone reboot!)
  useEffect(() => {
    if (!isRunning || !activeTimer) return;

    const tick = () => {
      const currentNow = Date.now();
      setNowMs(currentNow);
      if (
        activeTimer.mode !== 'stopwatch' &&
        activeTimer.endTimestampMs !== null &&
        currentNow >= activeTimer.endTimestampMs
      ) {
        completePhase();
      }
    };

    const interval = setInterval(tick, 500);
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });

    return () => {
      clearInterval(interval);
      appSub.remove();
    };
  }, [isRunning, activeTimer, completePhase]);

  const handleStartOrResume = () => {
    hapticImpact('medium');
    const now = Date.now();
    setNowMs(now);

    if (isPaused && activeTimer) {
      resumeTimerSession();
      if (activeTimer.mode !== 'stopwatch') {
        const rem = activeTimer.pausedRemainingSeconds ?? activeTimer.targetSeconds;
        scheduleFocusCompleteNotification({
          endTimestampMs: now + rem * 1000,
          tag: activeTimer.tag,
          isBreak: activeTimer.isBreakPhase,
        }).catch(() => {});
      }
      return;
    }

    startTimerSession({
      mode,
      targetSeconds: idleTargetSeconds,
      tag: focusTag,
      strictMode: strictMode.enabled,
    });

    if (mode !== 'stopwatch') {
      scheduleFocusCompleteNotification({
        endTimestampMs: now + idleTargetSeconds * 1000,
        tag: focusTag,
        isBreak: false,
      }).catch(() => {});
    }
  };

  const handlePause = () => {
    if (effectiveStrict && isRunning && !isBreakPhase) {
      hapticWarning();
      if (Platform.OS !== 'web') {
        Alert.alert(
          'Strict Mode Active',
          'No-loophole strict lock is active. Finish your session to unlock apps and end the timer.'
        );
      }
      return;
    }
    hapticImpact('light');
    cancelFocusNotification().catch(() => {});
    pauseTimerSession();
  };

  const handleFinishStopwatch = () => {
    if (elapsedSeconds < 5) {
      clearActiveTimer();
      return;
    }
    hapticSuccess();
    const now = Date.now();
    recordFocusSession({
      mode: 'stopwatch',
      tag: activeTimer?.tag ?? focusTag,
      startedAt: activeTimer?.startedAtMs ?? now - elapsedSeconds * 1000,
      endedAt: now,
      durationSeconds: elapsedSeconds,
      completed: true,
      strictMode: effectiveStrict,
    });
    clearStrictLock();
    clearActiveTimer();
  };

  const handleReset = () => {
    if (effectiveStrict && isRunning && !isBreakPhase) {
      hapticWarning();
      return;
    }
    cancelFocusNotification().catch(() => {});
    clearStrictLock();
    clearActiveTimer();
  };

  const adjustDuration = (delta: number) => {
    if (isRunning || isPaused) return;
    if (mode === 'pomodoro') {
      setFocusConfig({
        pomodoroWorkMinutes: Math.max(5, Math.min(120, pomodoroWorkMinutes + delta)),
      });
    } else if (mode === 'countdown') {
      setFocusConfig({
        countdownMinutes: Math.max(5, Math.min(180, countdownMinutes + delta)),
      });
    }
  };

  const adjustBreakDuration = (delta: number) => {
    if (isRunning || isPaused) return;
    setFocusConfig({
      pomodoroBreakMinutes: Math.max(1, Math.min(30, pomodoroBreakMinutes + delta)),
    });
  };

  const switchMode = (nextMode: FocusMode) => {
    if (isRunning || isPaused) return;
    setFocusConfig({ activeFocusMode: nextMode });
  };

  const totalForRing = activeTimer
    ? activeTimer.targetSeconds
    : isBreakPhase
      ? pomodoroBreakMinutes * 60
      : idleTargetSeconds;

  const ringProgress =
    mode === 'stopwatch'
      ? (elapsedSeconds % 3600) / 3600 || 0.04
      : totalForRing > 0
        ? 1 - remainingSeconds / totalForRing
        : 0;

  const activeTracksCount = sounds.filter((s) => s.enabled).length;

  return (
    <ScreenContainer>
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.title, { color: theme.colors.text }]}>Focus Studio</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Survives phone restarts • Offline ambient audio
          </Text>
        </View>
        <Pressable
          onPress={() => setSoundModalOpen(true)}
          style={[
            styles.soundPill,
            {
              backgroundColor: audioEnabled
                ? theme.colors.accentSoft
                : theme.colors.surface,
              borderColor: audioEnabled ? theme.colors.accent : theme.colors.border,
            },
          ]}>
          {audioEnabled ? (
            <Volume2 size={16} color={theme.colors.accent} />
          ) : (
            <VolumeX size={16} color={theme.colors.textSecondary} />
          )}
          <Text
            style={[
              styles.soundPillText,
              { color: audioEnabled ? theme.colors.accent : theme.colors.textSecondary },
            ]}>
            {audioEnabled ? `${activeTracksCount} Playing` : 'Sounds'}
          </Text>
        </Pressable>
      </View>

      {/* Mode Switcher */}
      <View style={styles.modeRow}>
        {(
          [
            { id: 'pomodoro', label: 'Pomodoro' },
            { id: 'countdown', label: 'Timer' },
            { id: 'stopwatch', label: 'Stopwatch' },
          ] as const
        ).map((item) => (
          <Pressable
            key={item.id}
            disabled={isRunning || isPaused}
            onPress={() => switchMode(item.id)}
            style={[
              styles.modeTab,
              {
                backgroundColor:
                  mode === item.id ? theme.colors.accent : theme.colors.surface,
                borderColor:
                  mode === item.id ? theme.colors.accent : theme.colors.border,
                opacity: (isRunning || isPaused) && mode !== item.id ? 0.45 : 1,
              },
            ]}>
            <Text
              style={[
                styles.modeTabText,
                {
                  color:
                    mode === item.id ? theme.colors.accentText : theme.colors.textSecondary,
                },
              ]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Main Timer Card */}
      <Card style={styles.timerCard}>
        <View style={styles.phaseRow}>
          <Chip
            label={isBreakPhase ? 'Mindful Break' : activeTimer?.tag ?? focusTag}
            selected
            tone={isBreakPhase ? 'success' : 'accent'}
          />
          {effectiveStrict && isRunning ? (
            <Chip label="Strict Locked" selected tone="danger" />
          ) : null}
        </View>

        <ProgressRing
          size={246}
          strokeWidth={14}
          progress={ringProgress}
          color={
            isBreakPhase
              ? theme.colors.success
              : effectiveStrict && isRunning
                ? theme.colors.danger
                : theme.colors.accent
          }
          trackColor={theme.colors.surfaceElevated}>
          <Text style={[styles.clockText, { color: theme.colors.text }]}>
            {formatTimerClock(mode === 'stopwatch' ? elapsedSeconds : remainingSeconds)}
          </Text>
          <Text style={[styles.clockCaption, { color: theme.colors.textSecondary }]}>
            {isRunning
              ? isBreakPhase
                ? 'Step away & stretch'
                : 'Persisted across restarts • Apps shielded'
              : isPaused
                ? 'Session paused'
                : mode === 'stopwatch'
                  ? 'Open-ended flow session'
                  : `${Math.round(totalForRing / 60)} min focus block`}
          </Text>
        </ProgressRing>

        {/* Duration Adjusters (when completely idle & non-stopwatch) */}
        {!isRunning && !isPaused && mode !== 'stopwatch' ? (
          <View style={styles.adjustGroup}>
            <View style={styles.adjustRow}>
              <Pressable
                onPress={() => adjustDuration(-5)}
                style={[styles.adjustBtn, { backgroundColor: theme.colors.surfaceElevated }]}>
                <Minus size={18} color={theme.colors.text} />
              </Pressable>
              <Text style={[styles.adjustText, { color: theme.colors.textSecondary }]}>
                {mode === 'pomodoro'
                  ? `Work: ${pomodoroWorkMinutes}m`
                  : `${countdownMinutes} minutes`}
              </Text>
              <Pressable
                onPress={() => adjustDuration(5)}
                style={[styles.adjustBtn, { backgroundColor: theme.colors.surfaceElevated }]}>
                <Plus size={18} color={theme.colors.text} />
              </Pressable>
            </View>

            {mode === 'pomodoro' ? (
              <View style={styles.adjustRow}>
                <Pressable
                  onPress={() => adjustBreakDuration(-1)}
                  style={[styles.adjustBtn, { backgroundColor: theme.colors.surfaceElevated }]}>
                  <Minus size={16} color={theme.colors.text} />
                </Pressable>
                <Text style={[styles.adjustSubText, { color: theme.colors.textMuted }]}>
                  Break: {pomodoroBreakMinutes}m
                </Text>
                <Pressable
                  onPress={() => adjustBreakDuration(1)}
                  style={[styles.adjustBtn, { backgroundColor: theme.colors.surfaceElevated }]}>
                  <Plus size={16} color={theme.colors.text} />
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Controls */}
        <View style={styles.controlsRow}>
          {!isRunning ? (
            <PrimaryButton
              label={isPaused ? 'Resume Session' : 'Begin Session'}
              icon={<Play size={18} color={theme.colors.accentText} />}
              onPress={handleStartOrResume}
              style={{ flex: 1 }}
            />
          ) : mode === 'stopwatch' ? (
            <PrimaryButton
              label="Complete & Save"
              icon={<CheckCircle2 size={18} color={theme.colors.accentText} />}
              onPress={handleFinishStopwatch}
              style={{ flex: 1 }}
            />
          ) : (
            <PrimaryButton
              label={effectiveStrict && !isBreakPhase ? 'Locked (Strict Mode)' : 'Pause'}
              variant={effectiveStrict && !isBreakPhase ? 'danger' : 'secondary'}
              icon={
                effectiveStrict && !isBreakPhase ? (
                  <Lock size={16} color={theme.colors.danger} />
                ) : (
                  <Pause size={16} color={theme.colors.text} />
                )
              }
              onPress={handlePause}
              style={{ flex: 1 }}
            />
          )}

          <Pressable
            disabled={effectiveStrict && isRunning && !isBreakPhase}
            onPress={handleReset}
            style={[
              styles.resetBtn,
              {
                backgroundColor: theme.colors.surfaceElevated,
                borderColor: theme.colors.border,
                opacity: effectiveStrict && isRunning && !isBreakPhase ? 0.35 : 1,
              },
            ]}>
            <RotateCcw size={18} color={theme.colors.text} />
          </Pressable>
        </View>
      </Card>

      {/* Session Tag & Strict Mode */}
      <Card style={styles.configCard}>
        <SectionHeader title="Session Tag" />
        <View style={styles.tagsWrap}>
          {FOCUS_TAGS.map((tag) => (
            <Chip
              key={tag}
              label={tag}
              selected={focusTag === tag}
              onPress={() => !isRunning && !isPaused && setFocusConfig({ focusTag: tag })}
            />
          ))}
        </View>

        <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />

        <SettingSwitchRow
          title="Strict Mode (No-Loophole)"
          subtitle={
            standaloneStrictLocked && strictMode.activeUntilTimestamp
              ? `Standalone Strict Lock active until ${new Date(strictMode.activeUntilTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} — cannot be disabled early`
              : isRunning
                ? 'Locked while session is running'
                : 'Blocks ending the timer early, tampering with Settings, and uninstalling until complete'
          }
          value={effectiveStrict}
          disabled={isRunning || standaloneStrictLocked}
          onValueChange={(next) => {
            updateStrictMode({ enabled: next });
          }}
        />
      </Card>

      {/* Recent Sessions */}
      <Card style={styles.configCard}>
        <SectionHeader
          title="Recent Sessions"
          subtitle={`${sessions.length} logged locally`}
        />
        {sessions.length === 0 ? (
          <Text style={[styles.emptyText, { color: theme.colors.textMuted }]}>
            Complete your first focus block to start building your streak.
          </Text>
        ) : (
          sessions.slice(0, 5).map((sess) => (
            <View
              key={sess.id}
              style={[styles.sessionRow, { borderColor: theme.colors.border }]}>
              <View>
                <Text style={[styles.sessionTag, { color: theme.colors.text }]}>
                  {sess.tag}{' '}
                  <Text style={{ color: theme.colors.textMuted, fontWeight: '500' }}>
                    ({sess.mode})
                  </Text>
                </Text>
                <Text style={[styles.sessionMeta, { color: theme.colors.textSecondary }]}>
                  {Math.max(1, Math.round(sess.durationSeconds / 60))} min
                  {sess.strictMode ? ' • Strict' : ''}
                </Text>
              </View>
              <Chip label={sess.completed ? 'Completed' : 'Partial'} selected tone="success" />
            </View>
          ))
        )}
      </Card>

      <SoundMixerModal
        visible={soundModalOpen}
        isAudioPlaying={audioEnabled}
        onTogglePlayback={() => setAudioEnabled((prev) => !prev)}
        onClose={() => setSoundModalOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  soundPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  soundPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  timerCard: {
    alignItems: 'center',
    gap: 18,
    paddingVertical: 22,
  },
  phaseRow: {
    flexDirection: 'row',
    gap: 8,
  },
  clockText: {
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -1.5,
  },
  clockCaption: {
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
  },
  adjustGroup: {
    gap: 10,
    alignItems: 'center',
  },
  adjustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  adjustBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adjustText: {
    fontSize: 14,
    fontWeight: '700',
    minWidth: 110,
    textAlign: 'center',
  },
  adjustSubText: {
    fontSize: 13,
    fontWeight: '600',
    minWidth: 110,
    textAlign: 'center',
  },
  controlsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  resetBtn: {
    width: 50,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  configCard: {
    gap: 12,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  divider: {
    height: 1,
    marginVertical: 4,
  },
  emptyText: {
    fontSize: 13,
    paddingVertical: 4,
  },
  sessionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  sessionTag: {
    fontSize: 14,
    fontWeight: '700',
  },
  sessionMeta: {
    fontSize: 12,
    marginTop: 2,
  },
});
