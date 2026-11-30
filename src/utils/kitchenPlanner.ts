import {
  KitchenPrepPlan,
  KitchenStation,
  ReservationStatus,
  SelectedDishItem,
  StationSchedule,
} from '../types';

/**
 * Consistent two-phase kitchen preparation model.
 *
 * Every dish has two explicit durations:
 *  1. Advance Prep (Mise en Place): marinating, chopping, portioning, staging.
 *     Safe to complete ahead of arrival without hurting food quality.
 *  2. Final Cooking: tandoor roasting, dum finishing, frying, bread baking.
 *     Starts before arrival once the guest confirms they are on the way.
 *
 * Mathematically consistent rules across all views:
 *  - miseEnPlaceMinutes = max(dish.miseEnPlaceMinutes)
 *  - finalCookMinutes   = max(dish.finalCookMinutes)
 *  - concurrentTotalMinutes = miseEnPlaceMinutes + finalCookMinutes
 *  - recommendedFireBeforeArrivalMins = finalCookMinutes
 *  - recommendedStartTimeLabel = arrivalTime - finalCookMinutes
 */
export function calculateKitchenPrepPlan(
  selectedDishes: SelectedDishItem[],
  options?: {
    arrivalTime?: string;
    arrivalMinutesFromNow?: number;
    runningLateMinutes?: number;
    status?: ReservationStatus;
  }
): KitchenPrepPlan {
  const arrivalMinutesFromNow =
    (options?.arrivalMinutesFromNow ?? 30) + (options?.runningLateMinutes ?? 0);
  const status = options?.status ?? 'confirmed';

  if (selectedDishes.length === 0) {
    return {
      totalItems: 0,
      totalPrice: 0,
      sequentialMinutes: 0,
      concurrentTotalMinutes: 0,
      miseEnPlaceMinutes: 0,
      finalCookMinutes: 0,
      recommendedFireBeforeArrivalMins: 0,
      recommendedStartTimeLabel: 'On table seating',
      shouldPrepIngredientsNow: false,
      shouldStartFinalCook: false,
      showPrepAlert: false,
      alertPriority: 'hold',
      kitchenInstruction: 'No advance dishes selected. Prepare table seating only.',
      advancePrepSummary: [],
      finalCookSummary: [],
      stationBreakdown: [],
    };
  }

  let totalItems = 0;
  let totalPrice = 0;
  let sequentialMinutes = 0;

  const stationMap = new Map<KitchenStation, SelectedDishItem[]>();

  for (const item of selectedDishes) {
    totalItems += item.quantity;
    totalPrice += item.price * item.quantity;
    sequentialMinutes += item.prepTimeMinutes * item.quantity;

    const existing = stationMap.get(item.station) ?? [];
    existing.push(item);
    stationMap.set(item.station, existing);
  }

  const stationBreakdown: StationSchedule[] = [];
  let maxMise = 0;
  let maxFinal = 0;

  stationMap.forEach((items, station) => {
    const stationMise = Math.max(...items.map((i) => i.miseEnPlaceMinutes));
    const stationFinal = Math.max(...items.map((i) => i.finalCookMinutes));
    const totalMinutes = stationMise + stationFinal;

    if (stationMise > maxMise) maxMise = stationMise;
    if (stationFinal > maxFinal) maxFinal = stationFinal;

    stationBreakdown.push({
      station,
      dishNames: items.map((i) => `${i.name} ×${i.quantity}`),
      miseEnPlaceMinutes: stationMise,
      finalCookMinutes: stationFinal,
      totalMinutes,
    });
  });

  // Exact sum of advance prep + final cooking — guaranteed consistent across all views
  const concurrentTotalMinutes = maxMise + maxFinal;
  const recommendedFireBeforeArrivalMins = maxFinal;

  const isConfirmedArrival = status === 'arrival_confirmed' || status === 'preparing';
  const isFinished = status === 'ready' || status === 'completed' || status === 'cancelled';

  // Stage advance ingredients when booking is within 45 mins or guest confirmed arrival
  const shouldPrepIngredientsNow =
    !isFinished && (arrivalMinutesFromNow <= 45 || isConfirmedArrival);

  // Start final cooking only after guest confirms arrival and ETA is within the cooking window
  const shouldStartFinalCook =
    !isFinished &&
    isConfirmedArrival &&
    arrivalMinutesFromNow <= recommendedFireBeforeArrivalMins + 10;

  const showPrepAlert =
    status === 'arrival_confirmed' ||
    (status === 'preparing' && selectedDishes.some((d) => d.prepStatus !== 'ready'));

  let alertPriority: 'urgent' | 'normal' | 'hold' = 'hold';
  if (status === 'arrival_confirmed' && arrivalMinutesFromNow <= recommendedFireBeforeArrivalMins + 5) {
    alertPriority = 'urgent';
  } else if (showPrepAlert) {
    alertPriority = 'normal';
  }

  const startTimeClock = options?.arrivalTime
    ? computeStartTimeOffset(options.arrivalTime, recommendedFireBeforeArrivalMins)
    : `${recommendedFireBeforeArrivalMins} min before arrival`;

  const recommendedStartTimeLabel = startTimeClock;

  let kitchenInstruction = `Stage ${maxMise} min advance prep ahead of arrival. Hold ${maxFinal} min final cooking until guest confirms arrival.`;

  if (status === 'cancelled') {
    kitchenInstruction = 'Reservation cancelled. Release staged ingredients back to the line.';
  } else if (status === 'completed') {
    kitchenInstruction = 'Dining service completed for this table.';
  } else if (status === 'ready') {
    kitchenInstruction = 'All dishes are plated and ready at the pass for table service.';
  } else if (status === 'preparing') {
    kitchenInstruction = `Final cooking (${maxFinal} min) is in progress. Time plating for guest ETA (~${arrivalMinutesFromNow} min).`;
  } else if (status === 'arrival_confirmed') {
    if (arrivalMinutesFromNow <= recommendedFireBeforeArrivalMins + 5) {
      kitchenInstruction = `Guest is ~${arrivalMinutesFromNow} min away and final cooking takes ${maxFinal} min. Start final cooking now.`;
    } else {
      kitchenInstruction = `Guest is on the way (~${arrivalMinutesFromNow} min). Finish ${maxMise} min advance prep and start final cooking at ${startTimeClock}.`;
    }
  } else if (status === 'awaiting_arrival') {
    kitchenInstruction = `Reminder sent. Complete ${maxMise} min advance prep now, and hold ${maxFinal} min final cooking until arrival is confirmed.`;
  } else if (shouldPrepIngredientsNow) {
    kitchenInstruction = `Guest arriving in ~${arrivalMinutesFromNow} min. Complete ${maxMise} min advance prep now; start final cooking at ${startTimeClock} after confirmation.`;
  }

  const advancePrepSummary = selectedDishes.map(
    (d) => `${d.name} (×${d.quantity}): ${d.miseEnPlaceNote}`
  );
  const finalCookSummary = selectedDishes.map(
    (d) => `${d.name} (×${d.quantity}): ${d.finalCookNote}`
  );

  return {
    totalItems,
    totalPrice,
    sequentialMinutes,
    concurrentTotalMinutes,
    miseEnPlaceMinutes: maxMise,
    finalCookMinutes: maxFinal,
    recommendedFireBeforeArrivalMins,
    recommendedStartTimeLabel,
    shouldPrepIngredientsNow,
    shouldStartFinalCook,
    showPrepAlert,
    alertPriority,
    kitchenInstruction,
    advancePrepSummary,
    finalCookSummary,
    stationBreakdown,
  };
}

/**
 * Parses a time label like "8:00 PM" or "7:30 PM" and subtracts minutes cleanly.
 */
function computeStartTimeOffset(timeLabel: string, subtractMins: number): string {
  const match = timeLabel.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
  if (!match) return `${subtractMins} min before ${timeLabel}`;

  let hours = parseInt(match[1], 10);
  const minutes = match[2] ? parseInt(match[2], 10) : 0;
  const meridiem = match[3].toUpperCase();

  if (meridiem === 'PM' && hours !== 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;

  let totalMins = hours * 60 + minutes - subtractMins;
  if (totalMins < 0) totalMins += 24 * 60;

  const outHours24 = Math.floor(totalMins / 60) % 24;
  const outMins = totalMins % 60;
  const outMeridiem = outHours24 >= 12 ? 'PM' : 'AM';
  const outHours12 = outHours24 % 12 === 0 ? 12 : outHours24 % 12;

  return `${outHours12}:${outMins.toString().padStart(2, '0')} ${outMeridiem}`;
}
