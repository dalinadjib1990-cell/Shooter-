import React from 'react';
import { Crosshair, Flame, Layers, Shield, X } from 'lucide-react';
import { MISSION_CATALOG, MISSION_ORDER, type MissionId } from '../three/missionSystem';

interface MissionSelectModalProps {
  open: boolean;
  activeMissionId?: string;
  loading: boolean;
  onSelectMission: (id: MissionId) => void;
  onClose: () => void;
}

const DIFF_COLORS: Record<string, string> = {
  emerald: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
  sky: 'bg-sky-500/20 border-sky-400/50 text-sky-200',
  amber: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
  orange: 'bg-orange-500/20 border-orange-400/50 text-orange-200',
  rose: 'bg-rose-500/25 border-rose-400/60 text-rose-200',
};

export const MissionSelectModal: React.FC<MissionSelectModalProps> = ({
  open,
  activeMissionId,
  loading,
  onSelectMission,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-2xl bg-[#0d111a] border border-amber-400/25 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
              <Crosshair className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-white">المستوى الأول — المدينة المهجورة</h2>
              <p className="text-[11px] text-slate-400">
                سيتم بناء المستويات القادمة واحداً تلو الآخر بعد اعتماد هذه الخريطة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>إغلاق</span>
          </button>
        </div>

        {/* Active Mission Card */}
        <div className="p-4 overflow-y-auto studio-scroll">
          {MISSION_ORDER.map((id) => {
            const m = MISSION_CATALOG[id];
            const isActive = activeMissionId === id;
            const totalEnemies = m.waves.reduce((acc, w) => acc + w.units.length, 0);
            return (
              <div
                key={id}
                className="rounded-xl border border-amber-400/60 overflow-hidden flex flex-col bg-[#131926]"
              >
                <div className="relative h-36 w-full bg-[#1a2232] overflow-hidden">
                  {m.previewUrl ? (
                    <img src={m.previewUrl} alt={m.nameAr} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center"
                      style={{ background: 'linear-gradient(135deg, #2a2016 0%, #3d2c1b 55%, #161412 100%)' }}
                    >
                      <Shield className="w-8 h-8 text-amber-400/75" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#131926] via-transparent to-black/35" />
                  <div className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded bg-black/75 border border-white/15 text-[10px] font-bold text-amber-300">
                    المستوى {m.order}
                  </div>
                  <div className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded border text-[10px] font-bold ${DIFF_COLORS[m.difficultyColor]}`}>
                    {m.difficultyAr}
                  </div>
                </div>

                <div className="p-4 flex flex-col gap-3">
                  <div>
                    <div className="text-base font-extrabold text-white">{m.nameAr}</div>
                    <p className="text-xs text-slate-400 leading-relaxed mt-1">{m.subtitleAr}</p>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-300">
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/6 border border-white/10">
                      <Layers className="w-3.5 h-3.5 text-sky-400" />
                      {m.waves.length} مناطق قتالية
                    </span>
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/6 border border-white/10">
                      <Flame className="w-3.5 h-3.5 text-amber-400" />
                      {totalEnemies} عدو
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => onSelectMission(id)}
                    className="w-full py-2.5 rounded-lg text-xs font-extrabold cursor-pointer transition-colors disabled:opacity-50 bg-amber-500 hover:bg-amber-400 text-[#0c0f14]"
                  >
                    {loading && isActive ? 'جارٍ التجهيز...' : isActive ? 'إعادة المهمة' : 'ابدأ المهمة'}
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
