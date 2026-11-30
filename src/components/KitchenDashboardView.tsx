import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChefHat,
  Flame,
  RotateCcw,
  Search,
} from 'lucide-react';
import { RESTAURANTS } from '../data/restaurants';
import { useAppState } from '../context/AppStateContext';
import {
  DishPrepStatus,
  KitchenPrepStage,
  Reservation,
  ReservationStatus,
} from '../types';
import { calculateKitchenPrepPlan } from '../utils/kitchenPlanner';

type DashboardFilter =
  | 'all'
  | 'needs_attention'
  | 'upcoming'
  | 'preparing'
  | 'ready'
  | 'cancelled';

const FILTER_TABS: Array<{ id: DashboardFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'needs_attention', label: 'Needs Attention' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
  { id: 'cancelled', label: 'Cancelled' },
];

const STATUS_LABELS: Record<ReservationStatus, { text: string; className: string }> = {
  confirmed: { text: 'Confirmed', className: 'text-slate-700 font-semibold' },
  awaiting_arrival: { text: 'Reminder Sent', className: 'text-amber-700 font-semibold' },
  arrival_confirmed: { text: 'Customer Confirmed Arrival', className: 'text-emerald-700 font-bold' },
  preparing: { text: 'Preparing', className: 'text-burgundy-700 font-semibold' },
  ready: { text: 'Ready', className: 'text-emerald-700 font-semibold' },
  completed: { text: 'Completed', className: 'text-slate-500 font-medium' },
  cancelled: { text: 'Cancelled', className: 'text-red-700 font-medium' },
};

const STATUS_PRIORITY: Record<ReservationStatus, number> = {
  arrival_confirmed: 0,
  preparing: 1,
  awaiting_arrival: 2,
  confirmed: 3,
  ready: 4,
  completed: 5,
  cancelled: 6,
};

function getCurrentKitchenStage(status: ReservationStatus): KitchenPrepStage {
  if (status === 'ready') return 'ready';
  if (status === 'preparing') return 'preparing';
  return 'not_started';
}

export function KitchenDashboardView() {
  const {
    reservations,
    kitchenRestaurantFilter,
    setKitchenRestaurantFilter,
    updateReservationStatus,
    setKitchenPrepStage,
    updateDishStatus,
    triggerArrivalReminder,
    cancelReservation,
    resetDemoData,
    demoResetVersion,
  } = useAppState();

  const [statusFilter, setStatusFilter] = useState<DashboardFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (demoResetVersion === 0) return;
    setStatusFilter('all');
    setSearchTerm('');
  }, [demoResetVersion]);

  const scopedReservations = useMemo(() => {
    const base =
      kitchenRestaurantFilter === 'all'
        ? reservations
        : reservations.filter((r) => r.restaurantId === kitchenRestaurantFilter);
    return [...base].sort((a, b) => {
      const pDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      if (pDiff !== 0) return pDiff;
      return a.arrivalMinutesFromNow - b.arrivalMinutesFromNow;
    });
  }, [reservations, kitchenRestaurantFilter]);

  const metrics = useMemo(() => {
    const needsAction = scopedReservations.filter(
      (r) => r.status === 'arrival_confirmed' || r.status === 'awaiting_arrival'
    ).length;
    const preparingBookings = scopedReservations.filter((r) => r.status === 'preparing').length;
    const readyBookings = scopedReservations.filter((r) => r.status === 'ready').length;
    const upcomingBookings = scopedReservations.filter(
      (r) => r.status === 'confirmed' || r.status === 'awaiting_arrival'
    ).length;

    let dishesCooking = 0;
    for (const r of scopedReservations) {
      if (r.status === 'cancelled' || r.status === 'completed') continue;
      for (const d of r.selectedDishes) {
        if (d.prepStatus === 'preparing') dishesCooking += d.quantity;
      }
    }

    return {
      needsAction,
      preparingBookings,
      dishesCooking,
      readyBookings,
      upcomingBookings,
    };
  }, [scopedReservations]);

  // Live arrival-confirmed reservations waiting for kitchen to start preparation
  const arrivalConfirmedBookings = useMemo(() => {
    return scopedReservations.filter((r) => r.status === 'arrival_confirmed');
  }, [scopedReservations]);

  // Priority live cooking & customer-confirmed-arrival bookings shown at the top in default view
  const urgentKitchenBookings = useMemo(() => {
    return scopedReservations.filter(
      (r) => r.status === 'arrival_confirmed' || r.status === 'preparing'
    );
  }, [scopedReservations]);

  const isDefaultSplitView = statusFilter === 'all' && searchTerm.trim() === '';

  const queueReservations = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedReservations.filter((r) => {
      if (isDefaultSplitView && (r.status === 'arrival_confirmed' || r.status === 'preparing')) {
        return false;
      }
      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'needs_attention'
            ? r.status === 'arrival_confirmed' || r.status === 'awaiting_arrival'
            : statusFilter === 'upcoming'
              ? r.status === 'confirmed' || r.status === 'awaiting_arrival'
              : r.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.restaurantName.toLowerCase().includes(q) ||
        r.tableNumber.toLowerCase().includes(q) ||
        r.selectedDishes.some((d) => d.name.toLowerCase().includes(q))
      );
    });
  }, [scopedReservations, statusFilter, searchTerm, isDefaultSplitView]);

  const renderTicketCard = (res: Reservation, isUrgentBanner = false) => {
    const plan = calculateKitchenPrepPlan(res.selectedDishes, {
      arrivalTime: res.arrivalTime,
      arrivalMinutesFromNow: res.arrivalMinutesFromNow,
      runningLateMinutes: res.runningLateMinutes,
      status: res.status,
    });
    const statusStyle = STATUS_LABELS[res.status];
    const isActiveTicket = res.status !== 'completed' && res.status !== 'cancelled';
    const isStartCookAlert = res.status === 'arrival_confirmed';
    const currentKitchenStage = getCurrentKitchenStage(res.status);

    return (
      <article
        key={res.id}
        className={`rounded-2xl border p-5 space-y-4 ${
          isStartCookAlert
            ? 'bg-burgundy-50/70 border-burgundy-300 shadow-sm'
            : 'bg-white border-slate-200'
        }`}
      >
        {/* Ticket Header: Booking ID, Guest, Table, Arrival, Status */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3.5 border-b border-slate-100">
          <div className="space-y-1">
            {(isUrgentBanner || isStartCookAlert) && (
              <div
                className={`flex flex-wrap items-center gap-1.5 text-xs font-bold ${
                  isStartCookAlert ? 'text-emerald-800' : 'text-burgundy-800'
                }`}
              >
                {isStartCookAlert ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-700" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {isStartCookAlert
                    ? `Customer Confirmed Arrival${res.arrivalConfirmedAt ? ` (${res.arrivalConfirmedAt})` : ''} — Ready for Kitchen Preparation`
                    : 'Kitchen Preparing Order'}
                </span>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
              <span className="font-mono font-bold text-slate-900">#{res.id}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-medium text-slate-700">{res.restaurantName}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="text-slate-600">Table {res.tableNumber}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className={statusStyle.className}>{statusStyle.text}</span>
            </div>
            <h3 className="font-display text-lg font-bold text-slate-950">
              {res.customerName} · {res.partySize} {res.partySize === 1 ? 'guest' : 'guests'}
            </h3>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-5 gap-y-1 text-xs tabular-nums shrink-0">
            <div>
              <p className="text-slate-500">Arrival</p>
              <p className="font-semibold text-slate-950">
                {res.date}, {res.arrivalTime}
                {isActiveTicket && res.arrivalMinutesFromNow > 0
                  ? ` (~${res.arrivalMinutesFromNow}m)`
                  : ''}
              </p>
            </div>
            {res.selectedDishes.length > 0 && (
              <>
                <div>
                  <p className="text-slate-500">Start Final Cook</p>
                  <p className="font-mono font-semibold text-slate-950">
                    {plan.recommendedStartTimeLabel}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Total Prep</p>
                  <p className="font-mono font-semibold text-slate-950">
                    {plan.concurrentTotalMinutes} min
                  </p>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Two-Column Body: Advance-Selected Dishes + Actionable Timing */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">
                Advance-Selected Dishes ({plan.totalItems})
              </span>
              {plan.totalPrice > 0 && (
                <span className="font-mono tabular-nums font-semibold text-slate-800">
                  ₹{plan.totalPrice}
                </span>
              )}
            </div>

            {res.selectedDishes.length === 0 ? (
              <p className="text-xs text-slate-500">
                Table-only booking — no advance dishes requested.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white overflow-hidden">
                {res.selectedDishes.map((dish) => (
                  <div
                    key={dish.dishId}
                    className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-950 text-sm">
                        {dish.name}{' '}
                        <span className="font-mono text-slate-500">×{dish.quantity}</span>
                      </p>
                      <p className="text-slate-500 mt-0.5 tabular-nums">
                        {dish.station} · Prep {dish.miseEnPlaceMinutes}m + Cook{' '}
                        {dish.finalCookMinutes}m
                      </p>
                      <p className="text-slate-600 mt-0.5">
                        {plan.shouldStartFinalCook || dish.prepStatus === 'preparing'
                          ? dish.finalCookNote
                          : dish.miseEnPlaceNote}
                      </p>
                    </div>

                    {isActiveTicket && (
                      <div className="flex items-center gap-1 shrink-0">
                        {(['mise_en_place', 'preparing', 'ready'] as DishPrepStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => updateDishStatus(res.id, dish.dishId, st)}
                            className={`px-2.5 py-1 min-h-[32px] rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                              dish.prepStatus === st
                                ? st === 'ready'
                                  ? 'bg-emerald-700 text-white'
                                  : st === 'preparing'
                                    ? 'bg-burgundy-600 text-white'
                                    : 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {st === 'mise_en_place'
                              ? 'Prep'
                              : st === 'preparing'
                                ? 'Cooking'
                                : 'Ready'}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {res.specialRequests && (
              <p className="text-xs text-slate-600 pt-0.5">
                <span className="font-semibold text-slate-900">Guest Note:</span>{' '}
                {res.specialRequests}
              </p>
            )}
          </div>

          {/* Mathematically Consistent Two-Phase Timing Guidance */}
          <div className="lg:col-span-5 bg-slate-50 rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">Kitchen Timing</span>
              <span className="font-mono text-slate-600 tabular-nums">
                {res.arrivalConfirmedAt ?? (isActiveTicket ? `ETA ~${res.arrivalMinutesFromNow}m` : res.status)}
              </span>
            </div>

            {res.selectedDishes.length > 0 && (
              <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-slate-200/80 tabular-nums">
                <div>
                  <p className="text-slate-500">1. Advance Prep</p>
                  <p className="font-mono font-semibold text-slate-950 mt-0.5">
                    {plan.miseEnPlaceMinutes} min
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {plan.shouldPrepIngredientsNow ? 'Stage now' : 'Stage before arrival'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">2. Final Cooking</p>
                  <p className="font-mono font-semibold text-slate-950 mt-0.5">
                    {plan.finalCookMinutes} min
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {plan.shouldStartFinalCook
                      ? 'Start now'
                      : `Hold until ${plan.recommendedStartTimeLabel}`}
                  </p>
                </div>
              </div>
            )}

            <p className="text-slate-700 leading-relaxed pt-2 border-t border-slate-200/80">
              {plan.kitchenInstruction}
            </p>
          </div>
        </div>

        {/* Action Row: Restaurant-Initiated Reminder + Kitchen Status Controls (Not Started / Preparing / Ready) */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Left: Arrival Reminder & Arrival Status Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {res.status === 'confirmed' && (
              <button
                type="button"
                onClick={() => triggerArrivalReminder(res.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Send Arrival Reminder</span>
              </button>
            )}

            {res.status === 'awaiting_arrival' && (
              <div className="inline-flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold whitespace-nowrap">
                  <Bell className="w-3.5 h-3.5 text-amber-700" />
                  <span>
                    Reminder Sent
                    {res.reminderSentAt ? ` · ${res.reminderSentAt}` : ''}
                  </span>
                </span>
                <span className="text-slate-500">
                  {res.customerNotYet
                    ? 'Guest replied “Not yet”'
                    : 'Awaiting customer confirmation'}
                </span>
              </div>
            )}

            {res.status === 'arrival_confirmed' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                <span>Customer Confirmed Arrival</span>
              </span>
            )}

            {res.status === 'ready' && (
              <button
                type="button"
                onClick={() => updateReservationStatus(res.id, 'completed')}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <span>Mark Completed</span>
              </button>
            )}
          </div>

          {/* Right: Kitchen Preparation Status Controls (Not Started | Preparing | Ready) + Cancel */}
          {isActiveTicket && (
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label={`Kitchen preparation status for #${res.id}`}
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200"
              >
                <span className="px-2 text-[11px] font-medium text-slate-500 hidden sm:inline">
                  Kitchen
                </span>
                {(
                  [
                    { id: 'not_started', label: 'Not Started' },
                    { id: 'preparing', label: 'Preparing' },
                    { id: 'ready', label: 'Ready' },
                  ] as Array<{ id: KitchenPrepStage; label: string }>
                ).map((stage) => {
                  const isActiveStage = currentKitchenStage === stage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      aria-pressed={isActiveStage}
                      onClick={() => setKitchenPrepStage(res.id, stage.id)}
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        isActiveStage
                          ? stage.id === 'ready'
                            ? 'bg-emerald-700 text-white shadow-sm'
                            : stage.id === 'preparing'
                              ? 'bg-burgundy-600 text-white shadow-sm'
                              : 'bg-slate-900 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-950 hover:bg-white/70'
                      }`}
                    >
                      {stage.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => cancelReservation(res.id)}
                className="inline-flex items-center gap-1 px-2.5 py-2 min-h-[38px] rounded-xl text-red-700 text-xs font-medium hover:bg-red-50 cursor-pointer whitespace-nowrap"
              >
                <span>Cancel</span>
              </button>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-16 space-y-8">
      {/* Header & Restaurant Scope */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950">
            Staff &amp; Kitchen Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-medium sr-only sm:not-sr-only">Kitchen</span>
            <select
              value={kitchenRestaurantFilter}
              onChange={(e) => setKitchenRestaurantFilter(e.target.value)}
              aria-label="Filter dashboard by restaurant"
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900 focus:border-burgundy-500 focus:outline-none cursor-pointer"
            >
              <option value="all">All Restaurants ({reservations.length})</option>
              {RESTAURANTS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo Data</span>
          </button>
        </div>
      </section>

      {/* Compact 4-Metric Operational Strip */}
      <section aria-label="Kitchen operational metrics">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Needs Attention</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-amber-700 mt-1">
              {metrics.needsAction}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Arriving or awaiting confirm</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Preparing Now</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-burgundy-700 mt-1">
              {metrics.preparingBookings}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              {metrics.dishesCooking} {metrics.dishesCooking === 1 ? 'dish' : 'dishes'} cooking
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Ready at Pass</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
              {metrics.readyBookings}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Plated for table service</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Upcoming</p>
            <p className="font-mono tabular-nums text-2xl font-bold text-slate-950 mt-1">
              {metrics.upcomingBookings}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Advance prep only</p>
          </div>
        </div>
      </section>

      {/* Live Visual Alert when Customers Have Confirmed Arrival */}
      {arrivalConfirmedBookings.length > 0 && (
        <section
          role="status"
          aria-live="polite"
          className="rounded-2xl bg-emerald-50 border border-emerald-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-emerald-950">
                Customer Confirmed Arrival · {arrivalConfirmedBookings.length}{' '}
                {arrivalConfirmedBookings.length === 1 ? 'reservation' : 'reservations'} ready for
                kitchen preparation
              </p>
              <p className="text-xs text-emerald-900">
                {arrivalConfirmedBookings
                  .map((r) => `#${r.id} ${r.customerName} (${r.arrivalTime})`)
                  .join(' · ')}
              </p>
            </div>
          </div>
          {statusFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="px-3.5 py-2 min-h-[38px] rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 whitespace-nowrap cursor-pointer shrink-0 self-start sm:self-center"
            >
              Show Priority Tickets
            </button>
          )}
        </section>
      )}

      {/* Action Required Now (Customer Confirmed Arrival & Preparing — shown in default All view without duplicating below) */}
      {isDefaultSplitView && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-burgundy-600" />
              <h2 className="font-display text-xl font-bold text-slate-950">
                Priority Preparation &amp; Confirmed Arrivals ({urgentKitchenBookings.length})
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Send arrival reminders on upcoming bookings below · Start preparation once guests confirm arrival
            </p>
          </div>

          {urgentKitchenBookings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
              <p className="text-sm font-semibold text-slate-900">
                No arrival-confirmed or cooking orders right now
              </p>
              <p className="text-xs text-slate-600">
                Click “Send Arrival Reminder” on an upcoming reservation below. Once the customer
                confirms they are on their way, the ticket moves here as a preparation priority.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {urgentKitchenBookings.map((res) => renderTicketCard(res, true))}
            </div>
          )}
        </section>
      )}

      {/* Upcoming & Reservation Queue */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="font-display text-xl font-bold text-slate-950">
            {isDefaultSplitView ? 'Upcoming & Other Reservations' : 'Reservation Queue'}
          </h2>

          <div className="relative md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search ID, guest, table, or dish..."
              aria-label="Search reservations"
              className="w-full pl-10 pr-3 py-2 min-h-[42px] rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-burgundy-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter reservations by status"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto"
        >
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-2 min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-950 font-semibold shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Reservation Tickets */}
        {queueReservations.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
            <ChefHat className="w-7 h-7 text-slate-300 mx-auto" />
            <p className="font-display text-base font-semibold text-slate-900">
              No reservations in this view
            </p>
            <p className="text-xs text-slate-500">
              Switch filter tabs or create a new booking from the Customer App.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {queueReservations.map((res) => renderTicketCard(res, false))}
          </div>
        )}
      </section>
    </div>
  );
}
