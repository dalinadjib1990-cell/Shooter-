/**
 * Desert Warrior — Unified Tekken / Eddy Gordo Inspired Combat System
 *
 * Uses strictly the 33 REAL imported Mixamo JSON clips (zero deleted clips, zero skeleton changes).
 * Provides:
 *  - Named combo chains (punch_rush, punch_elbow, elbow_spiral, capoeira_flow,
 *    breakdance_storm, back_spin, counter_strike, melee_blade, power_moves)
 *  - Input buffering (Combo Queue) & cancel windows for smooth natural transitions
 *  - Contextual directional attack resolver (Neutral, Forward, Back, Side, Counter, Distance)
 *  - Evasion system with real timed i-frames (NOT full-animation invulnerability)
 *  - Power Attack charge system with anti-spam cooldown
 *  - Serializable CombatSyncEvent hooks ready for two-phone multiplayer sync
 */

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
  damage: number;
  range: number;
  /** Minimum dot product with facing vector for frontal/back/360° hitbox check (-1 = full 360°) */
  arcDot: number;
  knockback: number;
  staggerSec: number;
  /** Normalized animation time (0..1) when active hitbox turns ON / OFF */
  hitStartFrac: number;
  hitEndFrac: number;
  /** Normalized animation time (0..1) when next queued combo input may cancel smoothly */
  cancelStartFrac: number;
  durationSec: number;
  timeScale: number;
  /** Forward or lateral root-motion lunge impulse in m/s */
  lungeSpeed: number;
  /** Yaw turn offset in radians (e.g. PI for spinning back attack!) */
  yawTurnRad?: number;
  isPower?: boolean;
  isCounter?: boolean;
  /** Optional follow-up VFX tint */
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
 * The remaining 19 clips (locomotion, firearm handling, hit/death, 3 excluded non-combat clips)
 * remain intact and individually playable in Studio & gameplay.
 */
export const COMBAT_MOVES: Record<string, CombatMoveSpec> = {
  // --- A. Punch Combos ---
  jab_cross: {
    id: 'jab_cross',
    clipId: 'jab_cross',
    labelAr: 'لكمة جاب كروس',
    chainId: 'punch_rush',
    damage: 18,
    range: 3.3,
    arcDot: 0.25,
    knockback: 1.6,
    staggerSec: 0.22,
    hitStartFrac: 0.20,
    hitEndFrac: 0.58,
    cancelStartFrac: 0.44,
    durationSec: 1.15,
    timeScale: 1.55,
    lungeSpeed: 2.2,
    vfxColor: 0xfbbf24,
  },
  fist_fight_a: {
    id: 'fist_fight_a',
    clipId: 'fist_fight_a',
    labelAr: 'سلسلة لكمات أ',
    chainId: 'punch_rush',
    damage: 24,
    range: 3.5,
    arcDot: 0.15,
    knockback: 2.1,
    staggerSec: 0.28,
    hitStartFrac: 0.18,
    hitEndFrac: 0.72,
    cancelStartFrac: 0.52,
    durationSec: 1.85,
    timeScale: 1.85,
    lungeSpeed: 2.5,
    vfxColor: 0xf59e0b,
  },
  fist_fight_b: {
    id: 'fist_fight_b',
    clipId: 'fist_fight_b',
    labelAr: 'سلسلة لكمات ب',
    chainId: 'punch_rush',
    damage: 28,
    range: 3.6,
    arcDot: 0.1,
    knockback: 2.6,
    staggerSec: 0.34,
    hitStartFrac: 0.18,
    hitEndFrac: 0.74,
    cancelStartFrac: 0.56,
    durationSec: 1.85,
    timeScale: 1.85,
    lungeSpeed: 2.8,
    vfxColor: 0xf97316,
  },
  mutant_punch: {
    id: 'mutant_punch',
    clipId: 'mutant_punch',
    labelAr: 'لكمة ثقيلة مدمرة!',
    chainId: 'power_moves',
    damage: 46,
    range: 3.9,
    arcDot: 0.05,
    knockback: 6.2,
    staggerSec: 0.55,
    hitStartFrac: 0.30,
    hitEndFrac: 0.68,
    cancelStartFrac: 0.72,
    durationSec: 1.05,
    timeScale: 1.25,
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
    damage: 28,
    range: 3.4,
    arcDot: 0.1,
    knockback: 2.9,
    staggerSec: 0.36,
    hitStartFrac: 0.24,
    hitEndFrac: 0.62,
    cancelStartFrac: 0.48,
    durationSec: 1.32,
    timeScale: 1.5,
    lungeSpeed: 3.2,
    vfxColor: 0xfb7185,
  },
  elbow_punch_alt: {
    id: 'elbow_punch_alt',
    clipId: 'elbow_punch_alt',
    labelAr: 'كوع خلفي بالدوران!',
    chainId: 'elbow_spiral',
    damage: 34,
    range: 3.65,
    arcDot: -0.35,
    knockback: 3.6,
    staggerSec: 0.42,
    hitStartFrac: 0.22,
    hitEndFrac: 0.64,
    cancelStartFrac: 0.52,
    durationSec: 1.28,
    timeScale: 1.58,
    lungeSpeed: 3.4,
    vfxColor: 0xf43f5e,
  },
  counter_elbow: {
    id: 'counter_elbow',
    clipId: 'elbow_punch_alt',
    labelAr: 'هجوم مضاد بالكوع!',
    chainId: 'counter_strike',
    damage: 44,
    range: 3.85,
    arcDot: -0.45,
    knockback: 5.2,
    staggerSec: 0.55,
    hitStartFrac: 0.18,
    hitEndFrac: 0.64,
    cancelStartFrac: 0.52,
    durationSec: 1.2,
    timeScale: 1.65,
    lungeSpeed: 4.4,
    isCounter: true,
    vfxColor: 0x38bdf8,
  },

  // --- C. Capoeira Combos (Eddy Gordo signature flow!) ---
  capoeira_kick: {
    id: 'capoeira_kick',
    clipId: 'capoeira_kick',
    labelAr: 'ركلة كابويرا دوّارة',
    chainId: 'capoeira_flow',
    damage: 36,
    range: 4.2,
    arcDot: -0.5,
    knockback: 4.4,
    staggerSec: 0.44,
    hitStartFrac: 0.24,
    hitEndFrac: 0.68,
    cancelStartFrac: 0.54,
    durationSec: 1.72,
    timeScale: 1.55,
    lungeSpeed: 3.6,
    vfxColor: 0x38bdf8,
  },
  capoeira_kick_alt: {
    id: 'capoeira_kick_alt',
    clipId: 'capoeira_kick_alt',
    labelAr: 'ركلة خلفية كابويرا',
    chainId: 'capoeira_flow',
    damage: 40,
    range: 4.3,
    arcDot: -1.0, // full 360° spinning sweep!
    knockback: 5.0,
    staggerSec: 0.48,
    hitStartFrac: 0.22,
    hitEndFrac: 0.70,
    cancelStartFrac: 0.56,
    durationSec: 1.7,
    timeScale: 1.58,
    lungeSpeed: 3.8,
    vfxColor: 0x0ea5e9,
  },
  flying_kick: {
    id: 'flying_kick',
    clipId: 'flying_kick',
    labelAr: 'ركلة طائرة قاضية!',
    chainId: 'capoeira_flow',
    damage: 48,
    range: 4.65,
    arcDot: 0.0,
    knockback: 6.8,
    staggerSec: 0.6,
    hitStartFrac: 0.24,
    hitEndFrac: 0.68,
    cancelStartFrac: 0.68,
    durationSec: 1.25,
    timeScale: 1.35,
    lungeSpeed: 6.2,
    isPower: true,
    vfxColor: 0xf97316,
  },

  // --- D. Breakdance Combat ---
  breakdance_freeze: {
    id: 'breakdance_freeze',
    clipId: 'breakdance_freeze',
    labelAr: 'توازن بريك دانس (Freeze)',
    chainId: 'breakdance_storm',
    damage: 34,
    range: 4.2,
    arcDot: -1.0,
    knockback: 3.8,
    staggerSec: 0.42,
    hitStartFrac: 0.24,
    hitEndFrac: 0.66,
    cancelStartFrac: 0.48,
    durationSec: 2.15,
    timeScale: 1.7,
    lungeSpeed: 2.4,
    vfxColor: 0x22d3ee,
  },
  breakdance_finisher: {
    id: 'breakdance_finisher',
    clipId: 'breakdance_finisher',
    labelAr: 'قاضية بريك دانس دوّارة!',
    chainId: 'breakdance_storm',
    damage: 62,
    range: 5.0,
    arcDot: -1.0, // full 360° ground sweep!
    knockback: 8.2,
    staggerSec: 0.72,
    hitStartFrac: 0.20,
    hitEndFrac: 0.76,
    cancelStartFrac: 0.78,
    durationSec: 2.4,
    timeScale: 1.75,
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
    damage: 42,
    range: 4.35,
    arcDot: -1.0,
    knockback: 5.6,
    staggerSec: 0.5,
    hitStartFrac: 0.20,
    hitEndFrac: 0.70,
    cancelStartFrac: 0.56,
    durationSec: 1.65,
    timeScale: 1.62,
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
    damage: 38,
    range: 4.0,
    arcDot: -0.1,
    knockback: 3.8,
    staggerSec: 0.36,
    hitStartFrac: 0.22,
    hitEndFrac: 0.66,
    cancelStartFrac: 0.52,
    durationSec: 1.38,
    timeScale: 1.35,
    lungeSpeed: 3.2,
    vfxColor: 0xe2e8f0,
  },
};

export const COMBO_CHAINS: Record<ComboChainId, { labelAr: string; steps: string[] }> = {
  punch_rush: {
    labelAr: 'سلسلة اللكمات',
    steps: ['jab_cross', 'fist_fight_a', 'fist_fight_b', 'mutant_punch'],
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
  public dodgeDuration = 0.56;
  /** Real timed invulnerability window (0.06s .. 0.34s), NOT full dodge duration! */
  public dodgeIFrameStart = 0.06;
  public dodgeIFrameEnd = 0.34;
  public isPowerCharging = false;
  public powerCharge = 0;
  public powerCooldown = 0;
  public queuedAttackDir: MoveDirection | null = null;
  public queuedWeaponClass: 'unarmed' | 'melee' | 'firearm' = 'unarmed';
  public blockLevel: 'high' | 'low' | 'none' = 'none';
  public hitTargetIds = new Set<number>();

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

  public get comboChainLabelAr(): string {
    if (this.comboStep <= 0 && !this.activeMove) return '';
    return COMBO_CHAINS[this.currentChainId].labelAr;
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
    this.blockLevel = 'none';
    this.hitTargetIds.clear();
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
   * Smart contextual attack resolver (Tekken / Eddy Gordo feel):
   * Reads direction, weaponClass, counter window, distance to target, and current chain step.
   */
  public resolveNextAttack(
    dir: MoveDirection,
    weaponClass: 'unarmed' | 'melee' | 'firearm',
    distToNearestTarget: number,
  ): CombatMoveSpec {
    // 1. Successful dodge -> instant Counter Attack!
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

    // 6. Neutral Tap => Smooth flowing Tekken chain (Punches -> Elbows -> Capoeira -> Finisher!)
    if (this.comboResetTimer <= 0) {
      this.currentChainId = distToNearestTarget > 3.1 ? 'capoeira_flow' : 'punch_rush';
      this.comboStep = 1;
    } else {
      const maxSteps = COMBO_CHAINS[this.currentChainId].steps.length;
      if (this.comboStep >= maxSteps) {
        // Flow cleanly into next style chain after finishing!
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
    this.comboResetTimer = 1.35;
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

  public beginDodge(dir: MoveDirection): CombatSyncEvent {
    this.activeMove = null;
    this.queuedAttackDir = null;
    this.state = 'dodge';
    this.dodgeTimer = 0;
    this.dodgeDuration = 0.56;
    this.counterWindowTimer = 0.92; // clean evade unlocks Counter Attack window!
    return this.emitSync({
      type: 'dodge',
      step: this.comboStep,
      dir,
      powerCharge: 0,
    });
  }

  public startPowerCharge(): boolean {
    if (this.powerCooldown > 0 || this.state === 'dead' || this.state === 'stun') return false;
    this.isPowerCharging = true;
    this.powerCharge = 0.08;
    this.state = 'power_charge';
    return true;
  }

  public releasePowerCharge(comboActive: boolean): CombatMoveSpec | null {
    if (!this.isPowerCharging) return null;
    const charge = this.powerCharge;
    this.isPowerCharging = false;
    this.powerCharge = 0;
    this.powerCooldown = 1.35; // Anti-spam cooldown!

    if (charge >= 0.72 || comboActive) {
      this.comboStep = 3;
      return COMBAT_MOVES.breakdance_finisher;
    }
    if (charge >= 0.36) {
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
  } {
    let completedMove = false;
    let readyQueuedDir: MoveDirection | null = null;
    let readyQueuedWeapon: 'unarmed' | 'melee' | 'firearm' = this.queuedWeaponClass;

    if (this.powerCooldown > 0) this.powerCooldown = Math.max(0, this.powerCooldown - dt);
    if (this.counterWindowTimer > 0) this.counterWindowTimer = Math.max(0, this.counterWindowTimer - dt);

    if (this.isPowerCharging) {
      this.powerCharge = Math.min(1.0, this.powerCharge + dt * 1.15);
    }

    if (this.comboResetTimer > 0 && !this.activeMove) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) {
        this.comboResetTimer = 0;
        this.comboStep = 0;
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

      // Flush buffered combo input right when crossing cancel window (zero stiff delay!)
      if (this.queuedAttackDir !== null && norm >= this.activeMove.cancelStartFrac) {
        readyQueuedDir = this.queuedAttackDir;
        readyQueuedWeapon = this.queuedWeaponClass;
        this.queuedAttackDir = null;
      } else if (norm >= 1.0) {
        this.activeMove = null;
        this.moveElapsed = 0;
        completedMove = true;
        if (this.state !== 'block' && this.state !== 'dead') {
          this.state = 'idle';
        }
      }
    }

    return { completedMove, readyQueuedDir, readyQueuedWeapon };
  }
}
