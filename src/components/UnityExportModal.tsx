import React, { useMemo, useState } from 'react';
import { X, Copy, Check, Download } from 'lucide-react';
import type { CharacterInfo, ClipItem } from '../types';
import { generateUnityExportPack } from '../unity/unityScripts';

interface UnityExportModalProps {
  open: boolean;
  onClose: () => void;
  character: CharacterInfo;
  clips: ClipItem[];
}

export const UnityExportModal: React.FC<UnityExportModalProps> = ({
  open,
  onClose,
  character,
  clips,
}) => {
  const files = useMemo(() => generateUnityExportPack(character, clips), [character, clips]);
  const [activeId, setActiveId] = useState(files[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const activeFile = files.find((f) => f.id === activeId) ?? files[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopiedId(activeFile.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const handleDownload = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadAll = () => {
    files.forEach((file, idx) => {
      window.setTimeout(() => {
        handleDownload(file.filename, file.code);
      }, idx * 140);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="تصدير ملفات Unity للعبة Shooter 3D"
    >
      <div className="w-[min(920px,96vw)] h-[min(640px,88vh)] flex flex-col bg-[#11161f] border border-white/12 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-base font-bold text-white">حزمة تصدير محرك Unity — Shooter 3D</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              سكربتات C# جاهزة ومضبوطة لـ <span className="text-slate-200">{character.name}</span> · {character.mappedBones.length} عظمة متوافقة · {clips.length} حركات
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadAll}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0c0f14] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تحميل جميع الملفات</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 rounded-lg bg-white/8 hover:bg-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* File Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-white/8 bg-[#0c1017] overflow-x-auto studio-scroll">
          {files.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setActiveId(f.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeFile.id === f.id
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Code Viewer Toolbar */}
        <div className="flex items-center justify-between px-5 py-2 border-b border-white/6 bg-[#0e131b]">
          <span className="font-mono-code text-xs text-slate-300">{activeFile.filename}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-white/8 hover:bg-white/15 text-slate-200 transition-colors cursor-pointer"
            >
              {copiedId === activeFile.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>تم النسخ</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleDownload(activeFile.filename, activeFile.code)}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-white/8 hover:bg-white/15 text-slate-200 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تحميل</span>
            </button>
          </div>
        </div>

        {/* Code Content */}
        <div className="flex-1 overflow-auto studio-scroll bg-[#090d13] p-5">
          <pre
            dir={activeFile.language === 'markdown' ? 'rtl' : 'ltr'}
            className={`text-xs leading-relaxed whitespace-pre-wrap break-words ${
              activeFile.language === 'markdown'
                ? 'font-sans text-slate-200'
                : 'font-mono-code text-slate-200'
            }`}
          >
            {activeFile.code}
          </pre>
        </div>
      </div>
    </div>
  );
};
