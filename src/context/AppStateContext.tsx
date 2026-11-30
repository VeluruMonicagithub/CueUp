import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  AppMode,
  CustomerView,
  DishPrepStatus,
  KitchenPrepStage,
  LanguageCode,
  Reservation,
  ReservationStatus,
  SeatingPreference,
  SelectedDishItem,
} from '../types';
import { createInitialDemoReservations } from '../data/initialReservations';
import { getRestaurantById, HYDERABAD_LOCATIONS } from '../data/restaurants';
import { calculateKitchenPrepPlan } from '../utils/kitchenPlanner';

const STORAGE_KEY = 'svaradine_reservations_v1';
const CUEUP_DEMO_STORAGE_KEYS = [STORAGE_KEY] as const;

interface LiveBanner {
  id: string;
  message: string;
  tone: 'emerald' | 'amber' | 'slate';
}

interface CreateReservationInput {
  restaurantId: string;
  customerName: string;
  partySize: number;
  date: string;
  arrivalTime: string;
  seatingPreference: SeatingPreference;
  specialRequests: string;
  selectedDishes: SelectedDishItem[];
  languageUsed: LanguageCode;
}

interface AppStateContextValue {
  appMode: AppMode;
  setAppMode: (mode: AppMode) => void;
  customerView: CustomerView;
  setCustomerView: (view: CustomerView) => void;
  selectedRestaurantId: string;
  setSelectedRestaurantId: (id: string) => void;
  preselectedDishes: SelectedDishItem[];
  setPreselectedDishes: React.Dispatch<React.SetStateAction<SelectedDishItem[]>>;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  selectedLocation: string;
  setSelectedLocation: (loc: string) => void;
  reservations: Reservation[];
  activeReservationId: string | null;
  setActiveReservationId: (id: string | null) => void;
  kitchenRestaurantFilter: string;
  setKitchenRestaurantFilter: (id: string) => void;
  liveBanner: LiveBanner | null;
  dismissLiveBanner: () => void;
  createReservation: (input: CreateReservationInput) => Reservation;
  triggerArrivalReminder: (reservationId: string) => void;
  confirmArrival: (reservationId: string) => void;
  respondNotYet: (reservationId: string) => void;
  markRunningLate: (reservationId: string, extraMins?: number) => void;
  cancelReservation: (reservationId: string) => void;
  deleteReservation: (reservationId: string) => void;
  updateReservationStatus: (reservationId: string, status: ReservationStatus) => void;
  setKitchenPrepStage: (reservationId: string, stage: KitchenPrepStage) => void;
  updateDishStatus: (
    reservationId: string,
    dishId: string,
    prepStatus: DishPrepStatus
  ) => void;
  openRestaurantDetail: (restaurantId: string) => void;
  openVoiceBookingForRestaurant: (
    restaurantId: string,
    dishes?: SelectedDishItem[]
  ) => void;
  isResetModalOpen: boolean;
  isResetting: boolean;
  demoResetVersion: number;
  resetDemoData: () => void;
  closeResetModal: () => void;
  confirmResetDemoData: () => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

function loadStoredReservations(): Reservation[] {
  if (typeof window === 'undefined') return createInitialDemoReservations();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialDemoReservations();
    const parsed = JSON.parse(raw) as Reservation[];
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return createInitialDemoReservations();
  } catch {
    return createInitialDemoReservations();
  }
}

function generateReservationId(existing: Reservation[]): string {
  const maxNum = existing.reduce((max, r) => {
    const match = r.id.match(/VG(\d+)/);
    return match ? Math.max(max, parseInt(match[1], 10)) : max;
  }, 100);
  return `VG${maxNum + 1}`;
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [appMode, setAppMode] = useState<AppMode>('customer');
  const [customerView, setCustomerView] = useState<CustomerView>('discover');
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>('spice-garden');
  const [preselectedDishes, setPreselectedDishes] = useState<SelectedDishItem[]>([]);
  const [language, setLanguage] = useState<LanguageCode>('en-IN');
  const [selectedLocation, setSelectedLocation] = useState<string>(HYDERABAD_LOCATIONS[0]);
  const [reservations, setReservations] = useState<Reservation[]>(loadStoredReservations);
  const [activeReservationId, setActiveReservationId] = useState<string | null>(() => {
    const initial = loadStoredReservations();
    return initial[0]?.id ?? null;
  });
  const [kitchenRestaurantFilter, setKitchenRestaurantFilter] = useState<string>('all');
  const [liveBanner, setLiveBanner] = useState<LiveBanner | null>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState<boolean>(false);
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [demoResetVersion, setDemoResetVersion] = useState<number>(0);
  const isResettingRef = useRef<boolean>(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reservations));
    } catch {
      // Ignore storage quota errors
    }
  }, [reservations]);

  const showBanner = useCallback(
    (message: string, tone: 'emerald' | 'amber' | 'slate' = 'emerald') => {
      const id = String(Date.now());
      setLiveBanner({ id, message, tone });
    },
    []
  );

  useEffect(() => {
    if (!liveBanner) return;
    const timer = window.setTimeout(() => {
      setLiveBanner((curr) => (curr?.id === liveBanner.id ? null : curr));
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [liveBanner]);

  const createReservation = useCallback(
    (input: CreateReservationInput): Reservation => {
      const restaurant = getRestaurantById(input.restaurantId);
      const prepPlan = calculateKitchenPrepPlan(input.selectedDishes, {
        arrivalTime: input.arrivalTime,
        arrivalMinutesFromNow: 30,
        status: 'confirmed',
      });

      const tableNum = `T-${String(Math.floor(Math.random() * 14) + 3).padStart(2, '0')}`;
      const nowIso = new Date().toISOString();
      const id = generateReservationId(reservations);

      const created: Reservation = {
        id,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        restaurantArea: restaurant.area,
        customerName: input.customerName.trim() || 'Guest Diner',
        partySize: input.partySize,
        date: input.date || 'Today',
        arrivalTime: input.arrivalTime || '8:00 PM',
        arrivalMinutesFromNow: 30,
        seatingPreference: input.seatingPreference,
        specialRequests: input.specialRequests,
        selectedDishes: input.selectedDishes.map((d) => ({
          ...d,
          prepStatus: 'mise_en_place',
        })),
        totalPrice: prepPlan.totalPrice,
        estimatedPrepMinutes: prepPlan.concurrentTotalMinutes,
        status: 'confirmed',
        tableNumber: tableNum,
        reminderTriggered: false,
        customerNotYet: false,
        languageUsed: input.languageUsed,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setReservations((prev) => [created, ...prev]);
      setActiveReservationId(created.id);
      setPreselectedDishes([]);
      showBanner(
        `Booking #${created.id} confirmed for ${restaurant.name}.`,
        'emerald'
      );
      return created;
    },
    [reservations, showBanner]
  );

  const triggerArrivalReminder = useCallback(
    (reservationId: string) => {
      const target = reservations.find((r) => r.id === reservationId);
      if (!target || target.reminderTriggered || target.status !== 'confirmed') {
        return;
      }
      const timeNow = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setReservations((prev) =>
        prev.map((r) => {
          if (r.id !== reservationId || r.reminderTriggered || r.status !== 'confirmed') {
            return r;
          }
          return {
            ...r,
            reminderTriggered: true,
            reminderSentAt: `Sent at ${timeNow}`,
            customerNotYet: false,
            status: 'awaiting_arrival',
            arrivalMinutesFromNow: Math.min(r.arrivalMinutesFromNow, 25),
            updatedAt: new Date().toISOString(),
          };
        })
      );
      showBanner(
        `Arrival reminder sent for #${reservationId} (${target.customerName}) — awaiting customer confirmation.`,
        'amber'
      );
    },
    [reservations, showBanner]
  );

  const confirmArrival = useCallback(
    (reservationId: string) => {
      const target = reservations.find((r) => r.id === reservationId);
      if (
        !target ||
        target.status === 'arrival_confirmed' ||
        target.status === 'preparing' ||
        target.status === 'ready' ||
        target.status === 'completed' ||
        target.status === 'cancelled'
      ) {
        return;
      }
      const timeNow = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setReservations((prev) =>
        prev.map((r) => {
          if (r.id !== reservationId) return r;
          return {
            ...r,
            status: 'arrival_confirmed',
            arrivalConfirmedAt: `Confirmed at ${timeNow}`,
            arrivalMinutesFromNow: Math.min(r.arrivalMinutesFromNow, 20),
            runningLateMinutes: 0,
            reminderTriggered: true,
            customerNotYet: false,
            updatedAt: new Date().toISOString(),
          };
        })
      );
      showBanner(
        `We've informed ${target.restaurantName} that you're on your way.`,
        'emerald'
      );
    },
    [reservations, showBanner]
  );

  const respondNotYet = useCallback(
    (reservationId: string) => {
      setReservations((prev) =>
        prev.map((r) => {
          if (r.id !== reservationId || r.status !== 'awaiting_arrival') return r;
          return {
            ...r,
            customerNotYet: true,
            updatedAt: new Date().toISOString(),
          };
        })
      );
      showBanner(
        `No problem — we'll hold final cooking until you let us know you're on your way.`,
        'slate'
      );
    },
    [showBanner]
  );

  const markRunningLate = useCallback(
    (reservationId: string, extraMins = 15) => {
      setReservations((prev) =>
        prev.map((r) => {
          if (r.id !== reservationId) return r;
          return {
            ...r,
            runningLateMinutes: (r.runningLateMinutes ?? 0) + extraMins,
            arrivalMinutesFromNow: r.arrivalMinutesFromNow + extraMins,
            status: r.status === 'confirmed' ? 'awaiting_arrival' : r.status,
            updatedAt: new Date().toISOString(),
          };
        })
      );
      showBanner(
        `Updated #${reservationId}: delayed by +${extraMins} min. Kitchen advised to hold final cooking.`,
        'amber'
      );
    },
    [showBanner]
  );

  const cancelReservation = useCallback(
    (reservationId: string) => {
      setReservations((prev) =>
        prev.map((r) => {
          if (r.id !== reservationId) return r;
          return {
            ...r,
            status: 'cancelled',
            updatedAt: new Date().toISOString(),
          };
        })
      );
      showBanner(
        `Reservation #${reservationId} cancelled. Kitchen notified to prevent food waste.`,
        'slate'
      );
    },
    [showBanner]
  );

  const deleteReservation = useCallback(
    (reservationId: string) => {
      const remaining = reservations.filter((r) => r.id !== reservationId);
      setReservations(remaining);
      if (activeReservationId === reservationId) {
        const nextActive =
          remaining.find((r) => r.status !== 'completed' && r.status !== 'cancelled') ??
          remaining[0];
        setActiveReservationId(nextActive?.id ?? null);
      }
      showBanner(`Booking #${reservationId} deleted.`, 'slate');
    },
    [reservations, activeReservationId, showBanner]
  );

  const updateReservationStatus = useCallback(
    (reservationId: string, status: ReservationStatus) => {
      setReservations((prev) =>
        prev.map((r) => {
          if (r.id !== reservationId) return r;
          const syncedDishes = r.selectedDishes.map((d) => {
            if (status === 'preparing') return { ...d, prepStatus: 'preparing' as DishPrepStatus };
            if (status === 'ready' || status === 'completed')
              return { ...d, prepStatus: 'ready' as DishPrepStatus };
            return d;
          });
          return {
            ...r,
            status,
            selectedDishes: syncedDishes,
            updatedAt: new Date().toISOString(),
          };
        })
      );
      const labelMap: Record<ReservationStatus, string> = {
        confirmed: 'Confirmed',
        awaiting_arrival: 'Reminder Sent',
        arrival_confirmed: 'Customer Confirmed Arrival',
        preparing: 'Preparing',
        ready: 'Ready',
        completed: 'Completed',
        cancelled: 'Cancelled',
      };
      showBanner(
        `#${reservationId} updated to "${labelMap[status]}" — synced to My Bookings.`,
        status === 'ready' || status === 'completed' ? 'emerald' : 'amber'
      );
    },
    [showBanner]
  );

  const setKitchenPrepStage = useCallback(
    (reservationId: string, stage: KitchenPrepStage) => {
      setReservations((prev) =>
        prev.map((r) => {
          if (r.id !== reservationId || r.status === 'cancelled' || r.status === 'completed') {
            return r;
          }
          if (stage === 'preparing') {
            return {
              ...r,
              status: 'preparing',
              selectedDishes: r.selectedDishes.map((d) => ({
                ...d,
                prepStatus: 'preparing' as DishPrepStatus,
              })),
              updatedAt: new Date().toISOString(),
            };
          }
          if (stage === 'ready') {
            return {
              ...r,
              status: 'ready',
              selectedDishes: r.selectedDishes.map((d) => ({
                ...d,
                prepStatus: 'ready' as DishPrepStatus,
              })),
              updatedAt: new Date().toISOString(),
            };
          }
          // 'not_started': preserve arrival/reminder state without losing customer confirmation
          const restoredStatus: ReservationStatus = r.arrivalConfirmedAt
            ? 'arrival_confirmed'
            : r.reminderTriggered
              ? 'awaiting_arrival'
              : 'confirmed';
          return {
            ...r,
            status: restoredStatus,
            selectedDishes: r.selectedDishes.map((d) => ({
              ...d,
              prepStatus: 'mise_en_place' as DishPrepStatus,
            })),
            updatedAt: new Date().toISOString(),
          };
        })
      );

      const stageLabel =
        stage === 'preparing' ? 'Preparing' : stage === 'ready' ? 'Ready' : 'Not Started';
      showBanner(
        `#${reservationId} kitchen status set to "${stageLabel}" — synced to My Bookings.`,
        stage === 'ready' ? 'emerald' : stage === 'preparing' ? 'amber' : 'slate'
      );
    },
    [showBanner]
  );

  const updateDishStatus = useCallback(
    (reservationId: string, dishId: string, prepStatus: DishPrepStatus) => {
      setReservations((prev) =>
        prev.map((r) => {
          if (r.id !== reservationId) return r;
          const nextDishes = r.selectedDishes.map((d) =>
            d.dishId === dishId ? { ...d, prepStatus } : d
          );
          let nextStatus = r.status;
          if (nextDishes.length > 0 && nextDishes.every((d) => d.prepStatus === 'ready')) {
            nextStatus = 'ready';
          } else if (nextDishes.some((d) => d.prepStatus === 'preparing' || d.prepStatus === 'ready')) {
            nextStatus = 'preparing';
          } else if (r.status === 'preparing' || r.status === 'ready') {
            nextStatus = r.arrivalConfirmedAt
              ? 'arrival_confirmed'
              : r.reminderTriggered
                ? 'awaiting_arrival'
                : 'confirmed';
          }
          return {
            ...r,
            selectedDishes: nextDishes,
            status: nextStatus,
            updatedAt: new Date().toISOString(),
          };
        })
      );
    },
    []
  );

  const openRestaurantDetail = useCallback((restaurantId: string) => {
    setSelectedRestaurantId(restaurantId);
    setAppMode('customer');
    setCustomerView('restaurant');
  }, []);

  const openVoiceBookingForRestaurant = useCallback(
    (restaurantId: string, dishes?: SelectedDishItem[]) => {
      setSelectedRestaurantId(restaurantId);
      if (dishes) {
        setPreselectedDishes(dishes);
      }
      setAppMode('customer');
      setCustomerView('voice');
    },
    []
  );

  const resetDemoData = useCallback(() => {
    if (isResettingRef.current) return;
    setIsResetModalOpen(true);
  }, []);

  const closeResetModal = useCallback(() => {
    if (isResettingRef.current) return;
    setIsResetModalOpen(false);
  }, []);

  const confirmResetDemoData = useCallback(() => {
    if (isResettingRef.current) return;
    isResettingRef.current = true;
    setIsResetting(true);

    try {
      // Clear only CueUp demo booking/reminder/kitchen keys without touching unrelated localStorage
      if (typeof window !== 'undefined') {
        for (const key of CUEUP_DEMO_STORAGE_KEYS) {
          window.localStorage.removeItem(key);
        }
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
      }

      // Reset all shared demo booking, reminder, arrival confirmation, dish preselection & kitchen state
      setReservations([]);
      setActiveReservationId(null);
      setPreselectedDishes([]);
      setKitchenRestaurantFilter('all');
      setDemoResetVersion((v) => v + 1);
      setIsResetModalOpen(false);

      showBanner('Demo data has been reset successfully.', 'emerald');
    } finally {
      isResettingRef.current = false;
      setIsResetting(false);
    }
  }, [showBanner]);

  return (
    <AppStateContext.Provider
      value={{
        appMode,
        setAppMode,
        customerView,
        setCustomerView,
        selectedRestaurantId,
        setSelectedRestaurantId,
        preselectedDishes,
        setPreselectedDishes,
        language,
        setLanguage,
        selectedLocation,
        setSelectedLocation,
        reservations,
        activeReservationId,
        setActiveReservationId,
        kitchenRestaurantFilter,
        setKitchenRestaurantFilter,
        liveBanner,
        dismissLiveBanner: () => setLiveBanner(null),
        createReservation,
        triggerArrivalReminder,
        confirmArrival,
        respondNotYet,
        markRunningLate,
        cancelReservation,
        deleteReservation,
        updateReservationStatus,
        setKitchenPrepStage,
        updateDishStatus,
        openRestaurantDetail,
        openVoiceBookingForRestaurant,
        isResetModalOpen,
        isResetting,
        demoResetVersion,
        resetDemoData,
        closeResetModal,
        confirmResetDemoData,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used within AppStateProvider');
  return ctx;
}
