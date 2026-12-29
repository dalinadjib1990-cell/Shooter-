/**
 * Desert Warrior — Unified Tekken / Eddy Gordo Inspired Combat System
 *
 * Uses strictly the 33 REAL imported Mixamo JSON clips (zero deleted clips, zero skeleton changes).
 * Upgrades:
 *  - Syncs every move's durationSec directly from the ACTUAL loaded AnimationClip.duration
 *    so animations play to their TRUE final frame (no premature mid-clip cuts!).
 *  - Per-move animation event fractions: whooshFrac (soft swing sound), impactFrac,
 *    hitStartFrac/hitEndFrac (real hitbox collision), cancelStartFrac (safe combo transition).
 *  - Per-move sfxKind ('light' | 'heavy' | 'elbow' | 'kick' | 'finisher' | 'blade') strictly
 *    triggered ONLY when target collision occurs — never on button press!
 *  - 3 varied Special choreography sequences combining Breakdance + Capoeira + Elbows
 *    so pressing the Special button never feels repetitive.
 *  - Dedicated airborne Jump Attack support & smart double-tap defense/dodge.
 */

import type { MeleeSfxKind } from './audio';

export type CombatState =
  | 'idle'
  | 'moving'
  | 'attack'
  | 'power_charge'
  | 'power_attack'
  | 'dodge'
  | 'block'
  | 'counter'
  | 'recover'
  | 'stun'
  | 'dead';

export type ComboChainId =
  | 'punch_rush'
  | 'punch_elbow'
  | 'elbow_spiral'
  | 'capoeira_flow'
  | 'breakdance_storm'
  | 'back_spin'
  | 'counter_strike'
  | 'melee_blade'
  | 'power_moves';

export type MoveDirection = 'neutral' | 'forward' | 'back' | 'left' | 'right';

export interface CombatMoveSpec {
  id: string;
  clipId: string;
  labelAr: string;
  chainId: ComboChainId;
  sfxKind: MeleeSfxKind;
  damage: number;
  range: number;
  /** Minimum dot product with facing vector for frontal/back/360° hitbox check (-1 = full 360°) */
  arcDot: number;
  knockback: number;
  staggerSec: number;
  /** Normalized animation time (0..1) when subtle swing whoosh fires */
  whooshFrac: number;
  /** Normalized animation time (0..1) when peak strike impact frame hits */
  impactFrac: number;
  /** Normalized animation time (0..1) when active hitbox turns ON / OFF */
  hitStartFrac: number;
  hitEndFrac: number;
  /** Normalized animation time (0..1) when next queued combo input may cancel smoothly */
  cancelStartFrac: number;
  /** Synced dynamically with actual loaded THREE.AnimationClip.duration */
  durationSec: number;
  timeScale: number;
  /** Forward or lateral root-motion lunge impulse in m/s */
  lungeSpeed: number;
  /** Yaw turn offset in radians (e.g. PI for spinning back attack!) */
  yawTurnRad?: number;
  isPower?: boolean;
  isCounter?: boolean;
  isAirAttack?: boolean;
  /** VFX tint */
  vfxColor: number;
}

export interface CombatSyncEvent {
  type: 'attack' | 'power_attack' | 'dodge' | 'block' | 'counter' | 'recover' | 'hit';
  moveId?: string;
  chainId?: ComboChainId;
  step: number;
  dir: MoveDirection;
  powerCharge: number;
  timestamp: number;
}

/**
 * Exact catalog of ALL 14 combat-eligible Mixamo clips mapped into Tekken / Eddy Gordo moves.
 * Initial `durationSec` values match the EXACT real Mixamo JSON clip durations measured from disk!
 */
export const COMBAT_MOVES: Record<string, CombatMoveSpec> = {
  // --- A. Punch Combos ---
  jab_cross: {
    id: 'jab_cross',
    clipId: 'jab_cross',
    labelAr: 'لكمة جاب كروس',
    chainId: 'punch_rush',
    sfxKind: 'light',
    damage: 18,
    range: 3.3,
    arcDot: 0.22,
    knockback: 1.6,
    staggerSec: 0.24,
    whooshFrac: 0.16,
    impactFrac: 0.34,
    hitStartFrac: 0.22,
    hitEndFrac: 0.62,
    cancelStartFrac: 0.46,
    durationSec: 2.133,
    timeScale: 1.85,
    lungeSpeed: 2.2,
    vfxColor: 0xfbbf24,
  },
  fist_fight_a: {
    id: 'fist_fight_a',
    clipId: 'fist_fight_a',
    labelAr: 'سلسلة لكمات سريعة',
    chainId: 'punch_rush',
    sfxKind: 'light',
    damage: 24,
    range: 3.55,
    arcDot: 0.15,
    knockback: 2.2,
    staggerSec: 0.3,
    whooshFrac: 0.14,
    impactFrac: 0.42,
    hitStartFrac: 0.18,
    hitEndFrac: 0.74,
    cancelStartFrac: 0.5,
    durationSec: 4.667,
    timeScale: 2.35,
    lungeSpeed: 2.5,
    vfxColor: 0xf59e0b,
  },
  fist_fight_b: {
    id: 'fist_fight_b',
    clipId: 'fist_fight_b',
    labelAr: 'سلسلة لكمات قوية',
    chainId: 'punch_rush',
    sfxKind: 'heavy',
    damage: 28,
    range: 3.65,
    arcDot: 0.1,
    knockback: 2.8,
    staggerSec: 0.36,
    whooshFrac: 0.14,
    impactFrac: 0.46,
    hitStartFrac: 0.18,
    hitEndFrac: 0.76,
    cancelStartFrac: 0.52,
    durationSec: 4.667,
    timeScale: 2.35,
    lungeSpeed: 2.8,
    vfxColor: 0xf97316,
  },
  mutant_punch: {
    id: 'mutant_punch',
    clipId: 'mutant_punch',
    labelAr: 'لكمة ثقيلة مدمرة!',
    chainId: 'power_moves',
    sfxKind: 'heavy',
    damage: 46,
    range: 3.95,
    arcDot: 0.05,
    knockback: 6.4,
    staggerSec: 0.56,
    whooshFrac: 0.24,
    impactFrac: 0.46,
    hitStartFrac: 0.3,
    hitEndFrac: 0.7,
    cancelStartFrac: 0.84,
    durationSec: 1.1,
    timeScale: 1.05,
    lungeSpeed: 4.5,
    isPower: true,
    vfxColor: 0xef4444,
  },

  // --- B. Elbow Combos ---
  elbow_punch: {
    id: 'elbow_punch',
    clipId: 'elbow_punch',
    labelAr: 'ضربة كوع أمامية',
    chainId: 'punch_elbow',
    sfxKind: 'elbow',
    damage: 28,
    range: 3.45,
    arcDot: 0.1,
    knockback: 3.0,
    staggerSec: 0.36,
    whooshFrac: 0.18,
    impactFrac: 0.4,
    hitStartFrac: 0.24,
    hitEndFrac: 0.64,
    cancelStartFrac: 0.48,
    durationSec: 2.267,
    timeScale: 1.85,
    lungeSpeed: 3.2,
    vfxColor: 0xfb7185,
  },
  elbow_punch_alt: {
    id: 'elbow_punch_alt',
    clipId: 'elbow_punch_alt',
    labelAr: 'كوع خلفي بالدوران!',
    chainId: 'elbow_spiral',
    sfxKind: 'elbow',
    damage: 34,
    range: 3.7,
    arcDot: -0.35,
    knockback: 3.8,
    staggerSec: 0.44,
    whooshFrac: 0.18,
    impactFrac: 0.42,
    hitStartFrac: 0.22,
    hitEndFrac: 0.66,
    cancelStartFrac: 0.5,
    durationSec: 2.267,
    timeScale: 1.9,
    lungeSpeed: 3.4,
    vfxColor: 0xf43f5e,
  },
  counter_elbow: {
    id: 'counter_elbow',
    clipId: 'elbow_punch_alt',
    labelAr: 'هجوم مضاد بالكوع!',
    chainId: 'counter_strike',
    sfxKind: 'heavy',
    damage: 44,
    range: 3.9,
    arcDot: -0.45,
    knockback: 5.4,
    staggerSec: 0.56,
    whooshFrac: 0.14,
    impactFrac: 0.36,
    hitStartFrac: 0.18,
    hitEndFrac: 0.66,
    cancelStartFrac: 0.72,
    durationSec: 2.267,
    timeScale: 1.75,
    lungeSpeed: 4.6,
    isCounter: true,
    vfxColor: 0x38bdf8,
  },

  // --- C. Capoeira Combos (Eddy Gordo signature flow!) ---
  capoeira_kick: {
    id: 'capoeira_kick',
    clipId: 'capoeira_kick',
    labelAr: 'ركلة كابويرا دوّارة',
    chainId: 'capoeira_flow',
    sfxKind: 'kick',
    damage: 36,
    range: 4.25,
    arcDot: -0.5,
    knockback: 4.6,
    staggerSec: 0.46,
    whooshFrac: 0.18,
    impactFrac: 0.44,
    hitStartFrac: 0.24,
    hitEndFrac: 0.7,
    cancelStartFrac: 0.52,
    durationSec: 3.0,
    timeScale: 1.95,
    lungeSpeed: 3.6,
    vfxColor: 0x38bdf8,
  },
  capoeira_kick_alt: {
    id: 'capoeira_kick_alt',
    clipId: 'capoeira_kick_alt',
    labelAr: 'ركلة خلفية كابويرا',
    chainId: 'capoeira_flow',
    sfxKind: 'kick',
    damage: 40,
    range: 4.35,
    arcDot: -1.0,
    knockback: 5.2,
    staggerSec: 0.5,
    whooshFrac: 0.18,
    impactFrac: 0.44,
    hitStartFrac: 0.22,
    hitEndFrac: 0.72,
    cancelStartFrac: 0.52,
    durationSec: 3.0,
    timeScale: 1.95,
    lungeSpeed: 3.8,
    vfxColor: 0x0ea5e9,
  },
  flying_kick: {
    id: 'flying_kick',
    clipId: 'flying_kick',
    labelAr: 'ركلة طائرة قاضية!',
    chainId: 'capoeira_flow',
    sfxKind: 'kick',
    damage: 48,
    range: 4.7,
    arcDot: 0.0,
    knockback: 6.8,
    staggerSec: 0.62,
    whooshFrac: 0.18,
    impactFrac: 0.46,
    hitStartFrac: 0.24,
    hitEndFrac: 0.7,
    cancelStartFrac: 0.85,
    durationSec: 1.5,
    timeScale: 1.15,
    lungeSpeed: 6.2,
    isPower: true,
    vfxColor: 0xf97316,
  },
  air_attack: {
    id: 'air_attack',
    clipId: 'flying_kick',
    labelAr: 'ضربة هوائية!',
    chainId: 'capoeira_flow',
    sfxKind: 'kick',
    damage: 42,
    range: 4.5,
    arcDot: -0.25,
    knockback: 5.4,
    staggerSec: 0.52,
    whooshFrac: 0.14,
    impactFrac: 0.42,
    hitStartFrac: 0.18,
    hitEndFrac: 0.76,
    cancelStartFrac: 0.9,
    durationSec: 1.5,
    timeScale: 1.3,
    lungeSpeed: 5.5,
    isAirAttack: true,
    vfxColor: 0x38bdf8,
  },

  // --- D. Breakdance Combat ---
  breakdance_freeze: {
    id: 'breakdance_freeze',
    clipId: 'breakdance_freeze',
    labelAr: 'بريك دانس قتالي (Freeze)',
    chainId: 'breakdance_storm',
    sfxKind: 'kick',
    damage: 34,
    range: 4.25,
    arcDot: -1.0,
    knockback: 4.0,
    staggerSec: 0.44,
    whooshFrac: 0.16,
    impactFrac: 0.44,
    hitStartFrac: 0.24,
    hitEndFrac: 0.68,
    cancelStartFrac: 0.48,
    durationSec: 6.167,
    timeScale: 2.6,
    lungeSpeed: 2.4,
    vfxColor: 0x22d3ee,
  },
  breakdance_finisher: {
    id: 'breakdance_finisher',
    clipId: 'breakdance_finisher',
    labelAr: 'قاضية بريك دانس دوّارة!',
    chainId: 'breakdance_storm',
    sfxKind: 'finisher',
    damage: 62,
    range: 5.1,
    arcDot: -1.0,
    knockback: 8.4,
    staggerSec: 0.74,
    whooshFrac: 0.14,
    impactFrac: 0.5,
    hitStartFrac: 0.2,
    hitEndFrac: 0.78,
    cancelStartFrac: 0.58,
    durationSec: 6.5,
    timeScale: 2.65,
    lungeSpeed: 3.8,
    isPower: true,
    vfxColor: 0xef4444,
  },

  // --- E. Back Attack Variant ---
  back_spin_kick: {
    id: 'back_spin_kick',
    clipId: 'capoeira_kick_alt',
    labelAr: 'ضربة خلفية بالدوران!',
    chainId: 'back_spin',
    sfxKind: 'kick',
    damage: 42,
    range: 4.4,
    arcDot: -1.0,
    knockback: 5.8,
    staggerSec: 0.52,
    whooshFrac: 0.16,
    impactFrac: 0.44,
    hitStartFrac: 0.2,
    hitEndFrac: 0.72,
    cancelStartFrac: 0.74,
    durationSec: 3.0,
    timeScale: 1.7,
    lungeSpeed: 2.8,
    yawTurnRad: Math.PI,
    vfxColor: 0xf43f5e,
  },

  // --- F. Melee Blade Combo ---
  sword_slash: {
    id: 'sword_slash',
    clipId: 'sword_slash',
    labelAr: 'ضربة خنجر تكتيكية',
    chainId: 'melee_blade',
    sfxKind: 'blade',
    damage: 38,
    range: 4.0,
    arcDot: -0.1,
    knockback: 3.8,
    staggerSec: 0.36,
    whooshFrac: 0.18,
    impactFrac: 0.44,
    hitStartFrac: 0.22,
    hitEndFrac: 0.68,
    cancelStartFrac: 0.74,
    durationSec: 1.833,
    timeScale: 1.35,
    lungeSpeed: 3.2,
    vfxColor: 0xe2e8f0,
  },
};

export const COMBO_CHAINS: Record<ComboChainId, { labelAr: string; steps: string[] }> = {
  punch_rush: {
    labelAr: 'سلسلة اللكمات',
    steps: ['jab_cross', 'fist_fight_a', 'elbow_punch', 'capoeira_kick'],
  },
  punch_elbow: {
    labelAr: 'لكمات + كوع',
    steps: ['jab_cross', 'elbow_punch', 'elbow_punch_alt', 'mutant_punch'],
  },
  elbow_spiral: {
    labelAr: 'دوران الكوع',
    steps: ['elbow_punch', 'elbow_punch_alt', 'capoeira_kick'],
  },
  capoeira_flow: {
    labelAr: 'كابويرا إيدي غوردو',
    steps: ['capoeira_kick', 'capoeira_kick_alt', 'flying_kick', 'breakdance_finisher'],
  },
  breakdance_storm: {
    labelAr: 'بريك دانس قتالي',
    steps: ['breakdance_freeze', 'capoeira_kick_alt', 'breakdance_finisher'],
  },
  back_spin: {
    labelAr: 'ضربات خلفية',
    steps: ['elbow_punch_alt', 'back_spin_kick', 'breakdance_finisher'],
  },
  counter_strike: {
    labelAr: 'هجوم مضاد',
    steps: ['counter_elbow', 'capoeira_kick', 'flying_kick'],
  },
  melee_blade: {
    labelAr: 'سلسلة الخنجر',
    steps: ['sword_slash', 'elbow_punch', 'capoeira_kick_alt', 'breakdance_finisher'],
  },
  power_moves: {
    labelAr: 'هجوم قوي',
    steps: ['mutant_punch', 'flying_kick', 'breakdance_finisher'],
  },
};

/**
 * 3 diverse multi-move Special sequences combining Breakdance + Capoeira + Elbows.
 * Pressing the Special button cycles smoothly through these distinct sequences!
 */
export const SPECIAL_SEQUENCES: Array<{ labelAr: string; moves: string[] }> = [
  {
    labelAr: 'عرض كابويرا + بريك دانس',
    moves: ['jab_cross', 'elbow_punch_alt', 'breakdance_freeze', 'capoeira_kick'],
  },
  {
    labelAr: 'إعصار البريك دانس',
    moves: ['capoeira_kick', 'breakdance_finisher'],
  },
  {
    labelAr: 'ركلة خلفية طائرة',
    moves: ['elbow_punch', 'back_spin_kick', 'flying_kick'],
  },
];

export function classifyStickDirection(inputX: number, inputY: number): MoveDirection {
  const mag = Math.hypot(inputX, inputY);
  if (mag < 0.35) return 'neutral';
  if (Math.abs(inputY) >= Math.abs(inputX)) {
    return inputY > 0 ? 'forward' : 'back';
  }
  return inputX > 0 ? 'right' : 'left';
}

export class DesertWarriorCombatController {
  public state: CombatState = 'idle';
  public currentChainId: ComboChainId = 'punch_rush';
  public comboStep = 0;
  public activeMove: CombatMoveSpec | null = null;
  public moveElapsed = 0;
  public comboResetTimer = 0;
  public counterWindowTimer = 0;
  public dodgeTimer = 0;
  public dodgeDuration = 0.72;
  /** Real timed invulnerability window (0.06s .. 0.36s), NOT full dodge duration! */
  public dodgeIFrameStart = 0.06;
  public dodgeIFrameEnd = 0.36;
  public isPowerCharging = false;
  public powerCharge = 0;
  public powerCooldown = 0;
  public queuedAttackDir: MoveDirection | null = null;
  public queuedWeaponClass: 'unarmed' | 'melee' | 'firearm' = 'unarmed';
  public blockLevel: 'high' | 'low' | 'none' = 'none';
  public hitTargetIds = new Set<number>();

  /** Queued multi-move Special choreography (Breakdance + Capoeira chains) */
  private specialSeqCursor = 0;
  private specialQueue: string[] = [];
  private activeSpecialLabel = '';

  private readonly eventLog: CombatSyncEvent[] = [];

  public get isDodgeInvulnerable(): boolean {
    if (this.state !== 'dodge') return false;
    return this.dodgeTimer >= this.dodgeIFrameStart && this.dodgeTimer <= this.dodgeIFrameEnd;
  }

  public get activeMoveNormTime(): number {
    if (!this.activeMove) return 0;
    return this.moveElapsed / Math.max(0.05, this.activeMove.durationSec / this.activeMove.timeScale);
  }

  public get canCancelIntoNext(): boolean {
    if (!this.activeMove) return true;
    return this.activeMoveNormTime >= this.activeMove.cancelStartFrac;
  }

  public get hasSpecialQueue(): boolean {
    return this.specialQueue.length > 0;
  }

  public get comboChainLabelAr(): string {
    if (this.activeSpecialLabel && (this.activeMove || this.specialQueue.length > 0)) {
      return this.activeSpecialLabel;
    }
    if (this.comboStep <= 0 && !this.activeMove) return '';
    return COMBO_CHAINS[this.currentChainId].labelAr;
  }

  /**
   * Updates every combat move's durationSec with the ACTUAL loaded THREE.AnimationClip.duration
   * so timing and final-frame completion match the real Mixamo clip 1:1.
   */
  public syncClipDurations(durations: Record<string, number>): void {
    Object.values(COMBAT_MOVES).forEach((move) => {
      const realDur = durations[move.clipId];
      if (typeof realDur === 'number' && realDur > 0.15) {
        move.durationSec = realDur;
      }
    });
  }

  public reset(): void {
    this.state = 'idle';
    this.currentChainId = 'punch_rush';
    this.comboStep = 0;
    this.activeMove = null;
    this.moveElapsed = 0;
    this.comboResetTimer = 0;
    this.counterWindowTimer = 0;
    this.dodgeTimer = 0;
    this.isPowerCharging = false;
    this.powerCharge = 0;
    this.powerCooldown = 0;
    this.queuedAttackDir = null;
    this.specialQueue = [];
    this.activeSpecialLabel = '';
    this.blockLevel = 'none';
    this.hitTargetIds.clear();
  }

  public clearSpecialQueue(): void {
    this.specialQueue = [];
    this.activeSpecialLabel = '';
  }

  private emitSync(event: Omit<CombatSyncEvent, 'timestamp'>): CombatSyncEvent {
    const full: CombatSyncEvent = { ...event, timestamp: Date.now() };
    this.eventLog.push(full);
    if (this.eventLog.length > 24) this.eventLog.shift();
    return full;
  }

  public getLatestSyncEvent(): CombatSyncEvent | null {
    return this.eventLog.length > 0 ? this.eventLog[this.eventLog.length - 1] : null;
  }

  /**
   * Starts a diverse multi-move Special choreography (Breakdance + Capoeira + Elbows).
   * Cycles cleanly across SPECIAL_SEQUENCES so it never repeats the exact same move!
   */
  public startNextSpecialSequence(): CombatMoveSpec | null {
    const seq = SPECIAL_SEQUENCES[this.specialSeqCursor % SPECIAL_SEQUENCES.length];
    this.specialSeqCursor = (this.specialSeqCursor + 1) % SPECIAL_SEQUENCES.length;
    this.activeSpecialLabel = seq.labelAr;
    this.specialQueue = seq.moves.slice(1);
    this.comboStep = 1;
    const firstKey = seq.moves[0];
    return COMBAT_MOVES[firstKey] ?? COMBAT_MOVES.breakdance_freeze;
  }

  /**
   * Smart contextual attack resolver (Tekken / Eddy Gordo feel):
   * - 1 tap: fast punch (jab_cross)
   * - 2 taps: punch rush (fist_fight_a)
   * - 3 taps: elbow follow-up (elbow_punch)
   * - timed continuation: capoeira kick -> breakdance finisher
   * - directional / counter / distance overrides
   */
  public resolveNextAttack(
    dir: MoveDirection,
    weaponClass: 'unarmed' | 'melee' | 'firearm',
    distToNearestTarget: number,
  ): CombatMoveSpec {
    this.clearSpecialQueue();

    // 1. Successful dodge/block -> instant Counter Attack!
    if (this.counterWindowTimer > 0) {
      this.counterWindowTimer = 0;
      this.currentChainId = 'counter_strike';
      this.comboStep = 1;
      return COMBAT_MOVES.counter_elbow;
    }

    // 2. Melee knife/blade chain
    if (weaponClass === 'melee') {
      if (this.currentChainId !== 'melee_blade' || this.comboResetTimer <= 0) {
        this.currentChainId = 'melee_blade';
        this.comboStep = 1;
      } else {
        this.comboStep = (this.comboStep % COMBO_CHAINS.melee_blade.steps.length) + 1;
      }
      const key = COMBO_CHAINS.melee_blade.steps[this.comboStep - 1];
      return COMBAT_MOVES[key] ?? COMBAT_MOVES.sword_slash;
    }

    // 3. Back + Attack => Spinning Back Attack chain!
    if (dir === 'back') {
      if (this.currentChainId !== 'back_spin' || this.comboResetTimer <= 0) {
        this.currentChainId = 'back_spin';
        this.comboStep = 1;
      } else {
        this.comboStep = (this.comboStep % COMBO_CHAINS.back_spin.steps.length) + 1;
      }
      const key = COMBO_CHAINS.back_spin.steps[this.comboStep - 1];
      return COMBAT_MOVES[key] ?? COMBAT_MOVES.back_spin_kick;
    }

    // 4. Side (Left / Right) + Attack => Capoeira & Breakdance Eddy Gordo flow!
    if (dir === 'left' || dir === 'right') {
      const targetChain: ComboChainId = dir === 'left' ? 'capoeira_flow' : 'breakdance_storm';
      if (this.currentChainId !== targetChain || this.comboResetTimer <= 0) {
        this.currentChainId = targetChain;
        this.comboStep = 1;
      } else {
        this.comboStep = (this.comboStep % COMBO_CHAINS[targetChain].steps.length) + 1;
      }
      const key = COMBO_CHAINS[targetChain].steps[this.comboStep - 1];
      return COMBAT_MOVES[key] ?? COMBAT_MOVES.capoeira_kick;
    }

    // 5. Forward + Attack => Aggressive Elbow & Lunging kick!
    if (dir === 'forward') {
      if (distToNearestTarget > 3.2 && this.comboStep === 0) {
        this.currentChainId = 'capoeira_flow';
        this.comboStep = 3;
        return COMBAT_MOVES.flying_kick;
      }
      if (this.currentChainId !== 'punch_elbow' || this.comboResetTimer <= 0) {
        this.currentChainId = 'punch_elbow';
        this.comboStep = 1;
      } else {
        this.comboStep = (this.comboStep % COMBO_CHAINS.punch_elbow.steps.length) + 1;
      }
      const key = COMBO_CHAINS.punch_elbow.steps[this.comboStep - 1];
      return COMBAT_MOVES[key] ?? COMBAT_MOVES.elbow_punch;
    }

    // 6. Neutral Tap => 1=Jab Cross, 2=Fist Fight, 3=Elbow, 4=Capoeira Kick -> flows into Breakdance!
    if (this.comboResetTimer <= 0) {
      this.currentChainId = distToNearestTarget > 3.3 ? 'capoeira_flow' : 'punch_rush';
      this.comboStep = 1;
    } else {
      const maxSteps = COMBO_CHAINS[this.currentChainId].steps.length;
      if (this.comboStep >= maxSteps) {
        this.currentChainId =
          this.currentChainId === 'punch_rush'
            ? 'capoeira_flow'
            : this.currentChainId === 'capoeira_flow'
              ? 'breakdance_storm'
              : 'punch_elbow';
        this.comboStep = 1;
      } else {
        this.comboStep += 1;
      }
    }
    const key = COMBO_CHAINS[this.currentChainId].steps[this.comboStep - 1];
    return COMBAT_MOVES[key] ?? COMBAT_MOVES.jab_cross;
  }

  public beginMove(move: CombatMoveSpec, dir: MoveDirection = 'neutral'): CombatSyncEvent {
    this.activeMove = move;
    this.moveElapsed = 0;
    this.comboResetTimer = 1.45;
    this.queuedAttackDir = null;
    this.hitTargetIds.clear();
    this.state = move.isPower ? 'power_attack' : move.isCounter ? 'counter' : 'attack';
    this.currentChainId = move.chainId;
    return this.emitSync({
      type: move.isPower ? 'power_attack' : move.isCounter ? 'counter' : 'attack',
      moveId: move.id,
      chainId: move.chainId,
      step: this.comboStep,
      dir,
      powerCharge: this.powerCharge,
    });
  }

  public queueAttack(dir: MoveDirection, weaponClass: 'unarmed' | 'melee' | 'firearm'): void {
    this.queuedAttackDir = dir;
    this.queuedWeaponClass = weaponClass;
  }

  public beginDodge(dir: MoveDirection, realClipDurationSec = 1.633): CombatSyncEvent {
    this.activeMove = null;
    this.queuedAttackDir = null;
    this.clearSpecialQueue();
    this.state = 'dodge';
    this.dodgeTimer = 0;
    this.dodgeDuration = Math.max(0.45, Math.min(1.05, realClipDurationSec / 1.55));
    this.counterWindowTimer = 0.95;
    return this.emitSync({
      type: 'dodge',
      step: this.comboStep,
      dir,
      powerCharge: 0,
    });
  }

  public startPowerCharge(): boolean {
    if (this.powerCooldown > 0 || this.state === 'dead' || this.state === 'stun') return false;
    this.clearSpecialQueue();
    this.isPowerCharging = true;
    this.powerCharge = 0.1;
    this.state = 'power_charge';
    return true;
  }

  public releasePowerCharge(comboActive: boolean): CombatMoveSpec | null {
    if (!this.isPowerCharging) return null;
    const charge = this.powerCharge;
    this.isPowerCharging = false;
    this.powerCharge = 0;
    this.powerCooldown = 1.15;

    if (charge >= 0.68 || comboActive) {
      this.comboStep = 3;
      return COMBAT_MOVES.breakdance_finisher;
    }
    if (charge >= 0.34) {
      this.comboStep = 2;
      return COMBAT_MOVES.flying_kick;
    }
    this.comboStep = 1;
    return COMBAT_MOVES.mutant_punch;
  }

  public setBlock(active: boolean, isCrouching: boolean): void {
    this.blockLevel = active ? (isCrouching ? 'low' : 'high') : 'none';
    if (active && (this.state === 'idle' || this.state === 'moving' || this.state === 'recover')) {
      this.state = 'block';
    } else if (!active && this.state === 'block') {
      this.state = 'idle';
    }
  }

  public update(dt: number): {
    completedMove: boolean;
    readyQueuedDir: MoveDirection | null;
    readyQueuedWeapon: 'unarmed' | 'melee' | 'firearm';
    nextSpecialMove: CombatMoveSpec | null;
  } {
    let completedMove = false;
    let readyQueuedDir: MoveDirection | null = null;
    let readyQueuedWeapon: 'unarmed' | 'melee' | 'firearm' = this.queuedWeaponClass;
    let nextSpecialMove: CombatMoveSpec | null = null;

    if (this.powerCooldown > 0) this.powerCooldown = Math.max(0, this.powerCooldown - dt);
    if (this.counterWindowTimer > 0) this.counterWindowTimer = Math.max(0, this.counterWindowTimer - dt);

    if (this.isPowerCharging) {
      this.powerCharge = Math.min(1.0, this.powerCharge + dt * 1.25);
    }

    if (this.comboResetTimer > 0 && !this.activeMove) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) {
        this.comboResetTimer = 0;
        this.comboStep = 0;
        this.activeSpecialLabel = '';
      }
    }

    if (this.state === 'dodge') {
      this.dodgeTimer += dt;
      if (this.dodgeTimer >= this.dodgeDuration) {
        this.dodgeTimer = 0;
        this.state = 'idle';
      }
    }

    if (this.activeMove) {
      this.moveElapsed += dt;
      const effDur = Math.max(0.05, this.activeMove.durationSec / this.activeMove.timeScale);
      const norm = this.moveElapsed / effDur;

      // Flush next Special choreography step smoothly right after cancel window
      if (this.specialQueue.length > 0 && norm >= this.activeMove.cancelStartFrac) {
        const nextId = this.specialQueue.shift()!;
        this.comboStep += 1;
        nextSpecialMove = COMBAT_MOVES[nextId] ?? null;
      } else if (this.queuedAttackDir !== null && norm >= this.activeMove.cancelStartFrac) {
        // Flush buffered player attack seamlessly!
        readyQueuedDir = this.queuedAttackDir;
        readyQueuedWeapon = this.queuedWeaponClass;
        this.queuedAttackDir = null;
      } else if (norm >= 1.0) {
        // Clip played cleanly to its REAL final frame!
        this.activeMove = null;
        this.moveElapsed = 0;
        completedMove = true;
        if (this.specialQueue.length === 0) {
          this.activeSpecialLabel = '';
        }
        if (this.state !== 'block' && this.state !== 'dead') {
          this.state = 'idle';
        }
      }
    }

    return { completedMove, readyQueuedDir, readyQueuedWeapon, nextSpecialMove };
  }
}
