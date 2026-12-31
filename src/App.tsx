import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  Crosshair,
  Download,
  Gamepad2,
  Globe2,
  Heart,
  Layers,
  Maximize2,
  Minimize2,
  RotateCcw,
  Skull,
  Target,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { AssetAuditModal } from './components/AssetAuditModal';
import { BottomDock } from './components/BottomDock';
import { MissionSelectModal } from './components/MissionSelectModal';
import { MobileTouchControls } from './components/MobileTouchControls';
import { SplashEntryScreen } from './components/SplashEntryScreen';
import { UnityExportModal } from './components/UnityExportModal';
import { usePWAInstall } from './components/usePWAInstall';
import { WorldSelectorModal } from './components/WorldSelectorModal';
import { MISSION_ORDER, type MissionId } from './three/missionSystem';
import { ShooterSceneManager } from './three/ShooterSceneManager';
import { type WorldId } from './three/worldManager';
import { type AnimationSlot, type AudioSlot, type SceneSnapshot } from './types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<ShooterSceneManager | null>(null);
  const charInputRef = useRef<HTMLInputElement | null>(null);
  const motionInputRef = useRef<HTMLInputElement | null>(null);
  const weaponInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const pendingMotionSlotRef = useRef<AnimationSlot>('custom');
  const pendingWeaponSlotRef = useRef<'firearm' | 'melee'>('firearm');
  const pendingAudioSlotRef = useRef<AudioSlot>('fire');

  const [snapshot, setSnapshot] = useState<SceneSnapshot | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [worldsOpen, setWorldsOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.16);
  const [musicOn, setMusicOn] = useState(true);
  const [splashOpen, setSplashOpen] = useState(true);
  const [touchSensitivity, setTouchSensitivity] = useState(1.0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const pwa = usePWAInstall();

  useEffect(() => {
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs as EventListener);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs as EventListener);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (document.fullscreenElement || (doc as { webkitFullscreenElement?: Element | null }).webkitFullscreenElement) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } else {
        if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
        try {
          const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
          if (orient && typeof orient.lock === 'function') {
            await orient.lock('landscape');
          }
        } catch {
          // Orientation lock unsupported in some browsers
        }
      }
    } catch {
      // Fullscreen rejected by browser policy
    }
  }, []);

  const ensureFullscreenLandscape = useCallback(async () => {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (!document.fullscreenElement) {
        if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      }
      const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      if (orient && typeof orient.lock === 'function') {
        await orient.lock('landscape');
      }
    } catch {
      // Ignored if browser denies fullscreen/orientation lock
    }
  }, []);

  const handleToggleSplashMusic = useCallback(() => {
    setMusicOn((prev) => {
      const next = !prev;
      if (next) {
        managerRef.current?.setMusicVolume(musicVolume > 0.02 ? musicVolume : 0.16);
        managerRef.current?.startMusic();
      } else {
        managerRef.current?.stopMusic();
      }
      return next;
    });
  }, [musicVolume]);

  const handleEnsureMusicStarted = useCallback(() => {
    if (!musicOn) return;
    managerRef.current?.startMusic();
  }, [musicOn]);

  const handleStartPlayFromSplash = useCallback(() => {
    setSplashOpen(false);
    void ensureFullscreenLandscape();
    void managerRef.current?.startMission('abandoned_city');
    if (musicOn) {
      managerRef.current?.startMusic();
    } else {
      managerRef.current?.stopMusic();
    }
  }, [ensureFullscreenLandscape, musicOn]);

  const handleOpenStudioFromSplash = useCallback(() => {
    setSplashOpen(false);
    managerRef.current?.setMode('studio');
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const manager = new ShooterSceneManager(container, (next) => {
      setSnapshot(next);
    });
    managerRef.current = manager;
    setSnapshot(manager.getSnapshot());

    return () => {
      manager.dispose();
      managerRef.current = null;
    };
  }, []);

  // Pause background 3D rendering while the opaque splash covers the screen to save mobile CPU/GPU
  useEffect(() => {
    managerRef.current?.setRenderPaused(splashOpen);
  }, [splashOpen, snapshot?.bootReady]);

  // Keyboard shortcut 'H' to collapse/expand bottom dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Auto-dismiss non-error notice toast so it doesn't clutter Play mode toolbar
  useEffect(() => {
    if (!snapshot?.lastNotice || snapshot.lastError) return;
    const t = window.setTimeout(() => {
      managerRef.current?.clearMessages();
    }, 3200);
    return () => window.clearTimeout(t);
  }, [snapshot?.lastNotice, snapshot?.lastError]);

  const openCharacterPicker = useCallback(() => {
    charInputRef.current?.click();
  }, []);

  const openMotionPicker = useCallback((slot?: AnimationSlot) => {
    pendingMotionSlotRef.current = slot ?? 'custom';
    motionInputRef.current?.click();
  }, []);

  const openWeaponPicker = useCallback((slot: 'firearm' | 'melee') => {
    pendingWeaponSlotRef.current = slot;
    weaponInputRef.current?.click();
  }, []);

  const handleCharacterFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && managerRef.current) {
      await managerRef.current.importCharacterFile(file);
    }
    e.target.value = '';
  }, []);

  const handleMotionFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0 && managerRef.current) {
      await managerRef.current.importMotionFiles(files, pendingMotionSlotRef.current);
    }
    e.target.value = '';
  }, []);

  const openAudioPicker = useCallback((slot: AudioSlot) => {
    pendingAudioSlotRef.current = slot;
    audioInputRef.current?.click();
  }, []);

  const handleWeaponFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && managerRef.current) {
      await managerRef.current.importWeaponFile(file, pendingWeaponSlotRef.current);
    }
    e.target.value = '';
  }, []);

  const handleAudioFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && managerRef.current) {
      const snap = managerRef.current.getSnapshot();
      const targetWeapon = snap.weaponClass === 'firearm' ? snap.weaponId : undefined;
      await managerRef.current.importWeaponAudio(pendingAudioSlotRef.current, file, targetWeapon);
    }
    e.target.value = '';
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const manager = managerRef.current;
    if (!manager || !e.dataTransfer.files.length) return;

    const files = Array.from(e.dataTransfer.files);
    const valid = files.filter((f) => /\.(glb|gltf|fbx|obj)$/i.test(f.name));
    if (valid.length === 0) return;

    // Heuristic: if file name looks like a motion/animation OR user already uploaded a character and drops additional fbx/glb files
    const firstFile = valid[0];
    const looksLikeMotion = /walk|run|idle|shoot|fire|attack|melee|jump|combat|sprint|reload|death|مشي|جري|قتال/i.test(
      firstFile.name,
    );
    if (looksLikeMotion || (snapshot?.character.source === 'uploaded' && valid.length > 1)) {
      await manager.importMotionFiles(valid);
    } else {
      await manager.importCharacterFile(firstFile);
      if (valid.length > 1) {
        await manager.importMotionFiles(valid.slice(1));
      }
    }
  }, [snapshot?.character.source]);

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#0c0f14]"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
    >
      {/* Hidden File Inputs */}
      <input
        ref={charInputRef}
        type="file"
        accept=".glb,.gltf,.fbx,.obj"
        onChange={handleCharacterFileChange}
        className="hidden"
      />
      <input
        ref={motionInputRef}
        type="file"
        accept=".glb,.gltf,.fbx"
        multiple
        onChange={handleMotionFileChange}
        className="hidden"
      />
      <input
        ref={weaponInputRef}
        type="file"
        accept=".glb,.gltf,.fbx,.obj"
        onChange={handleWeaponFileChange}
        className="hidden"
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a"
        onChange={handleAudioFileChange}
        className="hidden"
      />

      {/* Dedicated Isolated WebGL Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Studio Top Bar (ONLY in Studio mode — Play Mode gets its own ultra-clean minimal HUD strip!) */}
      {snapshot?.mode !== 'play' && (
        <header className="fixed top-0 inset-x-0 z-20 flex items-center justify-between gap-1.5 sm:gap-4 px-2.5 sm:px-5 py-2.5 sm:py-3 pointer-events-none">
          {/* Zone 1: Single-line Brand Wordmark */}
          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            <span className="font-display text-sm sm:text-xl font-bold tracking-wide sm:tracking-wider text-white whitespace-nowrap shrink-0">
              SHOOTER <span className="text-amber-500">3D</span>
            </span>
            {snapshot && (
              <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap truncate max-w-[200px]">
                {snapshot.character.name}
              </span>
            )}
          </div>

          {/* Zone 2: Clean Mode Switcher */}
          {snapshot && (
            <div className="pointer-events-auto flex items-center gap-0.5 sm:gap-1 p-0.5 sm:p-1 bg-[rgba(14,18,26,0.92)] border border-white/10 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => managerRef.current?.setMode('studio')}
                className="px-2 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer bg-amber-500 text-[#0c0f14]"
              >
                الاستوديو
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!snapshot.playHud.missionId) {
                    void managerRef.current?.startMission('abandoned_city');
                  } else {
                    managerRef.current?.setMode('play');
                  }
                }}
                className="flex items-center gap-1 px-2 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer text-slate-300 hover:text-white"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>اللعب</span>
              </button>
            </div>
          )}

          {/* Zone 3: Install + Worlds + Audit Report + Unity Export + Fullscreen */}
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 shrink-0">
            {!pwa.isInstalled && (
              <button
                type="button"
                onClick={() => void pwa.install()}
                aria-label="تثبيت التطبيق"
                title="تثبيت التطبيق على الهاتف"
                className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold rounded-lg bg-purple-600/90 hover:bg-purple-500 border border-purple-300/40 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">تثبيت</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label="ملء الشاشة"
              title="ملء الشاشة"
              className="flex items-center justify-center p-1.5 sm:p-2 rounded-lg bg-[rgba(14,18,26,0.92)] hover:bg-white/12 border border-white/14 text-slate-200 transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-amber-400" /> : <Maximize2 className="w-3.5 h-3.5 text-amber-400" />}
            </button>
            {snapshot && (
              <button
                type="button"
                onClick={() => setWorldsOpen(true)}
                aria-label="اختيار العالم"
                title="اختيار العالم"
                className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold rounded-lg bg-[rgba(14,18,26,0.92)] hover:bg-white/12 border border-amber-400/35 text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe2 className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">العوالم</span>
              </button>
            )}
            {snapshot && (
              <button
                type="button"
                onClick={() => setAuditOpen(true)}
                aria-label="فحص الأصول"
                title="فحص الأصول"
                className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold rounded-lg bg-[rgba(14,18,26,0.92)] hover:bg-white/12 border border-white/14 text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">فحص الأصول</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              aria-label="تصدير Unity"
              title="تصدير Unity"
              className="flex items-center gap-1.5 px-2 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-bold rounded-lg bg-[rgba(14,18,26,0.92)] hover:bg-white/12 border border-white/14 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">تصدير Unity</span>
            </button>
          </div>
        </header>
      )}

      {/* Play Mode: Ultra-Clean Fullscreen Game HUD (ZERO clutter, ZERO overlap with joystick!) */}
      {snapshot?.mode === 'play' && (
        <>
          {/* Pitch-Synced Aim Reticle (matches camera aim raycast 1:1) */}
          <div
            className="fixed inset-0 flex items-center justify-center pointer-events-none z-10 will-change-transform"
            style={{
              transform: `translate3d(0, ${snapshot.playHud.crosshairOffsetY ?? 0}vh, 0)`,
            }}
          >
            <Crosshair
              className={`w-7 h-7 transition-transform duration-75 ${
                snapshot.playHud.hitFlash
                  ? 'text-amber-300 scale-125 drop-shadow-[0_0_8px_rgba(251,191,36,0.95)]'
                  : snapshot.playHud.reticleOnTarget
                    ? 'text-red-500 scale-110 drop-shadow-[0_0_8px_rgba(239,68,68,0.95)]'
                    : 'text-white/85 scale-100'
              }`}
            />
            {snapshot.playHud.reticleOnTarget && (
              <span className="absolute w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,1)]" />
            )}
          </div>

          {/* Slim Right-Top Play Exit + Fullscreen Controls */}
          <div
            dir="rtl"
            className="fixed top-2 right-2.5 sm:top-3 sm:right-4 z-30 flex items-center gap-1.5 pointer-events-auto"
          >
            <button
              type="button"
              onClick={() => managerRef.current?.setMode('studio')}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[rgba(12,16,24,0.72)] hover:bg-[rgba(20,26,38,0.9)] border border-white/15 text-[11px] font-bold text-slate-100 cursor-pointer"
              aria-label="العودة للاستوديو"
            >
              <ArrowRight className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">الاستوديو</span>
            </button>
            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[rgba(12,16,24,0.72)] hover:bg-[rgba(20,26,38,0.9)] border border-amber-400/40 text-[11px] font-bold text-amber-200 cursor-pointer"
              aria-label={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
              title={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Minimal Top-Center Single-Line HUD Strip (HP + Score + Enemies + Ammo) */}
          <div
            dir="ltr"
            className="fixed top-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-1 rounded-full bg-[rgba(10,14,22,0.72)] border border-white/12 tabular-nums"
          >
            {/* HP Bar */}
            <div className="flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <div className="w-12 sm:w-20 h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    snapshot.playHud.health > 40 ? 'bg-emerald-400' : 'bg-rose-500'
                  }`}
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (snapshot.playHud.health / Math.max(1, snapshot.playHud.maxHealth)) * 100),
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Score */}
            <div className="flex items-center gap-1 text-amber-300 font-display text-xs sm:text-sm font-bold">
              <Trophy className="w-3 h-3 text-amber-400" />
              <span>{snapshot.playHud.score}</span>
            </div>

            {/* Enemies Alive */}
            <div className="flex items-center gap-1 text-slate-100 text-[11px] sm:text-xs font-bold">
              <Target className="w-3 h-3 text-rose-400" />
              <span>
                {snapshot.playHud.enemiesTotal
                  ? `${snapshot.playHud.enemiesAlive}/${snapshot.playHud.enemiesTotal}`
                  : `${snapshot.playHud.targetsAlive}/${snapshot.playHud.targetsTotal}`}
              </span>
            </div>

            {/* Ammo when armed */}
            {snapshot.weaponClass === 'firearm' && (
              <div className="flex items-center gap-1 text-sky-200 font-display text-[11px] sm:text-xs font-bold border-l border-white/15 pl-2">
                <span>
                  {snapshot.playHud.reloading
                    ? `${Math.round(snapshot.playHud.reloadProgress * 100)}%`
                    : `${snapshot.playHud.ammo}/${snapshot.playHud.reserveAmmo}`}
                </span>
              </div>
            )}
          </div>

          {/* Ephemeral Floating Combo / Headshot / Cover / CQC Callouts */}
          {snapshot.playHud.bossNameAr && snapshot.playHud.bossHealth !== undefined && snapshot.playHud.bossMaxHealth && (
            <div className="fixed top-11 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-56 sm:w-72 rounded-xl bg-[rgba(18,8,14,0.88)] border border-rose-500/60 px-2.5 py-1.5 shadow-lg">
              <div className="flex items-center justify-between text-[10px] font-extrabold text-rose-200 mb-1">
                <span className="truncate">{snapshot.playHud.bossNameAr}</span>
                <span className="tabular-nums">{Math.max(0, snapshot.playHud.bossHealth)}/{snapshot.playHud.bossMaxHealth}</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-l from-rose-500 to-amber-400 transition-all duration-150"
                  style={{ width: `${Math.max(0, Math.min(100, (snapshot.playHud.bossHealth / Math.max(1, snapshot.playHud.bossMaxHealth)) * 100))}%` }}
                />
              </div>
            </div>
          )}
          {!snapshot.playHud.bossNameAr && snapshot.playHud.missionWaveIndex && snapshot.playHud.missionWaveTotal && (
            <div className="fixed top-10.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-2.5 py-0.5 rounded-full bg-[rgba(12,16,24,0.82)] border border-amber-400/35 text-amber-200 text-[10px] font-bold whitespace-nowrap">
              {snapshot.playHud.missionNameAr} • موجة {snapshot.playHud.missionWaveIndex}/{snapshot.playHud.missionWaveTotal}
            </div>
          )}
          {snapshot.playHud.activeSectorNameAr && !snapshot.playHud.bossNameAr && (
            <div className="fixed top-10.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[rgba(12,16,24,0.84)] border border-sky-400/35 text-sky-100 text-[10px] font-bold whitespace-nowrap max-w-[90vw]">
              <span className="truncate">{snapshot.playHud.activeSectorNameAr}</span>
              {snapshot.playHud.stealthState && (
                <span
                  className={`px-1.5 py-[1px] rounded-full text-[9px] font-extrabold ${
                    snapshot.playHud.stealthState === 'hidden'
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : snapshot.playHud.stealthState === 'alert'
                        ? 'bg-amber-500/25 text-amber-200'
                        : 'bg-rose-500/25 text-rose-200'
                  }`}
                >
                  {snapshot.playHud.stealthState === 'hidden'
                    ? 'تسلّل'
                    : snapshot.playHud.stealthState === 'alert'
                      ? 'حذر'
                      : 'اشتباك'}
                </span>
              )}
            </div>
          )}
          {snapshot.playHud.nearbyGateSectorId && snapshot.playHud.nearbyGateLabelAr && snapshot.playHud.health > 0 && (
            <button
              type="button"
              onClick={() => managerRef.current?.travelNearbyGate()}
              className="fixed bottom-16 left-1/2 -translate-x-1/2 z-30 pointer-events-auto px-4 py-1.5 rounded-full bg-sky-500 hover:bg-sky-400 text-[#0c0f14] text-xs font-extrabold shadow-xl cursor-pointer border border-sky-200/60"
            >
              انتقال: {snapshot.playHud.nearbyGateLabelAr}
            </button>
          )}
          {/* Smart Target Assist Red Indicator (visible only for unobstructed enemies inside aim cone) */}
          {snapshot.playHud.lockedTarget && snapshot.playHud.health > 0 && snapshot.weaponClass === 'firearm' && (
            <div
              className="fixed z-20 pointer-events-none"
              style={{
                left: `${snapshot.playHud.lockedTarget.screenX}%`,
                top: `${snapshot.playHud.lockedTarget.screenY}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <div className="relative w-7 h-7 flex items-center justify-center">
                <span className="absolute top-0 left-0 w-2 h-2 border-t-2 border-l-2 border-red-500" />
                <span className="absolute top-0 right-0 w-2 h-2 border-t-2 border-r-2 border-red-500" />
                <span className="absolute bottom-0 left-0 w-2 h-2 border-b-2 border-l-2 border-red-500" />
                <span className="absolute bottom-0 right-0 w-2 h-2 border-b-2 border-r-2 border-red-500" />
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.95)]" />
              </div>
              <div className="text-[9px] font-mono font-bold text-red-400 text-center leading-none mt-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                {snapshot.playHud.lockedTarget.dist}m
              </div>
            </div>
          )}

          {snapshot.playHud.inCover && (
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3 py-1 rounded-full bg-sky-500/85 text-[#0c0f14] text-[10px] font-extrabold shadow-lg">
              {snapshot.playHud.isFiring
                ? 'إطلاق من الغطاء'
                : snapshot.playHud.isAiming
                  ? snapshot.playHud.coverPeekSide === 'left'
                    ? 'تصويب وإطلال يسار'
                    : snapshot.playHud.coverPeekSide === 'right'
                      ? 'تصويب وإطلال يمين'
                      : 'تصويب من الغطاء'
                  : snapshot.playHud.coverPeekSide === 'left'
                    ? 'إطلال يسار الغطاء'
                    : snapshot.playHud.coverPeekSide === 'right'
                      ? 'إطلال يمين الغطاء'
                      : 'محتمي بالغطاء'}
            </div>
          )}
          {snapshot.playHud.cqcPrompt && !snapshot.playHud.inCover && snapshot.playHud.health > 0 && (
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3 py-1 rounded-full bg-amber-400 text-[#0c0f14] text-[10px] font-extrabold shadow-lg">
              عدو قريب — قتال يدوي!
            </div>
          )}
          {snapshot.playHud.comboStep > 1 && snapshot.playHud.comboChainName && (
            <div className="fixed top-18 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-2.5 py-0.5 rounded-full bg-amber-500/90 text-[#0c0f14] text-[11px] font-extrabold shadow-lg">
              {snapshot.playHud.comboChainName} ×{snapshot.playHud.comboStep}
            </div>
          )}
          {snapshot.playHud.lastHitHeadshot && snapshot.playHud.hitFlash && (
            <div className="fixed top-24 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-2.5 py-0.5 rounded-full bg-yellow-300 text-[#0c0f14] text-[11px] font-extrabold shadow-lg">
              إصابة رأس! -{snapshot.playHud.lastDamageDealt}
            </div>
          )}

          {/* Mission Victory Overlay */}
          {snapshot.playHud.missionVictory && snapshot.playHud.health > 0 && (
            <div
              dir="rtl"
              className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4 pointer-events-auto"
            >
              <div className="w-full max-w-sm rounded-2xl bg-[#0e121c] border border-emerald-400/55 p-5 sm:p-6 text-center shadow-2xl">
                <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
                  <Trophy className="w-6 h-6 text-emerald-400" />
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white mb-1">
                  اكتملت المهمة!
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mb-4">
                  {snapshot.playHud.missionNameAr} — النقاط: <span className="text-amber-300 font-bold tabular-nums">{snapshot.playHud.score}</span>
                </p>
                <div className="flex flex-col gap-2">
                  {(() => {
                    const curIdx = MISSION_ORDER.indexOf(snapshot.playHud.missionId as MissionId);
                    const nextId = curIdx >= 0 && curIdx < MISSION_ORDER.length - 1 ? MISSION_ORDER[curIdx + 1] : null;
                    return nextId ? (
                      <button
                        type="button"
                        onClick={() => void managerRef.current?.startMission(nextId)}
                        className="w-full py-3 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 text-[#0c0f14] font-extrabold text-sm cursor-pointer"
                      >
                        المهمة التالية
                      </button>
                    ) : null;
                  })()}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => managerRef.current?.replayMatch()}
                      className="flex-1 py-2.5 rounded-xl bg-white/10 border border-white/15 text-slate-100 font-bold text-xs cursor-pointer"
                    >
                      إعادة المهمة
                    </button>
                    <button
                      type="button"
                      onClick={() => setMissionsOpen(true)}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600/80 text-white font-bold text-xs cursor-pointer"
                    >
                      قائمة المهمات
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Game Over / Replay Overlay when Hero Dies */}
          {snapshot.playHud.health <= 0 && (
            <div
              dir="rtl"
              className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4 pointer-events-auto"
            >
              <div className="w-full max-w-sm rounded-2xl bg-[#0e121c] border border-rose-500/45 p-5 sm:p-6 text-center shadow-2xl">
                <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-rose-500/20 border border-rose-400/40 flex items-center justify-center">
                  <Skull className="w-6 h-6 text-rose-400" />
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white mb-1">
                  انتهت المعركة
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mb-4">
                  سقط المحارب في الميدان — هل تريد إعادة المواجهة؟
                </p>

                <div className="grid grid-cols-2 gap-2.5 mb-5">
                  <div className="rounded-xl bg-white/5 border border-white/10 py-2.5 px-3">
                    <div className="text-[11px] text-slate-400">النقاط</div>
                    <div className="font-display text-lg font-bold text-amber-400 tabular-nums">
                      {snapshot.playHud.score}
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 py-2.5 px-3">
                    <div className="text-[11px] text-slate-400">الأعداء المتبقّون</div>
                    <div className="font-display text-lg font-bold text-rose-300 tabular-nums">
                      {snapshot.playHud.enemiesTotal
                        ? `${snapshot.playHud.enemiesAlive}/${snapshot.playHud.enemiesTotal}`
                        : `${snapshot.playHud.targetsAlive}/${snapshot.playHud.targetsTotal}`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => managerRef.current?.replayMatch()}
                    className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-b from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-[#0c0f14] font-extrabold text-sm cursor-pointer shadow-lg"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>إعادة اللعب</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => managerRef.current?.setMode('studio')}
                    className="flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-slate-100 font-bold text-sm cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4 text-amber-400" />
                    <span>الاستوديو</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {snapshot.touchControlsEnabled && snapshot.playHud.health > 0 && (
            <MobileTouchControls
              hud={snapshot.playHud}
              weaponClass={snapshot.weaponClass}
              weaponId={snapshot.weaponId}
              musicVolume={musicVolume}
              onMusicVolumeChange={(v) => {
                setMusicVolume(v);
                managerRef.current?.setMusicVolume(v);
              }}
              touchSensitivity={touchSensitivity}
              onTouchSensitivityChange={(s) => {
                setTouchSensitivity(s);
                managerRef.current?.setTouchSensitivity(s);
              }}
              onMove={(x, y) => managerRef.current?.setVirtualMove(x, y)}
              onSprint={(a) => managerRef.current?.setVirtualSprint(a)}
              onCrouch={(a) => managerRef.current?.setVirtualCrouch(a)}
              onJump={() => managerRef.current?.triggerJump()}
              onDodge={() => managerRef.current?.triggerDodge()}
              onDefensePress={() => managerRef.current?.triggerDefenseTap()}
              onDefenseRelease={() => managerRef.current?.setVirtualBlock(false)}
              onAttack={() => managerRef.current?.triggerContextualAttack()}
              onSpecial={() => managerRef.current?.triggerSpecialSequence()}
              onPowerChargeStart={() => managerRef.current?.startPowerCharge()}
              onPowerChargeRelease={() => managerRef.current?.releasePowerCharge()}
              onPowerChargeCancel={() => managerRef.current?.cancelPowerCharge()}
              onGunplay={() => managerRef.current?.triggerGunplay()}
              onToggleAim={() => managerRef.current?.toggleAim()}
              onFireHold={(a) => managerRef.current?.setVirtualFireHold(a)}
              onReload={() => managerRef.current?.triggerReload()}
              onSwitchWeapon={() => managerRef.current?.switchWeaponClass()}
              onToggleCombatMode={() => managerRef.current?.toggleCombatMode()}
              onOpenWorlds={() => setWorldsOpen(true)}
              onOpenMissions={() => setMissionsOpen(true)}
              onCoverAction={() => managerRef.current?.triggerCoverAction()}
              onSpawnEnemy={(t, r, c) => void managerRef.current?.spawnTestEnemy(t, r, c)}
              onResetSquad={() => void managerRef.current?.spawnDefaultEnemySquad()}
              onDamageEnemy={() => managerRef.current?.damageNearestEnemy(35)}
              onKillEnemy={() => managerRef.current?.killNearestEnemy()}
              onClearEnemies={() => managerRef.current?.clearEnemies()}
              gamepadBindings={
                managerRef.current?.getGamepadBindings() ?? {
                  fire: 7,
                  aim: 6,
                  jump: 0,
                  reloadOrCrouch: 1,
                  switchWeapon: 2,
                  toggleMode: 3,
                  secondary: 4,
                  specialCombo: 5,
                  sprint: 10,
                  resetCam: 11,
                }
              }
              gamepadDeadZone={managerRef.current?.getGamepadDeadZone() ?? 0.16}
              onSetGamepadBinding={(a, idx) => managerRef.current?.setGamepadBinding(a, idx)}
              onSetGamepadDeadZone={(dz) => managerRef.current?.setGamepadDeadZone(dz)}
              onResetGamepadBindings={() => managerRef.current?.resetGamepadBindings()}
              onToggleAimAssist={() => {
                const mgr = managerRef.current;
                if (mgr) mgr.setAimAssistEnabled(!mgr.getAimAssistEnabled());
              }}
            />
          )}
        </>
      )}

      {/* Subtle Toast Notice / Error (Errors always shown; brief notices tucked cleanly below top bar) */}
      {snapshot && !snapshot.loadingLabel && (snapshot.lastError || (snapshot.mode !== 'play' && snapshot.lastNotice)) && (
        <div
          className={`fixed inset-x-3 sm:inset-x-auto sm:right-5 z-30 sm:max-w-sm ${
            snapshot.mode === 'play' ? 'top-12' : 'top-16'
          }`}
        >
          <div
            className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs shadow-xl ${
              snapshot.lastError
                ? 'bg-[#2a1215] border-red-500/40 text-red-100'
                : 'bg-[rgba(14,18,26,0.94)] border-white/12 text-slate-200'
            }`}
          >
            {snapshot.lastError ? (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            )}
            <div className="leading-relaxed">
              {snapshot.lastError || snapshot.lastNotice}
              {!snapshot.lastError && snapshot.character.warnings.length > 0 && (
                <div className="mt-1 text-[11px] text-amber-300">{snapshot.character.warnings[0]}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => managerRef.current?.clearMessages()}
              aria-label="إخفاء الرسالة"
              className="p-0.5 text-slate-400 hover:text-white shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Full-Screen Drag & Drop Overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#0c0f14]/88 border-2 border-dashed border-amber-500 m-4 rounded-2xl pointer-events-none">
          <Upload className="w-12 h-12 text-amber-400 mb-3" />
          <p className="text-lg font-bold text-white">أفلت ملف الشخصية أو الحركات هنا</p>
          <p className="text-xs text-slate-300 mt-1">GLB · GLTF · FBX · OBJ — حفظ كامل للنسب دون تشوه</p>
        </div>
      )}

      {/* Centered Loading Progress Bar for world/mission/character transitions */}
      {!splashOpen && snapshot?.loadingLabel && (
        <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none px-4">
          <div className="w-full max-w-xs px-5 py-4 rounded-2xl bg-[rgba(12,16,24,0.96)] border border-amber-500/45 shadow-2xl">
            <div className="flex items-center justify-between gap-3 text-xs font-bold mb-2">
              <span className="text-amber-200 truncate">{snapshot.loadingLabel}</span>
              <span className="font-mono text-white shrink-0">
                {Math.max(0, Math.min(100, Math.round(snapshot.loadingProgress || 0)))}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-200 ease-out"
                style={{
                  width: `${Math.max(8, Math.min(100, Math.round(snapshot.loadingProgress || 12)))}%`,
                  background: 'linear-gradient(90deg, #f59e0b, #a855f7)',
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Dock (Studio mode only — never overlaps mobile Play buttons!) */}
      {snapshot && snapshot.mode === 'studio' && (
        <BottomDock
          snapshot={snapshot}
          collapsed={dockCollapsed}
          onToggleCollapsed={() => setDockCollapsed((v) => !v)}
          onImportCharacter={openCharacterPicker}
          onImportMotion={openMotionPicker}
          onLoadDesertWarrior={() => void managerRef.current?.loadDesertWarriorPack()}
          onLoadSniper={() => void managerRef.current?.loadUserUploadedSniperPack()}
          onImportWeapon={openWeaponPicker}
          onClearWeapon={(slot) => managerRef.current?.clearCustomWeapon(slot)}
          onRotateWeapon={(slot) => managerRef.current?.rotateCustomWeapon(slot)}
          onSelectWeaponClass={(cls) => managerRef.current?.setWeaponClass(cls)}
          onSelectWeapon={(id) => managerRef.current?.selectWeapon(id)}
          onImportAudio={openAudioPicker}
          onClearAudio={(slot) => {
            const target = snapshot.weaponClass === 'firearm' ? snapshot.weaponId : undefined;
            managerRef.current?.clearWeaponAudio(slot, target);
          }}
          onSelectClip={(id) => managerRef.current?.selectClip(id)}
          onRemoveClip={(id) => managerRef.current?.removeClip(id)}
          onChangeClipSlot={(id, slot) => managerRef.current?.setClipSlot(id, slot)}
          onTogglePlay={() => managerRef.current?.setPlaying(!snapshot.isPlaying)}
          onSpeedChange={(s) => managerRef.current?.setPlaybackSpeed(s)}
          onMotionAmplitudeChange={(v) => managerRef.current?.setMotionAmplitude(v)}
          onAutoRotateChange={(v) => managerRef.current?.setAutoRotate(v)}
          onSkeletonChange={(v) => managerRef.current?.setShowSkeleton(v)}
          onWireframeChange={(v) => managerRef.current?.setShowWireframe(v)}
          onDoubleSidedChange={(v) => managerRef.current?.setDoubleSided(v)}
          onGroundSnapChange={(v) => managerRef.current?.setGroundSnap(v)}
          onFacingChange={(deg) => managerRef.current?.setFacingOffset(deg)}
          onRetargetModeChange={(m) => managerRef.current?.setRetargetMode(m)}
          onCameraPreset={(p) => managerRef.current?.setCameraPreset(p)}
          onZoom={(f) => managerRef.current?.zoomBy(f)}
          onVfxIntensity={(v) => managerRef.current?.setVfxIntensity(v)}
          onTriggerShoot={() => managerRef.current?.triggerShoot()}
          onTriggerMelee={() => managerRef.current?.triggerMelee()}
          onTriggerElbow={() => managerRef.current?.triggerElbow()}
          onTriggerKick={() => managerRef.current?.triggerKick()}
          onTriggerTripleKick={() => managerRef.current?.triggerTripleKick()}
          onTriggerBreakdance={() => managerRef.current?.triggerBreakdance()}
          onTriggerHit={() => managerRef.current?.triggerHitReaction()}
          onTriggerDeath={() => managerRef.current?.triggerDeathPreview()}
          onRespawn={() => managerRef.current?.respawnWarrior()}
          onResetTargets={() => managerRef.current?.resetTargets()}
          onToggleMute={() => managerRef.current?.toggleMute()}
          onToggleTouchControls={() =>
            managerRef.current?.setTouchControlsEnabled(!snapshot.touchControlsEnabled)
          }
        />
      )}

      {/* Unity Export Pack Modal */}
      {snapshot && (
        <UnityExportModal
          open={exportOpen}
          onClose={() => setExportOpen(false)}
          character={snapshot.character}
          clips={snapshot.clips}
        />
      )}

      {/* Phase 1 Asset Audit Modal */}
      {snapshot && (
        <AssetAuditModal
          open={auditOpen}
          onClose={() => setAuditOpen(false)}
          manifest={snapshot.animManifest}
        />
      )}

      {/* Real 3D World Selector Modal */}
      {snapshot && (
        <WorldSelectorModal
          open={worldsOpen}
          activeWorldId={(snapshot.playHud.activeWorldId as WorldId) || 'abandoned_city'}
          activeSectorId={snapshot.playHud.activeSectorId}
          loading={Boolean(snapshot.playHud.worldLoading)}
          onSelectWorld={(id) => {
            setWorldsOpen(false);
            if (snapshot.mode !== 'play') managerRef.current?.setMode('play');
            void managerRef.current?.loadWorld(id);
          }}
          onSelectSector={(sid) => {
            setWorldsOpen(false);
            if (snapshot.mode !== 'play') managerRef.current?.setMode('play');
            void managerRef.current?.enterSector(sid);
          }}
          onClose={() => setWorldsOpen(false)}
        />
      )}

      {/* Independent Cover Fire Missions Modal */}
      {snapshot && (
        <MissionSelectModal
          open={missionsOpen}
          activeMissionId={snapshot.playHud.missionId}
          loading={Boolean(snapshot.playHud.worldLoading)}
          onSelectMission={(id) => {
            setMissionsOpen(false);
            setSplashOpen(false);
            void ensureFullscreenLandscape();
            void managerRef.current?.startMission(id);
          }}
          onClose={() => setMissionsOpen(false)}
        />
      )}

      {/* Fullscreen Splash / Entry Screen with User Artwork, Waiting Music & PWA Install */}
      {splashOpen && (
        <SplashEntryScreen
          musicOn={musicOn}
          onToggleMusic={handleToggleSplashMusic}
          onEnsureMusicStarted={handleEnsureMusicStarted}
          onStartPlay={handleStartPlayFromSplash}
          onOpenMissions={() => {
            setSplashOpen(false);
            setMissionsOpen(true);
          }}
          onOpenStudio={handleOpenStudioFromSplash}
          loadingProgress={snapshot?.loadingProgress ?? 6}
          loadingLabel={snapshot?.loadingLabel ?? 'جارٍ تشغيل المحرك...'}
          bootReady={Boolean(snapshot?.bootReady)}
          isInstalled={pwa.isInstalled}
          isIOS={pwa.isIOS}
          showInstallGuide={pwa.showGuide}
          onInstallClick={() => void pwa.install()}
          onCloseInstallGuide={() => pwa.setShowGuide(false)}
        />
      )}

      {/* Studio Install Guide Modal if clicked from Studio header */}
      {!splashOpen && pwa.showGuide && (
        <div
          dir="rtl"
          onClick={() => pwa.setShowGuide(false)}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#111521] border border-purple-400/40 p-5 text-slate-100 shadow-2xl"
          >
            <h3 className="font-bold text-base text-white mb-2">تثبيت Shooter 3D على الهاتف</h3>
            <p className="text-sm text-slate-300 leading-relaxed mb-4">
              {pwa.isIOS
                ? 'اضغط على زر المشاركة في Safari ثم اختر «إضافة إلى الشاشة الرئيسية».'
                : 'افتح قائمة المتصفح (⋮) ثم اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'}
            </p>
            <button
              type="button"
              onClick={() => pwa.setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-sm font-bold text-white cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
