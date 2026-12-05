import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { Services } from './components/Services';
import { Destinations } from './components/Destinations';
import { UpcomingTrips } from './components/UpcomingTrips';
import { BookingSteps } from './components/BookingSteps';
import { PastTrips } from './components/PastTrips';
import { Testimonials } from './components/Testimonials';
import { BrandLogos } from './components/BrandLogos';
import { Subscribe } from './components/Subscribe';
import { Footer } from './components/Footer';
import { VideoModal, AuthModal } from './components/Modals';
import { ReservationModal } from './components/ReservationModal';
import { TrackBookingModal } from './components/TrackBookingModal';
import { DestinationMarquee } from './components/DestinationMarquee';
import { ScrollReveal } from './components/ScrollReveal';
import { ScrollProgressBar } from './components/ScrollProgressBar';
import { ScrollToTop } from './components/ScrollToTop';
import { Trip } from './types/trip';
import { usePublicTrips } from './services/api';

// Admin Components (Version 1: Login + Simple Bookings Inbox)
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminLayout } from './components/admin/AdminLayout';
import { AdminBookingsView } from './components/admin/AdminBookingsView';
import { AdminTripsView } from './components/admin/AdminTripsView';
import { AdminAudienceView } from './components/admin/AdminAudienceView';
import { AdminFinanceView } from './components/admin/AdminFinanceView';
import { AdminSettingsView } from './components/admin/AdminSettingsView';

export const App: React.FC = () => {
  const [currentHash, setCurrentHash] = useState<string>(() => (typeof window !== 'undefined' ? window.location.hash : ''));
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [selectedDestination, setSelectedDestination] = useState<{
    name: string;
    price: string;
  } | null>(null);

  // Reservation Modal State
  const [reservationModalOpen, setReservationModalOpen] = useState(false);
  const [trackModalOpen, setTrackModalOpen] = useState(
    typeof window !== 'undefined' && window.location.hash === '#/track'
  );
  const [reservationTripId, setReservationTripId] = useState<string | null>(null);
  const { trips: publicTrips } = usePublicTrips();
  const reservationTrip: Trip | null =
    (reservationTripId && publicTrips.find((t) => t.id === reservationTripId)) || null;

  // Hash route listener for seamless admin navigation without external router bloat
  useEffect(() => {
    const handleHashChange = () => {
      setCurrentHash(window.location.hash || '');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleFindOutMore = () => {
    document.getElementById('upcoming-trips')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSelectTrip = (name: string, price: string) => {
    const matched =
      publicTrips.find(
        (t) =>
          t.title.toLowerCase().includes(name.toLowerCase()) ||
          t.destination.toLowerCase().includes(name.toLowerCase()) ||
          name.toLowerCase().includes(t.destination.toLowerCase())
      ) || publicTrips[0];

    if (matched) {
      setReservationTripId(matched.id);
      setReservationModalOpen(true);
      setSelectedDestination(null);
    } else {
      setSelectedDestination({ name, price });
    }
  };

  // Deep-link support: /?trip=hunza-autumn scrolls to destinations and opens ReservationModal
  useEffect(() => {
    if (currentHash.startsWith('#/admin') || publicTrips.length === 0) return;
    const searchTrip = new URLSearchParams(window.location.search).get('trip');
    const hashQuery = currentHash.includes('?') ? currentHash.split('?')[1] : '';
    const hashTrip = hashQuery ? new URLSearchParams(hashQuery).get('trip') : null;
    const targetTripId = searchTrip || hashTrip;
    if (!targetTripId) return;

    const matched = publicTrips.find(
      (t) => t.id.toLowerCase() === targetTripId.toLowerCase()
    );
    if (matched) {
      setReservationTripId(matched.id);
      setReservationModalOpen(true);
      const el = document.getElementById('destinations');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [publicTrips, currentHash]);

  // --- ROUTING BRANCH 1: ADMIN PANEL ---
  if (currentHash.startsWith('#/admin')) {
    if (currentHash === '#/admin/login') {
      return <AdminLogin onLoginSuccess={() => (window.location.hash = '#/admin')} />;
    }

    return (
      <AdminLayout activeRoute={currentHash}>
        {currentHash.startsWith('#/admin/trips') ? (
          <AdminTripsView />
        ) : currentHash.startsWith('#/admin/audience') ? (
          <AdminAudienceView />
        ) : currentHash.startsWith('#/admin/finance') ? (
          <AdminFinanceView />
        ) : currentHash.startsWith('#/admin/settings') ? (
          <AdminSettingsView />
        ) : (
          <AdminBookingsView />
        )}
      </AdminLayout>
    );
  }

  // --- ROUTING BRANCH 2: PUBLIC WEBSITE (Preserved 100% untouched) ---
  return (
    <div className="min-h-screen bg-white text-[#475569] font-poppins selection:bg-[#0F162A]/10 selection:text-[#0F162A] relative overflow-x-hidden">
      {/* 1. Navbar with Northbound by HBR Logo */}
      <Navbar onTrackBookingClick={() => setTrackModalOpen(true)} />

      <ScrollProgressBar />

      {/* 2. Main Content Flow */}
      <main>
        {/* Hero: animated, ever-changing Karakoram scene */}
        <Hero
          onFindOutMore={handleFindOutMore}
          onPlayDemo={() => setVideoModalOpen(true)}
          onBookTrip={handleSelectTrip}
        />

        {/* Scrolling strip of valleys we travel to */}
        <DestinationMarquee />

        <ScrollReveal>
          <Services />
        </ScrollReveal>

        <ScrollReveal>
          <Destinations onSelectDestination={handleSelectTrip} />
        </ScrollReveal>

        <ScrollReveal>
          <UpcomingTrips onBookTrip={handleSelectTrip} />
        </ScrollReveal>

        <ScrollReveal>
          <BookingSteps />
        </ScrollReveal>

        <ScrollReveal>
          <PastTrips />
        </ScrollReveal>

        <ScrollReveal>
          <Testimonials />
        </ScrollReveal>

        <ScrollReveal>
          <BrandLogos />
        </ScrollReveal>

        <ScrollReveal>
          <Subscribe />
        </ScrollReveal>
      </main>

      {/* 3. Footer */}
      <Footer onTrackBookingClick={() => setTrackModalOpen(true)} />

      <ScrollToTop />

      {/* Interactive Modals */}
      <VideoModal
        isOpen={videoModalOpen}
        onClose={() => setVideoModalOpen(false)}
      />

      <AuthModal
        isOpen={authModalOpen}
        mode={authMode}
        onClose={() => setAuthModalOpen(false)}
        onSwitchMode={(mode) => setAuthMode(mode)}
      />

      {/* Public Reservation Modal directly connected to Store & Admin Panel */}
      <ReservationModal
        isOpen={reservationModalOpen}
        onClose={() => setReservationModalOpen(false)}
        trip={reservationTrip}
      />

      <TrackBookingModal
        isOpen={trackModalOpen}
        onClose={() => setTrackModalOpen(false)}
      />

      {/* Destination Quick-Booking Toast Notification */}
      {selectedDestination && !reservationModalOpen && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0F162A] text-white p-5 rounded-2xl shadow-2xl border border-white/10 max-w-sm animate-fadeIn flex items-center justify-between space-x-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-300 font-bold">
              Reserve Your Place
            </p>
            <h4 className="font-volkhov font-bold text-lg text-white">
              {selectedDestination.name}
            </h4>
            <p className="text-xs text-slate-300">
              Trip rate: {selectedDestination.price}
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                const matched =
                  publicTrips.find(
                    (t) =>
                      t.title.toLowerCase().includes(selectedDestination.name.toLowerCase()) ||
                      t.destination.toLowerCase().includes(selectedDestination.name.toLowerCase())
                  ) || publicTrips[0];
                if (matched) {
                  setReservationTripId(matched.id);
                  setReservationModalOpen(true);
                }
                setSelectedDestination(null);
              }}
              className="bg-white hover:bg-slate-100 text-[#0F162A] text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors whitespace-nowrap shadow-sm"
            >
              Book Now
            </button>
            <button
              onClick={() => setSelectedDestination(null)}
              className="text-slate-400 hover:text-white p-1 text-sm"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
