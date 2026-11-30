import { useLayoutEffect } from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { AppStateProvider, useAppState } from './context/AppStateContext';
import { TopNav } from './components/TopNav';
import { DiscoverView } from './components/DiscoverView';
import { RestaurantDetailView } from './components/RestaurantDetailView';
import { VoiceBookingView } from './components/VoiceBookingView';
import { BookingsView } from './components/BookingsView';
import { KitchenDashboardView } from './components/KitchenDashboardView';
import { ResetDemoModal } from './components/ResetDemoModal';

function AppShell() {
  const { appMode, customerView, liveBanner, dismissLiveBanner } = useAppState();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [appMode, customerView]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-slate-900">
      <TopNav />

      {/* Live Sync Notification Toast */}
      {liveBanner && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3">
          <div
            role="status"
            aria-live="polite"
            className={`rounded-xl px-4 py-3 border flex items-center justify-between gap-3 text-xs sm:text-sm font-medium ${
              liveBanner.tone === 'emerald'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : liveBanner.tone === 'amber'
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : 'bg-slate-100 border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {liveBanner.tone === 'emerald' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              ) : (
                <Info className="w-4 h-4 text-amber-700 shrink-0" />
              )}
              <span className="truncate">{liveBanner.message}</span>
            </div>
            <button
              type="button"
              onClick={dismissLiveBanner}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg hover:bg-black/5 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Connected View */}
      <main className="flex-1">
        {appMode === 'kitchen' ? (
          <KitchenDashboardView />
        ) : customerView === 'discover' ? (
          <DiscoverView />
        ) : customerView === 'restaurant' ? (
          <RestaurantDetailView />
        ) : customerView === 'voice' ? (
          <VoiceBookingView />
        ) : (
          <BookingsView />
        )}
      </main>

      <footer
        className={`border-t border-slate-200 bg-white ${
          appMode === 'customer' ? 'mb-14 md:mb-0' : ''
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-center sm:justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-sm font-bold tracking-[-0.02em] leading-none">
              <span className="text-slate-950">Cue</span>
              <span className="text-burgundy-600">Up</span>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>From Your Voice to the Kitchen.</span>
          </div>
        </div>
      </footer>

      <ResetDemoModal />
    </div>
  );
}

export default function App() {
  return (
    <AppStateProvider>
      <AppShell />
    </AppStateProvider>
  );
}
