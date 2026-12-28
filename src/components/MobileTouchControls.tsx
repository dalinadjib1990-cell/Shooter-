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
import type { PlayHudState, WeaponClass } from '../types';

interface MobileTouchControlsProps {
  hud: PlayHudState;
  weaponClass: WeaponClass;
  onMove: (x: number, y: number) => void;
  onSprint: (active: boolean) => void;
  onCrouch: (active: boolean) => void;
  onCrawl: (active: boolean) => void;
  onJump: () => void;
  onDodge: () => void;
  onBlock: (active: boolean) => void;
  onPunch: () => void;
  onKick: () => void;
  onCombo: () => void;
  onAim: (active: boolean) => void;
  onFireHold: (active: boolean) => void;
  onReload: () => void;
  onSwitchWeapon: () => void;
}

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  hud,
  weaponClass,
  onMove,
  onSprint,
  onCrouch,
  onCrawl,
  onJump,
  onDodge,
  onBlock,
  onPunch,
  onKick,
  onCombo,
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

  const btnBase =
    'select-none touch-none flex flex-col items-center justify-center rounded-full border text-[10px] font-bold transition-transform active:scale-95 cursor-pointer shadow-lg';

  return (
    <div
      dir="ltr"
      className="fixed inset-x-0 bottom-14 sm:bottom-16 z-20 pointer-events-none flex items-end justify-between px-3 sm:px-6 pb-2"
    >
      {/* LEFT CLUSTER: Analog Movement Joystick + Stance Toggles (Sprint, Crouch, Crawl) */}
      <div className="pointer-events-auto flex flex-col items-start gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSprint(!hud.isSprinting)}
            className={`${btnBase} w-11 h-11 ${
              hud.isSprinting
                ? 'bg-amber-500 border-amber-300 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.88)] border-white/15 text-slate-200'
            }`}
            aria-label="جري سريع"
          >
            <Wind className="w-4 h-4" />
            <span className="leading-none mt-0.5">جري</span>
          </button>
          <button
            type="button"
            onClick={() => onCrouch(!hud.isCrouching)}
            className={`${btnBase} w-11 h-11 ${
              hud.isCrouching
                ? 'bg-sky-500 border-sky-300 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.88)] border-white/15 text-slate-200'
            }`}
            aria-label="انحناء"
          >
            <Footprints className="w-3.5 h-3.5" />
            <span className="leading-none mt-0.5">انحناء</span>
          </button>
          <button
            type="button"
            onClick={() => onCrawl(!hud.isCrawling)}
            className={`${btnBase} w-11 h-11 ${
              hud.isCrawling
                ? 'bg-emerald-500 border-emerald-300 text-[#0c0f14]'
                : 'bg-[rgba(14,18,26,0.88)] border-white/15 text-slate-200'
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
          className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[rgba(14,18,26,0.78)] border-2 border-white/18 touch-none select-none flex items-center justify-center shadow-2xl"
          aria-label="عصا التحكم بالحركة"
        >
          <div className="w-10 h-10 rounded-full border border-white/10" />
          <div
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
            className="absolute w-12 h-12 rounded-full bg-amber-500/90 border-2 border-amber-200 shadow-lg pointer-events-none"
          />
        </div>
      </div>

      {/* RIGHT CLUSTER: Context-Aware Combat Buttons */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {/* Top utility row: Switch Weapon, Block, Dodge */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSwitchWeapon}
            className={`${btnBase} px-3 h-10 rounded-xl bg-[rgba(14,18,26,0.9)] border-amber-500/40 text-amber-300 flex-row gap-1.5`}
            aria-label="تبديل السلاح"
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>
              {weaponClass === 'unarmed' ? 'يدوي' : weaponClass === 'firearm' ? 'ناري' : 'سيف'}
            </span>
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
            className={`${btnBase} w-12 h-12 ${
              hud.isBlocking
                ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                : hud.counterReady
                  ? 'bg-sky-500/35 border-sky-300 text-sky-100'
                  : 'bg-[rgba(14,18,26,0.88)] border-white/15 text-slate-200'
            }`}
            aria-label="صد"
          >
            <Shield className="w-4 h-4" />
            <span className="leading-none mt-0.5">صد</span>
          </button>

          <button
            type="button"
            onClick={onDodge}
            className={`${btnBase} w-12 h-12 bg-[rgba(14,18,26,0.88)] border-white/15 text-slate-200`}
            aria-label="تفادي"
          >
            <Wind className="w-4 h-4" />
            <span className="leading-none mt-0.5">تفادي</span>
          </button>
        </div>

        {/* Main Context-Aware Action Cluster */}
        <div className="flex items-end gap-2.5">
          {/* Jump always accessible */}
          <button
            type="button"
            onClick={onJump}
            className={`${btnBase} w-12 h-12 bg-[rgba(14,18,26,0.88)] border-white/15 text-slate-200`}
            aria-label="قفز"
          >
            <ArrowUp className="w-4 h-4" />
            <span className="leading-none mt-0.5">قفز</span>
          </button>

          {weaponClass === 'firearm' ? (
            <>
              <button
                type="button"
                onClick={onReload}
                className={`${btnBase} w-12 h-12 ${
                  hud.reloading
                    ? 'bg-amber-500/30 border-amber-400 text-amber-200'
                    : 'bg-[rgba(14,18,26,0.88)] border-white/15 text-slate-200'
                }`}
                aria-label="إعادة تعبئة"
              >
                <RefreshCw className="w-4 h-4" />
                <span className="leading-none mt-0.5">تعبئة</span>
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
                className={`${btnBase} w-13 h-13 ${
                  hud.isAiming
                    ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                    : 'bg-[rgba(14,18,26,0.88)] border-sky-400/40 text-sky-200'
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
                className={`${btnBase} w-16 h-16 bg-amber-500 border-amber-200 text-[#0c0f14]`}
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
                onClick={onKick}
                className={`${btnBase} w-12 h-12 bg-[rgba(14,18,26,0.88)] border-white/15 text-slate-200`}
                aria-label="ركلة"
              >
                <Zap className="w-4 h-4" />
                <span className="leading-none mt-0.5">ركلة</span>
              </button>

              <button
                type="button"
                onClick={onCombo}
                className={`${btnBase} w-16 h-16 bg-amber-500 border-amber-200 text-[#0c0f14]`}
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
                onClick={onPunch}
                className={`${btnBase} w-13 h-13 ${
                  hud.counterReady
                    ? 'bg-sky-500 border-sky-200 text-[#0c0f14]'
                    : 'bg-[rgba(14,18,26,0.88)] border-white/18 text-white'
                }`}
                aria-label="لكمة"
              >
                <span className="text-[11px]">{hud.counterReady ? 'مضاد!' : 'لكمة'}</span>
              </button>

              <button
                type="button"
                onClick={onKick}
                className={`${btnBase} w-13 h-13 bg-[rgba(14,18,26,0.88)] border-amber-400/45 text-amber-200`}
                aria-label="ركلة كابويرا"
              >
                <Zap className="w-4 h-4" />
                <span className="leading-none mt-0.5">كابويرا</span>
              </button>

              <button
                type="button"
                onClick={onCombo}
                className={`${btnBase} w-16 h-16 bg-amber-500 border-amber-200 text-[#0c0f14]`}
                aria-label="كومبو قتالي"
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
