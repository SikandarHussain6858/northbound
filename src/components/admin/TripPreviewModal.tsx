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
  Upload,
  Sparkles,
  FileText,
  Infinity as InfinityIcon
} from 'lucide-react';
import type { Trip } from '../../types/trip';

interface TripPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  trip: Partial<Trip> | null;
}

export const TripPreviewModal: React.FC<TripPreviewModalProps> = ({
  isOpen,
  onClose,
  trip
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

  const fields = trip.customFields || [];
  const policies = trip.policies || [];
  const activities = trip.activities || [];
  const highlights = trip.highlights || [];
  const itinerary = trip.itinerary || [];
  const included = trip.included || [];
  const excluded = trip.excluded || [];

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/75 backdrop-blur-sm overflow-hidden font-poppins">
      <div className="relative w-full max-w-4xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] md:max-h-[92dvh] bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Top Preview Banner */}
        <div className="px-6 py-4 bg-[#0F162A] text-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center space-x-2.5">
            <span className="px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 text-[11px] font-semibold uppercase tracking-wider">
              Admin Preview Mode
            </span>
            <span className="text-xs text-slate-300 hidden sm:inline">
              This is how travelers will see the trip &amp; registration form before publishing.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Preview Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-100">
          {/* Hero Cover */}
          <div className="relative h-64 sm:h-80 bg-slate-900">
            <img
              src={trip.image || '/photos/hunza-autumn.jpg'}
              alt={trip.title || 'Trip Cover'}
              onError={(e) => {
                (e.target as HTMLImageElement).src = trip.fallbackImage || '/photos/hunza-passu.jpg';
              }}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            <div className="absolute top-4 left-4 flex items-center space-x-2">
              <span className="px-3 py-1 rounded-full bg-white/90 text-[#0F162A] text-xs font-semibold">
                {trip.status || 'Draft'}
              </span>
              {trip.badge && (
                <span className="px-3 py-1 rounded-full bg-amber-500 text-white text-xs font-semibold">
                  {trip.badge}
                </span>
              )}
            </div>
            <div className="absolute bottom-5 left-6 right-6 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="flex items-center space-x-1.5 text-xs text-slate-200 mb-1">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{trip.destination || trip.location || 'Northern Pakistan'}</span>
                </div>
                <h2 className="font-volkhov font-bold text-2xl sm:text-3xl">
                  {trip.title || 'Untitled Expedition'}
                </h2>
              </div>
              <div className="sm:text-right">
                <span className="text-[11px] text-slate-300 block">Per Person</span>
                <span className="font-volkhov font-bold text-2xl">
                  {trip.formattedPrice || `PKR ${(trip.pricePerPerson || 0).toLocaleString()}`}
                </span>
              </div>
            </div>
          </div>

          {/* Key Metadata Strip */}
          <div className="px-6 py-4 bg-slate-50 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-[#0F162A]" />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Departure</span>
                <span className="font-semibold text-slate-900">{trip.departureDate || 'TBD'}</span>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-[#0F162A]" />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Return</span>
                <span className="font-semibold text-slate-900">{trip.returnDate || 'TBD'}</span>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Clock className="w-4 h-4 text-[#0F162A]" />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Duration</span>
                <span className="font-semibold text-slate-900">{trip.duration || 'TBD'}</span>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <InfinityIcon className="w-4 h-4 text-emerald-700" />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Registration</span>
                <span className="font-semibold text-emerald-700">
                  {trip.registrationOpen === false
                    ? 'Closed'
                    : trip.totalSeats && trip.totalSeats > 0
                    ? `${trip.totalSeats} Seat Cap`
                    : 'Open (Unlimited)'}
                </span>
              </div>
            </div>
          </div>

          {/* Description & Activities */}
          <div className="p-6 space-y-5">
            <div>
              <h3 className="font-volkhov font-bold text-lg text-[#0F162A] mb-2">About This Expedition</h3>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                {trip.description || 'No description provided.'}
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
              <h3 className="font-volkhov font-bold text-lg text-[#0F162A]">Itinerary</h3>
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
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold text-[#0F162A] uppercase tracking-wider flex items-center space-x-1.5">
                    <ShieldCheck className="w-4 h-4 text-slate-700" />
                    <span>Trip Policies</span>
                  </h4>
                  {policies.map((pol) => (
                    <div key={pol.id} className="p-3.5 rounded-xl bg-white border border-slate-200 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{pol.title}</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            pol.required
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {pol.required ? 'Compulsory Acknowledgement' : 'Optional'}
                        </span>
                      </div>
                      <p className="text-slate-600 mt-1">{pol.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Registration Form Preview */}
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-volkhov font-bold text-lg text-[#0F162A] flex items-center space-x-2">
                <FileText className="w-4 h-4" />
                <span>Registration Form Preview ({fields.length} custom fields)</span>
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                Receipt Upload: {trip.receiptUploadEnabled !== false ? 'Enabled' : 'Disabled'}
              </span>
            </div>

            {fields.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                Only standard contact fields (Full Name, Phone, Email, Participants) will be shown.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {fields.map((f) => (
                  <div key={f.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                    <div className="font-semibold text-slate-900">
                      {f.label} {f.required && <span className="text-rose-600">*</span>}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Type: <span className="font-mono">{f.type}</span>
                      {f.options && f.options.length > 0 ? ` · Options: ${f.options.join(', ')}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {trip.receiptUploadEnabled !== false && (
              <div className="p-3.5 rounded-xl border border-dashed border-emerald-300 bg-emerald-50/50 text-xs text-emerald-900 flex items-center space-x-2">
                <Upload className="w-4 h-4 text-emerald-700" />
                <span>
                  Payment receipt upload is <strong>enabled</strong> (
                  {trip.receiptUploadRequired ? 'Required' : 'Optional'}). Manual verification required.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex-shrink-0 p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#0F162A] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors"
          >
            Back to Editor
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
