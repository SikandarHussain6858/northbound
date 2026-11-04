import React, { useState } from 'react';
import { Header } from './components/Header';
import { HeroSearch, SearchFilters } from './components/HeroSearch';
import { CategoryFilters } from './components/CategoryFilters';
import { FeaturedHostels } from './components/FeaturedHostels';
import { WhyUs } from './components/WhyUs';
import { Testimonials } from './components/Testimonials';
import { Footer } from './components/Footer';
import { MOCK_HOSTELS, HostelCategory } from './data/mockHostels';
import { Building2, ArrowRight } from 'lucide-react';

export const App: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<HostelCategory>('all');
  const [searchFilter, setSearchFilter] = useState<SearchFilters>({
    destination: '',
    checkIn: '',
    checkOut: '',
    guests: '',
  });

  // Filter hostels based on active category and destination search query
  const filteredHostels = MOCK_HOSTELS.filter((hostel) => {
    // Category match
    const categoryMatch =
      activeCategory === 'all' || hostel.category === activeCategory;

    // Search query match (destination / city / area)
    const query = searchFilter.destination.toLowerCase().trim();
    const destinationMatch =
      !query ||
      hostel.city.toLowerCase().includes(query) ||
      hostel.area.toLowerCase().includes(query) ||
      hostel.name.toLowerCase().includes(query);

    return categoryMatch && destinationMatch;
  });

  const handleSearch = (filters: SearchFilters) => {
    setSearchFilter(filters);
    const listingsElement = document.getElementById('featured-hostels');
    listingsElement?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCitySelect = (cityName: string) => {
    setSearchFilter((prev) => ({ ...prev, destination: cityName }));
    const listingsElement = document.getElementById('featured-hostels');
    listingsElement?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleResetFilters = () => {
    setActiveCategory('all');
    setSearchFilter({
      destination: '',
      checkIn: '',
      checkOut: '',
      guests: '',
    });
  };

  return (
    <div className="min-h-screen bg-surface-bg flex flex-col font-sans text-slate-900 selection:bg-accent-coral/20 selection:text-accent-coral">
      {/* 1. Sticky Navigation Header (REQ-06) */}
      <Header
        onExploreClick={() => {
          document.getElementById('featured-hostels')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onWhyUsClick={() => {
          document.getElementById('why-us')?.scrollIntoView({ behavior: 'smooth' });
        }}
        onReviewsClick={() => {
          document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      <main className="flex-1">
        {/* 2. Hero Search Section (REQ-01) */}
        <HeroSearch
          onSearch={handleSearch}
          selectedCity={searchFilter.destination}
        />

        {/* 3. Category Filter Chips (REQ-03) */}
        <CategoryFilters
          activeCategory={activeCategory}
          onSelectCategory={(cat) => setActiveCategory(cat)}
        />

        {/* 4. Featured Hostels Grid & Cards (REQ-02) */}
        <FeaturedHostels
          hostels={filteredHostels}
          activeCategoryLabel={
            activeCategory === 'all'
              ? searchFilter.destination
                ? `Results for "${searchFilter.destination}"`
                : 'All Hostels'
              : activeCategory.replace('_', ' ').toUpperCase()
          }
          onResetFilters={handleResetFilters}
        />

        {/* 5. Trust & Value Pillars (REQ-04) */}
        <WhyUs />

        {/* 6. Testimonials & Social Proof (REQ-05) */}
        <Testimonials />

        {/* 7. Host Partner CTA Banner */}
        <section className="py-16 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white relative overflow-hidden">
          <div className="absolute right-0 top-0 w-96 h-96 bg-accent-coral/10 rounded-full blur-3xl pointer-events-none" />
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="max-w-2xl text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-accent-coral text-xs font-bold uppercase tracking-wider mb-4">
                <Building2 className="w-3.5 h-3.5" />
                <span>Hostel Owners & PG Managers</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight mb-3">
                List Your Property on Hostel Walah
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Connect directly with thousands of verified university students and backpackers. Enjoy zero onboarding fees, automated tenant verification, and guaranteed timely rent payouts.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3.5 shrink-0">
              <button
                type="button"
                onClick={() => alert('Onboarding team contact: +91 011 4590-HOSTEL or email partner@hostelwalah.com')}
                className="px-6 py-3.5 rounded-xl bg-accent-coral hover:bg-accent-coral-hover text-white font-bold text-sm shadow-xl shadow-accent-coral/25 flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <span>Register Your Hostel</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* 8. Comprehensive Footer (REQ-07) */}
      <Footer onCitySelect={handleCitySelect} />
    </div>
  );
};

export default App;
