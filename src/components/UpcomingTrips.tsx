import React, { useState } from 'react';
import { Calendar, Users, MapPin, ArrowRight, Compass, Images, ChevronLeft, ChevronRight, Tag } from 'lucide-react';
import { usePublicTrips } from '../services/api';
import {
  calculateTripPricing,
  formatDiscountValue,
  isEarlyBirdActive
} from '../types/pricing';

import type { Trip } from '../types/trip';

interface UpcomingTripsProps {
  onBookTrip?: (tripName: string, price: string) => void;
  onSelectTrip?: (trip: Trip) => void;
}

export const UpcomingTrips: React.FC<UpcomingTripsProps> = ({ onBookTrip, onSelectTrip }) => {
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'autumn-winter' | 'spring-summer'>('all');
  const [activeSlideByTrip, setActiveSlideByTrip] = useState<Record<string, number>>({});
  const { trips: allTrips, loading, error, refreshTrips } = usePublicTrips();

  const publishedTrips = allTrips.filter((t) => t.status === 'Published');
  const filteredTrips =
    selectedFilter === 'all'
      ? publishedTrips
      : publishedTrips.filter((t) => t.season === selectedFilter);

  return (
    <section
      id="upcoming-trips"
      className="relative w-full max-w-[1240px] mx-auto py-16 lg:py-24 px-6 sm:px-8"
    >
      {/* Clean Left-Aligned Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
        <div className="max-w-xl">
          <h2 className="font-volkhov font-bold text-3xl sm:text-4xl md:text-[46px] leading-tight text-[#0F162A]">
            Upcoming Expeditions
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#475569]">
            Upcoming departures from Islamabad. Click any expedition to view the itinerary and register.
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
                onClick={() => setSelectedFilter(tab.key as 'all' | 'autumn-winter' | 'spring-summer')}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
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
            const seen = new Set<string>();
            const allPhotos: string[] = [];
            for (const url of [trip.image, ...(trip.additionalImages || [])]) {
              if (typeof url === 'string' && url.trim() && !seen.has(url.trim())) {
                seen.add(url.trim());
                allPhotos.push(url.trim());
              }
            }
            const rawIdx = activeSlideByTrip[trip.id] ?? 0;
            const currentIdx = allPhotos.length > 0 ? Math.min(rawIdx, allPhotos.length - 1) : 0;
            const activePhoto = allPhotos[currentIdx] || trip.image;
            const earlyBirdActive = isEarlyBirdActive(trip.discounts?.earlyBird);
            const earlyBirdPricing = earlyBirdActive
              ? calculateTripPricing(trip.pricePerPerson, 1, { earlyBird: trip.discounts?.earlyBird })
              : null;
            const groupOffer = trip.discounts?.group?.enabled ? trip.discounts.group : null;

            return (
              <article
                key={trip.id}
                className="group bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-sm hover:shadow-xl transition-shadow duration-300 flex flex-col justify-between"
              >
                {/* Instagram-friendly 4:5 uncropped cover photo frame */}
                <div
                  onClick={() => {
                    if (onSelectTrip) {
                      onSelectTrip(trip);
                    } else {
                      onBookTrip?.(trip.title, trip.formattedPrice || trip.price || 'PKR 89,000');
                    }
                  }}
                  className="relative w-full aspect-[4/5] overflow-hidden bg-slate-950 cursor-pointer"
                >
                  {activePhoto && (
                    <>
                      <img
                        src={activePhoto}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-55 brightness-75 pointer-events-none"
                      />
                      <img
                        src={activePhoto}
                        alt={`${trip.title} photo ${currentIdx + 1}`}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="relative z-10 w-full h-full object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                    </>
                  )}

                  {allPhotos.length > 1 && (
                    <>
                      <div className="absolute top-3.5 left-3.5 z-20 backdrop-blur-md bg-[#0F162A]/80 text-white text-[11px] font-semibold px-2.5 py-1 rounded-full inline-flex items-center space-x-1">
                        <Images className="w-3 h-3" />
                        <span>
                          {currentIdx + 1} / {allPhotos.length}
                        </span>
                      </div>

                      <button
                        type="button"
                        aria-label="Previous photo"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveSlideByTrip((prev) => ({
                            ...prev,
                            [trip.id]: (currentIdx - 1 + allPhotos.length) % allPhotos.length
                          }));
                        }}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 p-1.5 rounded-full bg-black/55 hover:bg-black/80 text-white transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        aria-label="Next photo"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveSlideByTrip((prev) => ({
                            ...prev,
                            [trip.id]: (currentIdx + 1) % allPhotos.length
                          }));
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 p-1.5 rounded-full bg-black/55 hover:bg-black/80 text-white transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>

                      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center space-x-1.5 bg-black/45 backdrop-blur-sm px-2.5 py-1 rounded-full">
                        {allPhotos.map((_, dotIdx) => (
                          <button
                            key={dotIdx}
                            type="button"
                            aria-label={`View photo ${dotIdx + 1}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveSlideByTrip((prev) => ({ ...prev, [trip.id]: dotIdx }));
                            }}
                            className={`h-1.5 rounded-full transition-all ${
                              dotIdx === currentIdx ? 'w-4 bg-white' : 'w-1.5 bg-white/55 hover:bg-white/85'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Clean Card Body */}
                <div className="p-5 sm:p-6 flex flex-col flex-1 justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div className="flex items-center space-x-1.5 text-xs font-medium text-slate-600 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-[#0F162A] shrink-0" />
                        <span className="truncate">{trip.location}</span>
                      </div>

                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full shrink-0 ${
                          trip.registrationOpen === false
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : !trip.unlimitedCapacity && (trip.spotsLeft ?? 0) <= 0
                            ? 'bg-rose-50 text-rose-800 border border-rose-200'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {trip.registrationOpen === false
                          ? 'Registration Closed'
                          : !trip.unlimitedCapacity && (trip.spotsLeft ?? 0) <= 0
                          ? 'Sold Out'
                          : !trip.unlimitedCapacity && trip.spotsLeft !== null
                          ? `${trip.spotsLeft} seats left`
                          : 'Open Registration'}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-3 mb-3">
                      <h3 className="font-volkhov font-bold text-lg sm:text-xl text-[#0F162A] leading-snug">
                        {trip.title}
                      </h3>
                      <div className="text-right shrink-0">
                        {earlyBirdPricing && earlyBirdPricing.totalDiscount > 0 ? (
                          <>
                            <span className="text-[11px] text-slate-400 line-through block leading-none">
                              {trip.formattedPrice || trip.price}
                            </span>
                            <span className="font-volkhov font-bold text-base sm:text-lg text-emerald-700">
                              PKR {earlyBirdPricing.finalPricePerPerson.toLocaleString()}
                            </span>
                          </>
                        ) : (
                          <span className="font-volkhov font-bold text-base sm:text-lg text-[#0F162A]">
                            {trip.formattedPrice || trip.price}
                          </span>
                        )}
                      </div>
                    </div>

                    {(earlyBirdActive || groupOffer) && (
                      <div className="flex flex-wrap items-center gap-1.5 mb-3">
                        {earlyBirdActive && trip.discounts?.earlyBird && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
                            <Tag className="w-3 h-3" />
                            <span>
                              Early Bird: {formatDiscountValue(trip.discounts.earlyBird.type, trip.discounts.earlyBird.value)}
                            </span>
                          </span>
                        )}
                        {groupOffer && (
                          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-semibold">
                            <Users className="w-3 h-3" />
                            <span>
                              Group {groupOffer.minParticipants}+: {formatDiscountValue(groupOffer.type, groupOffer.value)}/person
                            </span>
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-y-2 gap-x-5 text-xs sm:text-sm text-[#475569] mb-5 pb-4 border-b border-slate-100">
                      <span className="flex items-center space-x-1.5 font-medium">
                        <Calendar className="w-4 h-4 text-[#0F162A]" />
                        <span>{trip.dates}</span>
                      </span>
                      <span className="flex items-center space-x-1.5 font-medium">
                        <Users className="w-4 h-4 text-[#0F162A]" />
                        <span>{trip.duration}</span>
                      </span>
                    </div>

                    <p className="text-sm text-[#475569] leading-relaxed mb-6 line-clamp-2">
                      {trip.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                    <span
                      className={`text-xs font-medium ${
                        trip.registrationOpen === false
                          ? 'text-amber-700'
                          : !trip.unlimitedCapacity && (trip.spotsLeft ?? 0) <= 0
                          ? 'text-rose-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {trip.registrationOpen === false
                        ? 'Responses closed'
                        : !trip.unlimitedCapacity && trip.spotsLeft !== null
                        ? `${trip.spotsLeft} of ${trip.totalSeats} seats available`
                        : 'Open registration'}
                    </span>

                    <button
                      type="button"
                      onClick={() => {
                        if (onSelectTrip) {
                          onSelectTrip(trip);
                        } else {
                          onBookTrip?.(trip.title, trip.formattedPrice || trip.price || 'PKR 89,000');
                        }
                      }}
                      className="inline-flex items-center space-x-2 text-xs sm:text-sm font-semibold px-5 py-2.5 rounded-xl transition-all bg-[#0F162A] hover:bg-[#1E293B] text-white"
                    >
                      <span>View Details &amp; Register</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
