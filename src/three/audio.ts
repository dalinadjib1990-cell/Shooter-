import type { AudioSlot, WeaponId } from '../types';

interface SamplePlayOpts {
  volume?: number;
  playbackRate?: number;
  offset?: number;
  duration?: number;
  fadeOut?: number;
}

const DEFAULT_AUDIO_URLS: Record<string, string> = {
  rifle_fire: '/assets/aistudio/fire_59809e59.wav',
  rifle_gunshot: '/assets/aistudio/freesound_community-rifle-gunshot-99749_33b24111.mp3',
  bullpup_fire: '/assets/aistudio/fire_8110056a.wav',
  heavy_fire: '/assets/aistudio/fire_0bf07280.wav',
  shotgun_blast: '/assets/aistudio/freesound_community-080902_shotgun-39753_b98240d7.mp3',
  mg_fire: '/assets/aistudio/dennish18-machine-gun-129929_cc7742c9.mp3',
  hmg_burst: '/assets/aistudio/freesound_community-heavymachinegun-6998_fe6a6495.mp3',
  pistol_fire: '/assets/aistudio/sfxmint-impact-gunshot-25_4d31046a.wav',
  sniper_fire_a: '/assets/aistudio/freesound_community-sniper-rifle-firing-shot-with-echo-1-96422_ba4d20b3.mp3',
  sniper_fire_b: '/assets/aistudio/dennish18-sniper-rifle-129927_a08b8956.mp3',
  reload_rifle: '/assets/aistudio/freesound_community-m4-rifle-reload-103528_7a35191f.mp3',
  reload_shotgun: '/assets/aistudio/reload_f710eca3.wav',
  reload_pistol: '/assets/aistudio/reloadclip_d58b2b3f.wav',
  reload_fast: '/assets/aistudio/reload_4c708b42.wav',
  pistol_draw: '/assets/aistudio/freesound_community-pistol-draw-unholster-80799_3277631c.mp3',
  equip_draw: '/assets/aistudio/hide_0618bb5e.wav',
  gear_drag: '/assets/aistudio/magiaz-arrastando-428174_59d64387.mp3',
  shell_bounce: '/assets/aistudio/freesound_community-30-shell-bouncing-87453_30fd55f0.mp3',
  shell_hit_ground: '/assets/aistudio/freesound_community-shell-hitting-ground-36-39821_8ac694c1.mp3',
  hit_impact: '/assets/aistudio/sfxmint-impact-gunshot-09_1a5855cf.wav',
  punch_whoosh_hit: '/assets/aistudio/khoamthanh-punch-sound-effect-7ehhx2evi5k-500092_10c6cbeb.mp3',
  punch_heavy: '/assets/aistudio/universfield-punch-06-635893_fad4a29d.mp3',
  punch_sharp: '/assets/aistudio/soraatwod-punch-416719_d90bb392.mp3',
  barrel_explosion: '/assets/aistudio/mixkit-epic-impact-afar-explosion-2782_92bda242.wav',
};

const FIGHT_BGM_URL = '/assets/aistudio/dragon-studio-dance-with-demons-fight-music-316548_130c770d.mp3';
export type MeleeSfxKind = 'light' | 'heavy' | 'elbow' | 'kick' | 'finisher' | 'blade';

/**
 * Modular Shooter Audio Engine:
 * - Auto-preloads all real uploaded weapon, reload, pocket-draw/equip, shell-bounce,
 *   slide/drag, and melee punch audio clips from /assets/aistudio/.
 * - Explosion WAV is STRICTLY reserved for destructible fuel barrels (NEVER punches/kicks/targets).
 * - Trailer scream WAV is intentionally unused in gameplay.
 * - User-uploaded custom audio files override any built-in slot cleanly.
 * - Keeps procedural Web Audio fallbacks if decoding fails before user gesture.
 */
export class ShooterAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly customBuffers = new Map<string, AudioBuffer>();
  private readonly customNames = new Map<string, string>();
  private readonly rawAssets = new Map<string, ArrayBuffer>();
  private readonly decodedAssets = new Map<string, AudioBuffer>();
  private readonly decodingKeys = new Set<string>();
  private preloadStarted = false;
  private sniperAlt = false;
  private rifleAlt = false;
  private shellTimer: number | null = null;
  private lastShellDropMs = 0;
  private punchCursor = 0;
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmVolume = 0.16; // Low, subtle fight music by default (user requested "بصوت ليسا عالي جدا")
  private bgmWanted = false;
  private bgmFadeTimer: number | null = null;
  private _muted = false;

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(val: boolean) {
    this._muted = val;
    if (this.bgmAudio) {
      this.bgmAudio.muted = val;
      if (val) {
        this.bgmAudio.pause();
      } else if (this.bgmWanted) {
        this.bgmAudio.volume = this.bgmVolume;
        void this.bgmAudio.play().catch(() => {});
      }
    }
  }

  private slotKey(slot: AudioSlot, weaponId?: WeaponId): string {
    return weaponId ? `${weaponId}:${slot}` : `global:${slot}`;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuffer) {
      const len = this.ctx.sampleRate * 0.55;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx) {
      this.decodePendingAssets();
    }
    return this.ctx;
  }

  /**
   * Fetches all real uploaded audio files in parallel right at startup.
   * Buffers are decoded automatically as soon as an AudioContext is unlocked.
   */
  public preloadDefaultAssets(): void {
    if (this.preloadStarted || typeof window === 'undefined') return;
    this.preloadStarted = true;
    const entries = Object.entries(DEFAULT_AUDIO_URLS);
    void Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const ab = await res.arrayBuffer();
          this.rawAssets.set(key, ab);
          if (this.ctx) {
            void this.decodeSingleAsset(key);
          }
        } catch {
          // Silently fall back to Web Audio synthesis if a single asset fails to fetch
        }
      }),
    );
  }

  private decodePendingAssets(): void {
    this.rawAssets.forEach((_buf, key) => {
      if (!this.decodedAssets.has(key) && !this.decodingKeys.has(key)) {
        void this.decodeSingleAsset(key);
      }
    });
  }

  private async decodeSingleAsset(key: string): Promise<void> {
    if (!this.ctx || this.decodedAssets.has(key) || this.decodingKeys.has(key)) return;
    const raw = this.rawAssets.get(key);
    if (!raw) return;
    this.decodingKeys.add(key);
    try {
      const decoded = await this.ctx.decodeAudioData(raw.slice(0));
      this.decodedAssets.set(key, decoded);
    } catch {
      // Leave undecoded cleanly so fallback still plays
    } finally {
      this.decodingKeys.delete(key);
    }
  }

  private playBuffer(buf: AudioBuffer, opts: SamplePlayOpts = {}): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const rate = opts.playbackRate ?? 1.0;
    src.playbackRate.value = rate;

    const gain = ctx.createGain();
    const vol = opts.volume ?? 0.72;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(vol, now);

    const offset = Math.max(0, Math.min(opts.offset ?? 0, Math.max(0, buf.duration - 0.02)));
    const remaining = Math.max(0.02, buf.duration - offset);
    const playLen = opts.duration ? Math.min(remaining, opts.duration) : remaining;
    const wallLen = playLen / Math.max(0.25, rate);

    if (opts.fadeOut && opts.fadeOut > 0 && wallLen > opts.fadeOut + 0.03) {
      const fadeStart = now + wallLen - opts.fadeOut;
      gain.gain.setValueAtTime(vol, fadeStart);
      gain.gain.exponentialRampToValueAtTime(0.001, now + wallLen);
    }

    src.connect(gain);
    gain.connect(ctx.destination);
    if (opts.duration) {
      src.start(now, offset, playLen);
    } else {
      src.start(now, offset);
    }
    return true;
  }

  private playAsset(key: string, opts: SamplePlayOpts = {}): boolean {
    const buf = this.decodedAssets.get(key);
    if (!buf) {
      // Kick decode if AudioContext just became available
      if (this.ctx) void this.decodeSingleAsset(key);
      return false;
    }
    return this.playBuffer(buf, opts);
  }

  public async loadCustomSound(slot: AudioSlot, file: File, weaponId?: WeaponId): Promise<string> {
    const ctx =
      this.ensureContext() ??
      new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (!this.ctx) this.ctx = ctx;
    const arrayBuf = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
    const key = this.slotKey(slot, weaponId);
    this.customBuffers.set(key, decoded);
    this.customNames.set(key, file.name);
    return file.name;
  }

  public clearCustomSound(slot: AudioSlot, weaponId?: WeaponId): void {
    const key = this.slotKey(slot, weaponId);
    this.customBuffers.delete(key);
    this.customNames.delete(key);
  }

  public getLoadedSlotNames(): Record<string, string> {
    const out: Record<string, string> = {};
    this.customNames.forEach((name, key) => {
      out[key] = name;
    });
    return out;
  }

  private playCustom(slot: AudioSlot, weaponId?: WeaponId, volume = 0.72): boolean {
    const buf =
      (weaponId ? this.customBuffers.get(this.slotKey(slot, weaponId)) : undefined) ??
      this.customBuffers.get(this.slotKey(slot));
    if (!buf) return false;
    return this.playBuffer(buf, { volume });
  }

  /** Plays the crisp user-uploaded brass shell hitting the ground MP3 with light throttling */
  public playShellDrop(volume = 0.34): void {
    if (this.muted || typeof window === 'undefined') return;
    const now = performance.now();
    if (now - this.lastShellDropMs < 72) return;
    this.lastShellDropMs = now;
    this.ensureContext();
    const rate = 0.93 + Math.random() * 0.16;
    if (this.playAsset('shell_hit_ground', { volume, playbackRate: rate, fadeOut: 0.12 })) {
      return;
    }
    const buf = this.decodedAssets.get('shell_bounce');
    if (!buf) return;
    const maxOff = Math.max(0, buf.duration - 1.2);
    const randOff = maxOff > 0.2 ? 0.1 + Math.random() * Math.min(2.6, maxOff) : 0;
    this.playBuffer(buf, {
      offset: randOff,
      duration: 0.72,
      volume: volume * 0.85,
      playbackRate: rate,
      fadeOut: 0.2,
    });
  }

  private scheduleShellBounce(delayMs: number, volume: number): void {
    if (this.muted || typeof window === 'undefined') return;
    if (!this.decodedAssets.has('shell_hit_ground') && !this.decodedAssets.has('shell_bounce')) return;
    if (this.shellTimer !== null) {
      window.clearTimeout(this.shellTimer);
    }
    this.shellTimer = window.setTimeout(() => {
      this.shellTimer = null;
      this.playShellDrop(volume);
    }, delayMs);
  }

  public playShoot(weaponId: WeaponId = 'assault_rifle', skipShellTimer = false) {
    this.ensureContext();
    if (this.playCustom('fire', weaponId, 0.8)) return;

    if (weaponId === 'sniper') {
      this.sniperAlt = !this.sniperAlt;
      const primary = this.sniperAlt ? 'sniper_fire_a' : 'sniper_fire_b';
      const fallback = this.sniperAlt ? 'sniper_fire_b' : 'sniper_fire_a';
      if (
        this.playAsset(primary, { volume: 0.88, playbackRate: 0.98 + Math.random() * 0.05 }) ||
        this.playAsset(fallback, { volume: 0.88 })
      ) {
        if (!skipShellTimer) this.scheduleShellBounce(420, 0.34);
        return;
      }
    } else if (weaponId === 'shotgun') {
      if (
        this.playAsset('shotgun_blast', {
          volume: 0.92,
          playbackRate: 0.96 + Math.random() * 0.08,
          fadeOut: 0.18,
        }) ||
        this.playAsset('heavy_fire', { volume: 0.9, playbackRate: 0.84 + Math.random() * 0.06, fadeOut: 0.2 })
      ) {
        if (!skipShellTimer) this.scheduleShellBounce(340, 0.32);
        return;
      }
    } else if (weaponId === 'pistol') {
      if (
        this.playAsset('pistol_fire', {
          volume: 0.74,
          playbackRate: 1.08 + Math.random() * 0.08,
          duration: 0.55,
          fadeOut: 0.14,
        })
      ) {
        if (!skipShellTimer) this.scheduleShellBounce(280, 0.26);
        return;
      }
    } else if (weaponId === 'smg') {
      const hmgBuf = this.decodedAssets.get('hmg_burst');
      if (hmgBuf) {
        // Slice a crisp single heavy-machine-gun punch from randomized active points in the burst track
        const maxOff = Math.max(0.05, Math.min(8.0, hmgBuf.duration - 0.5));
        const offset = 0.05 + Math.random() * maxOff;
        if (
          this.playBuffer(hmgBuf, {
            offset,
            duration: 0.17,
            volume: 0.76,
            playbackRate: 0.98 + Math.random() * 0.09,
            fadeOut: 0.06,
          })
        ) {
          if (!skipShellTimer) this.scheduleShellBounce(210, 0.24);
          return;
        }
      }
      if (
        this.playAsset('mg_fire', {
          volume: 0.72,
          offset: 0.02,
          duration: 0.24,
          playbackRate: 1.02 + Math.random() * 0.08,
          fadeOut: 0.07,
        }) ||
        this.playAsset('rifle_fire', { volume: 0.62, playbackRate: 1.24 + Math.random() * 0.1, duration: 0.32, fadeOut: 0.08 })
      ) {
        if (!skipShellTimer) this.scheduleShellBounce(210, 0.24);
        return;
      }
    } else if (weaponId === 'bullpup') {
      if (
        this.playAsset('bullpup_fire', {
          volume: 0.8,
          playbackRate: 1.0 + Math.random() * 0.06,
          duration: 0.45,
          fadeOut: 0.1,
        }) ||
        this.playAsset('rifle_gunshot', { volume: 0.8, playbackRate: 1.06 + Math.random() * 0.06, fadeOut: 0.12 })
      ) {
        if (!skipShellTimer) this.scheduleShellBounce(230, 0.26);
        return;
      }
    } else {
      this.rifleAlt = !this.rifleAlt;
      const primary = this.rifleAlt ? 'rifle_gunshot' : 'rifle_fire';
      const fallback = this.rifleAlt ? 'rifle_fire' : 'rifle_gunshot';
      if (
        this.playAsset(primary, {
          volume: primary === 'rifle_gunshot' ? 0.86 : 0.78,
          playbackRate: 0.96 + Math.random() * 0.08,
          duration: 0.65,
          fadeOut: 0.14,
        }) ||
        this.playAsset(fallback, {
          volume: 0.78,
          playbackRate: 0.96 + Math.random() * 0.08,
          duration: 0.52,
          fadeOut: 0.12,
        })
      ) {
        if (!skipShellTimer) this.scheduleShellBounce(250, 0.28);
        return;
      }
    }

    // Procedural Web Audio fallback before assets finish decoding
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    if (weaponId === 'pistol') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.06);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
      return;
    }

    const isHeavy = weaponId === 'sniper' || weaponId === 'shotgun';
    const isSmg = weaponId === 'smg';
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = isHeavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isHeavy ? 165 : isSmg ? 220 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(isHeavy ? 32 : 46, now + (isHeavy ? 0.24 : 0.11));
    oscGain.gain.setValueAtTime(isHeavy ? 0.36 : 0.28, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.28 : 0.13));
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isHeavy ? 0.29 : 0.14));

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isHeavy ? 2800 : 2100, now);
    filter.frequency.exponentialRampToValueAtTime(320, now + (isHeavy ? 0.32 : 0.14));
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isHeavy ? 0.42 : 0.34, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isHeavy ? 0.34 : 0.15));
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + (isHeavy ? 0.36 : 0.16));
  }

  public playMelee() {
    this.playSwingWhoosh(0.75);
  }

  /**
   * Subtle air whoosh played on swing start / miss — NEVER fakes a punch hit impact!
   */
  public playSwingWhoosh(intensity = 0.8): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(260 + intensity * 120, now);
    filter.frequency.exponentialRampToValueAtTime(1180 + intensity * 420, now + 0.08);
    filter.frequency.exponentialRampToValueAtTime(210, now + 0.21);
    filter.Q.value = 2.4;
    const gain = ctx.createGain();
    const peak = Math.min(0.24, 0.14 + intensity * 0.08);
    gain.gain.setValueAtTime(0.015, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.23);
  }

  /**
   * Plays a REAL uploaded punch/kick/elbow impact MP3 STRICTLY when a target hitbox connects!
   * Rotates across the 3 uploaded punch files with subtle pitch variance so hits feel alive.
   */
  public playMeleeImpact(kind: MeleeSfxKind = 'light'): void {
    this.ensureContext();
    const pool = ['punch_sharp', 'punch_whoosh_hit', 'punch_heavy'] as const;
    const jitter = (Math.random() - 0.5) * 0.11; // ±5.5% natural pitch variance

    if (kind === 'heavy' || kind === 'finisher') {
      const ok =
        this.playAsset('punch_heavy', {
          volume: kind === 'finisher' ? 0.94 : 0.86,
          playbackRate: (kind === 'finisher' ? 0.91 : 0.96) + jitter * 0.7,
          fadeOut: 0.12,
        }) ||
        this.playAsset('punch_whoosh_hit', { volume: 0.84, playbackRate: 0.92 + jitter * 0.7, fadeOut: 0.12 });
      if (ok && kind === 'finisher') {
        // Subtle secondary slap crack layered slightly after for finisher impact weight
        this.playAsset('punch_sharp', { volume: 0.42, playbackRate: 0.88 + jitter, fadeOut: 0.1 });
      }
      if (ok) return;
    } else if (kind === 'kick') {
      const key = this.punchCursor % 2 === 0 ? 'punch_whoosh_hit' : 'punch_heavy';
      this.punchCursor = (this.punchCursor + 1) % 6;
      if (
        this.playAsset(key, {
          volume: 0.82,
          playbackRate: 0.9 + jitter,
          fadeOut: 0.12,
        }) ||
        this.playAsset('punch_sharp', { volume: 0.76, playbackRate: 0.92 + jitter, fadeOut: 0.1 })
      ) {
        return;
      }
    } else if (kind === 'elbow') {
      const key = this.punchCursor % 2 === 0 ? 'punch_sharp' : 'punch_heavy';
      this.punchCursor = (this.punchCursor + 1) % 6;
      if (
        this.playAsset(key, {
          volume: 0.8,
          playbackRate: 0.98 + jitter,
          fadeOut: 0.1,
        }) ||
        this.playAsset('punch_whoosh_hit', { volume: 0.75, playbackRate: 1.0 + jitter, fadeOut: 0.1 })
      ) {
        return;
      }
    } else if (kind === 'blade') {
      if (
        this.playAsset('punch_sharp', { volume: 0.68, playbackRate: 1.2 + jitter, duration: 0.36, fadeOut: 0.1 })
      ) {
        return;
      }
    } else {
      // Light punch rotates smoothly across all 3 uploaded punch MP3s
      const key = pool[this.punchCursor % pool.length];
      this.punchCursor = (this.punchCursor + 1) % pool.length;
      const baseRate = key === 'punch_heavy' ? 1.08 : key === 'punch_sharp' ? 1.04 : 1.02;
      if (
        this.playAsset(key, {
          volume: 0.72,
          playbackRate: baseRate + jitter,
          fadeOut: 0.09,
        })
      ) {
        return;
      }
    }

    // Minimal Web Audio thump fallback if MP3s are still decoding
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(kind === 'heavy' || kind === 'finisher' ? 135 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    gain.gain.setValueAtTime(kind === 'heavy' || kind === 'finisher' ? 0.32 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playBlockImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.09);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playDodgeWhoosh(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(980, now + 0.11);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.045);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.17);
  }

  /** Plays the real uploaded dragging/sliding MP3 (magiaz-arrastando) strictly for tactical ground slide */
  public playSlide(): void {
    this.ensureContext();
    if (
      this.playAsset('gear_drag', {
        offset: 0.04,
        duration: 0.52,
        volume: 0.55,
        playbackRate: 1.05 + Math.random() * 0.08,
        fadeOut: 0.16,
      })
    ) {
      return;
    }
    this.playDodgeWhoosh();
  }

  // --- Low-Volume Streaming Fight Music (HTMLAudioElement avoids decoding 7.5MB MP3 into RAM) ---
  private ensureBgmElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.bgmAudio) {
      const el = new Audio(FIGHT_BGM_URL);
      el.loop = true;
      el.preload = 'metadata';
      el.volume = this.bgmVolume;
      el.muted = this._muted;
      this.bgmAudio = el;
    }
    return this.bgmAudio;
  }

  public startFightMusic(): void {
    this.bgmWanted = true;
    const el = this.ensureBgmElement();
    if (!el || this._muted || this.bgmVolume <= 0.005) return;
    if (this.bgmFadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmFadeTimer);
      this.bgmFadeTimer = null;
    }
    el.muted = this._muted;
    const targetVol = this.bgmVolume;
    el.volume = Math.min(el.volume, 0.02);
    void el
      .play()
      .then(() => {
        if (typeof window === 'undefined' || !this.bgmAudio || !this.bgmWanted) return;
        this.bgmFadeTimer = window.setInterval(() => {
          if (!this.bgmAudio || !this.bgmWanted || this._muted) {
            if (this.bgmFadeTimer !== null) {
              window.clearInterval(this.bgmFadeTimer);
              this.bgmFadeTimer = null;
            }
            return;
          }
          const next = Math.min(targetVol, this.bgmAudio.volume + 0.02);
          this.bgmAudio.volume = next;
          if (next >= targetVol - 0.002 && this.bgmFadeTimer !== null) {
            window.clearInterval(this.bgmFadeTimer);
            this.bgmFadeTimer = null;
          }
        }, 70);
      })
      .catch(() => {
        // Browser autoplay guard; will kick in on next user touch gesture
      });
  }

  public stopFightMusic(): void {
    this.bgmWanted = false;
    if (this.bgmFadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmFadeTimer);
      this.bgmFadeTimer = null;
    }
    const el = this.bgmAudio;
    if (!el) return;
    if (typeof window === 'undefined' || el.paused) {
      el.pause();
      return;
    }
    this.bgmFadeTimer = window.setInterval(() => {
      if (!this.bgmAudio || this.bgmWanted) {
        if (this.bgmFadeTimer !== null) {
          window.clearInterval(this.bgmFadeTimer);
          this.bgmFadeTimer = null;
        }
        return;
      }
      const next = Math.max(0, this.bgmAudio.volume - 0.025);
      this.bgmAudio.volume = next;
      if (next <= 0.005) {
        this.bgmAudio.pause();
        if (this.bgmFadeTimer !== null) {
          window.clearInterval(this.bgmFadeTimer);
          this.bgmFadeTimer = null;
        }
      }
    }, 50);
  }

  public setMusicVolume(volume: number): void {
    this.bgmVolume = Math.max(0, Math.min(0.45, volume));
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.bgmVolume;
      if (this.bgmVolume <= 0.005) {
        this.bgmAudio.pause();
      } else if (this.bgmWanted && !this._muted && this.bgmAudio.paused) {
        void this.bgmAudio.play().catch(() => {});
      }
    }
  }

  public getMusicVolume(): number {
    return this.bgmVolume;
  }

  public playHit(weaponId?: WeaponId) {
    this.ensureContext();
    if (this.playCustom('hit', weaponId, 0.7)) return;
    if (
      this.playAsset('hit_impact', {
        volume: 0.38,
        duration: 0.42,
        playbackRate: 1.05 + Math.random() * 0.12,
        fadeOut: 0.12,
      })
    ) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1080, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.07);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playTargetDown() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Clean subtle knockout confirmation tick (explosion WAV removed per user request)
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playReload(weaponId?: WeaponId, reloadDurationSec = 1.25) {
    this.ensureContext();
    if (this.playCustom('reload', weaponId, 0.82)) return;

    const reloadKey =
      weaponId === 'pistol'
        ? 'reload_pistol'
        : weaponId === 'shotgun'
          ? 'reload_shotgun'
          : weaponId === 'smg'
            ? 'reload_fast'
            : 'reload_rifle';

    const preferredBuf = this.decodedAssets.get(reloadKey);
    if (preferredBuf) {
      if (reloadKey === 'reload_rifle') {
        const rate = Math.max(0.85, Math.min(2.2, preferredBuf.duration / Math.max(1.1, reloadDurationSec * 1.4)));
        if (this.playBuffer(preferredBuf, { volume: 0.8, playbackRate: rate, fadeOut: 0.2 })) {
          return;
        }
      } else {
        const trimOffset = Math.min(0.38, Math.max(0, preferredBuf.duration - 0.5));
        const activeDur = Math.max(0.45, preferredBuf.duration - trimOffset);
        const rate = Math.max(0.88, Math.min(1.85, activeDur / Math.max(0.75, reloadDurationSec * 1.15)));
        if (this.playBuffer(preferredBuf, { volume: 0.84, offset: trimOffset, playbackRate: rate, fadeOut: 0.16 })) {
          return;
        }
      }
    }

    // Fallback to fast reload clip if preferred clip is still decoding
    const fastBuf = this.decodedAssets.get('reload_fast');
    if (fastBuf && reloadKey !== 'reload_fast') {
      const trimOffset = Math.min(0.35, Math.max(0, fastBuf.duration - 0.5));
      const activeDur = Math.max(0.45, fastBuf.duration - trimOffset);
      const rate = Math.max(0.88, Math.min(1.85, activeDur / Math.max(0.8, reloadDurationSec * 1.2)));
      if (this.playBuffer(fastBuf, { volume: 0.82, offset: trimOffset, playbackRate: rate, fadeOut: 0.16 })) {
        return;
      }
    }

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.24, 0.56].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(i === 0 ? 520 : i === 1 ? 720 : 940, now + offset);
      osc.frequency.exponentialRampToValueAtTime(i === 0 ? 220 : i === 1 ? 340 : 460, now + offset + 0.045);
      gain.gain.setValueAtTime(0.09, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.065);
    });
  }

  public playEquip(weaponId?: WeaponId) {
    this.ensureContext();
    if (this.playCustom('equip', weaponId, 0.82)) return;

    // Real uploaded pistol unholster draw sound ("سحب المسدس")!
    if (weaponId === 'pistol') {
      if (this.playAsset('pistol_draw', { volume: 0.9, playbackRate: 1.0 + Math.random() * 0.05 })) {
        return;
      }
    }

    // Subtle cloth/gear slide when unsheathing knife or swapping heavy weapon
    if (weaponId === 'knife') {
      if (this.playAsset('gear_drag', { offset: 0.08, duration: 0.42, volume: 0.42, playbackRate: 1.35, fadeOut: 0.12 })) {
        return;
      }
    }

    // User-uploaded pocket/holster draw sound (hide_0618bb5e.wav): trim 0.06s lead silence & boost gain (peak was 0.26)
    const rate =
      weaponId === 'pistol' || weaponId === 'knife'
        ? 1.18
        : weaponId === 'sniper' || weaponId === 'shotgun'
          ? 0.88
          : 1.0;
    if (this.playAsset('equip_draw', { offset: 0.06, duration: 0.48, volume: 1.85, playbackRate: rate, fadeOut: 0.08 })) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900, now);
    bp.frequency.exponentialRampToValueAtTime(2200, now + 0.09);
    bp.Q.value = 2.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.13);
  }

  public playEmpty(weaponId?: WeaponId) {
    this.ensureContext();
    if (this.playCustom('empty', weaponId, 0.72)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.025);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playFootstep(surface: 'sand' | 'asphalt' | 'grass' | 'gravel' = 'sand', intensity = 0.65): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = surface === 'asphalt' ? 'bandpass' : 'lowpass';
    const baseFreq =
      surface === 'asphalt'
        ? 540
        : surface === 'gravel'
          ? 1450
          : surface === 'grass'
            ? 920
            : 680;
    filter.frequency.setValueAtTime(baseFreq * (0.88 + Math.random() * 0.24), now);
    filter.Q.value = surface === 'asphalt' ? 1.8 : 0.9;

    const gain = ctx.createGain();
    const peak = Math.min(0.18, 0.065 + intensity * 0.09);
    gain.gain.setValueAtTime(0.004, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.2, 0.11);
  }

  /** STRICTLY for destructible fuel barrel explosions — never called on punches, kicks, or regular kills */
  public playBarrelExplosion(): void {
    this.ensureContext();
    if (this.playAsset('barrel_explosion', { volume: 0.78, playbackRate: 1.0, fadeOut: 0.35 })) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    og.gain.setValueAtTime(0.42, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(og);
    og.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(980, now);
    lp.frequency.exponentialRampToValueAtTime(160, now + 0.48);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.52);
  }

  public playJump() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public dispose() {
    this.bgmWanted = false;
    if (this.bgmFadeTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmFadeTimer);
      this.bgmFadeTimer = null;
    }
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio.src = '';
      this.bgmAudio = null;
    }
    if (this.shellTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.shellTimer);
      this.shellTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.customBuffers.clear();
    this.customNames.clear();
    this.rawAssets.clear();
    this.decodedAssets.clear();
    this.decodingKeys.clear();
  }
}
