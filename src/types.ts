export type LanguageCode = 'en-IN' | 'te-IN' | 'hi-IN';

export interface LanguageOption {
  code: LanguageCode | 'ta-IN' | 'kn-IN';
  label: string;
  nativeLabel: string;
  supported: boolean;
}

export type RestaurantAvailability = 'Available' | 'Limited Seats' | 'Busy';

export type KitchenStation =
  | 'Tandoor & Clay Oven'
  | 'Biryani Dum Station'
  | 'Curry & Gravy Range'
  | 'Tawa & Coastal Grill'
  | 'Dosa & South Tiffin'
  | 'Cold & Desserts';

export interface Dish {
  id: string;
  name: string;
  teluguName: string;
  hindiName?: string;
  aliases: string[];
  category: 'Starters' | 'Biryani & Rice' | 'Main Course' | 'Breads & Dosa' | 'Desserts & Drinks';
  price: number;
  prepTimeMinutes: number;
  miseEnPlaceMinutes: number;
  finalCookMinutes: number;
  available: boolean;
  isVeg: boolean;
  isSignature: boolean;
  station: KitchenStation;
  description: string;
  miseEnPlaceNote: string;
  finalCookNote: string;
}

export interface Restaurant {
  id: string;
  name: string;
  teluguName: string;
  hindiName?: string;
  cuisine: string;
  location: string;
  area: string;
  distanceKm: number;
  rating: number;
  reviewCount: number;
  priceRange: '₹₹' | '₹₹₹';
  avgCostForTwo: number;
  estimatedWaitMinutes: number;
  availability: RestaurantAvailability;
  openingHours: string;
  imageUrl: string;
  tagline: string;
  seatingOptions: SeatingPreference[];
  menu: Dish[];
}

export type SeatingPreference =
  | 'Indoor'
  | 'Outdoor Courtyard'
  | 'Quiet Corner'
  | 'Family Booth'
  | 'No Preference';

export type DishPrepStatus = 'queued' | 'mise_en_place' | 'preparing' | 'ready';

export interface SelectedDishItem {
  dishId: string;
  name: string;
  teluguName: string;
  hindiName?: string;
  price: number;
  quantity: number;
  prepTimeMinutes: number;
  miseEnPlaceMinutes: number;
  finalCookMinutes: number;
  station: KitchenStation;
  isVeg: boolean;
  miseEnPlaceNote: string;
  finalCookNote: string;
  prepStatus: DishPrepStatus;
}

export type ReservationStatus =
  | 'confirmed'
  | 'awaiting_arrival'
  | 'arrival_confirmed'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export type KitchenPrepStage = 'not_started' | 'preparing' | 'ready';

export interface StationSchedule {
  station: KitchenStation;
  dishNames: string[];
  miseEnPlaceMinutes: number;
  finalCookMinutes: number;
  totalMinutes: number;
}

export interface KitchenPrepPlan {
  totalItems: number;
  totalPrice: number;
  sequentialMinutes: number;
  concurrentTotalMinutes: number;
  miseEnPlaceMinutes: number;
  finalCookMinutes: number;
  recommendedFireBeforeArrivalMins: number;
  recommendedStartTimeLabel: string;
  shouldPrepIngredientsNow: boolean;
  shouldStartFinalCook: boolean;
  showPrepAlert: boolean;
  alertPriority: 'urgent' | 'normal' | 'hold';
  kitchenInstruction: string;
  advancePrepSummary: string[];
  finalCookSummary: string[];
  stationBreakdown: StationSchedule[];
}

export interface Reservation {
  id: string;
  restaurantId: string;
  restaurantName: string;
  restaurantArea: string;
  customerName: string;
  partySize: number;
  date: string;
  arrivalTime: string;
  arrivalMinutesFromNow: number;
  seatingPreference: SeatingPreference;
  specialRequests: string;
  selectedDishes: SelectedDishItem[];
  totalPrice: number;
  estimatedPrepMinutes: number;
  status: ReservationStatus;
  tableNumber: string;
  reminderTriggered: boolean;
  reminderSentAt?: string;
  customerNotYet?: boolean;
  arrivalConfirmedAt?: string;
  runningLateMinutes?: number;
  languageUsed: LanguageCode;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sender: 'agent' | 'customer';
  text: string;
  timestamp: string;
  language: LanguageCode;
  actionSummary?: string;
}

export type BookingConversationStep =
  | 'greeting'
  | 'party_size'
  | 'date_time'
  | 'dishes'
  | 'preferences'
  | 'confirm'
  | 'completed';

export interface VoiceBookingDraft {
  restaurantId: string;
  customerName: string;
  partySize: number | null;
  date: string | null;
  arrivalTime: string | null;
  seatingPreference: SeatingPreference;
  specialRequests: string;
  selectedDishes: SelectedDishItem[];
  step: BookingConversationStep;
  confirmedReservationId?: string;
}

export type AppMode = 'customer' | 'kitchen';
export type CustomerView = 'discover' | 'restaurant' | 'voice' | 'bookings';
