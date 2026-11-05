import React, { useState } from 'react';
import { Hostel, RoomOption } from '../data/mockHostels';
import { HostelCard } from './HostelCard';
import {
  SearchX,
  X,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Utensils,
  Phone,
  Calendar,
  User,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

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
  const [bookingHostel, setBookingHostel] = useState<Hostel | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<RoomOption | null>(null);
  const [studentName, setStudentName] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [moveInDate, setMoveInDate] = useState('');
  const [bookingConfirmed, setBookingConfirmed] = useState(false);
  const [bookingRef, setBookingRef] = useState('');

  const handleBook = (hostel: Hostel) => {
    setBookingHostel(hostel);
    setSelectedRoom(hostel.roomOptions?.[0] || null);
    setBookingConfirmed(false);
    setStudentName('');
    setStudentPhone('');
    setMoveInDate('');
  };

  const handleViewDetails = (hostel: Hostel) => {
    setSelectedHostel(hostel);
  };

  const handleConfirmReservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName || !studentPhone) return;
    const ref = `HW-${Math.floor(100000 + Math.random() * 900000)}`;
    setBookingRef(ref);
    setBookingConfirmed(true);
  };

  return (
    <section id="featured-hostels" className="py-8 sm:py-12 bg-surface-bg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading Bar */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              <Sparkles className="w-3.5 h-3.5 text-slate-400" />
              <span>Verified Listings Available Now</span>
            </div>
            <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">
              {activeCategoryLabel}
            </h2>
            <p className="text-base font-normal text-slate-600 mt-1">
              Properties physically verified by our campus audit team with zero broker commission
            </p>
          </div>

          <div className="text-sm font-semibold text-slate-700 bg-white px-3 py-1.5 rounded-xl border border-slate-200 self-start sm:self-auto shadow-xs">
            Showing <span className="text-slate-900 font-bold">{hostels.length}</span> properties
          </div>
        </div>

        {/* Empty State */}
        {hostels.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center max-w-xl mx-auto shadow-xs">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
              <SearchX className="w-7 h-7" />
            </div>
            <h3 className="text-2xl font-semibold text-slate-900 mb-2">
              No hostels match your search
            </h3>
            <p className="text-base font-normal text-slate-600 leading-relaxed mb-6">
              Try adjusting your selected dates, increasing your budget limit, or clearing filters to see available stays.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl font-semibold text-sm bg-slate-900 hover:bg-slate-800 text-white shadow-xs transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          /* Hostels Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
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
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl relative">
            <button
              onClick={() => setSelectedHostel(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition-colors"
              aria-label="Close details"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Photo Preview */}
            <div className="aspect-[16/9] rounded-xl overflow-hidden mb-6 bg-slate-100">
              <img
                src={selectedHostel.images[0]}
                alt={selectedHostel.name}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Header info */}
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Physically Audited ({selectedHostel.auditDate})
              </span>
              <span className="text-xs text-slate-500 font-semibold">{selectedHostel.city}</span>
            </div>

            <h3 className="text-2xl font-semibold text-slate-900 mb-1">{selectedHostel.name}</h3>
            <p className="text-sm font-normal text-slate-500 mb-4">{selectedHostel.area} · {selectedHostel.distanceToCampus}</p>

            {/* Description */}
            <p className="text-base font-normal text-slate-700 leading-relaxed mb-6 bg-slate-50 p-4 rounded-xl border border-slate-100">
              {selectedHostel.description}
            </p>

            {/* Critical Lived-in Hostel Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6 text-sm">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <Clock className="w-4 h-4 text-slate-500" />
                  <span>Curfew & Gate Access</span>
                </div>
                <p className="text-slate-600 text-xs">{selectedHostel.curfew}</p>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <Utensils className="w-4 h-4 text-slate-500" />
                  <span>Mess & Meal Routine</span>
                </div>
                <p className="text-slate-600 text-xs">{selectedHostel.messInfo}</p>
              </div>
            </div>

            {/* Room Sharing Tiers */}
            <div className="mb-6">
              <h4 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Room Sharing Options & Tariffs
              </h4>
              <div className="space-y-2">
                {selectedHostel.roomOptions.map((opt) => (
                  <div
                    key={opt.type}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white"
                  >
                    <div>
                      <span className="font-semibold text-sm text-slate-900">{opt.type}</span>
                      <span className="text-xs text-slate-500 block">
                        {opt.availableBeds} {opt.availableBeds === 1 ? 'bed' : 'beds'} remaining
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-base font-semibold text-slate-900">
                        ₹{opt.price.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-slate-500 font-normal">/{selectedHostel.priceUnit}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400 font-normal">Starting from</span>
                <div className="text-2xl font-semibold text-slate-900">
                  ₹{selectedHostel.startingPrice.toLocaleString('en-IN')}
                  <span className="text-xs font-normal text-slate-500">/{selectedHostel.priceUnit}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = selectedHostel;
                  setSelectedHostel(null);
                  handleBook(target);
                }}
                className="px-6 py-2.5 rounded-xl bg-accent-coral hover:bg-accent-coral-hover text-white font-semibold text-sm shadow-xs transition-colors"
              >
                Book Bed
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reservation & Booking Modal */}
      {bookingHostel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 relative">
            <button
              onClick={() => setBookingHostel(null)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              aria-label="Close reservation"
            >
              <X className="w-5 h-5" />
            </button>

            {!bookingConfirmed ? (
              <form onSubmit={handleConfirmReservation} className="space-y-4">
                <div>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Reserve a Bed · ₹0 Token Fee
                  </span>
                  <h3 className="text-2xl font-semibold text-slate-900">{bookingHostel.name}</h3>
                  <p className="text-sm font-normal text-slate-500">{bookingHostel.area}, {bookingHostel.city}</p>
                </div>

                {/* Choose Room Option */}
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Select Room Category
                  </label>
                  <div className="space-y-2">
                    {bookingHostel.roomOptions.map((opt) => (
                      <label
                        key={opt.type}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                          selectedRoom?.type === opt.type
                            ? 'border-slate-900 bg-slate-50'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="roomOption"
                            checked={selectedRoom?.type === opt.type}
                            onChange={() => setSelectedRoom(opt)}
                            className="text-slate-900"
                          />
                          <span className="text-sm font-semibold text-slate-800">{opt.type}</span>
                        </div>
                        <span className="text-sm font-bold text-slate-900">
                          ₹{opt.price.toLocaleString('en-IN')}/{bookingHostel.priceUnit}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Student Info */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Student / Resident Name
                    </label>
                    <div className="flex items-center rounded-xl border border-slate-300 px-3 py-2">
                      <User className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
                      <input
                        type="text"
                        required
                        placeholder="e.g. Priya Sharma"
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        className="w-full text-sm text-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Mobile Number (+91)
                    </label>
                    <div className="flex items-center rounded-xl border border-slate-300 px-3 py-2">
                      <Phone className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
                      <input
                        type="tel"
                        required
                        placeholder="98765 43210"
                        value={studentPhone}
                        onChange={(e) => setStudentPhone(e.target.value)}
                        className="w-full text-sm text-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Expected Move-in Date
                  </label>
                  <div className="flex items-center rounded-xl border border-slate-300 px-3 py-2">
                    <Calendar className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
                    <input
                      type="date"
                      required
                      value={moveInDate}
                      onChange={(e) => setMoveInDate(e.target.value)}
                      className="w-full text-sm text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-600 border border-slate-200">
                  <strong>Zero Risk Guarantee:</strong> Pay your security deposit only after inspecting the room in person. No broker commission.
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-accent-coral hover:bg-accent-coral-hover text-white font-semibold rounded-xl text-sm shadow-xs transition-colors flex items-center justify-center gap-2"
                >
                  <span>Confirm Bed Reservation</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <div className="text-center py-2 space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-semibold text-slate-900">Bed Reserved Successfully!</h3>
                <p className="text-xs text-slate-500 font-mono">Reference Code: {bookingRef}</p>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-left text-sm space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Hostel:</span>
                    <span className="font-semibold text-slate-900">{bookingHostel.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Room Tier:</span>
                    <span className="font-semibold text-slate-900">{selectedRoom?.type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Resident:</span>
                    <span className="font-semibold text-slate-900">{studentName} (+91 {studentPhone})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Tariff:</span>
                    <span className="font-bold text-slate-900">
                      ₹{selectedRoom?.price.toLocaleString('en-IN')}/{bookingHostel.priceUnit}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Amount Due Now:</span>
                    <span className="font-bold text-emerald-600">₹0 (Pay after room visit)</span>
                  </div>
                </div>

                <div className="p-3 bg-emerald-50 rounded-xl text-xs text-emerald-800 text-left flex items-start gap-2">
                  <Phone className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    The on-site manager (<strong>{bookingHostel.wardenContact}</strong>) has received your reservation and will contact you to coordinate gate pass and key handover.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setBookingHostel(null)}
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-sm transition-colors"
                >
                  Return to Hostel Listings
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
