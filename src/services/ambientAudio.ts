import {
  createAudioPlayer,
  setAudioModeAsync,
  setIsAudioActiveAsync,
  type AudioPlayer,
  type AudioSource,
} from 'expo-audio';
import { Platform } from 'react-native';
import { KairoBlocker } from '@kairo/blocker';
import type { SoundTrackId, SoundTrackState } from '@/types/kairo';

const SOUND_SOURCES: Record<SoundTrackId, AudioSource> = {
  roast: require('../../assets/sounds/roast.wav'),
  diwaliRoast: require('../../assets/sounds/diwali_roast.mp3'),
  rain: require('../../assets/sounds/rain.wav'),
  brownNoise: require('../../assets/sounds/brown_noise.wav'),
  whiteNoise: require('../../assets/sounds/white_noise.wav'),
  forest: require('../../assets/sounds/forest_wind.wav'),
  binauralAlpha: require('../../assets/sounds/binaural_alpha.wav'),
};

/**
 * Bundled Cross-Platform Audio Engine:
 * - On Android: uses native `KairoBlocker.playSoundPreview()` (exact same `res/raw` + `MediaPlayer`
 *   used by `KairoOverlayService`) for previews, with `expo-audio` seamlessly powering multi-track
 *   mixing and iOS/Web playback.
 */
class AmbientAudioEngine {
  private players = new Map<SoundTrackId, AudioPlayer>();
  private previewPlayer: AudioPlayer | null = null;
  private previewId: SoundTrackId | 'custom' | null = null;
  private usingNativePreview = false;
  private audioModeReady = false;
  private isPlaying = false;

  private async ensureAudioMode(): Promise<void> {
    if (this.audioModeReady || Platform.OS === 'web') return;
    this.audioModeReady = true;
    try {
      await setIsAudioActiveAsync(true);
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'mixWithOthers',
      });
    } catch {
      // Continue with OS default audio session
    }
  }

  private getOrCreatePlayer(id: SoundTrackId): AudioPlayer | null {
    const existing = this.players.get(id);
    if (existing) return existing;
    try {
      const player = createAudioPlayer(SOUND_SOURCES[id], {
        keepAudioSessionActive: true,
      });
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
            player.seekTo(0).catch(() => {});
            player.play();
          }
        } catch {
          // Ignore individual track errors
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
    if (this.previewId === id) {
      this.stopPreview();
      return null;
    }
    this.stopPreview();

    // Prefer native Android MediaPlayer preview (tests exact res/raw audio used on the Block Screen)
    if (Platform.OS === 'android') {
      const ok = await KairoBlocker.playSoundPreview(id, loop);
      if (ok) {
        this.usingNativePreview = true;
        this.previewId = id;
        return id;
      }
    }

    await this.ensureAudioMode();
    try {
      const player = createAudioPlayer(SOUND_SOURCES[id], {
        keepAudioSessionActive: true,
      });
      player.loop = loop;
      player.volume = 1.0;
      player.play();
      this.usingNativePreview = false;
      this.previewPlayer = player;
      this.previewId = id;
      return id;
    } catch {
      this.previewPlayer = null;
      this.previewId = null;
      return null;
    }
  }

  async toggleCustomPreview(uri: string, loop: boolean = true): Promise<'custom' | null> {
    if (this.previewId === 'custom') {
      this.stopPreview();
      return null;
    }
    this.stopPreview();
    if (!uri) return null;

    if (Platform.OS === 'android') {
      const ok = await KairoBlocker.playCustomSoundPreview(uri, loop);
      if (ok) {
        this.usingNativePreview = true;
        this.previewId = 'custom';
        return 'custom';
      }
    }

    await this.ensureAudioMode();
    try {
      const player = createAudioPlayer({ uri }, { keepAudioSessionActive: true });
      player.loop = loop;
      player.volume = 1.0;
      player.play();
      this.usingNativePreview = false;
      this.previewPlayer = player;
      this.previewId = 'custom';
      return 'custom';
    } catch {
      this.previewPlayer = null;
      this.previewId = null;
      return null;
    }
  }

  stopPreview(): void {
    if (this.usingNativePreview) {
      KairoBlocker.stopSoundPreview().catch(() => {});
      this.usingNativePreview = false;
    }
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

  getActivePreviewId(): SoundTrackId | 'custom' | null {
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
