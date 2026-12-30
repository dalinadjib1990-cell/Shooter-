import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'حدث خطأ أثناء تشغيل اللعبة' };
  }

  private handleResetApp = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore cleanup errors and reload anyway
    }
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="fixed inset-0 flex items-center justify-center bg-[#090b10] text-white p-5 text-center"
        >
          <div className="max-w-sm w-full rounded-2xl bg-[#111622] border border-amber-400/35 p-6 shadow-2xl">
            <h1 className="text-lg font-extrabold text-amber-400 mb-2">تعذّر فتح اللعبة</h1>
            <p className="text-xs text-slate-300 leading-relaxed mb-5 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => void this.handleResetApp()}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0c0f14] font-extrabold text-sm cursor-pointer"
            >
              تحديث الكاش وإعادة التشغيل
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    window.location.reload();
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          void reg.update().catch(() => {});
        })
        .catch(() => {
          // Service worker registration skipped in restricted preview contexts
        });
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);

