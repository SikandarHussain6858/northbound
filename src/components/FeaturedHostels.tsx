import React, { useState } from 'react';
import { Hostel } from '../data/mockHostels';
import { HostelCard } from './HostelCard';
import { SearchX, X, ShieldCheck, CheckCircle2, Phone, Sparkles } from 'lucide-react';

interface FeaturedHostelsProps {
  hostels: Hostel[];
  activeCategoryLabel?: string;
  onResetFilters: () => void;
}

export const FeaturedHostels: React.FC<FeaturedHostelsProps> = ({
  hostels,
  activeCategoryLabel = 'All Hostels',
  onResetFilters,
}) => {
  const [selectedHostel, setSelectedHostel] = useState<Hostel | null>(null);
  const [bookingSuccessHostel, setBookingSuccessHostel] = useState<Hostel | null>(null);

  const handleBook = (hostel: Hostel) => {
    setBookingSuccessHostel(hostel);
  };

  const handleViewDetails = (hostel: Hostel) => {
    setSelectedHostel(hostel);
  };

  return (
    <section id="featured-hostels" className="py-10 bg-surface-bg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading Bar */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold text-accent-coral uppercase tracking-wider mb-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Verified Listings</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Featured Stays in {activeCategoryLabel}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Hand-picked accommodations with safety guarantees, meal plans, and student discounts
            </p>
          </div>

          <div className="text-xs font-semibold text-slate-600 bg-white px-3 py-1.5 rounded-lg border border-slate-200 self-start sm:self-auto shadow-sm">
            Showing <span className="text-slate-900 font-bold">{hostels.length}</span> properties
          </div>
        </div>

        {/* Empty State */}
        {hostels.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 text-center max-w-xl mx-auto shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-orange-50 text-accent-coral flex items-center justify-center mx-auto mb-4">
              <SearchX className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">
              No hostels match your search
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              Try adjusting your selected dates, increasing your budget limit, or clearing filters to see available stays.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl font-bold text-sm bg-slate-900 hover:bg-slate-800 text-white shadow-md transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          /* Hostels Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {hostels.map((hostel) => (
              <HostelCard
                key={hostel.id}
                hostel={hostel}
                onBookClick={handleBook}
                onViewDetailsClick={handleViewDetails}
              />
            ))}
          </div>
        )}
      </div>

      {/* Hostel Details Modal */}
      {selectedHostel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl relative animate-scaleUp">
            <button
              onClick={() => setSelectedHostel(null)}
              className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="aspect-[16/9] rounded-2xl overflow-hidden mb-6 bg-slate-100">
              <img
                src={selectedHostel.images[0]}
                alt={selectedHostel.name}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Verified by Hostel Walah
              </span>
              <span className="text-xs text-slate-500 font-semibold">{selectedHostel.city}</span>
            </div>

            <h3 className="text-2xl font-bold text-slate-900 mb-1">{selectedHostel.name}</h3>
            <p className="text-xs text-slate-500 mb-4">{selectedHostel.area} · {selectedHostel.distanceToCampus}</p>

            <p className="text-sm text-slate-700 leading-relaxed mb-6 bg-slate-50 p-4 rounded-xl border border-slate-100">
              {selectedHostel.description}
            </p>

            <div className="mb-6">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Included Amenities
              </h4>
              <div className="flex flex-wrap gap-2">
                {selectedHostel.amenities.map((a) => (
                  <span
                    key={a}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    {a.replace('_', ' ').toUpperCase()}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400">Monthly/Nightly Tariff</span>
                <div className="text-2xl font-extrabold text-slate-900">
                  ₹{selectedHostel.startingPrice.toLocaleString('en-IN')}
                  <span className="text-xs font-medium text-slate-500">/{selectedHostel.priceUnit}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = selectedHostel;
                  setSelectedHostel(null);
                  handleBook(target);
                }}
                className="px-6 py-3 rounded-xl bg-accent-coral hover:bg-accent-coral-hover text-white font-bold text-sm shadow-lg shadow-accent-coral/25 transition-all"
              >
                Instant Book Bed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking Confirmation / Reserve Modal */}
      {bookingSuccessHostel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl text-center relative animate-scaleUp">
            <button
              onClick={() => setBookingSuccessHostel(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <h3 className="text-xl font-bold text-slate-900 mb-1">
              Bed Reserved at {bookingSuccessHostel.name}!
            </h3>
            <p className="text-xs text-slate-500 mb-4">Booking Ref: HW-{Math.floor(100000 + Math.random() * 900000)}</p>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-left text-xs space-y-2 mb-6">
              <div className="flex justify-between">
                <span className="text-slate-500">Property:</span>
                <span className="font-semibold text-slate-800">{bookingSuccessHostel.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Location:</span>
                <span className="font-semibold text-slate-800">{bookingSuccessHostel.city}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tariff:</span>
                <span className="font-bold text-accent-coral">
                  ₹{bookingSuccessHostel.startingPrice.toLocaleString('en-IN')}/{bookingSuccessHostel.priceUnit}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Token Amount:</span>
                <span className="font-semibold text-emerald-600">₹0 (Pay after visit)</span>
              </div>
            </div>

            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200/80 text-emerald-800 text-xs mb-6 flex items-center gap-2">
              <Phone className="w-4 h-4 shrink-0" />
              <span>Hostel Warden has received your request and will call to coordinate move-in details.</span>
            </div>

            <button
              type="button"
              onClick={() => setBookingSuccessHostel(null)}
              className="w-full py-3 bg-slate-900 text-white font-bold rounded-xl text-sm hover:bg-slate-800 transition-colors"
            >
              Done & Return to Hostels
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
