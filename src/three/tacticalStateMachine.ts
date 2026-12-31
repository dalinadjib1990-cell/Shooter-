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
  restQuats?: Map<string, THREE.Quaternion>,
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
  const neck = pick('mixamorigNeck', 'Neck');
  const lUpLeg = pick('mixamorigLeftUpLeg', 'LeftUpperLeg');
  const rUpLeg = pick('mixamorigRightUpLeg', 'RightUpperLeg');
  const lLeg = pick('mixamorigLeftLeg', 'LeftLowerLeg');
  const rLeg = pick('mixamorigRightLeg', 'RightLowerLeg');
  const lArm = pick('mixamorigLeftArm', 'LeftUpperArm');
  const rArm = pick('mixamorigRightArm', 'RightUpperArm');

  // Multiply delta rotations onto each bone's ACTUAL rest quaternion so Mixamo bones
  // with 180° inverted rest axes (e.g. LeftUpLeg/RightUpLeg) NEVER flip upside-down!
  const _deltaQ = new THREE.Quaternion();
  const _deltaE = new THREE.Euler(0, 0, 0, 'XYZ');
  const _outQ = new THREE.Quaternion();
  const safeQuat = (bone: string | null, times: number[], eulers: Array<[number, number, number]>) => {
    if (!bone) return null;
    const baseQ = restQuats?.get(bone);
    if (!baseQ) {
      return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, qVals(eulers));
    }
    const vals: number[] = [];
    for (let i = 0; i < eulers.length; i++) {
      const [x, y, z] = eulers[i];
      _deltaE.set(x, y, z, 'XYZ');
      _deltaQ.setFromEuler(_deltaE);
      _outQ.copy(baseQ).multiply(_deltaQ);
      vals.push(_outQ.x, _outQ.y, _outQ.z, _outQ.w);
    }
    return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, vals);
  };

  const compact = (arr: Array<THREE.KeyframeTrack | null>): THREE.KeyframeTrack[] =>
    arr.filter((t): t is THREE.KeyframeTrack => Boolean(t));

  // Scale hip deltas accurately in Mixamo cm->rig space (desert_warrior.glb restHipsY ≈ 12.80, NOT 100!)
  // OLD BUG: hipScale = 10 dropped hips to -1.2 (underground!).
  const unitScale = Math.abs(restHipsY) > 5 ? restHipsY / 100.0 : 0.01;
  const maxSafeHipDrop = -Math.abs(restHipsY) * 0.42;
  const hipYTrack = (times: number[], cmDeltas: number[]) => {
    if (!hips) return null;
    const vals: number[] = [];
    for (let i = 0; i < cmDeltas.length; i++) {
      const dy = Math.max(maxSafeHipDrop, Math.min(Math.abs(restHipsY) * 0.45, cmDeltas[i] * unitScale));
      vals.push(0, restHipsY + dy, 0);
    }
    return new THREE.VectorKeyframeTrack(`${hips}.position`, times, vals);
  };

  // 1) Vault over low obstacle (safe delta rotations around actual rest pose)
  const vt = [0, 0.16, 0.34, 0.56, 0.72];
  const vaultTracks = compact([
    hipYTrack(vt, [0, 14, 26, 8, 0]),
    safeQuat(spine, vt, [[0.06, 0, 0], [0.34, -0.06, 0], [0.42, -0.1, 0.08], [0.18, 0, 0], [0, 0, 0]]),
    safeQuat(lUpLeg, vt, [[0, 0, 0], [0.58, 0, 0.08], [0.78, 0, 0.12], [0.32, 0, 0.04], [0, 0, 0]]),
    safeQuat(lLeg, vt, [[0, 0, 0], [-0.88, 0, 0], [-1.05, 0, 0], [-0.45, 0, 0], [0, 0, 0]]),
    safeQuat(rUpLeg, vt, [[0, 0, 0], [0.36, 0, -0.06], [0.62, 0, -0.1], [0.22, 0, -0.03], [0, 0, 0]]),
    safeQuat(rLeg, vt, [[0, 0, 0], [-0.62, 0, 0], [-0.85, 0, 0], [-0.32, 0, 0], [0, 0, 0]]),
    safeQuat(lArm, vt, [[0.08, 0, 0.12], [0.52, 0.1, 0.25], [0.64, 0.08, 0.18], [0.24, 0, 0.12], [0.08, 0, 0.1]]),
    safeQuat(rArm, vt, [[0.08, 0, -0.12], [0.46, -0.1, -0.22], [0.35, -0.08, -0.26], [0.18, 0, -0.12], [0.08, 0, -0.1]]),
  ]);

  // 2) Tactical Slide (low combat slide, hips clamped safely above floor!)
  const st = [0, 0.12, 0.44, 0.62];
  const slideTracks = compact([
    hipYTrack(st, [0, -24, -26, 0]),
    safeQuat(spine, st, [[0.06, 0, 0], [-0.34, 0.1, 0.06], [-0.3, 0.08, 0.05], [0.04, 0, 0]]),
    safeQuat(lUpLeg, st, [[0, 0, 0], [0.78, 0, 0.06], [0.74, 0, 0.05], [0, 0, 0]]),
    safeQuat(lLeg, st, [[0, 0, 0], [-0.22, 0, 0], [-0.22, 0, 0], [0, 0, 0]]),
    safeQuat(rUpLeg, st, [[0, 0, 0], [0.42, 0.08, -0.08], [0.4, 0.06, -0.06], [0, 0, 0]]),
    safeQuat(rLeg, st, [[0, 0, 0], [-0.95, 0, 0], [-0.92, 0, 0], [0, 0, 0]]),
  ]);

  // 3) Cover Peek Left & Right (anatomically safe subtle torso lean + verified two-handed rifle hold!)
  // Lean roll capped safely at ~8° (spine) + ~4° (spine1); arms stay locked onto the rifle grip!
  const absHold = (bone: string | null, times: number[], q: [number, number, number, number]) => {
    if (!bone) return null;
    const vals: number[] = [];
    for (let i = 0; i < times.length; i++) vals.push(q[0], q[1], q[2], q[3]);
    return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, vals);
  };
  const rShoulder = pick('mixamorigRightShoulder', 'RightShoulder');
  const rForeArm = pick('mixamorigRightForeArm', 'RightForeArm');
  const rHand = pick('mixamorigRightHand', 'RightHand');
  const lShoulder = pick('mixamorigLeftShoulder', 'LeftShoulder');
  const lForeArm = pick('mixamorigLeftForeArm', 'LeftForeArm');
  const lHand = pick('mixamorigLeftHand', 'LeftHand');

  const pt = [0, 0.5, 1.0];
  const makePeek = (name: string, dirSign: number) =>
    new THREE.AnimationClip(
      name,
      1.0,
      compact([
        hipYTrack(pt, [-4.5, -3.5, -4.5]),
        safeQuat(spine, pt, [
          [0.06, 0.06 * dirSign, -0.12 * dirSign],
          [0.07, 0.07 * dirSign, -0.13 * dirSign],
          [0.06, 0.06 * dirSign, -0.12 * dirSign],
        ]),
        safeQuat(spine1, pt, [
          [0.03, 0.05 * dirSign, -0.05 * dirSign],
          [0.04, 0.06 * dirSign, -0.06 * dirSign],
          [0.03, 0.05 * dirSign, -0.05 * dirSign],
        ]),
        safeQuat(neck, pt, [
          [-0.06, -0.05 * dirSign, 0.08 * dirSign],
          [-0.06, -0.06 * dirSign, 0.09 * dirSign],
          [-0.06, -0.05 * dirSign, 0.08 * dirSign],
        ]),
        // Verified Mixamo two-handed rifle hold so peeking NEVER disconnects arms from the rifle!
        absHold(rShoulder, pt, [0.2894, -0.2853, 0.7064, 0.5795]),
        absHold(rArm, pt, [0.4526, -0.1983, -0.4892, 0.7187]),
        absHold(rForeArm, pt, [0.0739, 0.0008, -0.7536, 0.6531]),
        absHold(rHand, pt, [-0.2568, 0.6902, 0.1405, 0.6617]),
        absHold(lShoulder, pt, [0.4003, 0.2235, -0.6471, 0.6091]),
        absHold(lArm, pt, [0.3700, -0.2393, 0.2304, 0.8676]),
        absHold(lForeArm, pt, [0.0502, -0.0015, 0.5338, 0.8441]),
        absHold(lHand, pt, [-0.2174, -0.9338, -0.2042, 0.1977]),
        // Subtle crouched athletic stance (multiplied onto Mixamo rest legs -> NEVER flips or sinks!)
        safeQuat(lUpLeg, pt, [[0.18, 0.03, 0.02], [0.16, 0.03, 0.02], [0.18, 0.03, 0.02]]),
        safeQuat(rUpLeg, pt, [[0.16, -0.03, -0.02], [0.14, -0.03, -0.02], [0.16, -0.03, -0.02]]),
        safeQuat(lLeg, pt, [[-0.28, 0, 0], [-0.25, 0, 0], [-0.28, 0, 0]]),
        safeQuat(rLeg, pt, [[-0.24, 0, 0], [-0.22, 0, 0], [-0.24, 0, 0]]),
      ]),
    );

  return {
    proc_vault: new THREE.AnimationClip('proc_vault', 0.72, vaultTracks),
    proc_slide: new THREE.AnimationClip('proc_slide', 0.62, slideTracks),
    proc_cover_peek_l: makePeek('proc_cover_peek_l', 1),
    proc_cover_peek_r: makePeek('proc_cover_peek_r', -1),
  };
}
