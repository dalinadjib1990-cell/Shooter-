import React from 'react';
import { Crosshair, Flame, Layers, Shield, Skull, X } from 'lucide-react';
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
        className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-[#0d111a] border border-amber-400/25 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center">
              <Crosshair className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-white">المهمات التكتيكية — Cover Fire</h2>
              <p className="text-[11px] text-slate-400">
                سيناريوهات قتالية منظمة بالاحتماء خلف الحواجز والانتقال التكتيكي ومواجهة الزعماء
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

        {/* Mission Grid */}
        <div className="p-3 sm:p-4 overflow-y-auto studio-scroll grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {MISSION_ORDER.map((id) => {
            const m = MISSION_CATALOG[id];
            const isActive = activeMissionId === id;
            const totalEnemies = m.waves.reduce((acc, w) => acc + w.units.length, 0);
            return (
              <div
                key={id}
                className={`rounded-xl border overflow-hidden flex flex-col bg-[#131926] transition-colors ${
                  isActive ? 'border-amber-400' : m.hasBoss ? 'border-rose-500/45 hover:border-rose-400' : 'border-white/12 hover:border-white/25'
                }`}
              >
                <div className="relative h-24 w-full bg-[#1a2232] overflow-hidden">
                  {m.previewUrl ? (
                    <img src={m.previewUrl} alt={m.nameAr} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center"
                      style={{
                        background:
                          id === 'bunker_infiltration'
                            ? 'linear-gradient(135deg, #0b101b 0%, #1c2436 55%, #0a0d14 100%)'
                            : 'linear-gradient(135deg, #2a2016 0%, #3d2c1b 55%, #161412 100%)',
                      }}
                    >
                      <Shield className="w-8 h-8 text-amber-400/75" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#131926] via-transparent to-black/35" />
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/75 border border-white/15 text-[10px] font-bold text-amber-300">
                    مهمة {m.order}
                  </div>
                  <div className={`absolute top-2 left-2 px-2 py-0.5 rounded border text-[10px] font-bold ${DIFF_COLORS[m.difficultyColor]}`}>
                    {m.difficultyAr}
                  </div>
                  {m.hasBoss && (
                    <div className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold shadow">
                      <Skull className="w-3 h-3" />
                      <span>زعيم</span>
                    </div>
                  )}
                </div>

                <div className="p-3 flex flex-col gap-2 flex-1">
                  <div>
                    <div className="text-sm font-extrabold text-white">{m.nameAr}</div>
                    <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">{m.subtitleAr}</p>
                  </div>

                  <div className="flex items-center gap-2 text-[10px] text-slate-300 mt-auto pt-1">
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/6 border border-white/10">
                      <Layers className="w-3 h-3 text-sky-400" />
                      {m.waves.length} موجات
                    </span>
                    <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/6 border border-white/10">
                      <Flame className="w-3 h-3 text-amber-400" />
                      {totalEnemies} عدو
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => onSelectMission(id)}
                    className={`w-full py-2 rounded-lg text-xs font-extrabold cursor-pointer transition-colors disabled:opacity-50 ${
                      m.hasBoss
                        ? 'bg-rose-600 hover:bg-rose-500 text-white'
                        : 'bg-amber-500 hover:bg-amber-400 text-[#0c0f14]'
                    }`}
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
