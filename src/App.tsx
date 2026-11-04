import React, { useState } from 'react';
import { Header } from './components/Header';
import { HeroSearch, SearchFilters } from './components/HeroSearch';
import { CategoryFilters } from './components/CategoryFilters';
import { FeaturedHostels } from './components/FeaturedHostels';
import { MOCK_HOSTELS, HostelCategory } from './data/mockHostels';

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
    // Smooth scroll down to listings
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
    <div className="min-h-screen bg-surface-bg flex flex-col font-sans">
      <Header
        onExploreClick={() => {
          document.getElementById('featured-hostels')?.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      <main className="flex-1">
        <HeroSearch
          onSearch={handleSearch}
          selectedCity={searchFilter.destination}
        />

        <CategoryFilters
          activeCategory={activeCategory}
          onSelectCategory={(cat) => setActiveCategory(cat)}
        />

        <FeaturedHostels
          hostels={filteredHostels}
          activeCategoryLabel={activeCategory === 'all' ? 'All Hostels' : activeCategory.replace('_', ' ').toUpperCase()}
          onResetFilters={handleResetFilters}
        />
      </main>
    </div>
  );
};

export default App;
