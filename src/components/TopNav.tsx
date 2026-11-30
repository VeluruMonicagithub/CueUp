import { CalendarCheck, ChefHat, Compass, Mic, User } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';

export function TopNav() {
  const {
    appMode,
    setAppMode,
    customerView,
    setCustomerView,
  } = useAppState();

  const isActive = (target: 'discover' | 'voice' | 'bookings' | 'kitchen') => {
    if (target === 'kitchen') return appMode === 'kitchen';
    return appMode === 'customer' && customerView === target;
  };

  return (
    <>
      {/* Desktop & Mobile Top Navigation — Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: CueUp Typographic Brand Lockup */}
          <button
            type="button"
            aria-label="CueUp — From Your Voice to the Kitchen."
            onClick={() => {
              setAppMode('customer');
              setCustomerView('discover');
            }}
            className="group flex flex-col items-start text-left shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy-600 rounded"
          >
            <span className="inline-flex items-baseline font-display text-xl sm:text-[22px] font-bold tracking-[-0.03em] leading-none whitespace-nowrap">
              <span className="text-slate-950 group-hover:text-slate-800 transition-colors">
                Cue
              </span>
              <span className="text-burgundy-600 group-hover:text-burgundy-700 transition-colors">
                Up
              </span>
            </span>
            <span className="hidden sm:block text-[10.5px] font-normal tracking-normal text-slate-500 leading-tight mt-0.5 whitespace-nowrap">
              From Your Voice to the Kitchen.
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Text Navigation Links (Mode-Specific) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            {appMode === 'customer' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setAppMode('customer');
                    setCustomerView('discover');
                  }}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isActive('discover') || customerView === 'restaurant'
                      ? 'text-slate-950 border-burgundy-600 font-semibold'
                      : 'border-transparent hover:text-slate-900'
                  }`}
                >
                  Discover
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAppMode('customer');
                    setCustomerView('voice');
                  }}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isActive('voice')
                      ? 'text-slate-950 border-burgundy-600 font-semibold'
                      : 'border-transparent hover:text-slate-900'
                  }`}
                >
                  Voice Booking
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAppMode('customer');
                    setCustomerView('bookings');
                  }}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isActive('bookings')
                      ? 'text-slate-950 border-burgundy-600 font-semibold'
                      : 'border-transparent hover:text-slate-900'
                  }`}
                >
                  My Bookings
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAppMode('kitchen')}
                className="py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 text-slate-950 border-burgundy-600 font-semibold"
              >
                Kitchen Staff
              </button>
            )}
          </nav>

          {/* Zone 3: Switchable Customer | Restaurant Mode Toggle */}
          <div
            role="group"
            aria-label="Switch between Customer and Restaurant views"
            className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 shrink-0"
          >
            <button
              type="button"
              aria-pressed={appMode === 'customer'}
              onClick={() => {
                setAppMode('customer');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-burgundy-600 ${
                appMode === 'customer'
                  ? 'bg-burgundy-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>Customer</span>
            </button>
            <span aria-hidden="true" className="mx-0.5 text-slate-300 text-xs select-none">
              |
            </span>
            <button
              type="button"
              aria-pressed={appMode === 'kitchen'}
              onClick={() => setAppMode('kitchen')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900 ${
                appMode === 'kitchen'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <ChefHat className="w-3.5 h-3.5 shrink-0" />
              <span>Restaurant</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Thumb-Zone Navigation Bar (Customer App: 3 customer tabs only) */}
      {appMode === 'customer' && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-3"
        >
          <button
            type="button"
            onClick={() => {
              setAppMode('customer');
              setCustomerView('discover');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium cursor-pointer ${
              isActive('discover') || customerView === 'restaurant'
                ? 'text-burgundy-700 font-semibold'
                : 'text-slate-500'
            }`}
          >
            <Compass className="w-5 h-5" />
            <span>Discover</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAppMode('customer');
              setCustomerView('voice');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium cursor-pointer ${
              isActive('voice') ? 'text-burgundy-700 font-semibold' : 'text-slate-500'
            }`}
          >
            <Mic className="w-5 h-5" />
            <span>Voice Booking</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAppMode('customer');
              setCustomerView('bookings');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium cursor-pointer ${
              isActive('bookings') ? 'text-burgundy-700 font-semibold' : 'text-slate-500'
            }`}
          >
            <CalendarCheck className="w-5 h-5" />
            <span>My Bookings</span>
          </button>
        </nav>
      )}
    </>
  );
}
