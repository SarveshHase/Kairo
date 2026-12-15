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
  Hairline,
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
import { RADIUS, SPACE } from '@/theme/themes';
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

  useEffect(() => {
    ambientAudio.syncTracks(sounds, audioEnabled).catch(() => {});
  }, [sounds, audioEnabled]);

  useEffect(() => {
    return () => {
      ambientAudio.stopAll();
    };
  }, []);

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
          'Strict mode active',
          'Finish this focus block to unlock apps and end the timer.'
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
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.title, { color: theme.colors.text }]}>Focus</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Timers continue across screen lock and restart
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => setSoundModalOpen(true)}
          style={[
            styles.soundBtn,
            {
              backgroundColor: audioEnabled ? theme.colors.accentSoft : theme.colors.surface,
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
              styles.soundBtnText,
              { color: audioEnabled ? theme.colors.accent : theme.colors.text },
            ]}>
            {audioEnabled ? `${activeTracksCount} on` : 'Sounds'}
          </Text>
        </Pressable>
      </View>

      {/* Clean Segmented Control */}
      <View
        style={[
          styles.segmented,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        ]}>
        {(
          [
            { id: 'pomodoro', label: 'Pomodoro' },
            { id: 'countdown', label: 'Timer' },
            { id: 'stopwatch', label: 'Stopwatch' },
          ] as const
        ).map((item) => {
          const active = mode === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              disabled={isRunning || isPaused}
              onPress={() => switchMode(item.id)}
              style={[
                styles.segmentItem,
                {
                  backgroundColor: active ? theme.colors.surfaceElevated : 'transparent',
                  borderColor: active ? theme.colors.border : 'transparent',
                  opacity: (isRunning || isPaused) && !active ? 0.42 : 1,
                },
              ]}>
              <Text
                style={[
                  styles.segmentText,
                  { color: active ? theme.colors.text : theme.colors.textSecondary },
                ]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Focal Timer Card */}
      <Card style={styles.timerCard}>
        <View style={styles.phaseRow}>
          <Text style={[styles.phaseLabel, { color: theme.colors.textSecondary }]}>
            {isBreakPhase ? 'Mindful break' : activeTimer?.tag ?? focusTag}
          </Text>
          {effectiveStrict && isRunning ? (
            <Text style={[styles.strictTag, { color: theme.colors.danger }]}>· Strict lock</Text>
          ) : null}
        </View>

        <ProgressRing
          size={252}
          strokeWidth={10}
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
                ? 'Step away and rest your eyes'
                : 'Distracting apps shielded'
              : isPaused
                ? 'Paused'
                : mode === 'stopwatch'
                  ? 'Open-ended session'
                  : `${Math.round(totalForRing / 60)} min block`}
          </Text>
        </ProgressRing>

        {!isRunning && !isPaused && mode !== 'stopwatch' ? (
          <View style={styles.adjustGroup}>
            <View style={styles.adjustRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Decrease duration"
                onPress={() => adjustDuration(-5)}
                style={[
                  styles.adjustBtn,
                  { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                ]}>
                <Minus size={18} color={theme.colors.text} />
              </Pressable>
              <Text style={[styles.adjustText, { color: theme.colors.text }]}>
                {mode === 'pomodoro' ? `Work ${pomodoroWorkMinutes} min` : `${countdownMinutes} min`}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Increase duration"
                onPress={() => adjustDuration(5)}
                style={[
                  styles.adjustBtn,
                  { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                ]}>
                <Plus size={18} color={theme.colors.text} />
              </Pressable>
            </View>

            {mode === 'pomodoro' ? (
              <View style={styles.adjustRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Decrease break"
                  onPress={() => adjustBreakDuration(-1)}
                  style={[
                    styles.adjustBtn,
                    { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                  ]}>
                  <Minus size={16} color={theme.colors.text} />
                </Pressable>
                <Text style={[styles.adjustSubText, { color: theme.colors.textSecondary }]}>
                  Break {pomodoroBreakMinutes} min
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Increase break"
                  onPress={() => adjustBreakDuration(1)}
                  style={[
                    styles.adjustBtn,
                    { backgroundColor: theme.colors.surfaceElevated, borderColor: theme.colors.border },
                  ]}>
                  <Plus size={16} color={theme.colors.text} />
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.controlsRow}>
          {!isRunning ? (
            <PrimaryButton
              label={isPaused ? 'Resume session' : 'Start session'}
              icon={<Play size={18} color={theme.colors.accentText} />}
              onPress={handleStartOrResume}
              style={{ flex: 1 }}
            />
          ) : mode === 'stopwatch' ? (
            <PrimaryButton
              label="Save session"
              icon={<CheckCircle2 size={18} color={theme.colors.accentText} />}
              onPress={handleFinishStopwatch}
              style={{ flex: 1 }}
            />
          ) : (
            <PrimaryButton
              label={effectiveStrict && !isBreakPhase ? 'Locked in strict mode' : 'Pause session'}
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
            accessibilityRole="button"
            accessibilityLabel="Reset timer"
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
      <Card style={styles.sectionCard}>
        <SectionHeader title="Session tag" />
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

        <Hairline />

        <SettingSwitchRow
          title="Strict mode"
          subtitle={
            standaloneStrictLocked && strictMode.activeUntilTimestamp
              ? `Standalone lock active until ${new Date(strictMode.activeUntilTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
              : isRunning
                ? 'Locked while session is running'
                : 'Prevents ending the timer early, tampering with settings, or uninstalling'
          }
          value={effectiveStrict}
          disabled={isRunning || standaloneStrictLocked}
          onValueChange={(next) => {
            updateStrictMode({ enabled: next });
          }}
        />
      </Card>

      {/* Recent Sessions */}
      <Card style={styles.listCard}>
        <View style={styles.cardHeadPad}>
          <SectionHeader
            title="Recent sessions"
            subtitle={
              sessions.length > 0
                ? `${sessions.length} saved on this device`
                : 'Complete a focus block to start logging history'
            }
          />
        </View>
        {sessions.slice(0, 5).map((sess) => (
          <View
            key={sess.id}
            style={[styles.sessionRow, { borderTopColor: theme.colors.border }]}>
            <View>
              <Text style={[styles.sessionTag, { color: theme.colors.text }]}>{sess.tag}</Text>
              <Text style={[styles.sessionMeta, { color: theme.colors.textSecondary }]}>
                {Math.max(1, Math.round(sess.durationSeconds / 60))} min · {sess.mode}
                {sess.strictMode ? ' · strict' : ''}
              </Text>
            </View>
            <Text style={[styles.sessionStatus, { color: theme.colors.success }]}>
              {sess.completed ? 'Completed' : 'Partial'}
            </Text>
          </View>
        ))}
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
    gap: SPACE.md,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  soundBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  soundBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
  },
  timerCard: {
    alignItems: 'center',
    gap: SPACE.lg,
    paddingVertical: SPACE.xl,
  },
  phaseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  phaseLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  strictTag: {
    fontSize: 14,
    fontWeight: '700',
  },
  clockText: {
    fontSize: 54,
    fontWeight: '700',
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
  },
  clockCaption: {
    fontSize: 13,
    marginTop: 6,
    textAlign: 'center',
  },
  adjustGroup: {
    gap: SPACE.sm,
    alignItems: 'center',
  },
  adjustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.lg,
  },
  adjustBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adjustText: {
    fontSize: 15,
    fontWeight: '600',
    minWidth: 112,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  adjustSubText: {
    fontSize: 14,
    fontWeight: '500',
    minWidth: 112,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: SPACE.sm,
  },
  resetBtn: {
    width: 48,
    minHeight: 46,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCard: {
    gap: SPACE.md,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  listCard: {
    padding: 0,
    overflow: 'hidden',
  },
  cardHeadPad: {
    padding: SPACE.lg,
  },
  sessionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    borderTopWidth: 1,
  },
  sessionTag: {
    fontSize: 15,
    fontWeight: '600',
  },
  sessionMeta: {
    fontSize: 13,
    marginTop: 2,
  },
  sessionStatus: {
    fontSize: 13,
    fontWeight: '600',
  },
});
