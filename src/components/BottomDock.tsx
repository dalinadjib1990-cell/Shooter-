import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Play,
  Pause,
  Upload,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Bone,
  Grid,
  Sparkles,
  Volume2,
  VolumeX,
  RefreshCw,
  Trash2,
  Crosshair,
  Swords,
  ShieldCheck,
} from 'lucide-react';
import {
  AUDIO_SLOT_LABELS_AR,
  CATEGORY_LABELS_AR,
  SLOT_LABELS_AR,
  WEAPON_ORDER,
  WEAPON_SPECS,
  type AnimCategory,
  type AnimationSlot,
  type AudioSlot,
  type CameraPreset,
  type RetargetMode,
  type SceneSnapshot,
  type WeaponClass,
  type WeaponId,
} from '../types';

type DockTab = 'character' | 'animations' | 'play';

interface BottomDockProps {
  snapshot: SceneSnapshot;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onImportCharacter: () => void;
  onImportMotion: (slot?: AnimationSlot) => void;
  onLoadDesertWarrior: () => void;
  onLoadSniper: () => void;
  onImportWeapon: (slot: 'firearm' | 'melee') => void;
  onClearWeapon: (slot: 'firearm' | 'melee') => void;
  onRotateWeapon: (slot: 'firearm' | 'melee') => void;
  onSelectWeaponClass: (cls: WeaponClass) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onImportAudio: (slot: AudioSlot) => void;
  onClearAudio: (slot: AudioSlot) => void;
  onSelectClip: (id: string) => void;
  onRemoveClip: (id: string) => void;
  onChangeClipSlot: (id: string, slot: AnimationSlot) => void;
  onTogglePlay: () => void;
  onSpeedChange: (speed: number) => void;
  onMotionAmplitudeChange: (value: number) => void;
  onAutoRotateChange: (enabled: boolean) => void;
  onSkeletonChange: (enabled: boolean) => void;
  onWireframeChange: (enabled: boolean) => void;
  onDoubleSidedChange: (enabled: boolean) => void;
  onGroundSnapChange: (enabled: boolean) => void;
  onFacingChange: (deg: number) => void;
  onRetargetModeChange: (mode: RetargetMode) => void;
  onCameraPreset: (preset: CameraPreset) => void;
  onZoom: (factor: number) => void;
  onVfxIntensity: (value: number) => void;
  onTriggerShoot: () => void;
  onTriggerMelee: () => void;
  onTriggerElbow: () => void;
  onTriggerKick: () => void;
  onTriggerTripleKick: () => void;
  onTriggerBreakdance: () => void;
  onTriggerHit: () => void;
  onTriggerDeath: () => void;
  onRespawn: () => void;
  onResetTargets: () => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
}

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'iso', label: 'منظور' },
  { id: 'front', label: 'أمام' },
  { id: 'side', label: 'جانب' },
  { id: 'back', label: 'خلف' },
  { id: 'top', label: 'علوي' },
  { id: 'closeup', label: 'قريب' },
];

const FACING_OPTIONS = [0, 90, 180, 270];

export const BottomDock: React.FC<BottomDockProps> = ({
  snapshot,
  collapsed,
  onToggleCollapsed,
  onImportCharacter,
  onImportMotion,
  onLoadDesertWarrior,
  onLoadSniper,
  onImportWeapon,
  onClearWeapon,
  onRotateWeapon,
  onSelectWeaponClass,
  onSelectWeapon,
  onImportAudio,
  onClearAudio,
  onSelectClip,
  onRemoveClip,
  onChangeClipSlot,
  onTogglePlay,
  onSpeedChange,
  onMotionAmplitudeChange,
  onAutoRotateChange,
  onSkeletonChange,
  onWireframeChange,
  onDoubleSidedChange,
  onGroundSnapChange,
  onFacingChange,
  onRetargetModeChange,
  onCameraPreset,
  onZoom,
  onVfxIntensity,
  onTriggerShoot,
  onTriggerMelee,
  onTriggerElbow,
  onTriggerKick,
  onTriggerTripleKick,
  onTriggerBreakdance,
  onTriggerHit,
  onTriggerDeath,
  onRespawn,
  onResetTargets,
  onToggleMute,
  onToggleTouchControls,
}) => {
  const [activeTab, setActiveTab] = useState<DockTab>('animations');
  const [uploadSlot, setUploadSlot] = useState<AnimationSlot>('custom');
  const [catFilter, setCatFilter] = useState<'all' | AnimCategory>('all');

  const currentTab: DockTab = snapshot.mode === 'play' ? 'play' : activeTab;
  const filteredClips =
    catFilter === 'all'
      ? snapshot.clips
      : snapshot.clips.filter((c) => c.category === catFilter);

  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(960px,95vw)] transition-transform duration-200 ${
        collapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
      }`}
    >
      {/* Top Collapse Handle + Tabs */}
      <div className="flex items-end justify-between gap-2 px-1 sm:px-2">
        <div className="flex items-center gap-1 bg-[rgba(14,18,26,0.94)] border border-white/10 border-b-0 rounded-t-xl px-1 pt-1.5 pb-1 min-w-0">
          {snapshot.mode === 'studio' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('character');
                  if (collapsed) onToggleCollapsed();
                }}
                className={`px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currentTab === 'character'
                    ? 'bg-amber-500 text-[#0c0f14]'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                الشخصية
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('animations');
                  if (collapsed) onToggleCollapsed();
                }}
                className={`px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currentTab === 'animations'
                    ? 'bg-amber-500 text-[#0c0f14]'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                الحركات ({snapshot.clips.length})
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (collapsed) onToggleCollapsed();
              }}
              className="px-3 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg bg-amber-500 text-[#0c0f14] whitespace-nowrap shrink-0"
            >
              إعدادات اللعب
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? 'إظهار لوحة التحكم' : 'إخفاء لوحة التحكم'}
          className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold bg-[rgba(14,18,26,0.94)] border border-white/10 border-b-0 rounded-t-xl text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{collapsed ? 'إظهار' : 'إخفاء'}</span>
        </button>
      </div>

      {/* Main Dock Panel (solid semi-opaque surface, NO backdrop-blur over WebGL) */}
      <div className="bg-[rgba(14,18,26,0.94)] border border-white/10 rounded-b-xl rounded-tl-xl shadow-2xl px-3 sm:px-4 py-3">
        {currentTab === 'character' && (
          <div className="space-y-3">
            {/* Row 1: Upload / Reset + Integrity Info + Facing */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onLoadDesertWarrior}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    snapshot.activePreset === 'desert_warrior'
                      ? 'bg-amber-500 text-[#0c0f14]'
                      : 'bg-white/10 hover:bg-white/18 text-amber-200'
                  }`}
                >
                  محارب الصحراء
                </button>
                <button
                  type="button"
                  onClick={onLoadSniper}
                  className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    snapshot.activePreset === 'sniper'
                      ? 'bg-amber-500 text-[#0c0f14]'
                      : 'bg-white/8 hover:bg-white/15 text-slate-200'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>القناص (الواجهة)</span>
                </button>
                <button
                  type="button"
                  onClick={onImportCharacter}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white/8 hover:bg-white/15 border border-white/10 text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>رفع شخصية 3D</span>
                </button>
                <button
                  type="button"
                  onClick={() => onImportWeapon('firearm')}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3 h-3" />
                  <span>سلاح ناري</span>
                </button>
                <button
                  type="button"
                  onClick={() => onImportWeapon('melee')}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Swords className="w-3 h-3" />
                  <span>سلاح أبيض</span>
                </button>
                {(snapshot.customWeaponNames.firearm || snapshot.customWeaponNames.melee) && (
                  <div className="flex items-center gap-1 text-[11px] text-slate-300">
                    {snapshot.customWeaponNames.firearm && (
                      <span className="flex items-center gap-1 bg-white/6 px-2 py-1 rounded">
                        {snapshot.customWeaponNames.firearm}
                        <button type="button" onClick={() => onRotateWeapon('firearm')} className="text-amber-300 hover:text-amber-200 cursor-pointer" title="تدوير السلاح">↻</button>
                        <button type="button" onClick={() => onClearWeapon('firearm')} className="text-red-300 hover:text-red-200 cursor-pointer" title="إزالة السلاح">×</button>
                      </span>
                    )}
                    {snapshot.customWeaponNames.melee && (
                      <span className="flex items-center gap-1 bg-white/6 px-2 py-1 rounded">
                        {snapshot.customWeaponNames.melee}
                        <button type="button" onClick={() => onRotateWeapon('melee')} className="text-sky-300 hover:text-sky-200 cursor-pointer" title="تدوير السلاح">↻</button>
                        <button type="button" onClick={() => onClearWeapon('melee')} className="text-red-300 hover:text-red-200 cursor-pointer" title="إزالة السلاح">×</button>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Quiet unboxed metadata (zero pills) */}
              <div className="flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="text-slate-200 font-semibold">نسب أصلية 1:1:1</span>
                <span aria-hidden="true">·</span>
                <span>{snapshot.character.format}</span>
                <span aria-hidden="true">·</span>
                <span>{snapshot.character.boneCount} عظمة</span>
                <span aria-hidden="true">·</span>
                <span>{snapshot.character.mappedBones.length} متوافقة</span>
                <span aria-hidden="true">·</span>
                <span>{snapshot.character.triangleCount.toLocaleString('en-US')} مثلث</span>
              </div>

              {/* Facing Rotation Offset */}
              <div className="flex items-center gap-1 bg-white/5 rounded-lg p-1">
                <span className="text-[11px] text-slate-400 px-1.5">اتجاه:</span>
                {FACING_OPTIONS.map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => onFacingChange(deg)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded transition-colors tabular-nums cursor-pointer ${
                      snapshot.facingOffsetDeg === deg
                        ? 'bg-amber-500 text-[#0c0f14]'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2: Display Toggles + Camera Presets + Zoom */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/8">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onAutoRotateChange(!snapshot.autoRotate)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    snapshot.autoRotate
                      ? 'bg-amber-500/18 border-amber-500/50 text-amber-300'
                      : 'bg-white/5 border-white/8 text-slate-300 hover:text-white'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>دوران تلقائي</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSkeletonChange(!snapshot.showSkeleton)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    snapshot.showSkeleton
                      ? 'bg-sky-500/18 border-sky-500/50 text-sky-300'
                      : 'bg-white/5 border-white/8 text-slate-300 hover:text-white'
                  }`}
                >
                  <Bone className="w-3.5 h-3.5" />
                  <span>العظام</span>
                </button>
                <button
                  type="button"
                  onClick={() => onWireframeChange(!snapshot.showWireframe)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    snapshot.showWireframe
                      ? 'bg-sky-500/18 border-sky-500/50 text-sky-300'
                      : 'bg-white/5 border-white/8 text-slate-300 hover:text-white'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" />
                  <span>الشبكة</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDoubleSidedChange(!snapshot.doubleSided)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    snapshot.doubleSided
                      ? 'bg-white/15 border-white/25 text-white'
                      : 'bg-white/5 border-white/8 text-slate-400 hover:text-white'
                  }`}
                >
                  وجهان للمضلعات
                </button>
                <button
                  type="button"
                  onClick={() => onGroundSnapChange(!snapshot.groundSnap)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    snapshot.groundSnap
                      ? 'bg-white/15 border-white/25 text-white'
                      : 'bg-white/5 border-white/8 text-slate-400 hover:text-white'
                  }`}
                >
                  تثبيت بالأرض
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-0.5 bg-white/5 rounded-lg p-1">
                  {CAMERA_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onCameraPreset(p.id)}
                      className="px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-white hover:bg-white/10 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onZoom(0.78)}
                  aria-label="تكبير"
                  title="تكبير"
                  className="p-1.5 rounded-lg bg-white/6 hover:bg-white/14 text-slate-200 transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onZoom(1.28)}
                  aria-label="تصغير"
                  title="تصغير"
                  className="p-1.5 rounded-lg bg-white/6 hover:bg-white/14 text-slate-200 transition-colors cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {currentTab === 'animations' && (
          <div className="space-y-3">
            {/* Row 1: Upload Motion + Retarget Mode + Playback Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <select
                  value={uploadSlot}
                  onChange={(e) => setUploadSlot(e.target.value as AnimationSlot)}
                  aria-label="تحديد نوع الحركة"
                  className="bg-[#1b2230] border border-white/12 text-xs text-slate-200 rounded-lg px-2.5 py-2 outline-none cursor-pointer"
                >
                  <option value="custom">تعرف تلقائي</option>
                  <option value="walk">مشي</option>
                  <option value="run">جري</option>
                  <option value="idle">وقوف</option>
                  <option value="shoot">إطلاق نار</option>
                  <option value="melee">قتال قريب</option>
                  <option value="jump">قفز</option>
                </select>
                <button
                  type="button"
                  onClick={() => onImportMotion(uploadSlot)}
                  className="flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0c0f14] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>إضافة حركة (FBX / GLB)</span>
                </button>
              </div>

              {/* Retarget Mode Toggle */}
              <div className="flex items-center gap-1 bg-white/5 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => onRetargetModeChange('safe')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    snapshot.retargetMode === 'safe'
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  تكييف ذكي (دون تشوه)
                </button>
                <button
                  type="button"
                  onClick={() => onRetargetModeChange('direct')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    snapshot.retargetMode === 'direct'
                      ? 'bg-white/16 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  مباشر
                </button>
              </div>

              {/* Playback + Speed + Instant VFX triggers */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onTogglePlay}
                  aria-label={snapshot.isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/18 text-white transition-colors cursor-pointer"
                >
                  {snapshot.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <div className="flex items-center gap-2 min-w-[115px]">
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">السرعة</span>
                  <input
                    type="range"
                    min={0.2}
                    max={2.2}
                    step={0.1}
                    value={snapshot.playbackSpeed}
                    onChange={(e) => onSpeedChange(parseFloat(e.target.value))}
                    className="studio-slider w-16"
                  />
                  <span className="text-[11px] text-slate-300 tabular-nums w-7 text-center">
                    {snapshot.playbackSpeed.toFixed(1)}×
                  </span>
                </div>
                {snapshot.poseReport && (
                  <div className="flex items-center gap-2 min-w-[130px]">
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">مدى الحركة</span>
                    <input
                      type="range"
                      min={0}
                      max={1.0}
                      step={0.05}
                      value={snapshot.motionAmplitude}
                      onChange={(e) => onMotionAmplitudeChange(parseFloat(e.target.value))}
                      className="studio-slider w-16"
                    />
                    <span className="text-[11px] text-amber-300 tabular-nums w-8 text-center">
                      {Math.round(snapshot.motionAmplitude * 100)}%
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={onTriggerShoot}
                  title="تجربة وميض الإطلاق"
                  className="flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold rounded-lg bg-amber-500/15 hover:bg-amber-500/28 border border-amber-500/40 text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>نار</span>
                </button>
                <button
                  type="button"
                  onClick={onTriggerElbow}
                  title="تجربة ضربة الكوع"
                  className="px-2 py-1.5 text-[11px] font-semibold rounded-lg bg-rose-500/15 hover:bg-rose-500/28 border border-rose-400/40 text-rose-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  كوع
                </button>
                <button
                  type="button"
                  onClick={onTriggerKick}
                  title="تجربة ركلة كابويرا"
                  className="px-2 py-1.5 text-[11px] font-semibold rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  كابويرا
                </button>
                <button
                  type="button"
                  onClick={onTriggerTripleKick}
                  title="تجربة الركلة الثلاثية"
                  className="px-2 py-1.5 text-[11px] font-semibold rounded-lg bg-amber-500/18 hover:bg-amber-500/30 border border-amber-400/45 text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  ×3 ركلات
                </button>
                <button
                  type="button"
                  onClick={onTriggerBreakdance}
                  title="تجربة بريك دانس القتالي"
                  className="px-2 py-1.5 text-[11px] font-semibold rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  بريك دانس
                </button>
                <button
                  type="button"
                  onClick={onTriggerMelee}
                  title="تجربة سلسلة الكومبو القتالي"
                  className="flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold rounded-lg bg-white/8 hover:bg-white/16 border border-white/12 text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>كومبو</span>
                </button>
              </div>
            </div>

            {/* Weapon Class & Category Filter Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/6">
              <div className="flex items-center gap-1 overflow-x-auto studio-scroll">
                <button
                  type="button"
                  onClick={() => setCatFilter('all')}
                  className={`px-2 py-1 text-[10px] font-semibold rounded whitespace-nowrap shrink-0 cursor-pointer ${
                    catFilter === 'all' ? 'bg-amber-500 text-[#0c0f14]' : 'bg-white/6 text-slate-300 hover:bg-white/12'
                  }`}
                >
                  الكل ({snapshot.clips.length})
                </button>
                {(['movement', 'unarmed', 'combo', 'weapon', 'reaction', 'excluded'] as AnimCategory[]).map((cat) => {
                  const count = snapshot.clips.filter((c) => c.category === cat).length;
                  if (count === 0) return null;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCatFilter(cat)}
                      className={`px-2 py-1 text-[10px] font-semibold rounded whitespace-nowrap shrink-0 cursor-pointer ${
                        catFilter === cat
                          ? cat === 'excluded'
                            ? 'bg-red-500/80 text-white'
                            : 'bg-amber-500 text-[#0c0f14]'
                          : 'bg-white/6 text-slate-300 hover:bg-white/12'
                      }`}
                    >
                      {CATEGORY_LABELS_AR[cat]} ({count})
                    </button>
                  );
                })}
              </div>

              {snapshot.activePreset === 'desert_warrior' && (
                <div className="flex items-center gap-1 overflow-x-auto max-w-full bg-white/5 rounded-lg p-0.5 studio-scroll">
                  {WEAPON_ORDER.map((id) => {
                    const sp = WEAPON_SPECS[id];
                    const active = snapshot.weaponId === id;
                    const onBack = snapshot.backWeaponId === id && !active;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectWeapon(id)}
                        className={`px-2 py-1 text-[10px] font-semibold rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-amber-500 text-[#0c0f14]'
                            : onBack
                              ? 'bg-sky-500/20 text-sky-200'
                              : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {sp.shortAr}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pose Analysis Quiet Strip (when a walking-pose mesh was auto-rigged) */}
            {snapshot.poseReport && (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 tabular-nums pt-2 border-t border-white/6">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="text-slate-200 font-semibold">
                  قراءة الوضعية: {snapshot.poseReport.poseType === 'walking' ? 'مشي' : 'وقوف'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  الرجل الأمامية: {snapshot.poseReport.frontLeg === 'left' ? 'اليسرى' : snapshot.poseReport.frontLeg === 'right' ? 'اليمنى' : 'متوازية'}
                </span>
                <span aria-hidden="true">·</span>
                <span>امتداد الخطوة: {snapshot.poseReport.strideLengthMeters}m</span>
                {snapshot.poseReport.hasRigidWeapon && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300">
                      تثبيت القناصة ({snapshot.poseReport.weaponSide === 'right' ? 'يمين' : 'يسار'})
                    </span>
                  </>
                )}
                {snapshot.poseReport.matchedPhasePct > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>تطابق الدورة: {snapshot.poseReport.matchedPhasePct}%</span>
                  </>
                )}
              </div>
            )}

            {/* Row 2: Horizontal Scrollable Clip Strip */}
            <div className="flex items-center gap-2 overflow-x-auto studio-scroll pt-2 border-t border-white/8 pb-0.5">
              {filteredClips.length === 0 ? (
                <p className="text-xs text-slate-400 py-1.5">
                  لا توجد حركات في هذه الفئة — اختر "الكل" أو ارفع ملفات FBX / GLB مباشرة إلى الشاشة.
                </p>
              ) : (
                filteredClips.map((clip) => {
                  const active = snapshot.activeClipId === clip.id;
                  const isExcluded = clip.combatOk === false;
                  return (
                    <div
                      key={clip.id}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border shrink-0 transition-colors ${
                        active
                          ? 'bg-amber-500/20 border-amber-500/70 text-white'
                          : isExcluded
                            ? 'bg-red-500/8 border-red-500/25 text-slate-300 hover:bg-red-500/14'
                            : 'bg-white/5 border-white/8 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectClip(clip.id)}
                        className="text-right cursor-pointer"
                      >
                        <div className="text-xs font-semibold leading-tight max-w-[155px] truncate">
                          {clip.name}
                        </div>
                        <div className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                          {clip.comboRole ? `${clip.comboRole} · ` : `${SLOT_LABELS_AR[clip.slot]} · `}
                          {clip.duration}s
                          {clip.jsonSizeKB ? ` · ${clip.jsonSizeKB}KB` : ''}
                          {isExcluded ? ' · مستبعد' : ''}
                          {clip.source === 'library' && !clip.loaded ? ' · كسول' : ''}
                        </div>
                      </button>

                      {clip.source === 'uploaded' && (
                        <>
                          <select
                            value={clip.slot}
                            onChange={(e) => onChangeClipSlot(clip.id, e.target.value as AnimationSlot)}
                            aria-label="تعيين دور الحركة"
                            className="bg-[#0e121a] border border-white/10 text-[10px] text-slate-300 rounded px-1 py-0.5 cursor-pointer"
                          >
                            {Object.entries(SLOT_LABELS_AR).map(([key, label]) => (
                              <option key={key} value={key}>
                                {label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => onRemoveClip(clip.id)}
                            aria-label="حذف الحركة"
                            className="p-1 text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {currentTab === 'play' && (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Key bindings legend */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
              <span><strong className="text-amber-400 font-mono-code">WASD</strong> حركة</span>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span><strong className="text-amber-400 font-mono-code">Space</strong> قفز/حاجز</span>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span><strong className="text-amber-400 font-mono-code">J</strong> لكمات</span>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span><strong className="text-amber-400 font-mono-code">L</strong> كوع</span>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span><strong className="text-amber-400 font-mono-code">K/Shift+K</strong> ركل/ثلاثية</span>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span><strong className="text-amber-400 font-mono-code">B</strong> بريك دانس</span>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span><strong className="text-amber-400 font-mono-code">E</strong> كومبو</span>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span><strong className="text-amber-400 font-mono-code">F/G</strong> نار/مناورة</span>
              <span aria-hidden="true" className="text-white/20">·</span>
              <span><strong className="text-amber-400 font-mono-code">Q</strong> سلاح</span>
            </div>

            {/* Quick weapon upload + Audio Upload Slots + reaction test */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(['fire', 'reload', 'equip', 'empty', 'hit'] as AudioSlot[]).map((slot) => {
                const keySpecific = `${snapshot.weaponId}:${slot}`;
                const keyGlobal = `global:${slot}`;
                const loadedName = snapshot.loadedAudioSlots[keySpecific] || snapshot.loadedAudioSlots[keyGlobal];
                return (
                  <div key={slot} className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onImportAudio(slot)}
                      title={loadedName ? `صوت مخصص: ${loadedName}` : `رفع صوت ${AUDIO_SLOT_LABELS_AR[slot]} (MP3/WAV/OGG)`}
                      className={`flex items-center gap-1 px-2 py-1 text-[10px] font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                        loadedName
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : 'bg-white/6 border-white/12 text-slate-300 hover:bg-white/12'
                      }`}
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>{AUDIO_SLOT_LABELS_AR[slot]}</span>
                    </button>
                    {loadedName && (
                      <button
                        type="button"
                        onClick={() => onClearAudio(slot)}
                        aria-label="إزالة الصوت المخصص"
                        className="text-[10px] text-red-300 hover:text-red-200 px-0.5 cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => onImportWeapon(snapshot.weaponClass === 'melee' ? 'melee' : 'firearm')}
                className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg bg-amber-500/18 hover:bg-amber-500/28 border border-amber-500/40 text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                <span>رفع سلاح</span>
              </button>
              <button
                type="button"
                onClick={onTriggerHit}
                className="px-2 py-1.5 text-[11px] font-semibold rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                إصابة
              </button>
              <button
                type="button"
                onClick={() => {
                  if (snapshot.playHud.stateName.startsWith('death') || snapshot.playHud.stateName === 'dying') {
                    onRespawn();
                  } else {
                    onTriggerDeath();
                  }
                }}
                className="px-2 py-1.5 text-[11px] font-semibold rounded-lg bg-red-500/18 hover:bg-red-500/28 text-red-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {snapshot.playHud.stateName.startsWith('death') || snapshot.playHud.stateName === 'dying' ? 'عودة' : 'سقوط'}
              </button>
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  value={snapshot.vfxIntensity}
                  onChange={(e) => onVfxIntensity(parseFloat(e.target.value))}
                  aria-label="شدة المؤثرات"
                  className="studio-slider w-16"
                />
              </div>

              <button
                type="button"
                onClick={onToggleTouchControls}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  snapshot.touchControlsEnabled
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-200'
                    : 'bg-white/8 border-white/10 text-slate-300'
                }`}
              >
                {snapshot.touchControlsEnabled ? 'إخفاء أزرار اللمس' : 'أزرار اللمس'}
              </button>

              <button
                type="button"
                onClick={onResetTargets}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إعادة الأهداف</span>
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={snapshot.playHud.soundMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
                className="p-2 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 transition-colors cursor-pointer"
              >
                {snapshot.playHud.soundMuted ? (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-amber-400" />
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
