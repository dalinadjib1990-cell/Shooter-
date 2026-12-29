import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  Crosshair,
  Footprints,
  RefreshCw,
  Repeat,
  Shield,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';
import { WEAPON_ORDER, WEAPON_SPECS, type PlayHudState, type WeaponClass, type WeaponId } from '../types';

interface MobileTouchControlsProps {
  hud: PlayHudState;
  weaponClass: WeaponClass;
  weaponId: WeaponId;
  onSelectWeapon: (id: WeaponId) => void;
  onMove: (x: number, y: number) => void;
  onSprint: (active: boolean) => void;
  onCrouch: (active: boolean) => void;
  onCrawl: (active: boolean) => void;
  onJump: () => void;
  onDodge: () => void;
  onBlock: (active: boolean) => void;
  onAttack: () => void;
  onPowerChargeStart: () => void;
  onPowerChargeRelease: () => void;
  onPowerChargeCancel: () => void;
  onGunplay: () => void;
  onAim: (active: boolean) => void;
  onFireHold: (active: boolean) => void;
  onReload: () => void;
  onSwitchWeapon: () => void;
}

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  hud,
  weaponClass,
  weaponId,
  onSelectWeapon,
  onMove,
  onSprint,
  onCrouch,
  onCrawl,
  onJump,
  onDodge,
  onBlock,
  onAttack,
  onPowerChargeStart,
  onPowerChargeRelease,
  onPowerChargeCancel,
  onGunplay,
  onAim,
  onFireHold,
  onReload,
  onSwitchWeapon,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const maxRadius = 42;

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

  const powerChargePct = Math.round((hud.powerCharge ?? 0) * 100);
  const powerCooldownSec = hud.powerCooldown ?? 0;
  const powerReady = powerCooldownSec <= 0.01;
  const isPowerCharging = hud.combatState === 'power_charge' || powerChargePct > 0;
  const btnBase =
    'select-none touch-none flex flex-col items-center justify-center rounded-full border text-[10px] font-bold transition-transform active:scale-95 cursor-pointer shadow-lg';

  return (
    <div
      dir="ltr"
      className="fixed inset-x-0 bottom-14 sm:bottom-16 z-20 pointer-events-none flex items-end justify-between px-2.5 sm:px-6 pb-2"
    >
      {/* LEFT CLUSTER: Analog Movement Joystick + Stance Toggles (Sprint, Crouch, Crawl) */}
      <div className="pointer-events-auto flex flex-col items-start gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => onSprint(!hud.isSprinting)}
            className={`${btnBase} w-10 h-10 sm:w-11 sm:h-11 ${
              hud.isSprinting
                ? 'bg-amber-500 border-amber-300 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
            }`}
            aria-label="جري سريع"
          >
            <Wind className="w-3.5 h-3.5" />
            <span className="leading-none mt-0.5 text-[9px]">جري</span>
          </button>
          <button
            type="button"
            onClick={() => onCrouch(!hud.isCrouching)}
            className={`${btnBase} w-10 h-10 sm:w-11 sm:h-11 ${
              hud.isCrouching
                ? 'bg-sky-500 border-sky-300 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
            }`}
            aria-label="انحناء"
          >
            <Footprints className="w-3.5 h-3.5" />
            <span className="leading-none mt-0.5 text-[9px]">انحناء</span>
          </button>
          <button
            type="button"
            onClick={() => onCrawl(!hud.isCrawling)}
            className={`${btnBase} w-10 h-10 sm:w-11 sm:h-11 ${
              hud.isCrawling
                ? 'bg-emerald-500 border-emerald-300 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
            }`}
            aria-label="زحف"
          >
            <span className="leading-none text-[10px]">زحف</span>
          </button>
        </div>

        {/* Analog Joystick */}
        <div
          ref={padRef}
          onPointerDown={handleStickDown}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickUp}
          onPointerCancel={handleStickUp}
          className="relative w-26 h-26 sm:w-32 sm:h-32 rounded-full bg-[rgba(14,18,26,0.8)] border-2 border-white/18 touch-none select-none flex items-center justify-center shadow-2xl"
          aria-label="عصا التحكم بالحركة"
        >
          <div className="w-9 h-9 rounded-full border border-white/10" />
          <div
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
            className="absolute w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-amber-500/90 border-2 border-amber-200 shadow-lg pointer-events-none"
          />
        </div>
      </div>

      {/* RIGHT CLUSTER: Context-Aware Full Combat Controls */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5 sm:gap-2 max-w-[66vw]">
        {/* Compact 7-weapon + unarmed switcher strip */}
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

        {/* Top utility row: Switch Weapon, High/Low Block, Jump/Vault */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onSwitchWeapon}
            className={`${btnBase} px-2.5 h-9 sm:h-10 rounded-xl bg-[rgba(14,18,26,0.92)] border-amber-500/45 text-amber-300 flex-row gap-1`}
            aria-label="تبديل السلاح"
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>{WEAPON_SPECS[weaponId].shortAr}</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onBlock(true);
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              onBlock(false);
            }}
            onPointerLeave={() => onBlock(false)}
            onPointerCancel={() => onBlock(false)}
            className={`${btnBase} px-2.5 h-10 sm:h-11 rounded-xl ${
              hud.isBlocking
                ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                : hud.counterReady
                  ? 'bg-sky-500/35 border-sky-300 text-sky-100'
                  : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
            }`}
            aria-label="صد"
          >
            <Shield className="w-3.5 h-3.5" />
            <span className="leading-none mt-0.5 text-[9px]">
              {hud.blockLevel === 'low' ? 'صد منخفض' : hud.blockLevel === 'high' ? 'صد عالٍ' : 'صد'}
            </span>
          </button>

          <button
            type="button"
            onClick={onJump}
            className={`${btnBase} w-11 h-11 ${
              hud.nearObstacle
                ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
            }`}
            aria-label={hud.nearObstacle ? 'قفز فوق الحاجز' : 'قفز'}
          >
            <ArrowUp className="w-4 h-4" />
            <span className="leading-none mt-0.5 text-[9px]">{hud.nearObstacle ? 'حاجز!' : 'قفز'}</span>
          </button>
        </div>

        {/* Active Combo Chain Tag (compact, only shown when chaining) */}
        {hud.comboChainName && hud.comboStep > 0 && weaponClass !== 'firearm' && (
          <div
            dir="rtl"
            className="px-2.5 py-0.5 rounded-lg bg-[rgba(14,18,26,0.9)] border border-amber-400/40 text-[10px] font-bold text-amber-300 tabular-nums"
          >
            {hud.comboChainName} ×{hud.comboStep}
          </div>
        )}

        {/* Main Context-Aware Action Cluster */}
        <div className="flex items-end gap-2 sm:gap-2.5">
          {weaponClass === 'firearm' ? (
            <>
              <button
                type="button"
                onClick={onDodge}
                className={`${btnBase} w-11 h-11 ${
                  hud.dodgeIFrame
                    ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                    : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
                }`}
                aria-label="تفادي"
              >
                <Wind className="w-4 h-4" />
                <span className="leading-none mt-0.5 text-[9px]">تفادي</span>
              </button>

              <button
                type="button"
                onClick={onGunplay}
                className={`${btnBase} w-12 h-12 bg-[rgba(14,18,26,0.9)] border-amber-400/40 text-amber-200`}
                aria-label="مناورة إطلاق"
              >
                <Zap className="w-4 h-4" />
                <span className="leading-none mt-0.5 text-[9px]">مناورة</span>
              </button>

              <button
                type="button"
                onClick={onReload}
                className={`${btnBase} w-12 h-12 ${
                  hud.reloading
                    ? 'bg-amber-500/30 border-amber-400 text-amber-200'
                    : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
                }`}
                aria-label="إعادة تعبئة"
              >
                <RefreshCw className="w-4 h-4" />
                <span className="leading-none mt-0.5 text-[9px] tabular-nums">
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
                className={`${btnBase} w-12 h-12 ${
                  hud.isAiming
                    ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                    : 'bg-[rgba(14,18,26,0.9)] border-sky-400/40 text-sky-200'
                }`}
                aria-label="تصويب"
              >
                <Crosshair className="w-4 h-4" />
                <span className="leading-none mt-0.5 text-[9px]">تصويب</span>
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
                className={`${btnBase} w-15 h-15 sm:w-16 sm:h-16 bg-amber-500 border-amber-200 text-[#0c0f14]`}
                aria-label="إطلاق نار"
              >
                <Crosshair className="w-6 h-6" />
                <span className="leading-none mt-0.5 text-[11px]">نار</span>
              </button>
            </>
          ) : (
            /* Streamlined 3-Button Tekken Core: Dodge + Power (Hold to Charge) + Contextual Attack */
            <>
              <button
                type="button"
                onClick={onDodge}
                className={`${btnBase} w-13 h-13 sm:w-14 sm:h-14 ${
                  hud.dodgeIFrame
                    ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                    : 'bg-[rgba(14,18,26,0.92)] border-sky-400/45 text-sky-200'
                }`}
                aria-label="تفادي اتجاهي"
              >
                <Wind className="w-4 h-4" />
                <span className="leading-none mt-0.5 text-[9px]">
                  {hud.dodgeIFrame ? 'حصانة!' : 'تفادي'}
                </span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onPowerChargeStart();
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  onPowerChargeRelease();
                }}
                onPointerLeave={() => onPowerChargeCancel()}
                onPointerCancel={() => onPowerChargeCancel()}
                disabled={!powerReady && !isPowerCharging}
                className={`${btnBase} relative overflow-hidden w-14 h-14 sm:w-15 sm:h-15 ${
                  isPowerCharging
                    ? 'bg-rose-500 border-amber-200 text-white scale-105'
                    : powerReady
                      ? 'bg-[rgba(14,18,26,0.92)] border-rose-400/60 text-rose-200'
                      : 'bg-[rgba(14,18,26,0.65)] border-white/10 text-slate-400 opacity-75'
                }`}
                aria-label="ضربة قوية (اضغط مطولاً للشحن)"
              >
                {isPowerCharging && (
                  <div
                    className="absolute inset-x-0 bottom-0 bg-amber-400/45 pointer-events-none"
                    style={{ height: `${powerChargePct}%` }}
                  />
                )}
                <Zap className="w-4 h-4 relative z-10" />
                <span className="leading-none mt-0.5 text-[9px] relative z-10 tabular-nums">
                  {isPowerCharging
                    ? `${powerChargePct}%`
                    : powerReady
                      ? 'قوية'
                      : `${powerCooldownSec.toFixed(1)}ث`}
                </span>
              </button>

              <button
                type="button"
                onClick={onAttack}
                className={`${btnBase} w-16 h-16 sm:w-18 sm:h-18 ${
                  hud.counterReady
                    ? 'bg-sky-400 border-white text-[#0c0f14]'
                    : 'bg-amber-500 border-amber-200 text-[#0c0f14]'
                }`}
                aria-label="هجوم كومبو سياقي"
              >
                <Swords className="w-6 h-6" />
                <span className="leading-none mt-0.5 text-[11px] tabular-nums">
                  {hud.counterReady
                    ? 'مضاد!'
                    : hud.comboStep > 0
                      ? `هجوم ×${hud.comboStep}`
                      : weaponClass === 'melee'
                        ? 'خنجر'
                        : 'هجوم'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
