import { Platform } from 'react-native';
import type { SoundTrackId, SoundTrackState } from '@/types/kairo';

/**
 * Offline Focus Soundscape Engine.
 * - Web: Real-time Web Audio API synthesis (Rain, Brown Noise, White Noise, Forest Wind, Binaural Alpha 200Hz/210Hz).
 * - iOS & Android: Synthesizes seamless local PCM WAV loops cached in Paths.cache and plays them
 *   via `expo-audio` with background playback enabled — zero external network calls needed.
 */

interface WebTrackNode {
  gain: GainNode;
  stop: () => void;
}

class AmbientAudioEngine {
  private webCtx: AudioContext | null = null;
  private webNodes = new Map<SoundTrackId, WebTrackNode>();
  private nativePlayers = new Map<
    SoundTrackId,
    { play: () => void; pause: () => void; remove: () => void; volume: number; loop: boolean }
  >();
  private nativeAudioConfigured = false;
  private isPlaying = false;

  private ensureWebContext(): AudioContext | null {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
    if (!this.webCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.webCtx = new AudioCtx();
    }
    if (this.webCtx.state === 'suspended') {
      this.webCtx.resume().catch(() => {});
    }
    return this.webCtx;
  }

  private createWebTrack(id: SoundTrackId, volume: number): WebTrackNode | null {
    const ctx = this.ensureWebContext();
    if (!ctx) return null;

    const gain = ctx.createGain();
    gain.gain.value = volume * 0.35;
    gain.connect(ctx.destination);

    if (id === 'binauralAlpha') {
      const oscLeft = ctx.createOscillator();
      const oscRight = ctx.createOscillator();
      const panLeft = ctx.createStereoPanner();
      const panRight = ctx.createStereoPanner();

      oscLeft.type = 'sine';
      oscRight.type = 'sine';
      oscLeft.frequency.value = 200;
      oscRight.frequency.value = 210;
      panLeft.pan.value = -0.8;
      panRight.pan.value = 0.8;

      oscLeft.connect(panLeft).connect(gain);
      oscRight.connect(panRight).connect(gain);
      oscLeft.start();
      oscRight.start();

      return {
        gain,
        stop: () => {
          try {
            oscLeft.stop();
            oscRight.stop();
            gain.disconnect();
          } catch {
            // Already stopped
          }
        },
      };
    }

    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (id === 'brownNoise') {
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 3.2;
      } else if (id === 'rain') {
        data[i] = (lastOut + 0.08 * white) / 1.08;
        lastOut = data[i];
        data[i] *= 1.8;
      } else if (id === 'forest') {
        const lfo = 0.65 + 0.35 * Math.sin((2 * Math.PI * i) / length);
        data[i] = ((lastOut + 0.04 * white) / 1.04) * 2.1 * lfo;
        lastOut = data[i] / (2.1 * lfo);
      } else {
        data[i] = white * 0.45;
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    if (id === 'rain') {
      filter.type = 'bandpass';
      filter.frequency.value = 950;
      filter.Q.value = 0.6;
    } else if (id === 'brownNoise') {
      filter.type = 'lowpass';
      filter.frequency.value = 340;
    } else if (id === 'forest') {
      filter.type = 'bandpass';
      filter.frequency.value = 460;
      filter.Q.value = 0.9;
    } else {
      filter.type = 'lowpass';
      filter.frequency.value = 3800;
    }

    source.connect(filter).connect(gain);
    source.start();

    return {
      gain,
      stop: () => {
        try {
          source.stop();
          gain.disconnect();
        } catch {
          // Already stopped
        }
      },
    };
  }

  private async ensureNativeWavUri(id: SoundTrackId): Promise<string | null> {
    if (Platform.OS === 'web') return null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { File, Paths } = require('expo-file-system');
      const file = new File(Paths.cache, `kairo_sound_${id}_v2.wav`);
      if (!file.exists) {
        const sampleRate = 16000;
        const durationSec = 3;
        const wavBuffer = synthesizeMonoWav(id, sampleRate, sampleRate * durationSec);
        file.create({ overwrite: true });
        file.write(wavBuffer);
      }
      return file.uri;
    } catch {
      return null;
    }
  }

  async syncTracks(tracks: SoundTrackState[], shouldPlay: boolean): Promise<void> {
    this.isPlaying = shouldPlay;

    if (Platform.OS === 'web') {
      for (const track of tracks) {
        const existing = this.webNodes.get(track.id);
        const active = shouldPlay && track.enabled && track.volume > 0.01;
        if (active) {
          if (existing) {
            existing.gain.gain.value = track.volume * 0.35;
          } else {
            const node = this.createWebTrack(track.id, track.volume);
            if (node) this.webNodes.set(track.id, node);
          }
        } else if (existing) {
          existing.stop();
          this.webNodes.delete(track.id);
        }
      }
      return;
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const ExpoAudio = require('expo-audio');
      if (!ExpoAudio?.createAudioPlayer) return;

      if (!this.nativeAudioConfigured && ExpoAudio.setAudioModeAsync) {
        this.nativeAudioConfigured = true;
        await ExpoAudio.setAudioModeAsync({
          playsInSilentMode: true,
          shouldPlayInBackground: true,
          interruptionMode: 'mixWithOthers',
        }).catch(() => {});
      }

      for (const track of tracks) {
        const active = shouldPlay && track.enabled && track.volume > 0.01;
        const existing = this.nativePlayers.get(track.id);
        if (active) {
          if (existing) {
            existing.volume = track.volume;
            existing.play();
          } else {
            const uri = await this.ensureNativeWavUri(track.id);
            if (!uri) continue;
            const player = ExpoAudio.createAudioPlayer(uri);
            player.loop = true;
            player.volume = track.volume;
            player.play();
            this.nativePlayers.set(track.id, player);
          }
        } else if (existing) {
          existing.pause();
        }
      }
    } catch {
      // Audio module unavailable in headless / test env
    }
  }

  stopAll(): void {
    this.isPlaying = false;
    for (const node of this.webNodes.values()) {
      node.stop();
    }
    this.webNodes.clear();

    for (const player of this.nativePlayers.values()) {
      try {
        player.pause();
        player.remove();
      } catch {
        // Ignore
      }
    }
    this.nativePlayers.clear();
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }
}

function synthesizeMonoWav(id: SoundTrackId, sampleRate: number, numSamples: number): Uint8Array {
  const bytesPerSample = 2;
  const dataSize = numSamples * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let last = 0;
  for (let i = 0; i < numSamples; i++) {
    let sample = 0;
    const white = Math.random() * 2 - 1;
    if (id === 'binauralAlpha') {
      const t = i / sampleRate;
      sample = 0.25 * (Math.sin(2 * Math.PI * 200 * t) + Math.sin(2 * Math.PI * 210 * t));
    } else if (id === 'brownNoise') {
      last = (last + 0.025 * white) / 1.025;
      sample = Math.max(-0.9, Math.min(0.9, last * 3.0));
    } else if (id === 'rain') {
      last = (last + 0.09 * white) / 1.09;
      sample = Math.max(-0.9, Math.min(0.9, last * 1.6));
    } else if (id === 'forest') {
      const lfo = 0.65 + 0.35 * Math.sin((2 * Math.PI * i) / numSamples);
      last = (last + 0.05 * white) / 1.05;
      sample = Math.max(-0.9, Math.min(0.9, last * 2.0 * lfo));
    } else {
      sample = white * 0.22;
    }
    // Gentle 20ms crossfade envelope at loop edges to prevent audible clicks
    const fadeSamples = Math.floor(sampleRate * 0.02);
    let env = 1;
    if (i < fadeSamples) env = i / fadeSamples;
    else if (i > numSamples - fadeSamples) env = (numSamples - i) / fadeSamples;
    view.setInt16(44 + i * 2, Math.floor(sample * env * 32767), true);
  }

  return new Uint8Array(buffer);
}

function writeAscii(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export const ambientAudio = new AmbientAudioEngine();
