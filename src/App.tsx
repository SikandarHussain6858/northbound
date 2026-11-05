import React, { useState } from 'react';
import { Header } from './components/Header';
import { HeroSearch, SearchFilters } from './components/HeroSearch';
import { CategoryFilters } from './components/CategoryFilters';
import { FeaturedHostels } from './components/FeaturedHostels';
import { WhyUs } from './components/WhyUs';
import { Testimonials } from './components/Testimonials';
import { Footer } from './components/Footer';
import { MOCK_HOSTELS, HostelCategory } from './data/mockHostels';
import { Building2, ArrowRight, ShieldCheck } from 'lucide-react';

export const App: React.FC = () => {
  const [activeCategory, setActiveCategory] = useState<HostelCategory>('all');
  const [currentUser, setCurrentUser] = useState<{ name: string; role: string } | null>(null);
  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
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
    // Strip parenthetical text like "Delhi (North & South Campus)" -> "Delhi"
    const cleaned = cityName.split('(')[0].trim();
    setSearchFilter((prev) => ({ ...prev, destination: cleaned }));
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
    <div className="min-h-screen bg-surface-bg flex flex-col font-sans text-slate-900 selection:bg-slate-200 selection:text-slate-900">
      {/* 1. Sticky Navigation Header */}
      <Header
        user={currentUser}
        onSignInSuccess={(name, role) => setCurrentUser({ name, role })}
        onSignOut={() => setCurrentUser(null)}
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
        {/* 2. Hero Search Section */}
        <HeroSearch
          onSearch={handleSearch}
          selectedCity={searchFilter.destination}
        />

        {/* 3. Category Filter Chips */}
        <CategoryFilters
          activeCategory={activeCategory}
          onSelectCategory={(cat) => setActiveCategory(cat)}
          filteredCount={filteredHostels.length}
        />

        {/* 4. Featured Hostels Grid & Cards */}
        <FeaturedHostels
          hostels={filteredHostels}
          activeCategoryLabel={
            activeCategory === 'all'
              ? searchFilter.destination
                ? `Properties in "${searchFilter.destination}"`
                : 'All Verified Hostels & Stays'
              : activeCategory.replace('_', ' ').toUpperCase()
          }
          onResetFilters={handleResetFilters}
        />

        {/* 5. Trust & Value Pillars */}
        <WhyUs />

        {/* 6. Testimonials & Social Proof */}
        <Testimonials />

        {/* 7. Host Partner CTA Banner (Clean Slate, No Coral Overuse) */}
        <section className="py-12 sm:py-16 bg-slate-900 text-white relative overflow-hidden">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 flex flex-col lg:flex-row items-center justify-between gap-8">
            <div className="max-w-2xl text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800 text-slate-300 text-xs font-semibold uppercase tracking-wider mb-4 border border-slate-700">
                <Building2 className="w-3.5 h-3.5" />
                <span>Hostel Owners & PG Operators</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-3">
                List your hostel with zero onboarding fees
              </h2>
              <p className="text-base text-slate-400 font-normal leading-relaxed">
                Connect directly with thousands of verified college students and travelers. Automated tenant KYC, on-time rent remittances, and no broker middlemen.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsPartnerModalOpen(true)}
                className="px-6 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-slate-300"
              >
                <span>Request Campus Audit</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* 8. Comprehensive Footer */}
      <Footer onCitySelect={handleCitySelect} />

      {/* Host Partner Callback Modal */}
      {isPartnerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 text-slate-900 relative">
            <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center mb-4">
              <Building2 className="w-6 h-6 text-slate-800" />
            </div>
            <h3 className="text-2xl font-semibold mb-2">Hostel Partnership Desk</h3>
            <p className="text-sm font-normal text-slate-600 mb-4 leading-relaxed">
              Call our regional property onboarding team directly or schedule an on-site 40-point verification audit:
            </p>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-sm font-semibold space-y-2 mb-6">
              <div className="flex justify-between">
                <span className="text-slate-500 font-normal">Phone Helpline:</span>
                <span className="text-slate-900">+91 (011) 4590-HOSTEL</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-normal">Direct WhatsApp:</span>
                <span className="text-slate-900">+91 98104 22019</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-normal">Partner Email:</span>
                <span className="text-slate-900">partners@hostelwalah.com</span>
              </div>
            </div>
            <div className="p-3 bg-emerald-50 rounded-xl text-xs text-emerald-800 border border-emerald-200 flex items-center gap-2 mb-6">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>We audit every property in person. No unverified listings permitted.</span>
            </div>
            <button
              type="button"
              onClick={() => setIsPartnerModalOpen(false)}
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-sm transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
