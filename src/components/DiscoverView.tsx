import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Crosshair,
  MapPin,
  Mic,
  Search,
  Star,
} from 'lucide-react';
import { HYDERABAD_LOCATIONS, RESTAURANTS } from '../data/restaurants';
import { useAppState } from '../context/AppStateContext';
import { RestaurantAvailability } from '../types';
import { ImageWithFallback } from './ImageWithFallback';

type AvailabilityFilter = 'All' | RestaurantAvailability;

export function DiscoverView() {
  const {
    selectedLocation,
    setSelectedLocation,
    openRestaurantDetail,
    openVoiceBookingForRestaurant,
    setCustomerView,
  } = useAppState();

  const [searchQuery, setSearchQuery] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>('All');
  const [manualLocationInput, setManualLocationInput] = useState(selectedLocation);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsStatusNote, setGpsStatusNote] = useState<string | null>(null);

  const handleSimulatedGps = () => {
    setLocatingGps(true);
    setGpsStatusNote(null);
    window.setTimeout(() => {
      const detected = 'Jubilee Hills, Hyderabad';
      setSelectedLocation(detected);
      setManualLocationInput(detected);
      setLocatingGps(false);
      setGpsStatusNote('GPS located near Road No. 36, Jubilee Hills (6 restaurants nearby).');
    }, 450);
  };

  const handleManualLocationApply = (value: string) => {
    setManualLocationInput(value);
    if (value.trim()) {
      setSelectedLocation(value.trim());
    }
  };

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return RESTAURANTS.filter((r) => {
      const matchesAvail =
        availabilityFilter === 'All' || r.availability === availabilityFilter;
      if (!matchesAvail) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.cuisine.toLowerCase().includes(q) ||
        r.area.toLowerCase().includes(q) ||
        r.menu.some((m) => m.name.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, availabilityFilter]);

  const availabilityTextColor = (status: RestaurantAvailability) => {
    if (status === 'Available') return 'text-emerald-700 font-semibold';
    if (status === 'Limited Seats') return 'text-amber-700 font-semibold';
    return 'text-red-700 font-semibold';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-24 md:pb-16">
      {/* Hero & Voice-First Intro */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch pb-10 border-b border-slate-200">
        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 leading-[1.08] max-w-2xl">
              Speak your table, pick dishes ahead, walk in to fresh food.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Reserve tables and pre-select signature dishes by voice. Kitchens stage your
              ingredients early and begin final cooking only when you confirm you are on the way.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => openVoiceBookingForRestaurant('spice-garden')}
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3 min-h-[48px] rounded-xl bg-burgundy-600 text-white text-sm font-semibold hover:bg-burgundy-700 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-burgundy-600"
            >
              <Mic className="w-4 h-4 shrink-0" />
              <span>Start Voice Booking</span>
            </button>
            <button
              type="button"
              onClick={() => setCustomerView('bookings')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-xl bg-white border border-slate-300 text-slate-900 text-sm font-medium hover:bg-slate-50 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
            >
              <span>View My Bookings</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>

        {/* Location & Search Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-slate-950">
                Find restaurants near you
              </h2>
              <button
                type="button"
                onClick={handleSimulatedGps}
                disabled={locatingGps}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold hover:bg-slate-200 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Crosshair className="w-3.5 h-3.5 text-burgundy-700" />
                <span>{locatingGps ? 'Locating...' : 'Use GPS'}</span>
              </button>
            </div>

            <div className="space-y-2.5">
              <label className="block">
                <span className="text-xs font-medium text-slate-600 block mb-1.5">
                  Delivery / Dining Area
                </span>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={manualLocationInput}
                    onChange={(e) => handleManualLocationApply(e.target.value)}
                    placeholder="Enter neighborhood or city..."
                    className="w-full pl-10 pr-3 py-2.5 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-burgundy-500 focus:outline-none transition-colors"
                  />
                </div>
              </label>

              <div className="flex flex-wrap gap-1.5">
                {HYDERABAD_LOCATIONS.slice(0, 4).map((area) => {
                  const shortName = area.split(',')[0];
                  const active = selectedLocation.toLowerCase().includes(shortName.toLowerCase());
                  return (
                    <button
                      key={area}
                      type="button"
                      onClick={() => handleManualLocationApply(area)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {shortName}
                    </button>
                  );
                })}
              </div>

              {gpsStatusNote && (
                <p className="text-xs text-emerald-700 font-medium">{gpsStatusNote}</p>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-3 text-left">
            <div>
              <p className="font-mono tabular-nums text-base font-semibold text-slate-950">01</p>
              <p className="text-xs text-slate-600 mt-0.5">Book by voice in English, Telugu, or Hindi</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-base font-semibold text-slate-950">02</p>
              <p className="text-xs text-slate-600 mt-0.5">Kitchen preps mise en place early</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-base font-semibold text-slate-950">03</p>
              <p className="text-xs text-slate-600 mt-0.5">Confirm arrival to fire final cook</p>
            </div>
          </div>
        </div>
      </section>

      {/* Search + Availability Filter Bar */}
      <section className="py-7 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-950">
            Nearby restaurants in {selectedLocation.split(',')[0]}
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Select a restaurant to view advance-prep menu items or start a voice reservation.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search restaurant or dish..."
              aria-label="Search restaurants or dishes"
              className="w-full pl-10 pr-3 py-2 min-h-[44px] rounded-xl border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-burgundy-500 focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by availability"
            className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto"
          >
            {(['All', 'Available', 'Limited Seats', 'Busy'] as AvailabilityFilter[]).map(
              (status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setAvailabilityFilter(status)}
                  className={`px-3 py-2 min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    availabilityFilter === status
                      ? 'bg-white text-slate-950 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status}
                </button>
              )
            )}
          </div>
        </div>
      </section>

      {/* Restaurant Cards Grid */}
      {filteredRestaurants.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-slate-900">
            No restaurants match "{searchQuery}"
          </p>
          <p className="text-sm text-slate-600">
            Try searching for Biryani, Paneer Tikka, Dosa, or reset the availability filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setAvailabilityFilter('All');
            }}
            className="px-4 py-2 min-h-[44px] rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 cursor-pointer"
          >
            Show All Restaurants
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRestaurants.map((restaurant) => (
            <article
              key={restaurant.id}
              className="group bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between transition-colors hover:border-slate-300"
            >
              <div>
                <div
                  onClick={() => openRestaurantDetail(restaurant.id)}
                  className="relative aspect-[4/3] overflow-hidden bg-slate-100 cursor-pointer"
                >
                  <ImageWithFallback
                    src={restaurant.imageUrl}
                    alt={restaurant.name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white text-xs">
                    <span className="font-medium truncate">{restaurant.area} · {restaurant.distanceKm} km</span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold shrink-0">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {restaurant.rating.toFixed(1)}
                    </span>
                  </div>
                </div>

                <div className="p-5 space-y-3">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3
                        onClick={() => openRestaurantDetail(restaurant.id)}
                        className="font-display text-xl font-bold text-slate-950 hover:text-burgundy-700 transition-colors cursor-pointer"
                      >
                        {restaurant.name}
                      </h3>
                      <span className="font-mono text-xs text-slate-500 shrink-0">
                        {restaurant.priceRange}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{restaurant.cuisine}</p>
                  </div>

                  {/* Clean unboxed metadata row */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 tabular-nums">
                    <span className={availabilityTextColor(restaurant.availability)}>
                      {restaurant.availability}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      ~{restaurant.estimatedWaitMinutes} min wait
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span>₹{restaurant.avgCostForTwo} for two</span>
                  </div>

                  <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                    {restaurant.tagline}
                  </p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => openVoiceBookingForRestaurant(restaurant.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-burgundy-600 text-white text-xs sm:text-sm font-semibold hover:bg-burgundy-700 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
                >
                  <Mic className="w-4 h-4 shrink-0" />
                  <span>Voice Book</span>
                </button>
                <button
                  type="button"
                  onClick={() => openRestaurantDetail(restaurant.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-slate-100 text-slate-900 text-xs sm:text-sm font-medium hover:bg-slate-200 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
                >
                  <span>Menu &amp; Prep</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
