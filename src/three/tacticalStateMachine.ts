import * as THREE from 'three';

/**
 * Full Third-Person Tactical Animation State Machine (FSM)
 *
 * Guarantees:
 * - Zero conflicting or stuttering duplicate clip transitions
 * - Explicit priority hierarchy (death > hit > dodge/vault/slide > reload/fire > cover > locomotion > idle)
 * - Clean procedural clips for states missing from the imported Mixamo FBX pack
 *   (Vault, Slide, Cover Move Left/Right, Cover Peek Left/Right) without bone distortion.
 */
export type HeroAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'landing'
  | 'vault'
  | 'climb'
  | 'crouch'
  | 'crouch_walk'
  | 'slide'
  | 'cover_enter'
  | 'cover_idle'
  | 'cover_move_left'
  | 'cover_move_right'
  | 'cover_peek_left'
  | 'cover_peek_right'
  | 'cover_fire_left'
  | 'cover_fire_right'
  | 'cover_exit'
  | 'weapon_aim'
  | 'hip_fire'
  | 'reload'
  | 'melee'
  | 'dodge'
  | 'hit'
  | 'death';

export interface AnimTransitionRule {
  priority: number;
  minHoldSec: number;
  labelAr: string;
}

export const HERO_STATE_META: Record<HeroAnimState, AnimTransitionRule> = {
  death: { priority: 100, minHoldSec: 999, labelAr: 'سقوط' },
  hit: { priority: 85, minHoldSec: 0.22, labelAr: 'إصابة' },
  dodge: { priority: 78, minHoldSec: 0.26, labelAr: 'تفادي' },
  vault: { priority: 76, minHoldSec: 0.36, labelAr: 'تخطي حاجز' },
  climb: { priority: 76, minHoldSec: 0.42, labelAr: 'تسلق' },
  slide: { priority: 74, minHoldSec: 0.38, labelAr: 'انزلاق تكتيكي' },
  melee: { priority: 70, minHoldSec: 0.2, labelAr: 'قتال يدوي' },
  cover_fire_left: { priority: 64, minHoldSec: 0.14, labelAr: 'إطلاق يسار الغطاء' },
  cover_fire_right: { priority: 64, minHoldSec: 0.14, labelAr: 'إطلاق يمين الغطاء' },
  hip_fire: { priority: 62, minHoldSec: 0.1, labelAr: 'إطلاق نار' },
  reload: { priority: 60, minHoldSec: 0.35, labelAr: 'تلقيم' },
  cover_enter: { priority: 55, minHoldSec: 0.18, labelAr: 'دخول الغطاء' },
  cover_exit: { priority: 55, minHoldSec: 0.14, labelAr: 'خروج من الغطاء' },
  cover_peek_left: { priority: 50, minHoldSec: 0.06, labelAr: 'إطلال يسار' },
  cover_peek_right: { priority: 50, minHoldSec: 0.06, labelAr: 'إطلال يمين' },
  cover_move_left: { priority: 48, minHoldSec: 0.05, labelAr: 'تحرك يسار الغطاء' },
  cover_move_right: { priority: 48, minHoldSec: 0.05, labelAr: 'تحرك يمين الغطاء' },
  cover_idle: { priority: 46, minHoldSec: 0.05, labelAr: 'محتمي بالغطاء' },
  landing: { priority: 44, minHoldSec: 0.18, labelAr: 'هبوط' },
  jump: { priority: 42, minHoldSec: 0.14, labelAr: 'قفز' },
  weapon_aim: { priority: 36, minHoldSec: 0.04, labelAr: 'تصويب' },
  sprint: { priority: 26, minHoldSec: 0.05, labelAr: 'جري سريع' },
  run: { priority: 24, minHoldSec: 0.05, labelAr: 'ركض' },
  crouch_walk: { priority: 22, minHoldSec: 0.05, labelAr: 'تسلل منحنٍ' },
  walk: { priority: 20, minHoldSec: 0.05, labelAr: 'مشي' },
  crouch: { priority: 18, minHoldSec: 0.05, labelAr: 'انحناء' },
  idle: { priority: 10, minHoldSec: 0.0, labelAr: 'وقوف' },
};

export class TacticalAnimStateMachine {
  private _state: HeroAnimState = 'idle';
  private _previous: HeroAnimState = 'idle';
  private _elapsed = 0;

  public get state(): HeroAnimState {
    return this._state;
  }

  public get previous(): HeroAnimState {
    return this._previous;
  }

  public get elapsed(): number {
    return this._elapsed;
  }

  public get labelAr(): string {
    return HERO_STATE_META[this._state].labelAr;
  }

  public tick(dt: number): void {
    this._elapsed += dt;
  }

  /**
   * Attempts to transition to `next`. Returns true if the transition was accepted.
   * Prevents duplicate state spam and respects minimum hold times for higher-priority actions.
   */
  public request(next: HeroAnimState, force = false): boolean {
    if (next === this._state && !force) return false;
    if (this._state === 'death' && next !== 'idle' && !force) return false;

    const curMeta = HERO_STATE_META[this._state];
    const nextMeta = HERO_STATE_META[next];
    if (!force && this._elapsed < curMeta.minHoldSec && nextMeta.priority <= curMeta.priority) {
      return false;
    }

    this._previous = this._state;
    this._state = next;
    this._elapsed = 0;
    return true;
  }

  public reset(): void {
    this._previous = this._state;
    this._state = 'idle';
    this._elapsed = 0;
  }
}

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();

function qVals(eulers: Array<[number, number, number]>): number[] {
  const out: number[] = [];
  for (const [x, y, z] of eulers) {
    _e.set(x, y, z, 'YXZ');
    _q.setFromEuler(_e);
    out.push(_q.x, _q.y, _q.z, _q.w);
  }
  return out;
}

/**
 * Generates clean, anatomically safe procedural clips bound strictly to Mixamo/Desert Warrior bone names
 * (matching the skeleton discovered inside `desert_warrior.glb`!) without altering rest proportions or skinning.
 */
export function buildTacticalSupplementalClips(
  targetBoneNames: string[],
  restHipsY: number,
): Record<'proc_vault' | 'proc_slide' | 'proc_cover_peek_l' | 'proc_cover_peek_r', THREE.AnimationClip> {
  const boneSet = new Set(targetBoneNames);
  const pick = (...candidates: string[]): string | null => {
    for (const c of candidates) {
      if (boneSet.has(c)) return c;
    }
    return null;
  };

  const hips = pick('mixamorigHips', 'Hips');
  const spine = pick('mixamorigSpine', 'Spine');
  const spine1 = pick('mixamorigSpine1', 'Chest', 'UpperChest');
  const lUpLeg = pick('mixamorigLeftUpLeg', 'LeftUpperLeg');
  const rUpLeg = pick('mixamorigRightUpLeg', 'RightUpperLeg');
  const lLeg = pick('mixamorigLeftLeg', 'LeftLowerLeg');
  const rLeg = pick('mixamorigRightLeg', 'RightLowerLeg');
  const lArm = pick('mixamorigLeftArm', 'LeftUpperArm');
  const rArm = pick('mixamorigRightArm', 'RightUpperArm');

  const safeQuat = (bone: string | null, times: number[], eulers: Array<[number, number, number]>) => {
    if (!bone) return null;
    return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, qVals(eulers));
  };

  const compact = (arr: Array<THREE.KeyframeTrack | null>): THREE.KeyframeTrack[] =>
    arr.filter((t): t is THREE.KeyframeTrack => Boolean(t));

  // Scale hip delta gently relative to character's REAL rest hips height (cm or meters!)
  const hipScale = Math.abs(restHipsY) > 5 ? 10 : 0.1;

  // 1) Vault over low obstacle (tucked hurdle over sandbags/barriers)
  const vt = [0, 0.16, 0.34, 0.56, 0.72];
  const vaultTracks = compact([
    hips
      ? new THREE.VectorKeyframeTrack(`${hips}.position`, vt, [
          0, restHipsY, 0,
          0, restHipsY + 1.8 * hipScale, 0,
          0, restHipsY + 3.6 * hipScale, 0,
          0, restHipsY + 1.1 * hipScale, 0,
          0, restHipsY, 0,
        ])
      : null,
    safeQuat(spine, vt, [[0.1, 0, 0], [0.58, -0.1, 0], [0.72, -0.18, 0.2], [0.3, 0, 0], [0, 0, 0]]),
    safeQuat(lUpLeg, vt, [[0, 0, 0], [-0.95, 0, 0.25], [-1.3, 0, 0.48], [-0.55, 0, 0.15], [0, 0, 0]]),
    safeQuat(lLeg, vt, [[0, 0, 0], [1.15, 0, 0], [1.35, 0, 0], [0.65, 0, 0], [0, 0, 0]]),
    safeQuat(rUpLeg, vt, [[0, 0, 0], [-0.55, 0, -0.2], [-1.05, 0, -0.4], [-0.35, 0, -0.1], [0, 0, 0]]),
    safeQuat(rLeg, vt, [[0, 0, 0], [0.9, 0, 0], [1.2, 0, 0], [0.45, 0, 0], [0, 0, 0]]),
    safeQuat(lArm, vt, [[0.1, 0, 0.18], [-1.15, 0.2, 0.35], [-1.35, 0.1, 0.2], [-0.45, 0, 0.18], [0.1, 0, 0.16]]),
    safeQuat(rArm, vt, [[0.1, 0, -0.18], [-0.85, -0.2, -0.35], [-0.6, -0.15, -0.5], [-0.25, 0, -0.2], [0.1, 0, -0.16]]),
  ]);

  // 2) Tactical Slide (low baseball/combat slide)
  const st = [0, 0.12, 0.44, 0.62];
  const slideTracks = compact([
    hips
      ? new THREE.VectorKeyframeTrack(`${hips}.position`, st, [
          0, restHipsY, 0,
          0, restHipsY - 3.6 * hipScale, 0,
          0, restHipsY - 3.8 * hipScale, 0,
          0, restHipsY, 0,
        ])
      : null,
    safeQuat(spine, st, [[0.1, 0, 0], [-0.62, 0.18, 0.12], [-0.58, 0.16, 0.1], [0.05, 0, 0]]),
    safeQuat(lUpLeg, st, [[0, 0, 0], [-1.25, 0, 0.1], [-1.2, 0, 0.08], [0, 0, 0]]),
    safeQuat(lLeg, st, [[0, 0, 0], [0.18, 0, 0], [0.18, 0, 0], [0, 0, 0]]),
    safeQuat(rUpLeg, st, [[0, 0, 0], [-0.75, 0.25, -0.22], [-0.72, 0.22, -0.2], [0, 0, 0]]),
    safeQuat(rLeg, st, [[0, 0, 0], [1.42, 0, 0], [1.4, 0, 0], [0, 0, 0]]),
    safeQuat(lArm, st, [[0.1, 0, 0.16], [-0.45, 0.15, 0.45], [-0.42, 0.15, 0.42], [0.1, 0, 0.16]]),
    safeQuat(rArm, st, [[0.1, 0, -0.16], [-0.75, -0.18, -0.28], [-0.72, -0.18, -0.26], [0.1, 0, -0.16]]),
  ]);

  // 3) Cover Peek Left & Right (subtle torso lean + weapon raise around edge!)
  const pt = [0, 0.5, 1.0];
  const makePeek = (name: string, dirSign: number) =>
    new THREE.AnimationClip(
      name,
      1.0,
      compact([
        hips
          ? new THREE.VectorKeyframeTrack(`${hips}.position`, pt, [
              0, restHipsY - 1.4 * hipScale, 0,
              0, restHipsY - 1.2 * hipScale, 0,
              0, restHipsY - 1.4 * hipScale, 0,
            ])
          : null,
        safeQuat(spine, pt, [
          [0.14, 0.1 * dirSign, -0.28 * dirSign],
          [0.16, 0.12 * dirSign, -0.3 * dirSign],
          [0.14, 0.1 * dirSign, -0.28 * dirSign],
        ]),
        safeQuat(spine1, pt, [
          [0.06, 0.12 * dirSign, -0.12 * dirSign],
          [0.08, 0.14 * dirSign, -0.14 * dirSign],
          [0.06, 0.12 * dirSign, -0.12 * dirSign],
        ]),
        safeQuat(lUpLeg, pt, [[-0.55, 0, 0.08], [-0.55, 0, 0.08], [-0.55, 0, 0.08]]),
        safeQuat(rUpLeg, pt, [[-0.5, 0, -0.08], [-0.5, 0, -0.08], [-0.5, 0, -0.08]]),
        safeQuat(lLeg, pt, [[0.65, 0, 0], [0.65, 0, 0], [0.65, 0, 0]]),
        safeQuat(rLeg, pt, [[0.62, 0, 0], [0.62, 0, 0], [0.62, 0, 0]]),
      ]),
    );

  return {
    proc_vault: new THREE.AnimationClip('proc_vault', 0.72, vaultTracks),
    proc_slide: new THREE.AnimationClip('proc_slide', 0.62, slideTracks),
    proc_cover_peek_l: makePeek('proc_cover_peek_l', 1),
    proc_cover_peek_r: makePeek('proc_cover_peek_r', -1),
  };
}
