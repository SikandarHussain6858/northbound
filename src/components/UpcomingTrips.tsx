import { useState } from 'react';
import { Calendar, ArrowUpRight, ArrowRight, Compass } from 'lucide-react';
import type { usePublicTrips } from '../services/api';
import { calculateTripPricing } from '../types/pricing';

export function UpcomingTrips({ trips: allTrips, loading, error, refreshTrips }: ReturnType<typeof usePublicTrips>) {
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'autumn-winter' | 'spring-summer'>('all');

  const publishedTrips = allTrips.filter((t) => t.status === 'Published');
  const filteredTrips =
    selectedFilter === 'all'
      ? publishedTrips
      : publishedTrips.filter((t) => t.season === selectedFilter);

  return (
    <section
      id="upcoming-trips"
      className="relative w-full max-w-[1240px] mx-auto py-12 lg:py-16 px-6 sm:px-8"
    >
      {/* Clean Left-Aligned Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-6">
        <div className="max-w-xl">
          <h2 className="font-volkhov font-bold text-3xl sm:text-4xl md:text-[46px] leading-tight text-[#0F162A]">
            Upcoming expeditions
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#475569]">
            Choose your next departure from Islamabad.
          </p>
        </div>

        {/* Season Filter Pills */}
        {publishedTrips.length > 0 && (
          <div className="flex items-center space-x-1.5 bg-slate-100 p-1 rounded-xl self-start md:self-auto">
            {[
              { key: 'all', label: 'All Trips' },
              { key: 'autumn-winter', label: 'Autumn & Winter' },
              { key: 'spring-summer', label: 'Spring & Summer' }
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                aria-pressed={selectedFilter === tab.key}
                onClick={() => setSelectedFilter(tab.key as 'all' | 'autumn-winter' | 'spring-summer')}
                className={`px-2 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                  selectedFilter === tab.key
                    ? 'bg-white text-[#0F162A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F162A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Trips Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-[480px] rounded-3xl bg-slate-100 animate-pulse border border-slate-200/60"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
          <p className="text-sm font-medium text-rose-800">{error}</p>
          <button
            type="button"
            onClick={() => void refreshTrips()}
            className="px-4 py-2 rounded-xl bg-[#0F162A] text-white text-xs font-semibold hover:bg-[#1E293B]"
          >
            Retry
          </button>
        </div>
      ) : publishedTrips.length === 0 ? (
        <div className="rounded-3xl border border-slate-200/80 bg-slate-50/70 p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#0F162A]/5 text-[#0F162A] flex items-center justify-center">
            <Compass className="w-6 h-6" />
          </div>
          <h3 className="font-volkhov font-bold text-2xl sm:text-3xl text-[#0F162A]">
            New Expeditions Coming Soon
          </h3>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            Stay connected — our next Northern Pakistan departures are being curated. Join our list below to get early access when seats open.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() =>
                document.getElementById('subscribe')?.scrollIntoView({ behavior: 'smooth' })
              }
              className="inline-flex items-center space-x-2 px-6 py-3 rounded-xl bg-[#0F162A] text-white text-xs sm:text-sm font-semibold hover:bg-[#1E293B] transition-colors"
            >
              <span>Stay Connected</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : filteredTrips.length === 0 ? (
        <div className="rounded-3xl border border-slate-200/80 bg-slate-50/70 p-8 text-center space-y-3">
          <p className="text-sm sm:text-base text-[#475569]">
            No departures scheduled for this season right now.
          </p>
          <button
            type="button"
            onClick={() => setSelectedFilter('all')}
            className="px-4 py-2 rounded-xl bg-[#0F162A] text-white text-xs font-semibold hover:bg-[#1E293B]"
          >
            View All Trips
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7 lg:gap-8">
          {filteredTrips.map((trip) => {
            const pricing = calculateTripPricing(trip.pricePerPerson, 1, { earlyBird: trip.discounts?.earlyBird });
            const price = pricing.totalDiscount > 0
              ? `PKR ${pricing.finalPricePerPerson.toLocaleString()}`
              : trip.formattedPrice || trip.price;
            const availability = trip.registrationOpen === false ? 'Registration closed'
              : trip.spotsLeft === 0 && !trip.unlimitedCapacity ? 'Sold out'
              : trip.spotsLeft != null && !trip.unlimitedCapacity ? `${trip.spotsLeft} seats left` : '';
            return (
              <article key={trip.id} className="group flex flex-col border-b border-slate-200 pb-5">
                <a href={`/trips/${encodeURIComponent(trip.id)}`} className="flex flex-1 flex-col rounded-lg focus-visible:outline-offset-4">
                  <div className="relative aspect-[3/2] overflow-hidden rounded-xl bg-slate-100">
                    {trip.image && <img loading="lazy" src={trip.image} alt="" className="h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />}
                    {availability && <span className="absolute bottom-3 left-3 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-900">{availability}</span>}
                  </div>
                  <h3 className="mt-5 font-volkhov text-2xl font-bold tracking-tight text-slate-900">{trip.title}</h3>
                  <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-slate-600">
                    <Calendar size={16} className="mt-0.5 shrink-0" /> {trip.dates} · {trip.duration}
                  </p>
                  <div className="mt-auto flex flex-wrap items-baseline justify-between gap-3 pt-5 text-sm">
                    <span><strong className="text-base text-slate-900">{price}</strong> / person</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-900 group-hover:underline">View itinerary <ArrowUpRight size={16} /></span>
                  </div>
                </a>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
