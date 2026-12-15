import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioSource } from 'expo-audio';
import { Platform } from 'react-native';
import type { SoundTrackId, SoundTrackState } from '@/types/kairo';

const SOUND_SOURCES: Record<SoundTrackId, AudioSource> = {
  diwaliRoast: require('../../assets/sounds/diwali_roast.mp3'),
  rain: require('../../assets/sounds/rain.wav'),
  brownNoise: require('../../assets/sounds/brown_noise.wav'),
  whiteNoise: require('../../assets/sounds/white_noise.wav'),
  forest: require('../../assets/sounds/forest_wind.wav'),
  binauralAlpha: require('../../assets/sounds/binaural_alpha.wav'),
};

/**
 * Bundled Cross-Platform Audio Engine powered by Expo SDK 58 `expo-audio`.
 * Uses real bundled MP3/WAV assets from `assets/sounds/` — plays reliably offline
 * on Android, iOS, and Web with looping and background playback support.
 */
class AmbientAudioEngine {
  private players = new Map<SoundTrackId, AudioPlayer>();
  private previewPlayer: AudioPlayer | null = null;
  private previewId: SoundTrackId | null = null;
  private audioModeReady = false;
  private isPlaying = false;

  private async ensureAudioMode(): Promise<void> {
    if (this.audioModeReady || Platform.OS === 'web') return;
    this.audioModeReady = true;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'mixWithOthers',
      });
    } catch {
      // Continue with default OS audio mode if unsupported
    }
  }

  private getOrCreatePlayer(id: SoundTrackId): AudioPlayer | null {
    const existing = this.players.get(id);
    if (existing) return existing;
    try {
      const player = createAudioPlayer(SOUND_SOURCES[id]);
      player.loop = true;
      this.players.set(id, player);
      return player;
    } catch {
      return null;
    }
  }

  async syncTracks(tracks: SoundTrackState[], shouldPlay: boolean): Promise<void> {
    this.isPlaying = shouldPlay;
    if (shouldPlay) {
      await this.ensureAudioMode();
    }

    for (const track of tracks) {
      const active = shouldPlay && track.enabled && track.volume > 0.01;
      if (active) {
        const player = this.getOrCreatePlayer(track.id);
        if (!player) continue;
        try {
          player.loop = true;
          player.volume = track.volume;
          if (!player.playing) {
            player.play();
          }
        } catch {
          // Ignore individual track playback issues
        }
      } else {
        const existing = this.players.get(track.id);
        if (existing) {
          try {
            existing.pause();
          } catch {
            // Already paused
          }
        }
      }
    }
  }

  async togglePreview(id: SoundTrackId, loop: boolean = true): Promise<SoundTrackId | null> {
    if (this.previewId === id && this.previewPlayer) {
      this.stopPreview();
      return null;
    }
    this.stopPreview();
    await this.ensureAudioMode();
    try {
      const player = createAudioPlayer(SOUND_SOURCES[id]);
      player.loop = loop;
      player.volume = 1.0;
      player.play();
      this.previewPlayer = player;
      this.previewId = id;
      return id;
    } catch {
      this.previewPlayer = null;
      this.previewId = null;
      return null;
    }
  }

  stopPreview(): void {
    if (this.previewPlayer) {
      try {
        this.previewPlayer.pause();
        this.previewPlayer.remove();
      } catch {
        // Ignore cleanup errors
      }
    }
    this.previewPlayer = null;
    this.previewId = null;
  }

  getActivePreviewId(): SoundTrackId | null {
    return this.previewId;
  }

  stopAll(): void {
    this.isPlaying = false;
    this.stopPreview();
    for (const player of this.players.values()) {
      try {
        player.pause();
        player.remove();
      } catch {
        // Ignore
      }
    }
    this.players.clear();
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }
}

export const ambientAudio = new AmbientAudioEngine();
