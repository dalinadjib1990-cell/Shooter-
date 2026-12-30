import React from 'react';
import { Compass, Globe2, Loader2, MapPin, X } from 'lucide-react';
import { WORLD_CATALOG, WORLD_ORDER, type WorldId } from '../three/worldManager';
import { OPEN_WORLD_SECTORS, SECTOR_ORDER, type SectorId } from '../three/openWorldSystem';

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
  activeSectorId,
  loading,
  onSelectWorld,
  onSelectSector,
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
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-[#0e121a] border border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Globe2 className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">اختيار عالم اللعب وقطاعات العالم المفتوح</h2>
              <p className="text-[11px] text-slate-400">
                قطاعات مترابطة ببوابات انتقال فعلية وبراميل وقود قابلة للتفجير وتسلّل تكتيكي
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

        {/* Interconnected Open-World Sectors Bar */}
        {onSelectSector && (
          <div className="px-3 sm:px-4 pt-3 pb-2 border-b border-white/10 bg-[#111622]">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-300 mb-2">
              <Compass className="w-3.5 h-3.5" />
              <span>قطاعات العالم المفتوح المترابطة</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {SECTOR_ORDER.map((sid) => {
                const sec = OPEN_WORLD_SECTORS[sid];
                const isCur = activeSectorId === sid;
                return (
                  <button
                    key={sid}
                    type="button"
                    disabled={loading}
                    onClick={() => onSelectSector(sid)}
                    className={`rounded-lg px-2 py-2 text-right border transition-colors cursor-pointer disabled:opacity-50 ${
                      isCur
                        ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                        : 'bg-[#171f2e] border-white/12 hover:border-sky-400/60 text-slate-200'
                    }`}
                  >
                    <div className="text-[11px] font-extrabold truncate">{sec.nameAr}</div>
                    <div className="text-[9.5px] text-slate-400 truncate mt-0.5">{sec.zoneTypeAr}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* World Cards Grid */}
        <div className="p-3 sm:p-4 overflow-y-auto studio-scroll grid grid-cols-1 sm:grid-cols-2 gap-3">
          {WORLD_ORDER.map((id) => {
            const spec = WORLD_CATALOG[id];
            const isActive = activeWorldId === id;
            return (
              <div
                key={id}
                className={`rounded-xl border overflow-hidden flex flex-col bg-[#141a24] transition-colors ${
                  isActive ? 'border-amber-400' : 'border-white/12 hover:border-white/25'
                }`}
              >
                {/* Preview Banner */}
                <div className="relative h-28 w-full bg-[#1a2230] overflow-hidden">
                  {spec.previewUrl ? (
                    <img
                      src={spec.previewUrl}
                      alt={spec.nameAr}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex flex-col items-center justify-center gap-1.5"
                      style={{
                        background:
                          'linear-gradient(135deg, #1b2230 0%, #2a241b 55%, #161b24 100%)',
                      }}
                    >
                      <MapPin className="w-7 h-7 text-amber-400" />
                      <span className="text-[11px] font-semibold text-amber-200">
                        الميدان الافتراضي الفوري
                      </span>
                    </div>
                  )}
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/75 border border-white/15 text-[10px] font-semibold text-slate-200">
                    {spec.sourceLabelAr}
                  </div>
                  {isActive && (
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-amber-500 text-[#0c0f14] text-[10px] font-extrabold">
                      نشط
                    </div>
                  )}
                </div>

                {/* Details + Enter */}
                <div className="p-3 flex flex-col gap-2 flex-1">
                  <div>
                    <div className="text-sm font-bold text-white">{spec.nameAr}</div>
                    <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                      {spec.subtitleAr}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => onSelectWorld(id)}
                    className={`mt-auto w-full py-2 rounded-lg text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5 transition-colors disabled:opacity-55 ${
                      isActive
                        ? 'bg-white/12 border border-amber-400/60 text-amber-200 hover:bg-white/18'
                        : 'bg-amber-500 hover:bg-amber-400 text-[#0c0f14]'
                    }`}
                  >
                    {loading && isActive ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>جارٍ التحميل...</span>
                      </>
                    ) : isActive ? (
                      <span>إعادة الدخول</span>
                    ) : (
                      <span>دخول</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Honest Note about preserved incompatible archive */}
        <div className="px-4 py-2.5 border-t border-white/10 bg-[#0b0e14] text-[10px] text-slate-400">
          ملاحظة تقنية: تم حفظ ملف <span className="text-slate-300 font-semibold">zombieland-master_30mo.zip</span> دون حذف، لكنه يحتوي على نماذج Windows/C++ قديمة (<span className="text-slate-300">.3ds / .ms3d / .bmp</span>) غير متوافقة مباشرة مع الويب وتحتاج تحويلاً خارجياً عبر Blender.
        </div>
      </div>
    </div>
  );
};
