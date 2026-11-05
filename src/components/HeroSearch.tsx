import React, { useState } from 'react';
import { Search, MapPin, Calendar, Users, ShieldCheck, ChevronDown, Check } from 'lucide-react';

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
  { city: 'Delhi', state: 'Delhi NCR', campuses: 'North Campus (SRCC/Hansraj), South Campus, IP Univ' },
  { city: 'Bengaluru', state: 'Karnataka', campuses: 'Koramangala 4th Block, Indiranagar, Electronic City' },
  { city: 'Pune', state: 'Maharashtra', campuses: 'FC Road, Viman Nagar, Hinjewadi Phase 1' },
  { city: 'Kota', state: 'Rajasthan', campuses: 'Landmark City, Vigyan Nagar (Allen & Resonance hub)' },
  { city: 'Mumbai', state: 'Maharashtra', campuses: 'Powai (Near IIT Bombay Gate), Andheri West' },
  { city: 'Dehradun', state: 'Uttarakhand', campuses: 'Rajpur Road, Clement Town, DIT & Graphic Era' },
];

export const HeroSearch: React.FC<HeroSearchProps> = ({ onSearch, selectedCity = '' }) => {
  const [destination, setDestination] = useState(selectedCity);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState('1 Bed (Dorm or Sharing)');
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

  const handleQuickCityClick = (city: string) => {
    setDestination(city);
    onSearch({
      destination: city,
      checkIn,
      checkOut,
      guests,
    });
  };

  return (
    <section className="relative overflow-hidden pt-8 pb-12 sm:pt-12 sm:pb-16 bg-surface-bg border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Verification Status Pill */}
        <div className="flex justify-center mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200 text-slate-700 text-sm font-semibold shadow-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Campus physical audits active for Fall 2026 semester</span>
          </div>
        </div>

        {/* Hero Headlines */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12">
          <h1 className="text-3xl sm:text-4xl font-semibold text-slate-900 tracking-tight leading-tight mb-4">
            Verified student hostels and backpacker stays — with zero broker drama.
          </h1>
          <p className="text-base font-normal text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Curfews clearly stated upfront. Mess menus you can actually read. Direct warden contacts and physical 40-point inspections before you pay a single rupee.
          </p>
        </div>

        {/* Search Widget Container */}
        <div className="max-w-4xl mx-auto">
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            aria-label="Hostel search widget"
            className="bg-white rounded-2xl shadow-lg border border-slate-200 p-3 sm:p-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              {/* Field 1: Destination / Campus */}
              <div className="relative md:col-span-5 p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200">
                <label
                  htmlFor="hero-destination"
                  className="block text-sm font-semibold text-slate-700 mb-1"
                >
                  City, Campus, or Metro Area
                </label>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    id="hero-destination"
                    type="text"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    onFocus={() => setIsCityDropdownOpen(true)}
                    placeholder="e.g. North Campus, Delhi or Koramangala"
                    className="w-full bg-transparent text-base font-normal text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                {/* City Autocomplete Dropdown */}
                {isCityDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setIsCityDropdownOpen(false)}
                    />
                    <div className="absolute top-full left-0 right-0 mt-2 z-20 bg-white rounded-xl shadow-xl border border-slate-200 p-2 max-h-64 overflow-y-auto">
                      <div className="px-3 py-1.5 text-xs font-semibold uppercase text-slate-400">
                        Popular Academic & Traveler Hubs
                      </div>
                      {POPULAR_DESTINATIONS.map((dest) => (
                        <button
                          key={dest.city}
                          type="button"
                          onClick={() => {
                            setDestination(dest.city);
                            setIsCityDropdownOpen(false);
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between group transition-colors"
                        >
                          <div>
                            <span className="font-semibold text-sm text-slate-900">
                              {dest.city}
                            </span>
                            <span className="text-xs text-slate-400 ml-1.5">({dest.state})</span>
                            <p className="text-xs text-slate-500 truncate max-w-xs">
                              {dest.campuses}
                            </p>
                          </div>
                          <span className="text-xs text-slate-500 font-semibold group-hover:text-slate-900">
                            Select
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Field 2: Dates (Check-in & Check-out) */}
              <div className="md:col-span-3 p-3 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200">
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Move-In / Dates
                </label>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                  <div className="flex items-center gap-1.5 w-full text-sm font-normal text-slate-800">
                    <input
                      type="date"
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      aria-label="Check-in date"
                      className="bg-transparent focus:outline-none w-1/2 cursor-pointer text-slate-700"
                    />
                    <span className="text-slate-400">→</span>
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
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Room Tier
                </label>
                <button
                  type="button"
                  onClick={() => setIsGuestDropdownOpen(!isGuestDropdownOpen)}
                  className="w-full flex items-center justify-between text-left focus:outline-none"
                >
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="text-sm font-semibold text-slate-900 truncate">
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
                    <div className="absolute top-full left-0 right-0 mt-2 z-20 bg-white rounded-xl shadow-xl border border-slate-200 p-2 space-y-1 min-w-[200px]">
                      {[
                        '1 Bed (Dorm or Sharing)',
                        '2-Sharing (Double Room)',
                        'Single Private Room',
                        'Girls-Only Floor/Wing',
                      ].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setGuests(opt);
                            setIsGuestDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center justify-between ${
                            guests === opt
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span>{opt}</span>
                          {guests === opt && <Check className="w-4 h-4" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Field 4: Search Button (Strictly Reserved Accent #FD7444) */}
              <div className="md:col-span-2">
                <button
                  type="submit"
                  className="w-full h-12 bg-accent-coral hover:bg-accent-coral-hover text-white font-semibold rounded-xl flex items-center justify-center gap-2 shadow-md shadow-accent-coral/25 active:scale-98 transition-all focus:outline-none focus:ring-2 focus:ring-accent-coral focus:ring-offset-2"
                >
                  <Search className="w-4 h-4 stroke-[2.5]" />
                  <span className="text-sm">Search Hostels</span>
                </button>
              </div>
            </div>
          </form>

          {/* Quick Clickable Student City Chips */}
          <div className="mt-3 flex items-center flex-wrap gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-600">Quick explore:</span>
            {['Delhi', 'Bengaluru', 'Pune', 'Kota', 'Mumbai', 'Dehradun'].map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => handleQuickCityClick(city)}
                className="px-2.5 py-1 rounded-md bg-white border border-slate-200 hover:border-slate-400 text-slate-700 font-semibold transition-colors"
              >
                {city}
              </button>
            ))}
          </div>

          {/* Trust Value Badges (Neutral, No Coral Overuse) */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-6 sm:gap-8 text-sm text-slate-600 font-normal">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>40-point physical inspection</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Zero broker commission</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-slate-400" />
              <span>Curfews & mess menus published</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
