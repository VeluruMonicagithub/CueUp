import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  History,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { getRestaurantById } from '../data/restaurants';
import { useSpeech } from '../hooks/useSpeech';
import { Reservation, ReservationStatus } from '../types';
import { calculateKitchenPrepPlan } from '../utils/kitchenPlanner';
import { parseArrivalVoiceIntent } from '../utils/voiceAgentEngine';
import { ImageWithFallback } from './ImageWithFallback';

const STATUS_META: Record<
  ReservationStatus,
  { shortLabel: string; label: string; toneClass: string }
> = {
  confirmed: {
    shortLabel: 'Confirmed',
    label: 'Confirmed',
    toneClass: 'text-slate-700',
  },
  awaiting_arrival: {
    shortLabel: 'Reminder Sent',
    label: 'Reminder Sent',
    toneClass: 'text-amber-700',
  },
  arrival_confirmed: {
    shortLabel: 'On the Way',
    label: 'Customer Confirmed Arrival',
    toneClass: 'text-emerald-700',
  },
  preparing: {
    shortLabel: 'Preparing',
    label: 'Kitchen Preparing',
    toneClass: 'text-burgundy-700',
  },
  ready: {
    shortLabel: 'Ready',
    label: 'Dishes Ready',
    toneClass: 'text-emerald-700',
  },
  completed: {
    shortLabel: 'Completed',
    label: 'Completed',
    toneClass: 'text-slate-600',
  },
  cancelled: {
    shortLabel: 'Cancelled',
    label: 'Cancelled',
    toneClass: 'text-red-700',
  },
};

const PROGRESS_STAGES = [
  { id: 'booked', label: 'Booked' },
  { id: 'reminder', label: 'Reminder' },
  { id: 'on_the_way', label: 'On the Way' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
] as const;

function getReachedStageIndex(reservation: Reservation): number {
  const { status, reminderTriggered } = reservation;
  if (status === 'cancelled') return -1;
  if (status === 'ready' || status === 'completed') return 4;
  if (status === 'preparing') return 3;
  if (status === 'arrival_confirmed') return 2;
  if (status === 'awaiting_arrival' || reminderTriggered) return 1;
  return 0;
}

type PastFilter = 'all' | 'completed' | 'cancelled';

export function BookingsView() {
  const {
    reservations,
    activeReservationId,
    setActiveReservationId,
    confirmArrival,
    respondNotYet,
    markRunningLate,
    cancelReservation,
    deleteReservation,
    setCustomerView,
    openRestaurantDetail,
    openVoiceBookingForRestaurant,
    resetDemoData,
    demoResetVersion,
    language,
  } = useAppState();

  const speech = useSpeech(language);
  const [voiceAckMessage, setVoiceAckMessage] = useState<string | null>(null);
  const [arrivalVoiceFeedback, setArrivalVoiceFeedback] = useState<string | null>(null);
  const [pastFilter, setPastFilter] = useState<PastFilter>('all');

  const activeBookings = useMemo(
    () =>
      reservations.filter(
        (r) => r.status !== 'completed' && r.status !== 'cancelled'
      ),
    [reservations]
  );

  const pastBookings = useMemo(
    () =>
      reservations.filter(
        (r) => r.status === 'completed' || r.status === 'cancelled'
      ),
    [reservations]
  );

  const filteredPastBookings = useMemo(() => {
    if (pastFilter === 'all') return pastBookings;
    return pastBookings.filter((r) => r.status === pastFilter);
  }, [pastBookings, pastFilter]);

  const selectedReservation: Reservation | null = useMemo(() => {
    if (activeBookings.length === 0) {
      return pastBookings.find((r) => r.id === activeReservationId) ?? null;
    }
    return (
      activeBookings.find((r) => r.id === activeReservationId) ??
      pastBookings.find((r) => r.id === activeReservationId) ??
      activeBookings[0]
    );
  }, [activeBookings, pastBookings, activeReservationId]);

  const prepPlan = useMemo(() => {
    if (!selectedReservation) return null;
    return calculateKitchenPrepPlan(selectedReservation.selectedDishes, {
      arrivalTime: selectedReservation.arrivalTime,
      arrivalMinutesFromNow: selectedReservation.arrivalMinutesFromNow,
      runningLateMinutes: selectedReservation.runningLateMinutes,
      status: selectedReservation.status,
    });
  }, [selectedReservation]);

  const handleConfirmOnMyWay = (reservation: Reservation) => {
    confirmArrival(reservation.id);
    const ack =
      language === 'te-IN'
        ? `ధన్యవాదాలు! మీరు వస్తున్నారని ${reservation.restaurantName} కు తెలియజేశాము.`
        : language === 'hi-IN'
          ? `धन्यवाद! हमने ${reservation.restaurantName} को सूचित कर दिया है कि आप रास्ते में हैं।`
          : `We've informed ${reservation.restaurantName} that you're on your way.`;
    setVoiceAckMessage(ack);
    setArrivalVoiceFeedback(null);
    speech.speak(ack, language);
  };

  const handleNotYet = (reservation: Reservation) => {
    respondNotYet(reservation.id);
    setVoiceAckMessage(null);
    setArrivalVoiceFeedback(null);
  };

  const handleRunningLate = (reservation: Reservation) => {
    markRunningLate(reservation.id, 15);
    const ack =
      language === 'hi-IN'
        ? `कोई बात नहीं! हमने ${reservation.restaurantName} में आपके आगमन का समय 15 मिनट आगे बढ़ा दिया है और किचन को अंतिम कुकिंग रोकने की सूचना दे दी है।`
        : `No problem! We've shifted your arrival at ${reservation.restaurantName} by 15 minutes and advised the kitchen to hold final cooking.`;
    setVoiceAckMessage(ack);
    setArrivalVoiceFeedback(null);
    speech.speak(ack, language === 'hi-IN' ? 'hi-IN' : 'en-IN');
  };

  const handleCancel = (reservation: Reservation) => {
    cancelReservation(reservation.id);
    const ack =
      language === 'hi-IN'
        ? `${reservation.restaurantName} में आपकी बुकिंग #${reservation.id} रद्द कर दी गई है। हमने किचन को सूचित कर दिया है ताकि खाना बर्बाद न हो।`
        : `Your reservation #${reservation.id} at ${reservation.restaurantName} has been cancelled. We alerted the kitchen so no food is wasted.`;
    setVoiceAckMessage(ack);
    setArrivalVoiceFeedback(null);
    speech.speak(ack, language === 'hi-IN' ? 'hi-IN' : 'en-IN');
  };

  const handleVoiceArrivalConfirm = (reservation: Reservation) => {
    if (speech.isListening) {
      speech.stopListening();
      return;
    }
    setArrivalVoiceFeedback(null);
    speech.startListening((transcript) => {
      const intent = parseArrivalVoiceIntent(transcript);
      setArrivalVoiceFeedback(`Heard: “${transcript}”`);
      if (intent === 'on_my_way') {
        handleConfirmOnMyWay(reservation);
      } else if (intent === 'running_late') {
        handleRunningLate(reservation);
      } else if (intent === 'cancel') {
        handleCancel(reservation);
      } else {
        setArrivalVoiceFeedback(
          `Heard “${transcript}”. Say “I'm on my way”, “I'm running late”, or “Cancel reservation”.`
        );
      }
    });
  };

  const handleRebookFavorite = (pastRes: Reservation) => {
    const restaurant = getRestaurantById(pastRes.restaurantId);
    const freshDishes = pastRes.selectedDishes
      .filter((item) => {
        const menuDish = restaurant.menu.find((m) => m.id === item.dishId);
        return menuDish ? menuDish.available : false;
      })
      .map((item) => ({
        ...item,
        prepStatus: 'queued' as const,
      }));
    openVoiceBookingForRestaurant(pastRes.restaurantId, freshDishes);
  };

  useEffect(() => {
    if (demoResetVersion === 0) return;
    speech.stopSpeaking();
    speech.stopListening();
    speech.clearError();
    setVoiceAckMessage(null);
    setArrivalVoiceFeedback(null);
    setPastFilter('all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoResetVersion]);

  const handleResetBookings = () => {
    resetDemoData();
  };

  const handleDeleteBooking = (reservationId: string) => {
    setVoiceAckMessage(null);
    setArrivalVoiceFeedback(null);
    deleteReservation(reservationId);
  };

  if (reservations.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-12 pb-24 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-slate-950">
          No reservations yet
        </h1>
        <p className="text-sm text-slate-600">
          Start a voice conversation to reserve a table and pre-select your favorite dishes.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setCustomerView('voice')}
            className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-burgundy-600 text-white text-sm font-semibold hover:bg-burgundy-700 cursor-pointer"
          >
            <Mic className="w-4 h-4" />
            <span>Book a Table by Voice</span>
          </button>
          <button
            type="button"
            onClick={() => setCustomerView('discover')}
            className="inline-flex items-center gap-2 px-5 py-3 min-h-[48px] rounded-xl border border-slate-200 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 cursor-pointer"
          >
            <span>Discover Restaurants</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const meta = selectedReservation ? STATUS_META[selectedReservation.status] : null;
  const reachedStageIndex = selectedReservation ? getReachedStageIndex(selectedReservation) : -1;
  const showRestaurantReminderCard = Boolean(
    selectedReservation &&
      selectedReservation.reminderTriggered &&
      selectedReservation.status === 'awaiting_arrival'
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-16 space-y-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950">
            My Bookings
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCustomerView('voice')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-burgundy-600 text-white text-xs sm:text-sm font-semibold hover:bg-burgundy-700 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Voice Booking</span>
          </button>
          <button
            type="button"
            onClick={handleResetBookings}
            title="Clear all demo bookings, reminders, and kitchen progress"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Demo Data</span>
          </button>
        </div>
      </div>

      {/* Main Split: Compact Reservation List (Left) + Selected Reservation Details (Right) */}
      {selectedReservation && prepPlan && meta ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Clean Reservation List (only Restaurant Name, Time, ID, Status) */}
          <aside className="lg:col-span-4 space-y-3" aria-label="Active reservations">
            <h2 className="text-xs font-semibold text-slate-500 px-1">
              Upcoming &amp; Active ({activeBookings.length})
            </h2>
            {activeBookings.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-900">No active reservations</p>
                <p className="text-xs text-slate-500">
                  Book a table by voice or re-book from your past visits below.
                </p>
                <button
                  type="button"
                  onClick={() => setCustomerView('voice')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] rounded-xl bg-burgundy-600 text-white text-xs font-semibold hover:bg-burgundy-700 cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>Book by Voice</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {activeBookings.map((res) => {
                  const isSelected = res.id === selectedReservation.id;
                  const resMeta = STATUS_META[res.status];
                  return (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => {
                        setActiveReservationId(res.id);
                        setVoiceAckMessage(null);
                        setArrivalVoiceFeedback(null);
                      }}
                      className={`w-full text-left px-4 py-3.5 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-white border-slate-900 shadow-sm'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                        <span className="font-mono font-semibold text-slate-500">
                          #{res.id}
                        </span>
                        <span className={`font-semibold ${resMeta.toneClass}`}>
                          {resMeta.shortLabel}
                        </span>
                      </div>
                      <p className="font-display text-base font-bold text-slate-950 mt-1 truncate">
                        {res.restaurantName}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                        {res.date}, {res.arrivalTime}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Right: Structured Selected Reservation Details */}
          <div className="lg:col-span-8 space-y-4">
            {/* Voice Acknowledgment Feedback Banner */}
            {voiceAckMessage && (
              <div className="px-4 py-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                <p className="text-sm text-emerald-950 leading-relaxed">{voiceAckMessage}</p>
              </div>
            )}

            <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6">
              {/* Top Identity & Arrival Countdown */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-100">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span className="font-mono font-semibold text-slate-600">
                      #{selectedReservation.id}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className={`font-semibold ${meta.toneClass}`}>{meta.label}</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-slate-950">
                    {selectedReservation.restaurantName}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {selectedReservation.restaurantArea} · Table {selectedReservation.tableNumber} ·{' '}
                    {selectedReservation.seatingPreference}
                  </p>
                </div>

                {selectedReservation.status !== 'cancelled' &&
                  selectedReservation.status !== 'completed' && (
                    <div className="sm:text-right shrink-0">
                      <p className="text-xs text-slate-500">Arrival Countdown</p>
                      <p className="font-mono tabular-nums text-xl font-bold text-slate-950 mt-0.5">
                        {selectedReservation.arrivalMinutesFromNow} min
                        {selectedReservation.runningLateMinutes
                          ? ` (+${selectedReservation.runningLateMinutes}m)`
                          : ''}
                      </p>
                    </div>
                  )}

                {(selectedReservation.status === 'completed' ||
                  selectedReservation.status === 'cancelled') && (
                  <button
                    type="button"
                    onClick={() => handleRebookFavorite(selectedReservation)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-burgundy-600 text-white text-xs font-semibold hover:bg-burgundy-700 transition-colors cursor-pointer whitespace-nowrap self-start"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Re-book This Experience</span>
                  </button>
                )}
              </div>

              {/* Structured Key Details Grid */}
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm tabular-nums">
                <div>
                  <dt className="text-xs text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> Date &amp; Time
                  </dt>
                  <dd className="font-semibold text-slate-950 mt-1">
                    {selectedReservation.date}, {selectedReservation.arrivalTime}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> Guests
                  </dt>
                  <dd className="font-semibold text-slate-950 mt-1">
                    {selectedReservation.partySize} · {selectedReservation.customerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Prep Estimate
                  </dt>
                  <dd className="font-semibold text-slate-950 mt-1 font-mono">
                    {prepPlan.concurrentTotalMinutes > 0
                      ? `${prepPlan.concurrentTotalMinutes} min`
                      : 'Table only'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Order Estimate</dt>
                  <dd className="font-semibold text-slate-950 mt-1 font-mono">
                    ₹{prepPlan.totalPrice}
                  </dd>
                </div>
              </dl>

              {/* Simplified 5-Stage Progress Tracker: Booked -> Reminder -> On the Way -> Preparing -> Ready */}
              {selectedReservation.status !== 'cancelled' && (
                <div className="pt-2 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">Booking Progress</span>
                    <span className="text-slate-500">
                      Synced live with kitchen updates
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {PROGRESS_STAGES.map((stage, idx) => {
                      const reached = reachedStageIndex >= idx;
                      const isCurrent = reachedStageIndex === idx;
                      return (
                        <div key={stage.id} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full transition-colors ${
                              reached ? 'bg-emerald-600' : 'bg-slate-200'
                            }`}
                          />
                          <p
                            className={`text-[11px] leading-tight ${
                              isCurrent
                                ? 'text-slate-950 font-semibold'
                                : reached
                                  ? 'text-slate-700 font-medium'
                                  : 'text-slate-400'
                            }`}
                          >
                            {stage.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Restaurant-Initiated Arrival Reminder Card — ONLY shown after restaurant sends reminder */}
              {showRestaurantReminderCard && (
                <div className="rounded-xl p-4 sm:p-5 bg-amber-50 border border-amber-200 space-y-3.5">
                  <div className="flex items-start gap-2.5">
                    <Bell className="w-4 h-4 mt-0.5 shrink-0 text-amber-800" />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-amber-900">
                          Arrival Reminder · Reminder Sent
                        </span>
                        {selectedReservation.reminderSentAt && (
                          <>
                            <span aria-hidden="true" className="text-amber-400">·</span>
                            <span className="text-amber-800">
                              {selectedReservation.reminderSentAt}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-slate-950 leading-snug">
                        Your table at {selectedReservation.restaurantName} is coming up! Your
                        reservation is scheduled for {selectedReservation.arrivalTime}. Are you on
                        your way?
                      </p>
                      {selectedReservation.customerNotYet && (
                        <p className="text-xs text-amber-900">
                          No rush — tap below whenever you’re ready to head out.
                        </p>
                      )}
                    </div>
                  </div>

                  {arrivalVoiceFeedback && (
                    <p className="text-xs font-medium text-amber-950 bg-white rounded-lg px-3 py-2 border border-amber-200/70">
                      {arrivalVoiceFeedback}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {/* Clear Primary Action */}
                    <button
                      type="button"
                      onClick={() => handleConfirmOnMyWay(selectedReservation)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Yes, I’m on my way</span>
                    </button>

                    {/* Secondary Action: Not yet */}
                    <button
                      type="button"
                      onClick={() => handleNotYet(selectedReservation)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                    >
                      <span>Not yet</span>
                    </button>

                    {/* Voice reply option */}
                    <button
                      type="button"
                      onClick={() => handleVoiceArrivalConfirm(selectedReservation)}
                      className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        speech.isListening
                          ? 'bg-red-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {speech.isListening ? (
                        <>
                          <MicOff className="w-3.5 h-3.5" />
                          <span>Listening…</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-3.5 h-3.5 text-burgundy-600" />
                          <span>Reply by Voice</span>
                        </>
                      )}
                    </button>

                    {/* Quiet Cancel */}
                    <button
                      type="button"
                      onClick={() => handleCancel(selectedReservation)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-red-700 text-xs font-medium hover:bg-red-50 cursor-pointer whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Cancel Booking</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Before Restaurant Sends Reminder: Calm Confirmed Status (no customer reminder trigger) */}
              {selectedReservation.status === 'confirmed' && (
                <div className="rounded-xl px-4 py-3.5 bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900">
                      Reservation confirmed
                    </p>
                    <p className="text-xs text-slate-600">
                      {selectedReservation.restaurantName} will send an arrival reminder closer to{' '}
                      {selectedReservation.arrivalTime}.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCancel(selectedReservation)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-red-700 text-xs font-medium hover:bg-red-50 cursor-pointer whitespace-nowrap self-start sm:self-center shrink-0"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Cancel Booking</span>
                  </button>
                </div>
              )}

              {/* Customer Confirmed Arrival State — Confirmation message, button removed to prevent duplicates */}
              {selectedReservation.status === 'arrival_confirmed' && (
                <div className="rounded-xl px-4 py-3.5 bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-emerald-950">
                        We’ve informed {selectedReservation.restaurantName} that you’re on your way.
                      </p>
                      <p className="text-xs text-emerald-800">
                        {selectedReservation.arrivalConfirmedAt
                          ? `${selectedReservation.arrivalConfirmedAt} · `
                          : ''}
                        The kitchen will begin preparing your dishes for your arrival.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCancel(selectedReservation)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-red-700 text-xs font-medium hover:bg-red-50 cursor-pointer whitespace-nowrap self-start sm:self-center shrink-0"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Cancel Booking</span>
                  </button>
                </div>
              )}

              {/* Live Kitchen Preparing Status */}
              {selectedReservation.status === 'preparing' && (
                <div className="rounded-xl px-4 py-3.5 bg-burgundy-50 border border-burgundy-200 flex items-start gap-2.5">
                  <Flame className="w-4 h-4 text-burgundy-700 mt-0.5 shrink-0" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-burgundy-950">
                      Kitchen is preparing your dishes
                    </p>
                    <p className="text-xs text-burgundy-900">
                      {selectedReservation.restaurantName} has started preparing your order so it
                      is served fresh when you arrive.
                    </p>
                  </div>
                </div>
              )}

              {/* Live Kitchen Ready Status */}
              {selectedReservation.status === 'ready' && (
                <div className="rounded-xl px-4 py-3.5 bg-emerald-50 border border-emerald-200 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-emerald-950">
                      Your dishes are ready
                    </p>
                    <p className="text-xs text-emerald-800">
                      Everything is freshly prepared and ready at {selectedReservation.restaurantName}{' '}
                      for Table {selectedReservation.tableNumber}.
                    </p>
                  </div>
                </div>
              )}

              {/* Advance-Selected Dishes */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-950">
                    Advance-Selected Dishes ({prepPlan.totalItems})
                  </h3>
                  {selectedReservation.selectedDishes.length > 0 && (
                    <span className="text-xs text-slate-500 tabular-nums">
                      Advance prep {prepPlan.miseEnPlaceMinutes}m · Final cook{' '}
                      {prepPlan.finalCookMinutes}m
                    </span>
                  )}
                </div>

                {selectedReservation.selectedDishes.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No advance dishes selected for this reservation.
                  </p>
                ) : (
                  <>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                      {selectedReservation.selectedDishes.map((dish) => (
                        <div
                          key={dish.dishId}
                          className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm bg-white"
                        >
                          <div>
                            <p className="font-semibold text-slate-950">
                              {dish.name}{' '}
                              <span className="font-mono text-slate-500">×{dish.quantity}</span>
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {dish.station} · Prep {dish.miseEnPlaceMinutes}m + Cook{' '}
                              {dish.finalCookMinutes}m
                            </p>
                          </div>
                          <div className="flex items-center gap-3 text-xs tabular-nums">
                            <span
                              className={`font-semibold ${
                                dish.prepStatus === 'ready'
                                  ? 'text-emerald-700'
                                  : dish.prepStatus === 'preparing'
                                    ? 'text-burgundy-700'
                                    : 'text-slate-600'
                              }`}
                            >
                              {dish.prepStatus === 'mise_en_place'
                                ? 'Advance Prep'
                                : dish.prepStatus === 'preparing'
                                  ? 'Cooking Now'
                                  : dish.prepStatus === 'ready'
                                    ? 'Ready'
                                    : 'Scheduled'}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="font-mono font-semibold text-slate-900">
                              ₹{dish.price * dish.quantity}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <p className="text-xs text-slate-600 flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-burgundy-600 shrink-0" />
                      <span>
                        Ingredients are staged ahead of time; {prepPlan.finalCookMinutes}-min final
                        cooking starts around{' '}
                        <strong className="font-mono text-slate-900">
                          {prepPlan.recommendedStartTimeLabel}
                        </strong>{' '}
                        once arrival is confirmed.
                      </span>
                    </p>
                  </>
                )}
              </div>

              {selectedReservation.specialRequests && (
                <p className="text-xs text-slate-700 pt-3 border-t border-slate-100">
                  <span className="font-semibold text-slate-900">Special Requests: </span>
                  {selectedReservation.specialRequests}
                </p>
              )}

              {/* Subtle Delete Footer */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => handleDeleteBooking(selectedReservation.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-slate-500 hover:text-red-700 hover:bg-red-50 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Delete Booking</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {/* Past Bookings Section — Previous Dining Experiences & One-Tap Re-book */}
      <section aria-labelledby="past-bookings-heading" className="pt-8 border-t border-slate-200 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <History className="w-4 h-4 text-burgundy-600" />
              <span>Dining History · {pastBookings.length} previous visits</span>
            </div>
            <h2
              id="past-bookings-heading"
              className="font-display text-2xl font-bold text-slate-950"
            >
              Past Bookings
            </h2>
            <p className="text-sm text-slate-600">
              Revisit your previous dining experiences and re-book your favorite restaurants with
              one tap.
            </p>
          </div>

          {pastBookings.length > 0 && (
            <div
              role="tablist"
              aria-label="Filter past bookings"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start sm:self-auto"
            >
              {(
                [
                  { id: 'all', label: `All (${pastBookings.length})` },
                  {
                    id: 'completed',
                    label: `Completed (${pastBookings.filter((r) => r.status === 'completed').length})`,
                  },
                  {
                    id: 'cancelled',
                    label: `Cancelled (${pastBookings.filter((r) => r.status === 'cancelled').length})`,
                  },
                ] as Array<{ id: PastFilter; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={pastFilter === tab.id}
                  onClick={() => setPastFilter(tab.id)}
                  className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    pastFilter === tab.id
                      ? 'bg-white text-slate-950 font-semibold shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredPastBookings.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
            <p className="font-display text-base font-semibold text-slate-900">
              No past bookings in this view
            </p>
            <p className="text-xs text-slate-500">
              Completed or cancelled visits will appear here so you can easily re-book your
              favorites.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPastBookings.map((past) => {
              const restaurant = getRestaurantById(past.restaurantId);
              const pastMeta = STATUS_META[past.status];
              const totalDishes = past.selectedDishes.reduce((sum, d) => sum + d.quantity, 0);

              return (
                <article
                  key={past.id}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
                >
                  <div>
                    <div className="relative aspect-[16/9] bg-slate-100 overflow-hidden">
                      <ImageWithFallback
                        src={restaurant.imageUrl}
                        alt={restaurant.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
                      <div className="absolute bottom-2.5 left-4 right-4 flex items-center justify-between text-white text-xs tabular-nums">
                        <span className="font-mono font-semibold">#{past.id}</span>
                        <span className="inline-flex items-center gap-1 font-mono font-semibold">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          {restaurant.rating.toFixed(1)}
                        </span>
                      </div>
                    </div>

                    <div className="p-5 space-y-3">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                          <span className={`font-semibold ${pastMeta.toneClass}`}>
                            {pastMeta.shortLabel}
                          </span>
                          <span className="text-slate-500">
                            {past.date}, {past.arrivalTime}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-slate-950 mt-1">
                          {past.restaurantName}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                          {past.restaurantArea} · {past.partySize} guests · {past.seatingPreference}
                        </p>
                      </div>

                      {past.selectedDishes.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-500">
                              Ordered ({totalDishes} {totalDishes === 1 ? 'dish' : 'dishes'})
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-slate-950">
                              ₹{past.totalPrice}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed line-clamp-2">
                            {past.selectedDishes
                              .map((d) => `${d.name} ×${d.quantity}`)
                              .join(' · ')}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRebookFavorite(past)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-burgundy-600 text-white text-xs font-semibold hover:bg-burgundy-700 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>Re-book Same Dishes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openRestaurantDetail(past.restaurantId)}
                      className="inline-flex items-center justify-center gap-1 px-3 py-2.5 min-h-[44px] rounded-xl bg-slate-100 text-slate-900 text-xs font-medium hover:bg-slate-200 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
                    >
                      <span>Menu</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete booking ${past.id} at ${past.restaurantName}`}
                      title="Delete booking"
                      onClick={() => handleDeleteBooking(past.id)}
                      className="inline-flex items-center justify-center w-11 h-11 rounded-xl border border-slate-200 text-slate-500 hover:text-red-700 hover:bg-red-50 hover:border-red-200 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
