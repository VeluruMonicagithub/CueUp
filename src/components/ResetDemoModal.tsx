import { useEffect } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';

export function ResetDemoModal() {
  const {
    isResetModalOpen,
    isResetting,
    closeResetModal,
    confirmResetDemoData,
  } = useAppState();

  useEffect(() => {
    if (!isResetModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isResetting) {
        closeResetModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isResetModalOpen, isResetting, closeResetModal]);

  if (!isResetModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
      onClick={() => {
        if (!isResetting) closeResetModal();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-demo-modal-title"
        aria-describedby="reset-demo-modal-description"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-burgundy-50 border border-burgundy-200 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5 text-burgundy-700" />
            </div>
            <div>
              <h2
                id="reset-demo-modal-title"
                className="font-display text-lg font-bold text-slate-950"
              >
                Reset Demo Data?
              </h2>
              <p
                id="reset-demo-modal-description"
                className="text-sm text-slate-600 leading-relaxed mt-1.5"
              >
                This will clear all demo bookings, arrival confirmations, kitchen progress and
                notifications. Restaurant information and menus will remain unchanged.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isResetting}
            onClick={closeResetModal}
            aria-label="Close confirmation modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            disabled={isResetting}
            onClick={closeResetModal}
            className="inline-flex items-center justify-center px-4 py-2.5 min-h-[42px] rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isResetting}
            onClick={confirmResetDemoData}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-burgundy-600 text-white text-sm font-semibold hover:bg-burgundy-700 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Demo Data</span>
          </button>
        </div>
      </div>
    </div>
  );
}
