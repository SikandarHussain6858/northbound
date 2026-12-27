import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { UpcomingTrips } from './components/UpcomingTrips';
import { BookingSteps } from './components/BookingSteps';
import { PastTrips } from './components/PastTrips';
import { Testimonials } from './components/Testimonials';
import { Subscribe } from './components/Subscribe';
import { Footer } from './components/Footer';
import { TripItinerary } from './components/TripItinerary';
import { ReservationModal } from './components/ReservationModal';
import { TrackBookingModal } from './components/TrackBookingModal';
import { ScrollToTop } from './components/ScrollToTop';
import { Trip } from './types/trip';
import { usePublicTrips } from './services/api';

// Admin Components (Version 1: Login + Simple Bookings Inbox)
import { AdminLogin } from './components/admin/AdminLogin';
import { AdminLayout } from './components/admin/AdminLayout';
import { AdminBookingsView } from './components/admin/AdminBookingsView';
import { AdminTripsView } from './components/admin/AdminTripsView';
import { AdminPastTripsView } from './components/admin/AdminPastTripsView';
import { AdminAudienceView } from './components/admin/AdminAudienceView';
import { AdminSettingsView } from './components/admin/AdminSettingsView';

export const App: React.FC = () => {
  const [currentHash, setCurrentHash] = useState<string>(() => (typeof window !== 'undefined' ? window.location.hash : ''));
  const [reservationModalOpen, setReservationModalOpen] = useState(false);
  const [trackModalOpen, setTrackModalOpen] = useState(
    typeof window !== 'undefined' && window.location.hash === '#/track'
  );
  const [reservationTripId, setReservationTripId] = useState<string | null>(null);
  const publicTripState = usePublicTrips();
  const publicTrips = publicTripState.trips;
  const itineraryId = window.location.pathname.match(/^\/trips\/([^/]+)\/?$/)?.[1];
  const itineraryTrip = publicTrips.find((trip) => encodeURIComponent(trip.id) === itineraryId);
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
      const el = document.getElementById('upcoming-trips');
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
        ) : currentHash.startsWith('#/admin/past-trips') ? (
          <AdminPastTripsView />
        ) : currentHash.startsWith('#/admin/audience') ? (
          <AdminAudienceView />
        ) : currentHash.startsWith('#/admin/settings') ? (
          <AdminSettingsView />
        ) : (
          <AdminBookingsView />
        )}
      </AdminLayout>
    );
  }

  if (itineraryId) {
    if (!itineraryTrip) {
      return (
        <main className="mx-auto max-w-xl px-6 py-16">
          <h1 className="font-volkhov text-3xl text-slate-900">{publicTripState.loading ? 'Loading itinerary…' : publicTripState.error || 'This expedition is unavailable.'}</h1>
          {publicTripState.error && <button className="mt-4 underline" onClick={() => void publicTripState.refreshTrips()}>Retry</button>}
          <a href="/#upcoming-trips" className="mt-6 block underline">Browse upcoming expeditions</a>
        </main>
      );
    }
    return (
      <>
        <TripItinerary trip={itineraryTrip} onRegister={() => setReservationModalOpen(true)} />
        <ReservationModal trip={itineraryTrip} isOpen={reservationModalOpen} onClose={() => setReservationModalOpen(false)} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-white font-poppins text-slate-600">
      <Navbar onTrackBookingClick={() => setTrackModalOpen(true)} />
      <main>
        <Hero />
        <UpcomingTrips {...publicTripState} />
        <PastTrips />
        <BookingSteps />
        <Testimonials />
        <Subscribe />
      </main>
      <Footer onTrackBookingClick={() => setTrackModalOpen(true)} />
      <ScrollToTop />
      <ReservationModal trip={reservationTrip} isOpen={reservationModalOpen} onClose={() => setReservationModalOpen(false)} />
      <TrackBookingModal isOpen={trackModalOpen} onClose={() => setTrackModalOpen(false)} />
    </div>
  );
};

export default App;
