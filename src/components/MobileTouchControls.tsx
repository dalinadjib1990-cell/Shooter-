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
  onPunch: () => void;
  onElbow: () => void;
  onKick: () => void;
  onTripleKick: () => void;
  onBreakdance: () => void;
  onGunplay: () => void;
  onCombo: () => void;
  onAim: (active: boolean) => void;
  onFireHold: (active: boolean) => void;
  onLook: (dx: number, dy: number) => void;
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
  onPunch,
  onElbow,
  onKick,
  onTripleKick,
  onBreakdance,
  onGunplay,
  onCombo,
  onAim,
  onFireHold,
  onLook,
  onReload,
  onSwitchWeapon,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const kickHoldTimerRef = useRef<number | null>(null);
  const kickLongFiredRef = useRef(false);
  const [kickHolding, setKickHolding] = useState(false);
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

  // The fire finger keeps shooting wherever it slides, and dragging it turns the aim
  const fireRef = useRef<{ id: number; x: number; y: number } | null>(null);
  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (fireRef.current) return;
    fireRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    onFireHold(true);
  };
  const handleFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const last = fireRef.current;
    if (!last || last.id !== e.pointerId) return;
    onLook(e.clientX - last.x, e.clientY - last.y);
    last.x = e.clientX;
    last.y = e.clientY;
  };
  const handleFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (fireRef.current?.id !== e.pointerId) return;
    fireRef.current = null;
    onFireHold(false);
  };

  // Hold Kick >= 320ms => automatic Triple Kick Combo! Tap => alternating Capoeira / Flying Kick.
  const handleKickDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    kickLongFiredRef.current = false;
    setKickHolding(true);
    if (kickHoldTimerRef.current !== null) window.clearTimeout(kickHoldTimerRef.current);
    kickHoldTimerRef.current = window.setTimeout(() => {
      kickLongFiredRef.current = true;
      setKickHolding(false);
      onTripleKick();
    }, 320);
  };

  const handleKickUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (kickHoldTimerRef.current !== null) {
      window.clearTimeout(kickHoldTimerRef.current);
      kickHoldTimerRef.current = null;
    }
    setKickHolding(false);
    if (!kickLongFiredRef.current) {
      onKick();
    }
  };

  const handleKickCancel = () => {
    if (kickHoldTimerRef.current !== null) {
      window.clearTimeout(kickHoldTimerRef.current);
      kickHoldTimerRef.current = null;
    }
    setKickHolding(false);
  };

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

        {/* Top utility row: Switch Weapon, Breakdance, Block, Dodge */}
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
            onClick={onBreakdance}
            className={`${btnBase} px-2.5 h-9 sm:h-10 rounded-xl bg-[rgba(14,18,26,0.92)] border-sky-400/50 text-sky-200`}
            aria-label="بريك دانس قتالي"
          >
            <span>بريك دانس</span>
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
            className={`${btnBase} w-11 h-11 ${
              hud.isBlocking
                ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                : hud.counterReady
                  ? 'bg-sky-500/35 border-sky-300 text-sky-100'
                  : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
            }`}
            aria-label="صد"
          >
            <Shield className="w-3.5 h-3.5" />
            <span className="leading-none mt-0.5 text-[9px]">صد</span>
          </button>

          <button
            type="button"
            onClick={onDodge}
            className={`${btnBase} w-11 h-11 bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200`}
            aria-label="تفادي"
          >
            <Wind className="w-3.5 h-3.5" />
            <span className="leading-none mt-0.5 text-[9px]">تفادي</span>
          </button>
        </div>

        {/* Middle specialty row for unarmed (Elbow + Triple-Kick tip) */}
        {weaponClass === 'unarmed' && (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onElbow}
              className={`${btnBase} px-3 h-9 rounded-xl bg-[rgba(14,18,26,0.92)] border-rose-400/45 text-rose-200`}
              aria-label="ضربة كوع"
            >
              <span>ضربة كوع</span>
            </button>
            <button
              type="button"
              onClick={onPunch}
              className={`${btnBase} px-3 h-9 rounded-xl ${
                hud.counterReady
                  ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                  : 'bg-[rgba(14,18,26,0.92)] border-white/20 text-white'
              }`}
              aria-label="لكمات متتابعة"
            >
              <span>{hud.counterReady ? 'مضاد بالكوع!' : 'لكمات'}</span>
            </button>
          </div>
        )}

        {/* Main Context-Aware Action Cluster */}
        <div className="flex items-end gap-2 sm:gap-2.5">
          {/* Jump / Vault over obstacle */}
          <button
            type="button"
            onClick={onJump}
            className={`${btnBase} w-12 h-12 ${
              hud.nearObstacle
                ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.9)] border-white/15 text-slate-200'
            }`}
            aria-label={hud.nearObstacle ? 'قفز فوق الحاجز' : 'قفز'}
          >
            <ArrowUp className="w-4 h-4" />
            <span className="leading-none mt-0.5 text-[9px]">{hud.nearObstacle ? 'حاجز!' : 'قفز'}</span>
          </button>

          {weaponClass === 'firearm' ? (
            <>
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
                  onAim(!hud.isAiming);
                }}
                aria-pressed={hud.isAiming}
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
                onPointerDown={handleFireDown}
                onPointerMove={handleFireMove}
                onPointerUp={handleFireUp}
                onPointerCancel={handleFireUp}
                onLostPointerCapture={handleFireUp}
                className={`${btnBase} w-15 h-15 sm:w-16 sm:h-16 bg-amber-500 border-amber-200 text-[#0c0f14]`}
                aria-label="إطلاق نار"
              >
                <Crosshair className="w-6 h-6" />
                <span className="leading-none mt-0.5 text-[11px]">نار</span>
              </button>
            </>
          ) : weaponClass === 'melee' ? (
            <>
              <button
                type="button"
                onPointerDown={handleKickDown}
                onPointerUp={handleKickUp}
                onPointerLeave={handleKickCancel}
                onPointerCancel={handleKickCancel}
                className={`${btnBase} w-13 h-13 ${
                  kickHolding || hud.tripleKickActive
                    ? 'bg-amber-400 border-white text-[#0c0f14] scale-105'
                    : 'bg-[rgba(14,18,26,0.9)] border-amber-400/50 text-amber-200'
                }`}
                aria-label="ركلة (اضغط مطولاً لركلة ثلاثية)"
              >
                <Zap className="w-4 h-4" />
                <span className="leading-none mt-0.5 text-[9px]">
                  {kickHolding ? 'ثلاثية...' : 'ركل / ×3'}
                </span>
              </button>

              <button
                type="button"
                onClick={onCombo}
                className={`${btnBase} w-15 h-15 sm:w-16 sm:h-16 bg-amber-500 border-amber-200 text-[#0c0f14]`}
                aria-label="ضربة سيف وكومبو"
              >
                <Swords className="w-6 h-6" />
                <span className="leading-none mt-0.5 text-[11px]">
                  {hud.comboStep > 0 ? `سيف ${hud.comboStep}` : 'سيف'}
                </span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onPointerDown={handleKickDown}
                onPointerUp={handleKickUp}
                onPointerLeave={handleKickCancel}
                onPointerCancel={handleKickCancel}
                className={`${btnBase} w-14 h-14 ${
                  kickHolding || hud.tripleKickActive
                    ? 'bg-amber-400 border-white text-[#0c0f14] scale-105'
                    : 'bg-[rgba(14,18,26,0.92)] border-amber-400/55 text-amber-200'
                }`}
                aria-label="ركل بالأرجل — اضغط مطولاً لركلة ثلاثية"
              >
                <Zap className="w-4 h-4" />
                <span className="leading-none mt-0.5 text-[9px]">
                  {kickHolding || hud.tripleKickActive ? 'ثلاثية!' : 'ركل / ×3'}
                </span>
              </button>

              <button
                type="button"
                onClick={onCombo}
                className={`${btnBase} w-15 h-15 sm:w-16 sm:h-16 bg-amber-500 border-amber-200 text-[#0c0f14]`}
                aria-label="كومبو قتالي شامل"
              >
                <Swords className="w-6 h-6" />
                <span className="leading-none mt-0.5 text-[11px]">
                  {hud.comboStep > 0 ? `كومبو ${hud.comboStep}` : 'كومبو'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
