import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  Crosshair,
  Footprints,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Volume2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { WEAPON_ORDER, WEAPON_SPECS, type PlayHudState, type WeaponClass, type WeaponId } from '../types';

type ButtonScaleMode = 'sm' | 'md' | 'lg';

interface MobileTouchControlsProps {
  hud: PlayHudState;
  weaponClass: WeaponClass;
  weaponId: WeaponId;
  musicVolume: number;
  onMusicVolumeChange: (v: number) => void;
  touchSensitivity: number;
  onTouchSensitivityChange: (s: number) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onMove: (x: number, y: number) => void;
  onSprint: (active: boolean) => void;
  onCrouch: (active: boolean) => void;
  onCrawl: (active: boolean) => void;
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
}

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  hud,
  weaponClass,
  weaponId,
  musicVolume,
  onMusicVolumeChange,
  touchSensitivity,
  onTouchSensitivityChange,
  onSelectWeapon,
  onMove,
  onSprint,
  onCrouch,
  onCrawl,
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
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const attackHoldTimerRef = useRef<number | null>(null);
  const attackChargingRef = useRef(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [btnScale, setBtnScale] = useState<ButtonScaleMode>('md');

  const maxRadius = 42;
  const scaleFactor = btnScale === 'sm' ? 0.88 : btnScale === 'lg' ? 1.12 : 1.0;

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
    // Right is +X, Forward (up) is +Y
    onMove(dx / maxRadius, -dy / maxRadius);
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  // Smart Attack button: short tap = combo attack (1/2/3/timed/air), hold >= 260ms = heavy charged strike!
  const handleAttackDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    attackChargingRef.current = false;
    if (attackHoldTimerRef.current !== null) {
      window.clearTimeout(attackHoldTimerRef.current);
    }
    attackHoldTimerRef.current = window.setTimeout(() => {
      attackHoldTimerRef.current = null;
      attackChargingRef.current = true;
      onPowerChargeStart();
    }, 260);
  };

  const handleAttackUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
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

  const handleAttackCancel = () => {
    if (attackHoldTimerRef.current !== null) {
      window.clearTimeout(attackHoldTimerRef.current);
      attackHoldTimerRef.current = null;
    }
    if (attackChargingRef.current) {
      attackChargingRef.current = false;
      onPowerChargeCancel();
    }
  };

  const powerChargePct = Math.round((hud.powerCharge ?? 0) * 100);
  const isPowerCharging = hud.combatState === 'power_charge' || powerChargePct > 0;
  const btnBase =
    'select-none touch-none flex flex-col items-center justify-center rounded-full border font-bold transition-transform active:scale-95 cursor-pointer shadow-lg';

  return (
    <div
      dir="ltr"
      className="fixed inset-x-0 bottom-14 sm:bottom-16 z-20 pointer-events-none flex items-end justify-between px-2.5 sm:px-6 pb-2"
    >
      {/* LEFT CLUSTER: Analog Movement Joystick + Compact Stance Toggles */}
      <div className="pointer-events-auto flex flex-col items-start gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => onSprint(!hud.isSprinting)}
            className={`${btnBase} w-10 h-10 sm:w-11 sm:h-11 text-[9px] ${
              hud.isSprinting
                ? 'bg-amber-500 border-amber-300 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
            }`}
            aria-label="جري سريع"
          >
            <Wind className="w-3.5 h-3.5" />
            <span className="leading-none mt-0.5">جري</span>
          </button>
          <button
            type="button"
            onClick={() => onCrouch(!hud.isCrouching)}
            className={`${btnBase} w-10 h-10 sm:w-11 sm:h-11 text-[9px] ${
              hud.isCrouching
                ? 'bg-sky-500 border-sky-300 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
            }`}
            aria-label="انحناء"
          >
            <Footprints className="w-3.5 h-3.5" />
            <span className="leading-none mt-0.5">انحناء</span>
          </button>
          <button
            type="button"
            onClick={() => onCrawl(!hud.isCrawling)}
            className={`${btnBase} w-10 h-10 sm:w-11 sm:h-11 text-[10px] ${
              hud.isCrawling
                ? 'bg-emerald-500 border-emerald-300 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
            }`}
            aria-label="زحف"
          >
            <span className="leading-none">زحف</span>
          </button>
        </div>

        {/* Analog Joystick */}
        <div
          ref={padRef}
          onPointerDown={handleStickDown}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickUp}
          onPointerCancel={handleStickUp}
          className="relative w-26 h-26 sm:w-32 sm:h-32 rounded-full bg-[rgba(14,18,26,0.82)] border-2 border-white/18 touch-none select-none flex items-center justify-center shadow-2xl"
          aria-label="عصا التحكم بالحركة"
        >
          <div className="w-9 h-9 rounded-full border border-white/10" />
          <div
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
            className="absolute w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-amber-500/90 border-2 border-amber-200 shadow-lg pointer-events-none"
          />
        </div>
      </div>

      {/* RIGHT CLUSTER: Clean Weapon Strip + Settings Popover + 4 Main Melee Buttons (or Firearm Cluster) */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2 max-w-[68vw] relative">
        {/* Compact settings popover (joystick sensitivity, button scale, low-volume BGM slider) */}
        {settingsOpen && (
          <div
            dir="rtl"
            className="w-60 rounded-xl bg-[#0e121a] border border-white/15 p-3 shadow-2xl flex flex-col gap-2.5 text-[11px] text-slate-200"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
              <span className="font-bold text-amber-300">إعدادات التحكم والصوت</span>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span>حساسية عصا التحكم</span>
                <span className="tabular-nums text-amber-300">{touchSensitivity.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.6}
                step={0.1}
                value={touchSensitivity}
                onChange={(e) => onTouchSensitivityChange(Number(e.target.value))}
                className="accent-amber-500 h-1.5 cursor-pointer"
              />
            </label>

            <div className="flex items-center justify-between gap-2">
              <span>حجم الأزرار</span>
              <div className="flex items-center gap-1">
                {(['sm', 'md', 'lg'] as ButtonScaleMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setBtnScale(m)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer ${
                      btnScale === m
                        ? 'bg-amber-500 border-amber-200 text-[#0c0f14]'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    }`}
                  >
                    {m === 'sm' ? 'صغير' : m === 'md' ? 'متوسط' : 'كبير'}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Volume2 className="w-3 h-3 text-sky-300" />
                  موسيقى القتال (هادئة)
                </span>
                <span className="tabular-nums text-sky-300">{Math.round(musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.4}
                step={0.02}
                value={musicVolume}
                onChange={(e) => onMusicVolumeChange(Number(e.target.value))}
                className="accent-sky-400 h-1.5 cursor-pointer"
              />
            </label>
          </div>
        )}

        {/* Top row: compact weapon strip + tiny sensitivity/music button */}
        <div className="flex items-center gap-1.5 max-w-full">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSettingsOpen((v) => !v);
            }}
            className={`p-1.5 rounded-lg border cursor-pointer shrink-0 ${
              settingsOpen
                ? 'bg-amber-500 border-amber-200 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.9)] border-white/12 text-slate-200 hover:bg-white/10'
            }`}
            aria-label="إعدادات الحساسية والموسيقى"
            title="إعدادات التحكم والموسيقى"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          <div
            dir="rtl"
            className="flex items-center gap-1 overflow-x-auto max-w-full bg-[rgba(14,18,26,0.9)] border border-white/12 rounded-xl px-1.5 py-1 studio-scroll"
          >
            {WEAPON_ORDER.map((id) => {
              const sp = WEAPON_SPECS[id];
              const isActive = weaponId === id;
              const onBack = hud.backWeaponId === id && !isActive;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectWeapon(id);
                  }}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                    isActive
                      ? 'bg-amber-500 border-amber-200 text-[#0c0f14]'
                      : onBack
                        ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                        : 'bg-white/5 border-transparent text-slate-300 hover:bg-white/12'
                  }`}
                >
                  {sp.shortAr}
                  {onBack ? ' ⌂' : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Combo Chain Tag (shown strictly while chaining) */}
        {hud.comboChainName && hud.comboStep > 0 && weaponClass !== 'firearm' && (
          <div
            dir="rtl"
            className="px-2.5 py-0.5 rounded-lg bg-[rgba(14,18,26,0.92)] border border-amber-400/40 text-[10px] font-bold text-amber-300 tabular-nums"
          >
            {hud.comboChainName} ×{hud.comboStep}
          </div>
        )}

        {/* Main Action Cluster */}
        {weaponClass === 'firearm' ? (
          <div
            className="flex items-end gap-2 sm:gap-2.5 origin-bottom-right"
            style={{ transform: `scale(${scaleFactor})` }}
          >
            <button
              type="button"
              onClick={onJump}
              className={`${btnBase} w-11 h-11 text-[9px] ${
                hud.nearObstacle
                  ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                  : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
              }`}
              aria-label={hud.nearObstacle ? 'قفز فوق الحاجز' : 'قفز'}
            >
              <ArrowUp className="w-4 h-4" />
              <span className="leading-none mt-0.5">{hud.nearObstacle ? 'حاجز!' : 'قفز'}</span>
            </button>

            <button
              type="button"
              onClick={onDodge}
              className={`${btnBase} w-11 h-11 text-[9px] ${
                hud.dodgeIFrame
                  ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                  : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
              }`}
              aria-label="تفادي"
            >
              <Wind className="w-4 h-4" />
              <span className="leading-none mt-0.5">تفادي</span>
            </button>

            <button
              type="button"
              onClick={onGunplay}
              className={`${btnBase} w-11 h-11 text-[9px] bg-[rgba(14,18,26,0.9)] border-amber-400/40 text-amber-200`}
              aria-label="مناورة إطلاق"
            >
              <Zap className="w-4 h-4" />
              <span className="leading-none mt-0.5">مناورة</span>
            </button>

            <button
              type="button"
              onClick={onReload}
              className={`${btnBase} w-12 h-12 text-[9px] ${
                hud.reloading
                  ? 'bg-amber-500/30 border-amber-400 text-amber-200'
                  : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
              }`}
              aria-label="إعادة تعبئة"
            >
              <RefreshCw className="w-4 h-4" />
              <span className="leading-none mt-0.5 tabular-nums">
                {hud.reloading ? `${Math.round(hud.reloadProgress * 100)}%` : 'تعبئة'}
              </span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onAim(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onAim(false);
              }}
              onPointerLeave={() => onAim(false)}
              onPointerCancel={() => onAim(false)}
              className={`${btnBase} w-12 h-12 text-[9px] ${
                hud.isAiming
                  ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                  : 'bg-[rgba(14,18,26,0.9)] border-sky-400/40 text-sky-200'
              }`}
              aria-label="تصويب"
            >
              <Crosshair className="w-4 h-4" />
              <span className="leading-none mt-0.5">تصويب</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onFireHold(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onFireHold(false);
              }}
              onPointerLeave={() => onFireHold(false)}
              onPointerCancel={() => onFireHold(false)}
              className={`${btnBase} w-15 h-15 sm:w-16 sm:h-16 text-[11px] bg-amber-500 border-amber-200 text-[#0c0f14]`}
              aria-label="إطلاق نار"
            >
              <Crosshair className="w-6 h-6" />
              <span className="leading-none mt-0.5">نار</span>
            </button>
          </div>
        ) : (
          /* EXACTLY 4 Clean Main Buttons for Manual Melee Combat (Arc layout, zero clutter!) */
          <div
            className="grid grid-cols-2 gap-2.5 sm:gap-3 items-center justify-items-center origin-bottom-right"
            style={{ transform: `scale(${scaleFactor})` }}
          >
            {/* 1. القفز (Jump / Side Jump / Vault when near obstacle) */}
            <button
              type="button"
              onClick={onJump}
              className={`${btnBase} w-14 h-14 sm:w-15 sm:h-15 text-[10px] ${
                hud.nearObstacle
                  ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                  : 'bg-[rgba(14,18,26,0.92)] border-white/20 text-slate-100'
              }`}
              aria-label={hud.nearObstacle ? 'قفز فوق الحاجز' : 'قفز'}
            >
              <ArrowUp className="w-5 h-5" />
              <span className="leading-none mt-0.5">{hud.nearObstacle ? 'حاجز!' : 'قفز'}</span>
            </button>

            {/* 2. الحركة الخاصة (Special — varied Breakdance & Capoeira chains!) */}
            <button
              type="button"
              onClick={onSpecial}
              className={`${btnBase} w-14 h-14 sm:w-15 sm:h-15 text-[10px] bg-[rgba(14,18,26,0.92)] border-cyan-400/60 text-cyan-200`}
              aria-label="حركة خاصة (بريك دانس وكابويرا)"
            >
              <Sparkles className="w-5 h-5" />
              <span className="leading-none mt-0.5">خاصة</span>
            </button>

            {/* 3. الدفاع والتفادي (Defense/Dodge — tap/hold block, double-tap or directional dodge!) */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onDefensePress();
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onDefenseRelease();
              }}
              onPointerLeave={() => onDefenseRelease()}
              onPointerCancel={() => onDefenseRelease()}
              className={`${btnBase} w-14 h-14 sm:w-15 sm:h-15 text-[9px] ${
                hud.dodgeIFrame
                  ? 'bg-sky-400 border-white text-[#0c0f14]'
                  : hud.isBlocking
                    ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                    : hud.counterReady
                      ? 'bg-sky-500/35 border-sky-300 text-sky-100'
                      : 'bg-[rgba(14,18,26,0.92)] border-sky-400/45 text-sky-200'
              }`}
              aria-label="دفاع وتفادي (نقرتين أو مع اتجاه للتفادي)"
            >
              <Shield className="w-5 h-5" />
              <span className="leading-none mt-0.5">
                {hud.dodgeIFrame
                  ? 'حصانة!'
                  : hud.isBlocking
                    ? hud.blockLevel === 'low'
                      ? 'صد منخفض'
                      : 'صد'
                    : 'دفاع/تفادي'}
              </span>
            </button>

            {/* 4. الضرب (Primary Attack — tap 1/2/3/timed combo, hold for charged heavy strike, air attack!) */}
            <button
              type="button"
              onPointerDown={handleAttackDown}
              onPointerUp={handleAttackUp}
              onPointerLeave={handleAttackCancel}
              onPointerCancel={handleAttackCancel}
              className={`${btnBase} relative overflow-hidden w-17 h-17 sm:w-20 sm:h-20 text-[11px] ${
                isPowerCharging
                  ? 'bg-rose-500 border-amber-200 text-white scale-105'
                  : hud.counterReady
                    ? 'bg-sky-400 border-white text-[#0c0f14]'
                    : 'bg-amber-500 border-amber-200 text-[#0c0f14]'
              }`}
              aria-label="ضرب (نقرة كومبو، مطول ضربة ثقيلة، في الهواء ضربة هوائية)"
            >
              {isPowerCharging && (
                <div
                  className="absolute inset-x-0 bottom-0 bg-amber-300/45 pointer-events-none"
                  style={{ height: `${powerChargePct}%` }}
                />
              )}
              <Swords className="w-6 h-6 relative z-10" />
              <span className="leading-none mt-0.5 relative z-10 tabular-nums">
                {isPowerCharging
                  ? `${powerChargePct}%`
                  : hud.counterReady
                    ? 'مضاد!'
                    : hud.comboStep > 0
                      ? `ضرب ×${hud.comboStep}`
                      : weaponClass === 'melee'
                        ? 'خنجر'
                        : 'ضرب'}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
