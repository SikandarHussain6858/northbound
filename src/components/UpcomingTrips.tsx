import React, { useState } from 'react';
import { Calendar, Users, MapPin, ArrowRight, ShieldCheck, Clock } from 'lucide-react';
import { usePublicTrips } from '../services/api';

interface UpcomingTripsProps {
  onBookTrip?: (tripName: string, price: string) => void;
}

export const UpcomingTrips: React.FC<UpcomingTripsProps> = ({ onBookTrip }) => {
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'autumn-winter' | 'spring-summer'>('all');
  const { trips: allTrips, loading, error, refreshTrips } = usePublicTrips();

  // On public site, show only Published trips
  const publishedTrips = allTrips.filter((t) => t.status === 'Published');

  const filteredTrips =
    selectedFilter === 'all'
      ? publishedTrips
      : publishedTrips.filter((t) => t.season === selectedFilter);

  return (
    <section id="upcoming-trips" className="relative w-full max-w-[1240px] mx-auto py-16 lg:py-24 px-6 sm:px-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
        <div>
          <p className="text-[#475569] font-semibold text-base sm:text-[18px] uppercase tracking-wider mb-2">
            Next Departures
          </p>
          <h2 className="font-volkhov font-bold text-3xl sm:text-4xl md:text-[50px] leading-tight text-[#0F162A] capitalize">
            Upcoming Expeditions
          </h2>
        </div>

        {/* Season Filter Pills */}
        <div className="flex items-center space-x-2 bg-slate-100/80 p-1.5 rounded-xl border border-slate-200/60 self-start md:self-auto">
          {[
            { key: 'all', label: 'All Departures' },
            { key: 'autumn-winter', label: 'Autumn / Winter' },
            { key: 'spring-summer', label: 'Spring / Summer' },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSelectedFilter(tab.key as any)}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                selectedFilter === tab.key
                  ? 'bg-[#0F162A] text-white shadow-sm'
                  : 'text-[#475569] hover:text-[#0F162A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Trips Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-[480px] rounded-[24px] bg-slate-100 animate-pulse border border-slate-200/60"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
          <p className="text-sm font-medium text-rose-800">{error}</p>
          <button
            onClick={() => void refreshTrips()}
            className="px-4 py-2 rounded-xl bg-[#0F162A] text-white text-xs font-semibold hover:bg-[#1E293B]"
          >
            Retry
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
        {filteredTrips.map((trip) => (
          <div
            key={trip.id}
            className="group bg-white rounded-[24px] overflow-hidden border border-slate-100 shadow-[0px_20px_40px_rgba(15,22,42,0.04)] hover:shadow-2xl transition-all duration-300 flex flex-col justify-between"
          >
            {/* Top Media Banner */}
            <div className="relative w-full h-[250px] sm:h-[280px] overflow-hidden bg-slate-900">
              <img
                src={trip.image}
                alt={trip.title}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = trip.fallbackImage || '/assets/9b93e.png';
                }}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

              {/* Status Badge */}
              <div className="absolute top-4 left-4">
                <span
                  className={`inline-flex items-center text-xs font-semibold px-3 py-1.5 rounded-full border shadow-sm backdrop-blur-md ${trip.badgeColor}`}
                >
                  <Clock className="w-3.5 h-3.5 mr-1.5 inline" />
                  {trip.badge}
                </span>
              </div>

              {/* Spots Left */}
              <div className="absolute top-4 right-4 bg-[#0F162A]/80 backdrop-blur-md text-white text-xs font-semibold px-3 py-1.5 rounded-full border border-white/20">
                {trip.spotsLeft} seats remaining
              </div>

              {/* Location Tag */}
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white">
                <div className="flex items-center space-x-1.5 text-xs sm:text-sm font-medium">
                  <MapPin className="w-4 h-4 text-slate-300 flex-shrink-0" />
                  <span className="truncate">{trip.location}</span>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-300 block">From</span>
                  <span className="font-volkhov font-bold text-xl sm:text-2xl text-white">
                    {trip.formattedPrice || trip.price}
                  </span>
                </div>
              </div>
            </div>

            {/* Content Body */}
            <div className="p-6 sm:p-7 flex flex-col flex-1 justify-between">
              <div>
                <h3 className="font-volkhov font-bold text-xl sm:text-2xl text-[#0F162A] mb-3 group-hover:text-slate-800 transition-colors">
                  {trip.title}
                </h3>

                {/* Meta details: Dates & Group */}
                <div className="flex flex-wrap items-center gap-y-2 gap-x-5 text-xs sm:text-sm text-[#475569] mb-5 pb-5 border-b border-slate-100">
                  <div className="flex items-center space-x-1.5 font-medium">
                    <Calendar className="w-4 h-4 text-[#0F162A]" />
                    <span>{trip.dates}</span>
                  </div>
                  <div className="flex items-center space-x-1.5 font-medium">
                    <Users className="w-4 h-4 text-[#0F162A]" />
                    <span>{trip.groupSize}</span>
                  </div>
                </div>

                {/* Highlights List */}
                <ul className="space-y-2 mb-6">
                  {trip.highlights.map((h, i) => (
                    <li key={i} className="flex items-start text-xs sm:text-sm text-[#475569]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0F162A] mt-2 mr-2.5 flex-shrink-0" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Card Footer Actions */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <div className="flex items-center text-xs text-slate-500">
                  <ShieldCheck className="w-4 h-4 mr-1 text-emerald-600" />
                  <span>Licensed Mountain Leads</span>
                </div>

                <button
                  disabled={trip.spotsLeft <= 0}
                  onClick={() => onBookTrip?.(trip.title, trip.formattedPrice || trip.price || 'PKR 85,000')}
                  className={`inline-flex items-center space-x-2 text-xs sm:text-sm font-semibold px-5 py-3 rounded-xl shadow-md transition-all ${
                    trip.spotsLeft <= 0
                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed shadow-none'
                      : 'bg-[#0F162A] hover:bg-[#1E293B] text-white hover:translate-x-0.5 active:scale-95'
                  }`}
                >
                  <span>{trip.spotsLeft <= 0 ? 'Sold Out' : 'Reserve Seat'}</span>
                  {trip.spotsLeft > 0 && <ArrowRight className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      )}
    </section>
  );
};
