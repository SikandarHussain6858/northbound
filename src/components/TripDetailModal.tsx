import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  MapPin,
  Calendar,
  Clock,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  Sparkles,
  ArrowRight,
  Infinity as InfinityIcon
} from 'lucide-react';
import type { Trip } from '../types/trip';

interface TripDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  trip: Trip | null;
  onRegister: (trip: Trip) => void;
}

export const TripDetailModal: React.FC<TripDetailModalProps> = ({
  isOpen,
  onClose,
  trip,
  onRegister
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !trip) return null;

  const activities = trip.activities || [];
  const highlights = trip.highlights || [];
  const itinerary = trip.itinerary || [];
  const included = trip.included || [];
  const excluded = trip.excluded || [];
  const policies = trip.policies || [];
  const isClosed = trip.registrationOpen === false;
  const isSoldOut = !trip.unlimitedCapacity && (trip.spotsLeft ?? 0) <= 0;
  const canRegister = !isClosed && !isSoldOut;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/70 backdrop-blur-sm overflow-hidden font-poppins">
      <div className="relative w-full max-w-4xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] md:max-h-[92dvh] bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close trip details"
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/50 hover:bg-black/70 text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-100">
          {/* Hero Cover */}
          <div className="relative h-64 sm:h-80 bg-slate-900">
            {trip.image && (
              <img
                src={trip.image}
                alt={trip.title}
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="flex items-center space-x-1.5 text-xs text-slate-200 mb-1">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{trip.destination || trip.location}</span>
                </div>
                <h2 className="font-volkhov font-bold text-2xl sm:text-3xl">
                  {trip.title}
                </h2>
              </div>
              <div className="sm:text-right">
                <span className="text-[11px] text-slate-300 block">Per Person</span>
                <span className="font-volkhov font-bold text-2xl">
                  {trip.formattedPrice || `PKR ${trip.pricePerPerson.toLocaleString()}`}
                </span>
              </div>
            </div>
          </div>

          {/* Metadata Strip */}
          <div className="px-6 py-4 bg-slate-50 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-[#0F162A]" />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Departure</span>
                <span className="font-semibold text-slate-900">{trip.departureDate}</span>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-[#0F162A]" />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Return</span>
                <span className="font-semibold text-slate-900">{trip.returnDate}</span>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Clock className="w-4 h-4 text-[#0F162A]" />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Duration</span>
                <span className="font-semibold text-slate-900">{trip.duration}</span>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <InfinityIcon className={`w-4 h-4 ${canRegister ? 'text-emerald-700' : 'text-amber-700'}`} />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Registration</span>
                <span className={`font-semibold ${canRegister ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {isClosed
                    ? 'Closed'
                    : isSoldOut
                    ? 'Sold Out'
                    : !trip.unlimitedCapacity && trip.spotsLeft !== null
                    ? `${trip.spotsLeft} seats left`
                    : 'Open (Unlimited)'}
                </span>
              </div>
            </div>
          </div>

          {/* Overview & Activities */}
          <div className="p-6 space-y-5">
            <div>
              <h3 className="font-volkhov font-bold text-lg text-[#0F162A] mb-2">
                About This Expedition
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {trip.description}
              </p>
            </div>

            {activities.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5 flex items-center space-x-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Activities</span>
                </h4>
                <div className="flex flex-wrap gap-2">
                  {activities.map((act, i) => (
                    <span
                      key={i}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-medium"
                    >
                      {act}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {highlights.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Highlights
                </h4>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                  {highlights.map((h, i) => (
                    <li key={i} className="flex items-start space-x-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Itinerary */}
          {itinerary.length > 0 && (
            <div className="p-6 space-y-3">
              <h3 className="font-volkhov font-bold text-lg text-[#0F162A]">Day-by-Day Itinerary</h3>
              <div className="space-y-2.5">
                {itinerary.map((day) => (
                  <div
                    key={day.day}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70"
                  >
                    <div className="text-xs font-bold text-[#0F162A]">
                      Day {day.day}: {day.title}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{day.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Included / Excluded */}
          {(included.length > 0 || excluded.length > 0) && (
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
              <div>
                <h4 className="font-bold text-emerald-800 uppercase tracking-wider mb-2">
                  What&apos;s Included
                </h4>
                <ul className="space-y-1.5 text-slate-700">
                  {included.map((item, i) => (
                    <li key={i}>• {item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-bold text-rose-800 uppercase tracking-wider mb-2">
                  What&apos;s Excluded
                </h4>
                <ul className="space-y-1.5 text-slate-700">
                  {excluded.map((item, i) => (
                    <li key={i}>• {item}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Policies & Payment Instructions */}
          {(policies.length > 0 || trip.paymentInstructions) && (
            <div className="p-6 space-y-4 bg-slate-50/60">
              {trip.paymentInstructions && (
                <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1.5">
                  <h4 className="text-xs font-bold text-[#0F162A] uppercase tracking-wider flex items-center space-x-1.5">
                    <CreditCard className="w-4 h-4 text-slate-700" />
                    <span>Payment Instructions</span>
                  </h4>
                  <p className="text-xs text-slate-600 whitespace-pre-line">{trip.paymentInstructions}</p>
                </div>
              )}

              {policies.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-[#0F162A] uppercase tracking-wider flex items-center space-x-1.5">
                    <ShieldCheck className="w-4 h-4 text-slate-700" />
                    <span>Trip Policies</span>
                  </h4>
                  {policies.map((pol) => (
                    <div key={pol.id} className="p-3.5 rounded-xl bg-white border border-slate-200 text-xs">
                      <div className="font-bold text-slate-900">{pol.title}</div>
                      <p className="text-slate-600 mt-1">{pol.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer CTA */}
        <div className="flex-shrink-0 p-4 sm:p-5 border-t border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs text-slate-500 block">Price per person</span>
            <span className="font-volkhov font-bold text-lg text-[#0F162A]">
              {trip.formattedPrice || `PKR ${trip.pricePerPerson.toLocaleString()}`}
            </span>
          </div>

          <button
            type="button"
            disabled={!canRegister}
            onClick={() => onRegister(trip)}
            className="inline-flex items-center space-x-2 bg-[#0F162A] hover:bg-[#1E293B] text-white text-sm font-semibold px-7 py-3 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>{isClosed ? 'Registration Closed' : isSoldOut ? 'Sold Out' : 'Register'}</span>
            {canRegister && <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
