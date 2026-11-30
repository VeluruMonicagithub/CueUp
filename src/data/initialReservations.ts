import { Reservation } from '../types';
import { getRestaurantById } from './restaurants';
import { calculateKitchenPrepPlan } from '../utils/kitchenPlanner';

function buildSelectedDish(restaurantId: string, dishId: string, quantity: number, prepStatus: 'queued' | 'mise_en_place' | 'preparing' | 'ready' = 'queued') {
  const restaurant = getRestaurantById(restaurantId);
  const dish = restaurant.menu.find((d) => d.id === dishId) ?? restaurant.menu[0];
  return {
    dishId: dish.id,
    name: dish.name,
    teluguName: dish.teluguName,
    hindiName: dish.hindiName,
    price: dish.price,
    quantity,
    prepTimeMinutes: dish.prepTimeMinutes,
    miseEnPlaceMinutes: dish.miseEnPlaceMinutes,
    finalCookMinutes: dish.finalCookMinutes,
    station: dish.station,
    isVeg: dish.isVeg,
    miseEnPlaceNote: dish.miseEnPlaceNote,
    finalCookNote: dish.finalCookNote,
    prepStatus,
  };
}

export function createInitialDemoReservations(): Reservation[] {
  const r1Dishes = [
    buildSelectedDish('spice-garden', 'sg-paneer-tikka', 2, 'mise_en_place'),
    buildSelectedDish('spice-garden', 'sg-chicken-biryani', 1, 'mise_en_place'),
  ];
  const r1Plan = calculateKitchenPrepPlan(r1Dishes, {
    arrivalTime: '8:00 PM',
    arrivalMinutesFromNow: 24,
    status: 'confirmed',
  });

  const r2Dishes = [
    buildSelectedDish('dakshin-courtyard', 'dc-gongura-mutton', 1, 'preparing'),
    buildSelectedDish('dakshin-courtyard', 'dc-natu-kodi-pulao', 2, 'preparing'),
    buildSelectedDish('dakshin-courtyard', 'dc-pesarattu', 2, 'mise_en_place'),
  ];
  const r2Plan = calculateKitchenPrepPlan(r2Dishes, {
    arrivalTime: '7:45 PM',
    arrivalMinutesFromNow: 14,
    status: 'preparing',
  });

  const r3Dishes = [
    buildSelectedDish('spice-garden', 'sg-butter-chicken', 1, 'ready'),
    buildSelectedDish('spice-garden', 'sg-garlic-naan', 3, 'ready'),
    buildSelectedDish('spice-garden', 'sg-dal-makhani', 1, 'ready'),
  ];
  const r3Plan = calculateKitchenPrepPlan(r3Dishes, {
    arrivalTime: '7:30 PM',
    arrivalMinutesFromNow: 4,
    status: 'ready',
  });

  const r4Dishes = [
    buildSelectedDish('tandoor-copper', 'tc-galouti-kebab', 2, 'queued'),
    buildSelectedDish('tandoor-copper', 'tc-awadhi-biryani', 1, 'queued'),
  ];
  const r4Plan = calculateKitchenPrepPlan(r4Dishes, {
    arrivalTime: '8:45 PM',
    arrivalMinutesFromNow: 65,
    status: 'confirmed',
  });

  const r5Dishes = [
    buildSelectedDish('malabar-coast', 'mc-fish-curry', 1, 'ready'),
    buildSelectedDish('malabar-coast', 'mc-prawn-roast', 1, 'ready'),
    buildSelectedDish('malabar-coast', 'mc-appam', 2, 'ready'),
  ];
  const r5Plan = calculateKitchenPrepPlan(r5Dishes, {
    arrivalTime: '8:15 PM',
    arrivalMinutesFromNow: 0,
    status: 'completed',
  });

  const r6Dishes = [
    buildSelectedDish('deccan-biryani-house', 'db-mutton-biryani', 2, 'ready'),
    buildSelectedDish('deccan-biryani-house', 'db-patthar-ka-gosht', 1, 'ready'),
    buildSelectedDish('deccan-biryani-house', 'db-qubani-ka-meetha', 2, 'ready'),
  ];
  const r6Plan = calculateKitchenPrepPlan(r6Dishes, {
    arrivalTime: '1:30 PM',
    arrivalMinutesFromNow: 0,
    status: 'completed',
  });

  const r7Dishes = [
    buildSelectedDish('saffron-veranda', 'sv-royal-thali', 2, 'ready'),
    buildSelectedDish('saffron-veranda', 'sv-amritsari-kulcha', 2, 'ready'),
    buildSelectedDish('saffron-veranda', 'sv-kesar-rasmalai', 2, 'ready'),
  ];
  const r7Plan = calculateKitchenPrepPlan(r7Dishes, {
    arrivalTime: '7:30 PM',
    arrivalMinutesFromNow: 0,
    status: 'completed',
  });

  const nowIso = new Date().toISOString();

  return [
    {
      id: 'VG102',
      restaurantId: 'spice-garden',
      restaurantName: 'Spice Garden',
      restaurantArea: 'Jubilee Hills',
      customerName: 'Ananya Reddy',
      partySize: 4,
      date: 'Today',
      arrivalTime: '8:00 PM',
      arrivalMinutesFromNow: 24,
      seatingPreference: 'Outdoor Courtyard',
      specialRequests: 'Medium spice on Paneer Tikka, kid-friendly table.',
      selectedDishes: r1Dishes,
      totalPrice: r1Plan.totalPrice,
      estimatedPrepMinutes: r1Plan.concurrentTotalMinutes,
      status: 'confirmed',
      tableNumber: 'T-08',
      reminderTriggered: false,
      languageUsed: 'en-IN',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'VG104',
      restaurantId: 'dakshin-courtyard',
      restaurantName: 'Dakshin Courtyard',
      restaurantArea: 'Banjara Hills',
      customerName: 'Karthik Varma',
      partySize: 5,
      date: 'Today',
      arrivalTime: '7:45 PM',
      arrivalMinutesFromNow: 14,
      seatingPreference: 'Outdoor Courtyard',
      specialRequests: 'Extra ginger chutney with pesarattu.',
      selectedDishes: r2Dishes,
      totalPrice: r2Plan.totalPrice,
      estimatedPrepMinutes: r2Plan.concurrentTotalMinutes,
      status: 'preparing',
      tableNumber: 'T-04',
      reminderTriggered: true,
      reminderSentAt: 'Sent 20 mins ago',
      arrivalConfirmedAt: '10 mins ago',
      languageUsed: 'te-IN',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'VG099',
      restaurantId: 'spice-garden',
      restaurantName: 'Spice Garden',
      restaurantArea: 'Jubilee Hills',
      customerName: 'Meera & Rohan',
      partySize: 2,
      date: 'Today',
      arrivalTime: '7:30 PM',
      arrivalMinutesFromNow: 4,
      seatingPreference: 'Quiet Corner',
      specialRequests: 'Anniversary dinner.',
      selectedDishes: r3Dishes,
      totalPrice: r3Plan.totalPrice,
      estimatedPrepMinutes: r3Plan.concurrentTotalMinutes,
      status: 'ready',
      tableNumber: 'T-12',
      reminderTriggered: true,
      reminderSentAt: 'Sent 35 mins ago',
      arrivalConfirmedAt: '22 mins ago',
      languageUsed: 'en-IN',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'VG108',
      restaurantId: 'tandoor-copper',
      restaurantName: 'Tandoor & Copper',
      restaurantArea: 'Gachibowli',
      customerName: 'Siddharth Rao',
      partySize: 6,
      date: 'Today',
      arrivalTime: '8:45 PM',
      arrivalMinutesFromNow: 65,
      seatingPreference: 'Family Booth',
      specialRequests: 'Corporate team dinner.',
      selectedDishes: r4Dishes,
      totalPrice: r4Plan.totalPrice,
      estimatedPrepMinutes: r4Plan.concurrentTotalMinutes,
      status: 'confirmed',
      tableNumber: 'B-02',
      reminderTriggered: false,
      languageUsed: 'en-IN',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'VG087',
      restaurantId: 'malabar-coast',
      restaurantName: 'Malabar Coast Kitchen',
      restaurantArea: 'Kondapur',
      customerName: 'Ananya Reddy',
      partySize: 3,
      date: 'Nov 24',
      arrivalTime: '8:15 PM',
      arrivalMinutesFromNow: 0,
      seatingPreference: 'Outdoor Courtyard',
      specialRequests: 'Fresh coconut chutney on the side.',
      selectedDishes: r5Dishes,
      totalPrice: r5Plan.totalPrice,
      estimatedPrepMinutes: r5Plan.concurrentTotalMinutes,
      status: 'completed',
      tableNumber: 'T-06',
      reminderTriggered: true,
      arrivalConfirmedAt: 'Completed',
      languageUsed: 'en-IN',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'VG079',
      restaurantId: 'deccan-biryani-house',
      restaurantName: 'Deccan Biryani House',
      restaurantArea: 'Madhapur',
      customerName: 'Ananya Reddy',
      partySize: 4,
      date: 'Nov 19',
      arrivalTime: '1:30 PM',
      arrivalMinutesFromNow: 0,
      seatingPreference: 'Family Booth',
      specialRequests: 'Extra burhani raita for the table.',
      selectedDishes: r6Dishes,
      totalPrice: r6Plan.totalPrice,
      estimatedPrepMinutes: r6Plan.concurrentTotalMinutes,
      status: 'completed',
      tableNumber: 'B-05',
      reminderTriggered: true,
      arrivalConfirmedAt: 'Completed',
      languageUsed: 'te-IN',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'VG071',
      restaurantId: 'saffron-veranda',
      restaurantName: 'Saffron Veranda',
      restaurantArea: 'Hitech City',
      customerName: 'Ananya Reddy',
      partySize: 2,
      date: 'Nov 14',
      arrivalTime: '7:30 PM',
      arrivalMinutesFromNow: 0,
      seatingPreference: 'Quiet Corner',
      specialRequests: 'Jain preparation for one thali.',
      selectedDishes: r7Dishes,
      totalPrice: r7Plan.totalPrice,
      estimatedPrepMinutes: r7Plan.concurrentTotalMinutes,
      status: 'completed',
      tableNumber: 'T-11',
      reminderTriggered: true,
      arrivalConfirmedAt: 'Completed',
      languageUsed: 'en-IN',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}
