import React, { useEffect, useRef } from 'react';
import { Download, Flag, Play, Share, Smartphone, Volume2, VolumeX, Wrench, X } from 'lucide-react';

const COVER_ART_URL = '/assets/splash-cover.jpg';

interface SplashEntryScreenProps {
  musicOn: boolean;
  onToggleMusic: () => void;
  onEnsureMusicStarted: () => void;
  onStartPlay: () => void;
  onOpenMissions?: () => void;
  onOpenStudio: () => void;
  loadingProgress: number;
  loadingLabel: string | null;
  bootReady: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  showInstallGuide: boolean;
  onInstallClick: () => void;
  onCloseInstallGuide: () => void;
}

export const SplashEntryScreen: React.FC<SplashEntryScreenProps> = ({
  musicOn,
  onToggleMusic,
  onEnsureMusicStarted,
  onStartPlay,
  onOpenMissions,
  onOpenStudio,
  loadingProgress,
  loadingLabel,
  bootReady,
  isInstalled,
  isIOS,
  showInstallGuide,
  onInstallClick,
  onCloseInstallGuide,
}) => {
  const unlockedRef = useRef(false);
  const clampedPct = Math.max(0, Math.min(100, Math.round(loadingProgress)));

  // Attempt waiting music autoplay immediately on mount, and fallback cleanly on first gesture
  useEffect(() => {
    if (musicOn) {
      onEnsureMusicStarted();
    }
  }, [musicOn, onEnsureMusicStarted]);

  const handleFirstGesture = () => {
    if (unlockedRef.current) return;
    unlockedRef.current = true;
    if (musicOn) {
      onEnsureMusicStarted();
    }
  };

  return (
    <div
      dir="rtl"
      onPointerDown={handleFirstGesture}
      className="fixed inset-0 z-50 flex flex-col items-center justify-end overflow-hidden bg-[#08090e] select-none"
    >
      {/* Zero-cost radial atmospheric glow backdrop (no duplicate blurred image on mobile GPU!) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(124,58,237,0.28) 0%, rgba(17,19,32,0.92) 56%, rgba(8,9,14,1) 100%)',
        }}
      />

      {/* Crisp centered custom cover artwork (optimized JPEG, zero cropping!) */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <img
          src={COVER_ART_URL}
          alt="SHOOTER 3D"
          decoding="async"
          fetchPriority="high"
          className="w-full h-full object-contain max-h-screen"
        />
      </div>

      {/* Subtle bottom gradient scrim so controls stay razor-sharp without hiding artwork */}
      <div
        className="absolute inset-x-0 bottom-0 h-44 pointer-events-none"
        style={{
          background:
            'linear-gradient(to top, rgba(6,8,14,0.96) 0%, rgba(6,8,14,0.72) 52%, rgba(6,8,14,0) 100%)',
        }}
      />

      {/* Top Corner Controls: Waiting Music + Compact Install Icon */}
      <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between pointer-events-none">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleMusic();
          }}
          aria-label={musicOn ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى'}
          title={musicOn ? 'إيقاف الموسيقى' : 'تشغيل الموسيقى'}
          className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[rgba(10,12,20,0.82)] hover:bg-[rgba(18,22,36,0.95)] border border-white/20 text-xs font-bold text-slate-100 cursor-pointer shadow-lg"
        >
          {musicOn ? (
            <Volume2 className="w-4 h-4 text-purple-300" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-400" />
          )}
          <span className="hidden sm:inline">{musicOn ? 'الموسيقى: تشغيل' : 'الموسيقى: صامت'}</span>
        </button>

        {!isInstalled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onInstallClick();
            }}
            aria-label="تثبيت اللعبة على الهاتف"
            title="تثبيت اللعبة على الهاتف"
            className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-600/90 hover:bg-purple-500 border border-purple-300/50 text-xs font-extrabold text-white cursor-pointer shadow-lg"
          >
            <Download className="w-4 h-4" />
            <span>تثبيت على الهاتف</span>
          </button>
        )}
      </div>

      {/* Live Entry Progress Bar */}
      <div className="relative z-10 w-full max-w-md px-5 mb-3">
        <div className="flex items-center justify-between text-[11px] font-bold mb-1.5 px-0.5">
          <span className={bootReady ? 'text-emerald-300' : 'text-amber-200'}>
            {bootReady ? 'جاهز للانطلاق ⚡' : loadingLabel || 'جارٍ تجهيز اللعبة...'}
          </span>
          <span className="font-mono text-white/90">{bootReady ? '100%' : `${clampedPct}%`}</span>
        </div>
        <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden border border-white/10">
          <div
            className="h-full rounded-full transition-all duration-300 ease-out"
            style={{
              width: `${bootReady ? 100 : Math.max(8, clampedPct)}%`,
              background: bootReady
                ? 'linear-gradient(90deg, #10b981, #34d399)'
                : 'linear-gradient(90deg, #f59e0b, #a855f7)',
            }}
          />
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="relative z-10 w-full max-w-2xl px-4 pb-5 sm:pb-7 flex items-center justify-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onStartPlay();
          }}
          className="flex-1 max-w-[205px] flex items-center justify-center gap-2 py-3 sm:py-3.5 px-4 sm:px-5 rounded-2xl bg-gradient-to-b from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 active:scale-[0.98] text-[#0b0d12] font-extrabold text-sm sm:text-base border border-amber-200/70 shadow-[0_8px_28px_rgba(245,158,11,0.45)] cursor-pointer transition-transform"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>ابدأ اللعب</span>
        </button>

        {onOpenMissions && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenMissions();
            }}
            className="flex items-center justify-center gap-1.5 py-3 sm:py-3.5 px-4 sm:px-5 rounded-2xl bg-sky-600/90 hover:bg-sky-500 active:scale-[0.98] text-white font-extrabold text-sm sm:text-base border border-sky-300/60 shadow-lg cursor-pointer transition-transform"
          >
            <Flag className="w-4 h-4" />
            <span>المهمات</span>
          </button>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenStudio();
          }}
          className="flex items-center justify-center gap-2 py-3 sm:py-3.5 px-4 sm:px-5 rounded-2xl bg-[rgba(14,18,28,0.9)] hover:bg-[rgba(24,30,44,0.98)] active:scale-[0.98] text-slate-100 font-bold text-sm sm:text-base border border-white/20 shadow-lg cursor-pointer transition-transform"
        >
          <Wrench className="w-4 h-4 text-purple-300" />
          <span>الاستوديو</span>
        </button>
      </div>

      {/* Install Instructions Modal (when browser doesn't trigger native prompt yet / iOS Safari) */}
      {showInstallGuide && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            onCloseInstallGuide();
          }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[#111521] border border-purple-400/40 p-5 text-slate-100 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 font-bold text-base text-white">
                <Smartphone className="w-5 h-5 text-purple-300" />
                <span>تثبيت Shooter 3D على الهاتف</span>
              </div>
              <button
                type="button"
                onClick={onCloseInstallGuide}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-slate-200 leading-relaxed">
                <li className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-purple-500/30 text-purple-200 text-xs font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    اضغط على زر المشاركة <Share className="inline w-4 h-4 text-sky-300 mx-0.5" /> أسفل المتصفح.
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-purple-500/30 text-purple-200 text-xs font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-purple-500/30 text-purple-200 text-xs font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>اضغط «إضافة» وستظهر أيقونة اللعبة على هاتفك بملء الشاشة.</span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-sm text-slate-200 leading-relaxed">
                <li className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-purple-500/30 text-purple-200 text-xs font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>اضغط على قائمة المتصفح (⋮) في أعلى الشاشة.</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-purple-500/30 text-purple-200 text-xs font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-purple-500/30 text-purple-200 text-xs font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>افتح اللعبة من الأيقونة لتعمل بملء الشاشة بدون شريط المتصفح.</span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={onCloseInstallGuide}
              className="mt-4 w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-sm font-bold text-white cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
