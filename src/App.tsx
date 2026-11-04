import React, { useState } from 'react';
import { Header } from './components/Header';
import { HeroSearch, SearchFilters } from './components/HeroSearch';

export const App: React.FC = () => {
  const [searchParams, setSearchParams] = useState<SearchFilters>({
    destination: '',
    checkIn: '',
    checkOut: '',
    guests: '1 Bed (Dorm)',
  });

  const handleSearch = (filters: SearchFilters) => {
    setSearchParams(filters);
    console.log('Searching hostels with:', filters);
  };

  return (
    <div className="min-h-screen bg-surface-bg flex flex-col">
      <Header />
      <main className="flex-1">
        <HeroSearch onSearch={handleSearch} selectedCity={searchParams.destination} />
      </main>
    </div>
  );
};

export default App;
