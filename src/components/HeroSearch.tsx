import React, { useState } from 'react';
import { Search, MapPin, Calendar, Users, ShieldCheck, Sparkles, ChevronDown } from 'lucide-react';

export interface SearchFilters {
  destination: string;
  checkIn: string;
  checkOut: string;
  guests: string;
}

interface HeroSearchProps {
  onSearch: (filters: SearchFilters) => void;
  selectedCity?: string;
}

const POPULAR_DESTINATIONS = [
  { city: 'Delhi', state: 'Delhi NCR', campuses: 'North Campus, South Campus, IP Univ' },
  { city: 'Bengaluru', state: 'Karnataka', campuses: 'Koramangala, Indiranagar, Electronic City' },
  { city: 'Pune', state: 'Maharashtra', campuses: 'FC Road, Viman Nagar, Hinjewadi' },
  { city: 'Kota', state: 'Rajasthan', campuses: 'Landmark City, Vigyan Nagar, Allen Hub' },
  { city: 'Mumbai', state: 'Maharashtra', campuses: 'Powai (IIT), Bandra, Andheri' },
  { city: 'Dehradun', state: 'Uttarakhand', campuses: 'Rajpur Road, Clement Town' },
];

export const HeroSearch: React.FC<HeroSearchProps> = ({ onSearch, selectedCity = '' }) => {
  const [destination, setDestination] = useState(selectedCity);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState('1 Bed (Dorm)');
  const [isCityDropdownOpen, setIsCityDropdownOpen] = useState(false);
  const [isGuestDropdownOpen, setIsGuestDropdownOpen] = useState(false);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch({
      destination: destination.trim(),
      checkIn,
      checkOut,
      guests,
    });
  };

  return (
    <section className="relative overflow-hidden pt-10 pb-16 lg:pt-16 lg:pb-24 bg-gradient-to-b from-orange-50/50 via-surface-bg to-surface-bg">
      {/* Background Decorative Accents */}
      <div className="absolute top-0 right-1/4 -z-10 w-96 h-96 bg-accent-coral/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 left-10 -z-10 w-80 h-80 bg-amber-200/20 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Pill Highlight */}
        <div className="flex justify-center mb-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-accent-coral-light border border-accent-coral/20 text-accent-coral text-xs sm:text-sm font-semibold tracking-wide shadow-sm">
            <Sparkles className="w-4 h-4 text-accent-coral" />
            <span>Over 1,500+ Verified Hostels Across India</span>
          </div>
        </div>

        {/* Hero Headlines */}
        <div className="text-center max-w-4xl mx-auto mb-10">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.18] mb-4">
            Find Your Next <span className="text-accent-coral">Home</span> Away From Home
          </h1>
          <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Discover safe, community-driven student and backpacker hostels with transparent pricing, zero broker fees, and verified reviews.
          </p>
        </div>

        {/* Search Widget Container */}
        <div className="max-w-5xl mx-auto">
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            aria-label="Hostel search widget"
            className="bg-white rounded-2xl md:rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-200/80 p-3 sm:p-4 lg:p-5"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 lg:gap-4 items-center">
              {/* Field 1: Destination / Campus */}
              <div className="relative md:col-span-4 p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200">
                <label
                  htmlFor="hero-destination"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1"
                >
                  City or College Area
                </label>
                <div className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-accent-coral shrink-0" />
                  <input
                    id="hero-destination"
                    type="text"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    onFocus={() => setIsCityDropdownOpen(true)}
                    placeholder="e.g. Delhi, North Campus, Pune"
                    className="w-full bg-transparent text-sm sm:text-base font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                {/* City Autocomplete Dropdown */}
                {isCityDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setIsCityDropdownOpen(false)}
                    />
                    <div className="absolute top-full left-0 right-0 mt-2 z-20 bg-white rounded-2xl shadow-2xl border border-slate-200 p-2 max-h-64 overflow-y-auto">
                      <div className="px-3 py-1.5 text-[11px] font-bold uppercase text-slate-400">
                        Popular Student Hubs
                      </div>
                      {POPULAR_DESTINATIONS.map((dest) => (
                        <button
                          key={dest.city}
                          type="button"
                          onClick={() => {
                            setDestination(dest.city);
                            setIsCityDropdownOpen(false);
                          }}
                          className="w-full text-left px-3 py-2 rounded-xl hover:bg-orange-50/70 flex items-center justify-between group transition-colors"
                        >
                          <div>
                            <span className="font-semibold text-sm text-slate-800 group-hover:text-accent-coral">
                              {dest.city}
                            </span>
                            <span className="text-xs text-slate-400 ml-1.5">({dest.state})</span>
                            <p className="text-[11px] text-slate-500 truncate max-w-[200px] sm:max-w-xs">
                              {dest.campuses}
                            </p>
                          </div>
                          <span className="text-xs text-accent-coral font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                            Select
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Field 2: Dates (Check-in & Check-out) */}
              <div className="md:col-span-4 p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Stay Dates
                </label>
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-accent-coral shrink-0" />
                  <div className="flex items-center gap-1.5 w-full text-xs sm:text-sm font-semibold text-slate-800">
                    <input
                      type="date"
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      aria-label="Check-in date"
                      className="bg-transparent focus:outline-none w-1/2 cursor-pointer text-slate-700"
                    />
                    <span className="text-slate-400 font-normal">→</span>
                    <input
                      type="date"
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      aria-label="Check-out date"
                      className="bg-transparent focus:outline-none w-1/2 cursor-pointer text-slate-700"
                    />
                  </div>
                </div>
              </div>

              {/* Field 3: Room Type / Beds */}
              <div className="relative md:col-span-2 p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Occupancy
                </label>
                <button
                  type="button"
                  onClick={() => setIsGuestDropdownOpen(!isGuestDropdownOpen)}
                  className="w-full flex items-center justify-between text-left focus:outline-none"
                >
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-accent-coral shrink-0" />
                    <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                      {guests}
                    </span>
                  </div>
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                {isGuestDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setIsGuestDropdownOpen(false)}
                    />
                    <div className="absolute top-full left-0 right-0 mt-2 z-20 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 space-y-1 min-w-[180px]">
                      {['1 Bed (Dorm)', '2 Beds (Sharing)', 'Private Single Room', 'Group (3+ Beds)'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setGuests(opt);
                            setIsGuestDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                            guests === opt
                              ? 'bg-accent-coral text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Field 4: Search Button (Strictly Reserved Accent #FD7444) */}
              <div className="md:col-span-2 pt-1 md:pt-0">
                <button
                  type="submit"
                  className="w-full h-12 md:h-14 bg-accent-coral hover:bg-accent-coral-hover text-white font-bold rounded-xl md:rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-accent-coral/30 hover:shadow-xl hover:shadow-accent-coral/40 active:scale-[0.98] transition-all duration-150 focus:outline-none focus:ring-4 focus:ring-accent-coral/30"
                >
                  <Search className="w-5 h-5 stroke-[2.5]" />
                  <span className="text-sm md:text-base">Search Hostels</span>
                </button>
              </div>
            </div>
          </form>

          {/* Quick Stats Trust Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-xs sm:text-sm text-slate-500 font-medium">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>100% On-site Verified</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Zero Brokerage Fees</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-accent-coral" />
              <span>Instant Confirmation</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
