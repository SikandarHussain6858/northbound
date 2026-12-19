import React, { useState } from 'react';
import { Calendar, Users, MapPin, ArrowRight, Compass, Images } from 'lucide-react';
import { usePublicTrips } from '../services/api';

import type { Trip } from '../types/trip';

interface UpcomingTripsProps {
  onBookTrip?: (tripName: string, price: string) => void;
  onSelectTrip?: (trip: Trip) => void;
}

export const UpcomingTrips: React.FC<UpcomingTripsProps> = ({ onBookTrip, onSelectTrip }) => {
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'autumn-winter' | 'spring-summer'>('all');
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
          {filteredTrips.map((trip) => {
            const extraPhotos = (trip.additionalImages || []).filter(
              (u) => typeof u === 'string' && u.trim() && u.trim() !== trip.image
            );
            const secondaryPhoto = extraPhotos[0];
            const totalPhotos = (trip.image ? 1 : 0) + extraPhotos.length;
            return (
              <article
                key={trip.id}
                className="group bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-sm hover:shadow-xl transition-shadow duration-300 flex flex-col justify-between"
              >
                {/* Photo-Led Header with Secondary Photo Reveal on Hover */}
                <div className="relative w-full h-[280px] sm:h-[310px] overflow-hidden bg-slate-900">
                  {trip.image && (
                    <img
                      src={trip.image}
                      alt={trip.title}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  )}
                  {secondaryPhoto && secondaryPhoto !== trip.image && (
                    <img
                      src={secondaryPhoto}
                      alt={`${trip.title} alternate view`}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

                  {totalPhotos > 1 && (
                    <div className="absolute top-4 left-4 backdrop-blur-md bg-[#0F162A]/80 text-white text-xs font-semibold px-2.5 py-1.5 rounded-full inline-flex items-center space-x-1.5">
                      <Images className="w-3.5 h-3.5" />
                      <span>{totalPhotos} photos</span>
                    </div>
                  )}

                  <div
                    className={`absolute top-4 right-4 backdrop-blur-md text-white text-xs font-semibold px-3 py-1.5 rounded-full ${
                      trip.registrationOpen === false
                        ? 'bg-amber-900/90'
                        : !trip.unlimitedCapacity && (trip.spotsLeft ?? 0) <= 0
                        ? 'bg-rose-900/90'
                        : 'bg-[#0F162A]/85'
                    }`}
                  >
                    {trip.registrationOpen === false
                      ? 'Registration Closed'
                      : !trip.unlimitedCapacity && (trip.spotsLeft ?? 0) <= 0
                      ? 'Sold Out'
                      : !trip.unlimitedCapacity && trip.spotsLeft !== null
                      ? `${trip.spotsLeft} seats left`
                      : 'Open Registration'}
                  </div>

                  <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between text-white gap-4">
                    <div className="flex items-center space-x-1.5 text-xs sm:text-sm font-medium min-w-0">
                      <MapPin className="w-4 h-4 text-slate-200 shrink-0" />
                      <span className="truncate">{trip.location}</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-volkhov font-bold text-xl sm:text-2xl text-white">
                        {trip.formattedPrice || trip.price}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Clean Card Body */}
                <div className="p-6 sm:p-7 flex flex-col flex-1 justify-between">
                  <div>
                    <h3 className="font-volkhov font-bold text-xl sm:text-2xl text-[#0F162A] mb-3">
                      {trip.title}
                    </h3>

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
