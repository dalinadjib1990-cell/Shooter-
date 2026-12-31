import React from 'react';
import { Globe2, Loader2, X } from 'lucide-react';
import { WORLD_CATALOG, WORLD_ORDER, type WorldId } from '../three/worldManager';
import type { SectorId } from '../three/openWorldSystem';

interface WorldSelectorModalProps {
  open: boolean;
  activeWorldId: WorldId;
  activeSectorId?: string;
  loading: boolean;
  onSelectWorld: (id: WorldId) => void;
  onSelectSector?: (id: SectorId) => void;
  onClose: () => void;
}

export const WorldSelectorModal: React.FC<WorldSelectorModalProps> = ({
  open,
  activeWorldId,
  loading,
  onSelectWorld,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl bg-[#0e121a] border border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Globe2 className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">عالم اللعب النشط</h2>
              <p className="text-[11px] text-slate-400">
                تمت إزالة الميادين القديمة لتخفيف اللعبة — نبني المستويات مستوىً بمستوى
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>عودة</span>
          </button>
        </div>

        {/* Active World Card */}
        <div className="p-4 overflow-y-auto studio-scroll">
          {WORLD_ORDER.map((id) => {
            const spec = WORLD_CATALOG[id];
            const isActive = activeWorldId === id;
            return (
              <div
                key={id}
                className="rounded-xl border border-amber-400/70 overflow-hidden flex flex-col bg-[#141a24]"
              >
                <div className="relative h-40 w-full bg-[#1a2230] overflow-hidden">
                  {spec.previewUrl && (
                    <img
                      src={spec.previewUrl}
                      alt={spec.nameAr}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#141a24] via-black/20 to-black/35" />
                  <div className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded bg-black/75 border border-white/15 text-[10px] font-semibold text-slate-200">
                    {spec.sourceLabelAr}
                  </div>
                  {isActive && (
                    <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded bg-amber-500 text-[#0c0f14] text-[10px] font-extrabold">
                      نشط
                    </div>
                  )}
                </div>

                <div className="p-4 flex flex-col gap-3">
                  <div>
                    <div className="text-base font-extrabold text-white">{spec.nameAr}</div>
                    <p className="text-xs text-slate-400 leading-relaxed mt-1">
                      {spec.subtitleAr}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => onSelectWorld(id)}
                    className="w-full py-2.5 rounded-lg text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5 transition-colors bg-amber-500 hover:bg-amber-400 text-[#0c0f14] disabled:opacity-55"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>جارٍ التحميل...</span>
                      </>
                    ) : (
                      <span>{isActive ? 'إعادة الدخول للمدينة المهجورة' : 'دخول'}</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
