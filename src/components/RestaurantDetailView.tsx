import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Flame,
  MapPin,
  Mic,
  Minus,
  Plus,
  Star,
  UtensilsCrossed,
} from 'lucide-react';
import { getRestaurantById } from '../data/restaurants';
import { useAppState } from '../context/AppStateContext';
import { Dish, SelectedDishItem } from '../types';
import { calculateKitchenPrepPlan } from '../utils/kitchenPlanner';
import { ImageWithFallback } from './ImageWithFallback';

export function RestaurantDetailView() {
  const {
    selectedRestaurantId,
    setCustomerView,
    openVoiceBookingForRestaurant,
    preselectedDishes,
    setPreselectedDishes,
  } = useAppState();

  const restaurant = getRestaurantById(selectedRestaurantId);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(restaurant.menu.map((d) => d.category)));
    return ['All', ...unique];
  }, [restaurant.menu]);

  const restaurantSelectedDishes = useMemo(
    () =>
      preselectedDishes.filter((item) =>
        restaurant.menu.some((m) => m.id === item.dishId)
      ),
    [preselectedDishes, restaurant.menu]
  );

  const prepPlan = useMemo(
    () => calculateKitchenPrepPlan(restaurantSelectedDishes),
    [restaurantSelectedDishes]
  );

  const visibleDishes = useMemo(() => {
    if (selectedCategory === 'All') return restaurant.menu;
    return restaurant.menu.filter((d) => d.category === selectedCategory);
  }, [restaurant.menu, selectedCategory]);

  const getQty = (dishId: string) =>
    restaurantSelectedDishes.find((d) => d.dishId === dishId)?.quantity ?? 0;

  const adjustDish = (dish: Dish, delta: number) => {
    if (!dish.available) return;
    setPreselectedDishes((prev) => {
      const onlyCurrent = prev.filter((item) =>
        restaurant.menu.some((m) => m.id === item.dishId)
      );
      const existing = onlyCurrent.find((item) => item.dishId === dish.id);
      if (!existing && delta > 0) {
        const added: SelectedDishItem = {
          dishId: dish.id,
          name: dish.name,
          teluguName: dish.teluguName,
          hindiName: dish.hindiName,
          price: dish.price,
          quantity: delta,
          prepTimeMinutes: dish.prepTimeMinutes,
          miseEnPlaceMinutes: dish.miseEnPlaceMinutes,
          finalCookMinutes: dish.finalCookMinutes,
          station: dish.station,
          isVeg: dish.isVeg,
          miseEnPlaceNote: dish.miseEnPlaceNote,
          finalCookNote: dish.finalCookNote,
          prepStatus: 'queued',
        };
        return [...onlyCurrent, added];
      }
      if (!existing) return onlyCurrent;
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        return onlyCurrent.filter((item) => item.dishId !== dish.id);
      }
      return onlyCurrent.map((item) =>
        item.dishId === dish.id ? { ...item, quantity: nextQty } : item
      );
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-16">
      <button
        type="button"
        onClick={() => setCustomerView('discover')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-950 min-h-[40px] mb-5 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to all restaurants</span>
      </button>

      {/* Restaurant Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pb-8 border-b border-slate-200">
        <div className="lg:col-span-5 relative aspect-[4/3] lg:aspect-auto rounded-2xl overflow-hidden bg-slate-100">
          <ImageWithFallback
            src={restaurant.imageUrl}
            alt={restaurant.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
              <span className="font-semibold text-emerald-700">{restaurant.availability}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {restaurant.rating.toFixed(1)} ({restaurant.reviewCount} reviews)
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>{restaurant.priceRange} · ₹{restaurant.avgCostForTwo} for two</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-950 tracking-tight">
              {restaurant.name}
            </h1>
            <p className="text-sm text-slate-600 font-medium">
              {restaurant.cuisine} · {restaurant.teluguName}
            </p>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              {restaurant.tagline}
            </p>

            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-700">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                <span>{restaurant.location}</span>
              </div>
              <div className="flex items-start gap-2.5 tabular-nums">
                <Clock className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                <span>
                  Open {restaurant.openingHours} · Est. wait ~{restaurant.estimatedWaitMinutes} min
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-950">
                Book by voice &amp; coordinate kitchen timing
              </p>
              <p className="text-xs text-slate-600">
                Reserve in English, Telugu, or Hindi. Pre-select dishes below or just speak them to the agent.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                openVoiceBookingForRestaurant(restaurant.id, restaurantSelectedDishes)
              }
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-burgundy-600 text-white text-sm font-semibold hover:bg-burgundy-700 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span>
                {restaurantSelectedDishes.length > 0
                  ? `Voice Book (${prepPlan.totalItems} dishes)`
                  : 'Start Voice Booking'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Advance Food Selection & Menu Layout */}
      <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Menu List */}
        <div className="lg:col-span-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-950">
                Menu &amp; Advance Prep Selection
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Choose only the dishes you definitely plan to eat so the kitchen can prepare
                ingredients early without cooking too soon.
              </p>
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div
            role="tablist"
            aria-label="Menu categories"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto"
          >
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-white text-slate-950 font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Dish Rows */}
          <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            {visibleDishes.map((dish) => {
              const qty = getQty(dish.id);
              return (
                <div
                  key={dish.id}
                  className={`p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                    !dish.available ? 'opacity-60 bg-slate-50/70' : ''
                  }`}
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span
                        className={`font-semibold ${
                          dish.isVeg ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {dish.isVeg ? 'Veg' : 'Non-Veg'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{dish.station}</span>
                      {dish.isSignature && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-burgundy-700">Signature Dish</span>
                        </>
                      )}
                      {!dish.available && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-red-700">Sold out today</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-baseline gap-2.5">
                      <h3 className="font-display text-lg font-semibold text-slate-950">
                        {dish.name}
                      </h3>
                      <span className="text-xs text-slate-500">{dish.teluguName}</span>
                    </div>

                    <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                      {dish.description}
                    </p>

                    <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 font-mono tabular-nums">
                      <span className="text-sm font-semibold text-slate-950">₹{dish.price}</span>
                      <span aria-hidden="true" className="text-slate-300">|</span>
                      <span>Total ~{dish.prepTimeMinutes}m</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>Advance prep {dish.miseEnPlaceMinutes}m</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>Final cook {dish.finalCookMinutes}m</span>
                    </div>
                  </div>

                  <div className="shrink-0 flex sm:flex-col items-center sm:items-end justify-between gap-2">
                    {!dish.available ? (
                      <span className="text-xs font-medium text-slate-500 py-2">
                        Unavailable
                      </span>
                    ) : qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => adjustDish(dish, 1)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-semibold hover:border-burgundy-600 hover:text-burgundy-700 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Pre-select</span>
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1 bg-slate-900 text-white rounded-xl p-1">
                        <button
                          type="button"
                          aria-label={`Remove one ${dish.name}`}
                          onClick={() => adjustDish(dish, -1)}
                          className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-slate-800 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono tabular-nums text-sm font-semibold">
                          {qty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Add one more ${dish.name}`}
                          onClick={() => adjustDish(dish, 1)}
                          className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-slate-800 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sticky Advance Preparation Planner Summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-950">
              Advance Kitchen Plan
            </h3>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Ingredients are prepped ahead of arrival, while final cooking waits until you confirm
              you are on the way.
            </p>
          </div>

          {restaurantSelectedDishes.length === 0 ? (
            <div className="py-6 border-y border-slate-100 text-center space-y-2">
              <UtensilsCrossed className="w-6 h-6 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">No advance dishes selected yet</p>
              <p className="text-xs text-slate-500">
                Pre-select items from the menu or speak them directly to our voice booking agent.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <ul className="divide-y divide-slate-100 border-y border-slate-100">
                {restaurantSelectedDishes.map((item) => (
                  <li key={item.dishId} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">
                        {item.name} <span className="font-mono text-slate-500">×{item.quantity}</span>
                      </p>
                      <p className="text-xs text-slate-500">{item.station}</p>
                    </div>
                    <span className="font-mono tabular-nums font-medium text-slate-900 shrink-0">
                      ₹{item.price * item.quantity}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-slate-500">Estimated Total</p>
                  <p className="font-mono tabular-nums text-lg font-bold text-slate-950 mt-0.5">
                    ₹{prepPlan.totalPrice}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-slate-500">Estimated Prep</p>
                  <p className="font-mono tabular-nums text-lg font-bold text-slate-950 mt-0.5">
                    {prepPlan.concurrentTotalMinutes} min
                  </p>
                </div>
              </div>

              {/* Distinction: Advance Prep vs Final Cooking */}
              <div className="space-y-2.5 text-xs border-t border-slate-100 pt-3">
                <div className="flex items-start gap-2">
                  <Clock className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-slate-900">
                      1. Advance Prep ({prepPlan.miseEnPlaceMinutes} min)
                    </p>
                    <p className="text-slate-600">
                      Kitchen stages ingredients, marinades, and portions ahead of your arrival.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <Flame className="w-4 h-4 text-burgundy-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-slate-900">
                      2. Final Cooking ({prepPlan.finalCookMinutes} min)
                    </p>
                    <p className="text-slate-600">
                      Triggered only after you confirm arrival so food is never cooked too early.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              openVoiceBookingForRestaurant(restaurant.id, restaurantSelectedDishes)
            }
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-xl bg-burgundy-600 text-white text-sm font-semibold hover:bg-burgundy-700 active:scale-[0.98] transition-all cursor-pointer"
          >
            <Mic className="w-4 h-4" />
            <span>Continue with Voice Agent</span>
          </button>
        </aside>
      </div>
    </div>
  );
}
