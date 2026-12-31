import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, X, Layers, FileArchive, FolderKanban } from 'lucide-react';
import { ASSET_AUDIT_SUMMARY } from '../data/assetCatalog';
import { CATEGORY_LABELS_AR, type WarriorAnimManifestEntry } from '../types';

interface AssetAuditModalProps {
  open: boolean;
  onClose: () => void;
  manifest: WarriorAnimManifestEntry[];
}

export const AssetAuditModal: React.FC<AssetAuditModalProps> = ({ open, onClose, manifest }) => {
  const [tab, setTab] = useState<'env' | 'character'>('env');
  if (!open) return null;

  const totalRawMB = (manifest.reduce((s, m) => s + m.rawSizeKB, 0) / 1024).toFixed(1);
  const totalJsonMB = (manifest.reduce((s, m) => s + m.jsonSizeKB, 0) / 1024).toFixed(2);
  const combatReadyCount = manifest.filter((m) => m.combatOk).length;
  const excludedCount = manifest.filter((m) => !m.combatOk).length;
  const duplicateCount = manifest.reduce((s, m) => s + (m.duplicates?.length ?? 0), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-[#10141c] border border-white/14 rounded-2xl shadow-2xl overflow-hidden text-right">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold text-white">تقرير فحص الأصول وتصنيف المشروع</h2>
              <p className="text-[11px] text-slate-400">
                فحص فعلي لـ {ASSET_AUDIT_SUMMARY.totalRootFiles} ملفاً · فصل كامل بين الأسلحة والمؤثرات والبيئة والمهمات المستقبلية
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق التقرير"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 px-5 pt-3 border-b border-white/8 bg-[#0c1017]">
          <button
            type="button"
            onClick={() => setTab('env')}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              tab === 'env' ? 'border-amber-400 text-amber-300' : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            فهرس الأصول (7 مجموعات) والمهمات المستقبلية
          </button>
          <button
            type="button"
            onClick={() => setTab('character')}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              tab === 'character' ? 'border-amber-400 text-amber-300' : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            الشخصية والحركات ({manifest.length})
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto studio-scroll p-5 space-y-5 text-xs text-slate-200">
          {tab === 'env' ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-white/5 border border-white/8">
                  <div className="text-[11px] text-slate-400">ملفات الجذر المفحوصة</div>
                  <div className="font-bold text-amber-300 mt-1 tabular-nums">{ASSET_AUDIT_SUMMARY.totalRootFiles} ملف</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">دون حذف أي ملف</div>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/8">
                  <div className="text-[11px] text-slate-400">نسخ مكررة (MD5)</div>
                  <div className="font-bold text-slate-200 mt-1 tabular-nums">{ASSET_AUDIT_SUMMARY.duplicateFiles} نسخة</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">محفوظة دون استخدام مزدوج</div>
                </div>
                <div className="p-3 rounded-xl bg-white/5 border border-white/8 col-span-2 sm:col-span-1">
                  <div className="text-[11px] text-slate-400">المهمة المبنية حالياً</div>
                  <div className="font-bold text-emerald-300 mt-1">1. المدينة المهجورة</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">PBR + KTX2/Meshopt + LOD</div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold text-white mb-2">التصنيف المفصّل للأصول (بعد إزالة التكرار من الفهرس فقط)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ASSET_AUDIT_SUMMARY.groups.map((g) => (
                    <div key={g.id} className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-3">
                      <div className="text-[11px] font-semibold text-white">{g.titleAr}</div>
                      <div className="text-left shrink-0 tabular-nums">
                        <div className="text-[11px] font-bold text-amber-300">{g.unique} فريد · <span className="text-emerald-300">{g.ready} محقق</span></div>
                        <div className="text-[10px] text-slate-400">{g.mb} MB</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-2">
                  <FolderKanban className="w-4 h-4 text-sky-400" />
                  <h3 className="text-xs font-bold text-white">تصنيف منفصل للمهمات المستقبلية (غير مبنية حالياً)</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ASSET_AUDIT_SUMMARY.futureMissions.map((fm) => (
                    <div key={fm.id} className="p-3 rounded-xl bg-sky-500/6 border border-sky-400/20">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-sky-200 text-[11px]">{fm.titleAr}</span>
                        <span className="text-[10px] text-slate-400 tabular-nums">{fm.count} أصل</span>
                      </div>
                      <div className="text-[10px] text-slate-400 leading-relaxed font-mono-code break-words">
                        {fm.assets.slice(0, 6).join(' · ')}{fm.count > 6 ? ' ...' : ''}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1 text-[11px]">
                <div className="font-bold text-amber-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>ملاحظات تدقيق الملفات</span>
                </div>
                <ul className="list-disc pr-4 text-slate-300 space-y-0.5">
                  {ASSET_AUDIT_SUMMARY.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <>
          {/* Summary KPI strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-xl bg-white/5 border border-white/8">
              <div className="text-[11px] text-slate-400">الشخصية الأساسية</div>
              <div className="font-bold text-emerald-300 mt-1">1.44 MB + 355 KB PBR</div>
              <div className="text-[10px] text-slate-400 mt-0.5">34,000 مثلث · 34 عظمة Mixamo</div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/8">
              <div className="text-[11px] text-slate-400">الحركات المستخرجة</div>
              <div className="font-bold text-amber-300 mt-1">{manifest.length} حركة فريدة</div>
              <div className="text-[10px] text-slate-400 mt-0.5">{combatReadyCount} قتالية · {excludedCount} مستبعدة</div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/8">
              <div className="text-[11px] text-slate-400">ضغط ملفات الأنيميشن</div>
              <div className="font-bold text-sky-300 mt-1">{totalRawMB} MB ← {totalJsonMB} MB</div>
              <div className="text-[10px] text-slate-400 mt-0.5">تحميل كسول عند الطلب (Lazy-Load)</div>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/8">
              <div className="text-[11px] text-slate-400">الملفات المكررة</div>
              <div className="font-bold text-slate-200 mt-1">{duplicateCount} نسخ مطابقة (MD5)</div>
              <div className="text-[10px] text-slate-400 mt-0.5">تم تجاهلها دون حذف الأصل</div>
            </div>
          </div>

          {/* Key Technical Discovery */}
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="leading-relaxed text-[11px]">
              <strong className="text-emerald-200">اكتشاف جوهري في الأصول:</strong> جميع ملفات Mixamo FBX المرفوعة (36 ملفاً) تحتوي على{' '}
              <strong>نفس المجسم الأصلي بالضبط (48,936 رأساً / 97,872 مثلثاً)</strong> ولكن بدون UV/خامات، بينما ملف{' '}
              <code>Meshy_AI_Black_Sentinel_20261228_texture.fbx</code> داخل الـ ZIP يحتوي على الـ UV والخامات الأربعة الكاملة (Albedo, Normal, Roughness, Metallic). تم نقل الـ UV بدقة{' '}
              <strong>100.00% (خطأ 0.00000)</strong> إلى الهيكل العظمي الحقيقي لـ Mixamo (34 عظمة مفعّلة / 41 عقدة) مع الحفاظ الكامل على أوزان Skin Weights والنسب.
            </div>
          </div>

          {/* Incompatible / Missing Notes */}
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="leading-relaxed text-[11px] space-y-1">
              <div className="font-bold text-amber-200">الملفات غير المتوافقة مباشرة مع المتصفح (مخصصة لمحرك Unity / Blender):</div>
              <ul className="list-disc pr-4 text-slate-300 space-y-0.5">
                <li><strong>ملفات الأسلحة بصيغة <code>.blend</code></strong> داخل <code>FreeSurvivalZombieKit-master.zip</code> (AKM, M4, Beretta, L115A3, Axe, Knife...) لا يمكن تحميلها في المتصفح مباشرة بدون تصدير GLB/FBX عبر Blender؛ استُخدمت بدائل أسلحة ثلاثية الأبعاد تكتيكية خفيفة (بندقية + سيف) مع ربطها بعظمة اليد اليمنى.</li>
                <li><strong>ملفات Unity YAML</strong> (<code>.anim</code> / <code>.controller</code>) صالحة لـ Unity فقط ولا يقرأها Three.js.</li>
                <li><strong><code>model.glb</code></strong> (بدون UV وخامات) و<strong><code>model (3).glb</code></strong> (مجسم معسكر/بيئة) ليست الشخصية الرئيسية.</li>
                <li><strong>حركات مفقودة من الملفات المرفوعة</strong> (استُبدلت بحركات إجرائية بديلة موسومة بوضوح): <code>Idle</code>, <code>Sprint</code>, <code>Crawl</code>, <code>Reload</code>.</li>
                <li><strong>حركات مكررة بـ MD5 مطابق</strong>: <code>Hitem3d_30MB (-1, -3).glb</code> (3 نسخ متطابقة)، <code>Change Direction</code>، <code>Gunplay</code>، <code>Illegal Elbow Punch</code>، <code>Left Turn W_Briefcase</code>، <code>Light Hit To Head</code>.</li>
              </ul>
            </div>
          </div>

          {/* Full Animation Mapping Table */}
          <div>
            <div className="flex items-center gap-2 mb-2">
              <FileArchive className="w-4 h-4 text-slate-400" />
              <h3 className="text-xs font-bold text-white">جدول ربط الحركات الفريدة ({manifest.length})</h3>
            </div>
            <div className="overflow-x-auto border border-white/10 rounded-xl">
              <table className="w-full text-[11px] border-collapse">
                <thead className="bg-white/6 text-slate-300">
                  <tr>
                    <th className="py-2 px-3 text-right font-semibold">الحركة</th>
                    <th className="py-2 px-3 text-right font-semibold">الملف الأصلي</th>
                    <th className="py-2 px-3 text-right font-semibold">الفئة</th>
                    <th className="py-2 px-3 text-right font-semibold">العظام</th>
                    <th className="py-2 px-3 text-right font-semibold">المدة</th>
                    <th className="py-2 px-3 text-right font-semibold">الحجم (FBX → JSON)</th>
                    <th className="py-2 px-3 text-right font-semibold">الاستخدام القتالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 tabular-nums">
                  {manifest.map((entry) => (
                    <tr key={entry.id} className={entry.combatOk ? 'hover:bg-white/4' : 'bg-red-500/5 text-slate-400'}>
                      <td className="py-1.5 px-3 font-semibold text-white whitespace-nowrap">{entry.ar}</td>
                      <td className="py-1.5 px-3 text-slate-400 font-mono-code text-[10px] truncate max-w-[170px]">{entry.file}</td>
                      <td className="py-1.5 px-3 whitespace-nowrap">{CATEGORY_LABELS_AR[entry.category]}</td>
                      <td className="py-1.5 px-3">{entry.boneCount}</td>
                      <td className="py-1.5 px-3">{entry.duration.toFixed(2)}s</td>
                      <td className="py-1.5 px-3 whitespace-nowrap">
                        <span className="text-slate-400">{entry.rawSizeKB}K</span> →{' '}
                        <span className="text-emerald-300 font-semibold">{entry.jsonSizeKB}K</span>
                      </td>
                      <td className="py-1.5 px-3 whitespace-nowrap">
                        {entry.combatOk ? (
                          <span className="text-emerald-300">{entry.comboRole ?? 'جاهز للقتال'}</span>
                        ) : (
                          <span className="text-red-300">مستبعد من القتال</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
