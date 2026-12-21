import React, { useEffect, useState } from 'react';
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
  ExternalLink,
  Download,
  ChevronLeft,
  ChevronRight,
  Tag
} from 'lucide-react';
import type { Trip } from '../../types/trip';
import {
  calculateTripPricing,
  formatDateLabel,
  formatDiscountValue,
  isEarlyBirdActive
} from '../../types/pricing';
import { ItineraryDayCard } from '../../utils/itineraryUtils';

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
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const allPhotos = React.useMemo(() => {
    if (!trip) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const url of [trip.image, ...(trip.additionalImages || [])]) {
      if (typeof url === 'string' && url.trim() && !seen.has(url.trim())) {
        seen.add(url.trim());
        out.push(url.trim());
      }
    }
    return out;
  }, [trip]);

  useEffect(() => {
    setActivePhotoIndex(0);
  }, [isOpen, trip?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (allPhotos.length > 1 && e.key === 'ArrowLeft') {
        setActivePhotoIndex((prev) => (prev - 1 + allPhotos.length) % allPhotos.length);
      }
      if (allPhotos.length > 1 && e.key === 'ArrowRight') {
        setActivePhotoIndex((prev) => (prev + 1) % allPhotos.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, allPhotos.length]);

  if (!isOpen || !trip) return null;

  const safePhotoIndex = activePhotoIndex < allPhotos.length ? activePhotoIndex : 0;
  const activePhoto = allPhotos[safePhotoIndex] || trip.image;

  const fields = trip.customFields || [];
  const policies = trip.policies || [];
  const activities = trip.activities || [];
  const highlights = trip.highlights || [];
  const itinerary = trip.itinerary || [];
  const included = trip.included || [];
  const excluded = trip.excluded || [];
  const basePrice = trip.pricePerPerson || 0;
  const earlyBirdActive = isEarlyBirdActive(trip.discounts?.earlyBird);
  const earlyBirdPricing = earlyBirdActive
    ? calculateTripPricing(basePrice, 1, { earlyBird: trip.discounts?.earlyBird })
    : null;
  const groupOffer = trip.discounts?.group?.enabled ? trip.discounts.group : null;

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
          <div className="relative w-full h-[360px] sm:h-[480px] bg-slate-950 overflow-hidden flex items-center justify-center">
            {activePhoto && (
              <>
                <img
                  src={activePhoto}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-50 brightness-75 pointer-events-none"
                />
                <img
                  src={activePhoto}
                  alt={`${trip.title || 'Trip Cover'} photo ${safePhotoIndex + 1}`}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="relative z-10 w-full h-full object-contain transition-opacity duration-300"
                />
              </>
            )}

            {allPhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActivePhotoIndex((prev) => (prev - 1 + allPhotos.length) % allPhotos.length)
                  }
                  aria-label="Previous cover photo"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/55 hover:bg-black/80 text-white transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActivePhotoIndex((prev) => (prev + 1) % allPhotos.length)}
                  aria-label="Next cover photo"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/55 hover:bg-black/80 text-white transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <span className="absolute top-4 left-4 z-20 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-[11px] font-semibold">
                  {safePhotoIndex + 1} / {allPhotos.length}
                </span>
              </>
            )}
          </div>

          {allPhotos.length > 1 && (
            <div className="px-6 py-2.5 bg-slate-900/95 flex items-center gap-2 overflow-x-auto">
              {allPhotos.map((photoUrl, idx) => (
                <button
                  key={`${photoUrl}-${idx}`}
                  type="button"
                  onClick={() => setActivePhotoIndex(idx)}
                  className={`relative w-12 aspect-[4/5] rounded-lg overflow-hidden shrink-0 border-2 bg-slate-950 transition-all ${
                    idx === safePhotoIndex
                      ? 'border-white opacity-100 scale-105'
                      : 'border-transparent opacity-60 hover:opacity-90'
                  }`}
                >
                  <img
                    src={photoUrl}
                    alt={`Thumbnail ${idx + 1}`}
                    className="w-full h-full object-contain"
                  />
                </button>
              ))}
            </div>
          )}

          {/* Dedicated Title, Status & Price Bar */}
          <div className="px-6 py-5 bg-white flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[#0F162A] text-[11px] font-semibold">
                  {trip.status || 'Draft'}
                </span>
                {trip.badge && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-[11px] font-semibold">
                    {trip.badge}
                  </span>
                )}
              </div>
              <div className="flex items-center space-x-1.5 text-xs text-slate-500 mb-1">
                <MapPin className="w-3.5 h-3.5 text-[#0F162A]" />
                <span>{trip.destination || trip.location || 'Northern Pakistan'}</span>
              </div>
              <h2 className="font-volkhov font-bold text-2xl sm:text-3xl text-[#0F162A]">
                {trip.title || 'Untitled Expedition'}
              </h2>
            </div>
            <div className="sm:text-right shrink-0">
              <span className="text-[11px] text-slate-400 block">Per Person</span>
              {earlyBirdPricing && earlyBirdPricing.totalDiscount > 0 ? (
                <div className="flex flex-col sm:items-end">
                  <span className="text-xs text-slate-400 line-through">
                    PKR {basePrice.toLocaleString()}
                  </span>
                  <span className="font-volkhov font-bold text-2xl text-emerald-700">
                    PKR {earlyBirdPricing.finalPricePerPerson.toLocaleString()}
                  </span>
                  {trip.discounts?.earlyBird?.validUntil && (
                    <span className="text-[11px] font-semibold text-emerald-700">
                      Early Bird until {formatDateLabel(trip.discounts.earlyBird.validUntil)}
                    </span>
                  )}
                </div>
              ) : (
                <span className="font-volkhov font-bold text-2xl text-[#0F162A]">
                  {trip.formattedPrice || `PKR ${basePrice.toLocaleString()}`}
                </span>
              )}
            </div>
          </div>

          {(earlyBirdActive || groupOffer) && (
            <div className="px-6 py-3 bg-emerald-50/80 border-y border-emerald-100 flex flex-wrap items-center gap-2.5 text-xs text-emerald-900">
              <span className="inline-flex items-center space-x-1 font-bold uppercase tracking-wider text-[11px]">
                <Tag className="w-3.5 h-3.5 text-emerald-700" />
                <span>Available Offers:</span>
              </span>
              {earlyBirdActive && trip.discounts?.earlyBird && (
                <span className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 font-semibold">
                  {trip.discounts.earlyBird.label || 'Early Bird'}:{' '}
                  {formatDiscountValue(trip.discounts.earlyBird.type, trip.discounts.earlyBird.value)}
                  {trip.discounts.earlyBird.validUntil
                    ? ` (until ${formatDateLabel(trip.discounts.earlyBird.validUntil)})`
                    : ''}
                </span>
              )}
              {groupOffer && (
                <span className="px-2.5 py-1 rounded-full bg-white border border-emerald-200 font-semibold">
                  {groupOffer.label || `Group ${groupOffer.minParticipants}+`}:{' '}
                  {formatDiscountValue(groupOffer.type, groupOffer.value)}/person for{' '}
                  {groupOffer.minParticipants}+ travelers
                </span>
              )}
            </div>
          )}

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
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <div>
                <span className="text-slate-400 block text-[10px] uppercase">Registration</span>
                <span className="font-semibold text-emerald-700">
                  {trip.registrationOpen === false
                    ? 'Closed'
                    : trip.totalSeats && trip.totalSeats > 0
                    ? `${trip.totalSeats} Seat Cap`
                    : 'Open'}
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
              <div className="space-y-3">
                {itinerary.map((day) => (
                  <ItineraryDayCard key={day.day} day={day} />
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
                  {policies.map((pol) => {
                    const downloadUrl =
                      pol.pdfUrl && pol.pdfUrl.startsWith('/api/media/')
                        ? `${pol.pdfUrl}?download=1`
                        : pol.pdfUrl;
                    return (
                      <div key={pol.id} className="p-3.5 rounded-xl bg-white border border-slate-200 text-xs space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{pol.title}</span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                              pol.required
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {pol.required ? 'Required · Unlocks Submit' : 'Optional'}
                          </span>
                        </div>
                        {pol.pdfUrl && (
                          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200/80">
                            <span className="inline-flex items-center space-x-1.5 font-semibold text-slate-800 truncate">
                              <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                              <span className="truncate">{pol.pdfName || 'Trip Policies.pdf'}</span>
                            </span>
                            <div className="flex items-center space-x-2 shrink-0">
                              <a
                                href={pol.pdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>View PDF</span>
                              </a>
                              {downloadUrl && (
                                <a
                                  href={downloadUrl}
                                  download={pol.pdfName || 'trip-policies.pdf'}
                                  className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>Download</span>
                                </a>
                              )}
                            </div>
                          </div>
                        )}
                        {pol.content && <p className="text-slate-600 whitespace-pre-line">{pol.content}</p>}
                        {pol.required && (
                          <p className="text-[11px] text-slate-600">
                            Checkbox: <span className="font-medium text-slate-800">{pol.checkboxLabel || 'I have read and agree to all trip policies and details.'}</span>
                          </p>
                        )}
                      </div>
                    );
                  })}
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
