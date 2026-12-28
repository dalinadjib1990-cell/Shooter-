import type { AudioSlot, WeaponId } from '../types';

/**
 * Modular Shooter Audio Engine:
 * - Supports user-uploaded custom audio files (.mp3/.wav/.ogg/.m4a) per weapon OR globally
 *   for every combat slot (`fire`, `reload`, `equip`, `empty`, `hit`).
 * - Falls back cleanly to tailored procedural Web Audio SFX for every weapon type when no
 *   custom clip is uploaded yet.
 */
export class ShooterAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly customBuffers = new Map<string, AudioBuffer>();
  private readonly customNames = new Map<string, string>();
  public muted = false;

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
    return this.ctx;
  }

  public async loadCustomSound(slot: AudioSlot, file: File, weaponId?: WeaponId): Promise<string> {
    const ctx = this.ensureContext() ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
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
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    return true;
  }

  public playShoot(weaponId: WeaponId = 'assault_rifle') {
    if (this.playCustom('fire', weaponId, 0.78)) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    if (weaponId === 'pistol') {
      // Silenced crisp thwip-pop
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

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, now);
      bp.Q.value = 1.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.16, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.08);
      return;
    }

    if (weaponId === 'sniper') {
      // Heavy booming crack
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.28);
      g.gain.setValueAtTime(0.38, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.31);

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3200, now);
      lp.frequency.exponentialRampToValueAtTime(260, now + 0.36);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.46, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.4);
      return;
    }

    if (weaponId === 'shotgun') {
      // Wide low chest punch
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.22);
      g.gain.setValueAtTime(0.44, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1750, now);
      lp.frequency.exponentialRampToValueAtTime(210, now + 0.28);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.48, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.32);
      return;
    }

    if (weaponId === 'launcher') {
      // Deep rocket whoosh-thump
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.36);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.42);

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(650, now);
      bp.frequency.exponentialRampToValueAtTime(190, now + 0.45);
      bp.Q.value = 0.7;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.42, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.5);
      return;
    }

    // Assault rifle / Bullpup / SMG
    const isSmg = weaponId === 'smg';
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isSmg ? 220 : weaponId === 'bullpup' ? 195 : 175, now);
    osc.frequency.exponentialRampToValueAtTime(isSmg ? 58 : 42, now + (isSmg ? 0.08 : 0.11));
    oscGain.gain.setValueAtTime(isSmg ? 0.25 : 0.32, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + (isSmg ? 0.095 : 0.13));
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isSmg ? 2350 : 1900, now);
    filter.frequency.exponentialRampToValueAtTime(isSmg ? 720 : 480, now + (isSmg ? 0.1 : 0.14));
    filter.Q.value = 0.85;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isSmg ? 0.28 : 0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isSmg ? 0.11 : 0.15));
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.16);
  }

  public playMelee() {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(1250, now + 0.08);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.22);
    filter.Q.value = 2.0;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.25);
  }

  public playHit(weaponId?: WeaponId) {
    if (this.playCustom('hit', weaponId, 0.7)) return;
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
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.26);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 0.32);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.35);
  }

  public playReload(weaponId?: WeaponId) {
    if (this.playCustom('reload', weaponId, 0.78)) return;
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
    if (this.playCustom('equip', weaponId, 0.72)) return;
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
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.customBuffers.clear();
    this.customNames.clear();
  }
}
