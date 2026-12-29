import React, { useEffect, useRef, useState } from 'react';
import {
  FlaskConical,
  Gamepad2,
  Globe2,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import { WEAPON_SPECS, type PlayHudState, type WeaponClass, type WeaponId } from '../types';
import {
  ENEMY_ARCHETYPES,
  ENEMY_ARCHETYPE_ORDER,
  type EnemyArchetypeId,
  type EnemyCombatRole,
} from '../three/enemySystem';
import {
  GAMEPAD_ACTION_LABELS_AR,
  type GamepadAction,
  type GamepadBindings,
} from '../three/gamepadController';

interface MobileTouchControlsProps {
  hud: PlayHudState;
  weaponClass: WeaponClass;
  weaponId: WeaponId;
  musicVolume: number;
  onMusicVolumeChange: (v: number) => void;
  touchSensitivity: number;
  onTouchSensitivityChange: (s: number) => void;
  onMove: (x: number, y: number) => void;
  onSprint: (active: boolean) => void;
  onCrouch: (active: boolean) => void;
  onJump: () => void;
  onDodge: () => void;
  onDefensePress: () => void;
  onDefenseRelease: () => void;
  onAttack: () => void;
  onSpecial: () => void;
  onPowerChargeStart: () => void;
  onPowerChargeRelease: () => void;
  onPowerChargeCancel: () => void;
  onGunplay: () => void;
  onAim: (active: boolean) => void;
  onFireHold: (active: boolean) => void;
  onReload: () => void;
  onSwitchWeapon: () => void;
  onToggleCombatMode: () => void;
  onOpenWorlds: () => void;
  // Enemy test mode
  onSpawnEnemy: (type: EnemyArchetypeId, role: EnemyCombatRole, count: number) => void;
  onResetSquad: () => void;
  onDamageEnemy: () => void;
  onKillEnemy: () => void;
  onClearEnemies: () => void;
  // Gamepad OTG remapping
  gamepadBindings: GamepadBindings;
  gamepadDeadZone: number;
  onSetGamepadBinding: (action: GamepadAction, btnIdx: number) => void;
  onSetGamepadDeadZone: (dz: number) => void;
  onResetGamepadBindings: () => void;
}

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  hud,
  weaponId,
  musicVolume,
  onMusicVolumeChange,
  touchSensitivity,
  onTouchSensitivityChange,
  onMove,
  onSprint,
  onCrouch,
  onJump,
  onDodge,
  onDefensePress,
  onDefenseRelease,
  onAttack,
  onSpecial,
  onPowerChargeStart,
  onPowerChargeRelease,
  onPowerChargeCancel,
  onGunplay,
  onAim,
  onFireHold,
  onReload,
  onSwitchWeapon,
  onToggleCombatMode,
  onOpenWorlds,
  onSpawnEnemy,
  onResetSquad,
  onDamageEnemy,
  onKillEnemy,
  onClearEnemies,
  gamepadBindings,
  gamepadDeadZone,
  onSetGamepadBinding,
  onSetGamepadDeadZone,
  onResetGamepadBindings,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const attackHoldTimerRef = useRef<number | null>(null);
  const attackChargingRef = useRef(false);

  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [testOpen, setTestOpen] = useState(false);
  const [btnScale, setBtnScale] = useState(1.0);
  const [opacity, setOpacity] = useState(0.88);
  const [bottomOffset, setBottomOffset] = useState(14);
  const [selectedEnemyType, setSelectedEnemyType] = useState<EnemyArchetypeId>('swat');
  const [selectedEnemyRole, setSelectedEnemyRole] = useState<EnemyCombatRole>('armed');
  const [listeningAction, setListeningAction] = useState<GamepadAction | null>(null);

  const isArmed = (hud.combatMode ?? 'unarmed') === 'armed';
  const maxRadius = 40;

  // Interactive OTG Gamepad button remapping listener
  useEffect(() => {
    if (!listeningAction) return;
    let raf = 0;
    const pollMap = () => {
      const pads = navigator.getGamepads?.();
      const pad = pads ? Array.from(pads).find((p) => p && p.connected) : undefined;
      if (pad) {
        const idx = pad.buttons.findIndex((b) => b && (b.pressed || b.value > 0.6));
        if (idx >= 0) {
          onSetGamepadBinding(listeningAction, idx);
          setListeningAction(null);
          return;
        }
      }
      raf = window.requestAnimationFrame(pollMap);
    };
    raf = window.requestAnimationFrame(pollMap);
    return () => window.cancelAnimationFrame(raf);
  }, [listeningAction, onSetGamepadBinding]);

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxRadius, -dy / maxRadius);
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleTirDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (isArmed) {
      onFireHold(true);
      return;
    }
    attackChargingRef.current = false;
    if (attackHoldTimerRef.current !== null) window.clearTimeout(attackHoldTimerRef.current);
    attackHoldTimerRef.current = window.setTimeout(() => {
      attackHoldTimerRef.current = null;
      attackChargingRef.current = true;
      onPowerChargeStart();
    }, 260);
  };

  const handleTirUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (isArmed) {
      onFireHold(false);
      return;
    }
    if (attackHoldTimerRef.current !== null) {
      window.clearTimeout(attackHoldTimerRef.current);
      attackHoldTimerRef.current = null;
    }
    if (attackChargingRef.current) {
      attackChargingRef.current = false;
      onPowerChargeRelease();
    } else {
      onAttack();
    }
  };

  const handleTirCancel = () => {
    if (isArmed) {
      onFireHold(false);
      return;
    }
    if (attackHoldTimerRef.current !== null) {
      window.clearTimeout(attackHoldTimerRef.current);
      attackHoldTimerRef.current = null;
    }
    if (attackChargingRef.current) {
      attackChargingRef.current = false;
      onPowerChargeCancel();
    }
  };

  const handleViserDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (isArmed) onAim(true);
    else onDefensePress();
  };

  const handleViserUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (isArmed) onAim(false);
    else onDefenseRelease();
  };

  const powerChargePct = Math.round((hud.powerCharge ?? 0) * 100);
  const isPowerCharging = hud.combatState === 'power_charge' || powerChargePct > 0;
  const padBtn =
    'select-none touch-none flex flex-col items-center justify-center rounded-full border font-extrabold transition-transform active:scale-95 cursor-pointer shadow-lg';

  return (
    <>
      {/* TOP-RIGHT COMPACT TOOLBAR: Combat Mode Toggle + Test Mode + Settings + OTG Status */}
      <div
        dir="rtl"
        className="fixed top-14 left-2.5 sm:left-4 z-30 flex items-center gap-1.5 pointer-events-auto"
      >
        {/* Single Mode Toggle Button: UNARMED ↔ ARMED */}
        <button
          type="button"
          onClick={onToggleCombatMode}
          className={`px-2.5 py-1.5 rounded-lg border text-[10px] sm:text-[11px] font-bold cursor-pointer shadow-md transition-colors ${
            isArmed
              ? 'bg-amber-500 border-amber-200 text-[#0c0f14]'
              : 'bg-cyan-500 border-cyan-200 text-[#0c0f14]'
          }`}
          aria-label="تبديل وضع القتال"
        >
          {isArmed ? `سلاح: ${WEAPON_SPECS[weaponId].shortAr}` : 'قتال يدوي'}
          <span className="opacity-75 mr-1">⇄</span>
        </button>

        {/* Real 3D World Selector Button */}
        <button
          type="button"
          onClick={() => {
            setTestOpen(false);
            setSettingsOpen(false);
            onOpenWorlds();
          }}
          className="px-2 py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer flex items-center gap-1 bg-[rgba(14,18,26,0.9)] border-amber-400/45 text-amber-200 hover:bg-amber-500/20"
          aria-label="اختيار العالم"
        >
          <Globe2 className="w-3.5 h-3.5" />
          <span>عوالم</span>
        </button>

        {/* Enemy Test Mode Toggle */}
        <button
          type="button"
          onClick={() => {
            setTestOpen((v) => !v);
            setSettingsOpen(false);
          }}
          className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold cursor-pointer flex items-center gap-1 ${
            testOpen
              ? 'bg-rose-500 border-rose-200 text-white'
              : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
          }`}
          aria-label="وضع اختبار الأعداء"
        >
          <FlaskConical className="w-3.5 h-3.5" />
          <span className="tabular-nums">
            اختبار {hud.enemiesAlive ?? 0}/{hud.enemiesTotal ?? 0}
          </span>
        </button>

        {/* Control & OTG Gamepad Settings */}
        <button
          type="button"
          onClick={() => {
            setSettingsOpen((v) => !v);
            setTestOpen(false);
          }}
          className={`p-1.5 rounded-lg border cursor-pointer ${
            settingsOpen
              ? 'bg-amber-500 border-amber-200 text-[#0c0f14]'
              : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
          }`}
          aria-label="إعدادات التحكم و OTG"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>

        {hud.gamepadConnected && (
          <div className="px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[10px] font-bold flex items-center gap-1">
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>OTG متصل</span>
          </div>
        )}
      </div>

      {/* TEMPORARY TEST MODE PANEL */}
      {testOpen && (
        <div
          dir="rtl"
          className="fixed top-25 left-2.5 sm:left-4 z-30 w-68 rounded-xl bg-[#0e121a] border border-white/15 p-3 shadow-2xl flex flex-col gap-2 text-[11px] text-slate-200"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="font-bold text-rose-300">وضع اختبار الجنود والروبوتات</span>
            <button
              type="button"
              onClick={() => setTestOpen(false)}
              className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1">
            {ENEMY_ARCHETYPE_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSelectedEnemyType(id);
                  setSelectedEnemyRole(ENEMY_ARCHETYPES[id].defaultRole);
                }}
                className={`px-2 py-1 rounded-md border text-[10px] font-bold cursor-pointer ${
                  selectedEnemyType === id
                    ? 'bg-amber-500 border-amber-200 text-[#0c0f14]'
                    : 'bg-white/5 border-white/10 text-slate-200'
                }`}
              >
                <div className="truncate">{ENEMY_ARCHETYPES[id].ar}</div>
                <div className="text-[8px] opacity-75">{ENEMY_ARCHETYPES[id].roleLabelAr}</div>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setSelectedEnemyRole('armed')}
              className={`flex-1 py-1 rounded-md border text-[10px] font-bold cursor-pointer ${
                selectedEnemyRole === 'armed'
                  ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              مسلّح
            </button>
            <button
              type="button"
              onClick={() => setSelectedEnemyRole('melee')}
              className={`flex-1 py-1 rounded-md border text-[10px] font-bold cursor-pointer ${
                selectedEnemyRole === 'melee'
                  ? 'bg-cyan-500 border-cyan-200 text-[#0c0f14]'
                  : 'bg-white/5 border-white/10 text-slate-300'
              }`}
            >
              قتال يدوي
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={hud.enemyLoading}
              onClick={() => onSpawnEnemy(selectedEnemyType, selectedEnemyRole, 1)}
              className="py-1.5 rounded-md bg-emerald-500 text-[#0c0f14] font-bold text-[10px] cursor-pointer disabled:opacity-50"
            >
              + إضافة 1
            </button>
            <button
              type="button"
              disabled={hud.enemyLoading}
              onClick={() => onSpawnEnemy(selectedEnemyType, selectedEnemyRole, 3)}
              className="py-1.5 rounded-md bg-emerald-600 text-white font-bold text-[10px] cursor-pointer disabled:opacity-50"
            >
              + إضافة 3
            </button>
            <button
              type="button"
              onClick={onDamageEnemy}
              className="py-1 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 font-bold text-[10px] cursor-pointer"
            >
              إصابة العدو
            </button>
            <button
              type="button"
              onClick={onKillEnemy}
              className="py-1 rounded-md bg-rose-500/20 border border-rose-400/50 text-rose-200 font-bold text-[10px] cursor-pointer"
            >
              قتل العدو
            </button>
            <button
              type="button"
              onClick={onResetSquad}
              className="py-1 rounded-md bg-white/10 border border-white/15 text-slate-200 font-bold text-[10px] cursor-pointer"
            >
              إعادة الفريق
            </button>
            <button
              type="button"
              onClick={onClearEnemies}
              className="py-1 rounded-md bg-white/5 border border-white/10 text-slate-400 font-bold text-[10px] cursor-pointer"
            >
              مسح الكل
            </button>
          </div>
          {hud.enemyLoading && (
            <div className="text-[10px] text-amber-300 text-center">جارٍ تحميل نموذج العدو...</div>
          )}
        </div>
      )}

      {/* SETTINGS & OTG GAMEPAD POPOVER */}
      {settingsOpen && (
        <div
          dir="rtl"
          className="fixed top-25 left-2.5 sm:left-4 z-30 w-72 max-h-[65vh] overflow-y-auto studio-scroll rounded-xl bg-[#0e121a] border border-white/15 p-3 shadow-2xl flex flex-col gap-2.5 text-[11px] text-slate-200"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
            <span className="font-bold text-amber-300">إعدادات التحكم و OTG</span>
            <button
              type="button"
              onClick={() => {
                setListeningAction(null);
                setSettingsOpen(false);
              }}
              className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between">
              <span>حجم الأزرار</span>
              <span className="tabular-nums text-amber-300">{Math.round(btnScale * 100)}%</span>
            </div>
            <input type="range" min={0.78} max={1.18} step={0.05} value={btnScale} onChange={(e) => setBtnScale(Number(e.target.value))} className="accent-amber-500 h-1.5" />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between">
              <span>شفافية الأزرار</span>
              <span className="tabular-nums text-amber-300">{Math.round(opacity * 100)}%</span>
            </div>
            <input type="range" min={0.45} max={1.0} step={0.05} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="accent-amber-500 h-1.5" />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between">
              <span>ارتفاع الموقع</span>
              <span className="tabular-nums text-amber-300">{bottomOffset}px</span>
            </div>
            <input type="range" min={4} max={48} step={2} value={bottomOffset} onChange={(e) => setBottomOffset(Number(e.target.value))} className="accent-amber-500 h-1.5" />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between">
              <span>حساسية العصا</span>
              <span className="tabular-nums text-amber-300">{touchSensitivity.toFixed(1)}×</span>
            </div>
            <input type="range" min={0.6} max={1.6} step={0.1} value={touchSensitivity} onChange={(e) => onTouchSensitivityChange(Number(e.target.value))} className="accent-amber-500 h-1.5" />
          </label>

          <label className="flex flex-col gap-1">
            <div className="flex justify-between">
              <span className="flex items-center gap-1"><Volume2 className="w-3 h-3 text-sky-300" /> موسيقى القتال</span>
              <span className="tabular-nums text-sky-300">{Math.round(musicVolume * 100)}%</span>
            </div>
            <input type="range" min={0} max={0.4} step={0.02} value={musicVolume} onChange={(e) => onMusicVolumeChange(Number(e.target.value))} className="accent-sky-400 h-1.5" />
          </label>

          {/* OTG Gamepad API Section */}
          <div className="border-t border-white/10 pt-2 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-300 flex items-center gap-1">
                <Gamepad2 className="w-3.5 h-3.5" />
                وحدة التحكم OTG
              </span>
              <span className={`text-[10px] ${hud.gamepadConnected ? 'text-emerald-300' : 'text-slate-400'}`}>
                {hud.gamepadConnected ? 'متصلة' : 'غير متصلة'}
              </span>
            </div>
            {hud.gamepadConnected && hud.gamepadName && (
              <div className="text-[9px] text-slate-400 truncate">{hud.gamepadName}</div>
            )}

            <label className="flex flex-col gap-0.5">
              <div className="flex justify-between text-[10px]">
                <span>Dead Zone للعصي</span>
                <span className="tabular-nums text-emerald-300">{gamepadDeadZone.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.35}
                step={0.01}
                value={gamepadDeadZone}
                onChange={(e) => onSetGamepadDeadZone(Number(e.target.value))}
                className="accent-emerald-400 h-1.5"
              />
            </label>

            <div className="grid grid-cols-1 gap-1 mt-1">
              {(Object.keys(GAMEPAD_ACTION_LABELS_AR) as GamepadAction[]).map((action) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => setListeningAction(listeningAction === action ? null : action)}
                  className={`flex items-center justify-between px-2 py-1 rounded border text-[10px] cursor-pointer ${
                    listeningAction === action
                      ? 'bg-emerald-500 border-emerald-200 text-[#0c0f14] font-bold'
                      : 'bg-white/5 border-white/10 text-slate-200'
                  }`}
                >
                  <span>{GAMEPAD_ACTION_LABELS_AR[action]}</span>
                  <span className="tabular-nums opacity-85">
                    {listeningAction === action ? 'اضغط زراً...' : `B${gamepadBindings[action]}`}
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onResetGamepadBindings}
              className="mt-1 py-1 rounded bg-white/10 border border-white/15 text-[10px] font-bold cursor-pointer"
            >
              إعادة تعيين الأزرار الافتراضية
            </button>
          </div>
        </div>
      )}

      {/* MAIN LANDSCAPE GAMEPAD HUD (Left Joystick + L3 | Right Shoulder LB/RB + TIR/VISER + ABXY) */}
      <div
        dir="ltr"
        style={{ bottom: `${bottomOffset}px`, opacity }}
        className="fixed inset-x-0 z-20 pointer-events-none flex items-end justify-between px-2.5 sm:px-5 pb-1"
      >
        {/* LEFT SIDE: L3 Sprint + Isolated Analog Joystick */}
        <div
          className="pointer-events-auto flex flex-col items-start gap-2 origin-bottom-left"
          style={{ transform: `scale(${btnScale})` }}
        >
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSprint(!hud.isSprinting);
            }}
            className={`${padBtn} px-3 h-7 text-[10px] ${
              hud.isSprinting
                ? 'bg-amber-500 border-amber-200 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.88)] border-white/25 text-slate-100'
            }`}
            aria-label="L3 الجري"
          >
            L3 {hud.isSprinting ? 'جري ON' : 'جري'}
          </button>

          <div
            ref={padRef}
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUp}
            onPointerCancel={handleStickUp}
            className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[rgba(14,18,26,0.75)] border-2 border-white/25 touch-none select-none flex items-center justify-center shadow-2xl"
            aria-label="عصا التحكم بالحركة"
          >
            <div className="w-8 h-8 rounded-full border border-white/15" />
            <div
              style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
              className="absolute w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/85 border-2 border-amber-300 shadow-lg pointer-events-none"
            />
          </div>
        </div>

        {/* RIGHT SIDE: Classic Mobile Gamepad Layout (LB/RB, VISER/TIR, ABXY Diamond) */}
        <div
          className="pointer-events-auto flex flex-col items-end gap-1.5 origin-bottom-right"
          style={{ transform: `scale(${btnScale})` }}
        >
          {/* Shoulder Row: LB & RB */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onDodge();
              }}
              className={`${padBtn} px-3.5 h-8 rounded-xl text-[10px] ${
                hud.dodgeIFrame
                  ? 'bg-sky-400 border-white text-[#0c0f14]'
                  : 'bg-[rgba(14,18,26,0.88)] border-white/25 text-slate-100'
              }`}
              aria-label="LB تفادي"
            >
              LB {isArmed ? 'تفادي' : 'تفادي'}
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                if (isArmed) onGunplay();
                else onSpecial();
              }}
              className={`${padBtn} px-3.5 h-8 rounded-xl text-[10px] ${
                isArmed
                  ? 'bg-[rgba(14,18,26,0.88)] border-amber-400/55 text-amber-200'
                  : 'bg-[rgba(14,18,26,0.88)] border-cyan-400/65 text-cyan-200'
              }`}
              aria-label={isArmed ? 'RB مناورة' : 'RB كومبو خاص'}
            >
              RB {isArmed ? 'مناورة' : 'كومبو'}
            </button>
          </div>

          {/* Primary Triggers + ABXY Diamond */}
          <div className="flex items-end gap-2.5 sm:gap-3">
            {/* VISER + TIR Column */}
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onPointerDown={handleViserDown}
                onPointerUp={handleViserUp}
                onPointerLeave={handleViserUp}
                onPointerCancel={handleViserUp}
                className={`${padBtn} w-14 h-11 rounded-xl text-[10px] ${
                  isArmed
                    ? hud.isAiming
                      ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                      : 'bg-[rgba(14,18,26,0.88)] border-sky-400/50 text-sky-200'
                    : hud.isBlocking || hud.dodgeIFrame
                      ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                      : 'bg-[rgba(14,18,26,0.88)] border-sky-400/50 text-sky-200'
                }`}
                aria-label={isArmed ? 'VISER تصويب' : 'VISER دفاع وتفادي'}
              >
                <span className="leading-none">VISER</span>
                <span className="text-[8px] font-bold opacity-85 mt-0.5">
                  {isArmed ? 'تصويب' : hud.dodgeIFrame ? 'حصانة' : 'دفاع/تفادي'}
                </span>
              </button>

              <button
                type="button"
                onPointerDown={handleTirDown}
                onPointerUp={handleTirUp}
                onPointerLeave={handleTirCancel}
                onPointerCancel={handleTirCancel}
                className={`${padBtn} relative overflow-hidden w-16 h-16 sm:w-18 sm:h-18 text-[11px] ${
                  !isArmed && isPowerCharging
                    ? 'bg-rose-500 border-amber-200 text-white'
                    : !isArmed && hud.counterReady
                      ? 'bg-sky-400 border-white text-[#0c0f14]'
                      : 'bg-amber-500 border-amber-200 text-[#0c0f14]'
                }`}
                aria-label={isArmed ? 'TIR إطلاق نار' : 'TIR ضرب'}
              >
                {!isArmed && isPowerCharging && (
                  <div
                    className="absolute inset-x-0 bottom-0 bg-amber-300/45 pointer-events-none"
                    style={{ height: `${powerChargePct}%` }}
                  />
                )}
                <span className="relative z-10 leading-none">TIR</span>
                <span className="relative z-10 text-[9px] font-bold mt-0.5 tabular-nums">
                  {isArmed
                    ? 'إطلاق'
                    : isPowerCharging
                      ? `${powerChargePct}%`
                      : hud.counterReady
                        ? 'مضاد!'
                        : hud.comboStep > 0
                          ? `ضرب ×${hud.comboStep}`
                          : 'ضرب'}
                </span>
              </button>
            </div>

            {/* ABXY Diamond */}
            <div className="relative w-28 h-28 sm:w-30 sm:h-30">
              {/* Y (Top) — Interact / Mode Toggle */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleCombatMode();
                }}
                className={`${padBtn} absolute top-0 left-1/2 -translate-x-1/2 w-10 h-10 text-[9px] bg-[rgba(14,18,26,0.9)] border-amber-400/60 text-amber-200`}
                aria-label="Y تفاعل / تبديل الوضع"
              >
                <span className="leading-none">Y</span>
                <span className="text-[7px] leading-none mt-0.5">وضع</span>
              </button>

              {/* X (Left) — Switch Weapon */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSwitchWeapon();
                }}
                className={`${padBtn} absolute left-0 top-1/2 -translate-y-1/2 w-10 h-10 text-[9px] bg-[rgba(14,18,26,0.9)] border-sky-400/60 text-sky-200`}
                aria-label="X تبديل السلاح"
              >
                <span className="leading-none">X</span>
                <span className="text-[7px] leading-none mt-0.5">سلاح</span>
              </button>

              {/* B (Right) — Reload (Armed) / Crouch (Unarmed) */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (isArmed) onReload();
                  else onCrouch(!hud.isCrouching);
                }}
                className={`${padBtn} absolute right-0 top-1/2 -translate-y-1/2 w-10 h-10 text-[9px] ${
                  isArmed
                    ? hud.reloading
                      ? 'bg-amber-500/35 border-amber-300 text-amber-100'
                      : 'bg-[rgba(14,18,26,0.9)] border-rose-400/60 text-rose-200'
                    : hud.isCrouching
                      ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                      : 'bg-[rgba(14,18,26,0.9)] border-rose-400/60 text-rose-200'
                }`}
                aria-label={isArmed ? 'B تلقيم' : 'B انحناء'}
              >
                <span className="leading-none">B</span>
                <span className="text-[7px] leading-none mt-0.5 tabular-nums">
                  {isArmed ? (hud.reloading ? `${Math.round(hud.reloadProgress * 100)}%` : 'تلقيم') : 'انحناء'}
                </span>
              </button>

              {/* A (Bottom) — Jump / Vault */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onJump();
                }}
                className={`${padBtn} absolute bottom-0 left-1/2 -translate-x-1/2 w-10 h-10 text-[9px] ${
                  hud.nearObstacle
                    ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                    : 'bg-[rgba(14,18,26,0.9)] border-emerald-400/60 text-emerald-200'
                }`}
                aria-label="A قفز"
              >
                <span className="leading-none">A</span>
                <span className="text-[7px] leading-none mt-0.5">{hud.nearObstacle ? 'حاجز!' : 'قفز'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
