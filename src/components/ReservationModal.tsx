import React, { useState, useEffect } from 'react';
import { CheckCircle2, Phone, Mail, User, AlertCircle } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { api, notifyTripsRefresh } from '../services/api';
import { Booking, CustomAnswer } from '../types/booking';
import { Trip } from '../types/trip';

interface ReservationModalProps {
  isOpen: boolean;
  onClose: () => void;
  trip: Trip | null;
}

export const ReservationModal: React.FC<ReservationModalProps> = ({
  isOpen,
  onClose,
  trip
}) => {
  const [customerName, setCustomerName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [guestsCount, setGuestsCount] = useState<number>(1);
  const [specialRequests, setSpecialRequests] = useState('');
  const [customAnswers, setCustomAnswers] = useState<Record<string, string | number | boolean>>({});
  const [validationError, setValidationError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [paymentRefInput, setPaymentRefInput] = useState('');
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [receiptUploaded, setReceiptUploaded] = useState(false);
  const [receiptError, setReceiptError] = useState('');

  useEffect(() => {
    if (trip && trip.spotsLeft > 0 && guestsCount > trip.spotsLeft) {
      setGuestsCount(trip.spotsLeft);
    }
  }, [trip, guestsCount]);

  if (!isOpen || !trip) return null;

  const isSoldOut = trip.spotsLeft <= 0;
  const maxSelectableGuests = Math.min(6, Math.max(1, trip.spotsLeft));
  const pricePerPerson = trip.pricePerPerson || 85000;
  const totalAmount = pricePerPerson * guestsCount;

  const handleCustomAnswerChange = (fieldId: string, value: string | number | boolean) => {
    setCustomAnswers((prev) => ({
      ...prev,
      [fieldId]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isSoldOut) return;
    setValidationError('');

    // Client-side pre-check for required custom questionnaire fields
    if (trip.customFields && trip.customFields.length > 0) {
      for (const field of trip.customFields) {
        if (field.required) {
          const val = customAnswers[field.id];
          if (field.type === 'checkbox') {
            if (!val) {
              setValidationError(`Please check and agree to: "${field.label}"`);
              return;
            }
          } else if (val === undefined || val === null || String(val).trim() === '') {
            setValidationError(`Please answer the required question: "${field.label}"`);
            return;
          }
        }
      }
    }

    const formattedCustomAnswers: CustomAnswer[] = (trip.customFields || []).map((field) => {
      const val = customAnswers[field.id];
      return {
        fieldId: field.id,
        label: field.label,
        value: val !== undefined ? val : field.type === 'checkbox' ? false : 'Not answered'
      };
    });

    setIsSubmitting(true);
    try {
      const res = await api.createBooking({
        tripId: trip.id,
        customerName: customerName.trim(),
        phoneNumber: phoneNumber.trim(),
        email: email.trim(),
        numberOfParticipants: guestsCount,
        specialRequests: specialRequests.trim() || undefined,
        customAnswers: formattedCustomAnswers
      });

      setConfirmedBooking(res.booking);
      notifyTripsRefresh();
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Unable to place reservation. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReceiptFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !confirmedBooking) return;
    if (file.size > 5 * 1024 * 1024) {
      setReceiptError('File size must be 5 MB or less.');
      return;
    }
    setReceiptError('');
    setReceiptUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const updated = await api.uploadPaymentProof(confirmedBooking.bookingReference, {
          paymentReference: paymentRefInput.trim() || undefined,
          fileName: file.name,
          mimeType: file.type,
          fileBase64: result
        });
        setConfirmedBooking(updated);
        setReceiptUploaded(true);
      } catch (err) {
        setReceiptError(err instanceof Error ? err.message : 'Failed to upload receipt.');
      } finally {
        setReceiptUploading(false);
      }
    };
    reader.onerror = () => {
      setReceiptError('Could not read the selected file.');
      setReceiptUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleClose = () => {
    setConfirmedBooking(null);
    setCustomerName('');
    setPhoneNumber('');
    setEmail('');
    setGuestsCount(1);
    setSpecialRequests('');
    setCustomAnswers({});
    setValidationError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm animate-fadeIn font-poppins overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-100 my-6 max-h-[90vh] overflow-y-auto">
        <button
          onClick={handleClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 text-lg transition-colors p-1"
        >
          ✕
        </button>

        {confirmedBooking ? (
          <div className="py-6 text-center space-y-4 animate-fadeIn">
            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <h3 className="font-volkhov font-bold text-2xl text-[#0F162A]">
              Reservation Placed!
            </h3>

            <p className="text-xs sm:text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">
              Thank you, <strong>{confirmedBooking.customerName}</strong>. Your provisional seat reservation for{' '}
              <strong>{confirmedBooking.tripTitle}</strong> has been received!
            </p>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 max-w-xs mx-auto text-left space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Booking Reference:</span>
                <span className="font-mono font-bold text-slate-900">{confirmedBooking.bookingReference}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Seats Reserved:</span>
                <span className="font-semibold text-slate-900">{confirmedBooking.numberOfParticipants}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Due:</span>
                <span className="font-bold text-slate-900">{confirmedBooking.formattedAmount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Status:</span>
                <span className="font-semibold text-amber-700">Pending Review</span>
              </div>
            </div>

            {/* Optional IBFT Receipt Upload */}
            <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200/80 max-w-xs mx-auto text-left space-y-2.5 text-xs">
              <p className="font-semibold text-emerald-950">
                Upload IBFT Receipt (Optional)
              </p>
              {receiptUploaded ? (
                <p className="text-emerald-700 font-medium">
                  Receipt uploaded! Our team will verify and confirm your seat shortly.
                </p>
              ) : (
                <>
                  <input
                    type="text"
                    value={paymentRefInput}
                    onChange={(e) => setPaymentRefInput(e.target.value)}
                    placeholder="Transaction / IBFT ID (optional)"
                    className="w-full px-3 py-2 rounded-lg border border-emerald-200 bg-white text-xs text-slate-900 focus:outline-none"
                  />
                  <label className="block">
                    <span className="sr-only">Choose receipt file</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      disabled={receiptUploading}
                      onChange={handleReceiptFileChange}
                      className="block w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-700 file:text-white hover:file:bg-emerald-800 cursor-pointer"
                    />
                  </label>
                  {receiptUploading && <p className="text-emerald-700">Uploading receipt...</p>}
                  {receiptError && <p className="text-rose-600 font-medium">{receiptError}</p>}
                </>
              )}
            </div>

            <p className="text-xs text-slate-400 pt-2">
              Our expedition coordinator will contact you via WhatsApp / phone for deposit and itinerary verification.
            </p>

            <button
              onClick={handleClose}
              className="bg-[#0F162A] hover:bg-[#1E293B] text-white font-medium py-3 px-8 rounded-xl text-sm transition-all shadow-md mt-4"
            >
              Done
            </button>
          </div>
        ) : (
          <div>
            {/* Modal Title */}
            <div className="text-center mb-6">
              <div className="flex justify-center mb-2">
                <BrandLogo variant="dark" imgClassName="h-8" />
              </div>
              <h3 className="font-volkhov font-bold text-2xl text-[#0F162A]">
                Reserve Your Expedition
              </h3>
              <p className="text-xs text-[#475569] mt-1">
                Lock in your seat for handcrafted northern journeys
              </p>
            </div>

            {/* Selected Trip Card Snapshot */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 mb-5 flex items-center space-x-3.5">
              <img
                src={trip.image}
                alt=""
                onError={(e) => {
                  (e.target as HTMLImageElement).src = trip.fallbackImage || '/assets/9b93e.png';
                }}
                className="w-14 h-14 rounded-xl object-cover flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-sm text-[#0F162A] truncate">
                  {trip.title}
                </h4>
                <div className="flex items-center space-x-2 text-xs text-slate-500 mt-0.5">
                  <span>{trip.dates}</span>
                  <span>·</span>
                  <span className="font-semibold text-emerald-700">{trip.spotsLeft} seats left</span>
                </div>
                <div className="font-volkhov font-bold text-sm text-[#0F162A] mt-0.5">
                  {trip.formattedPrice || `PKR ${pricePerPerson.toLocaleString()}`} / person
                </div>
              </div>
            </div>

            {/* Validation Error Banner */}
            {validationError && (
              <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-semibold text-[#0F162A] mb-1 uppercase tracking-wider">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Maria Johnson"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0F162A] mb-1 uppercase tracking-wider">
                    Phone / WhatsApp *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+92 300 1234567"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F162A] mb-1 uppercase tracking-wider">
                    Email Address *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-semibold text-[#0F162A] mb-1 uppercase tracking-wider">
                    Number of Guests
                  </label>
                  <select
                    disabled={isSoldOut || isSubmitting}
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40 bg-white disabled:bg-slate-100"
                  >
                    {Array.from({ length: maxSelectableGuests }).map((_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1} {i === 0 ? 'Guest' : 'Guests'}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-right">
                  <span className="text-[11px] text-slate-500 block">Total Est. Amount</span>
                  <span className="font-volkhov font-bold text-sm sm:text-base text-[#0F162A]">
                    PKR {totalAmount.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Dynamic Google Form Style Custom Trip Questions */}
              {trip.customFields && trip.customFields.length > 0 && (
                <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200/80 space-y-3.5">
                  <div className="flex items-center space-x-1.5 pb-1 border-b border-slate-200">
                    <h4 className="text-xs font-bold text-[#0F162A] uppercase tracking-wider">
                      Trip Questionnaire & Preferences
                    </h4>
                  </div>

                  <div className="space-y-3">
                    {trip.customFields.map((field) => (
                      <div key={field.id} className="space-y-1">
                        {field.type !== 'checkbox' && (
                          <label className="block text-xs font-semibold text-slate-800">
                            {field.label} {field.required && <span className="text-rose-500">*</span>}
                          </label>
                        )}

                        {field.type === 'text' && (
                          <input
                            type="text"
                            required={field.required}
                            value={(customAnswers[field.id] as string) || ''}
                            onChange={(e) => handleCustomAnswerChange(field.id, e.target.value)}
                            placeholder={field.placeholder || 'Your answer'}
                            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40 bg-white"
                          />
                        )}

                        {field.type === 'textarea' && (
                          <textarea
                            rows={2}
                            required={field.required}
                            value={(customAnswers[field.id] as string) || ''}
                            onChange={(e) => handleCustomAnswerChange(field.id, e.target.value)}
                            placeholder={field.placeholder || 'Your answer'}
                            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40 bg-white"
                          />
                        )}

                        {field.type === 'number' && (
                          <input
                            type="number"
                            required={field.required}
                            value={(customAnswers[field.id] as number) ?? ''}
                            onChange={(e) => handleCustomAnswerChange(field.id, Number(e.target.value))}
                            placeholder={field.placeholder || '0'}
                            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40 bg-white"
                          />
                        )}

                        {field.type === 'select' && (
                          <select
                            required={field.required}
                            value={(customAnswers[field.id] as string) || ''}
                            onChange={(e) => handleCustomAnswerChange(field.id, e.target.value)}
                            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40 bg-white"
                          >
                            <option value="">Select an option...</option>
                            {field.options?.map((opt, i) => (
                              <option key={i} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        )}

                        {field.type === 'checkbox' && (
                          <label className="flex items-start space-x-2.5 cursor-pointer pt-1">
                            <input
                              type="checkbox"
                              required={field.required}
                              checked={Boolean(customAnswers[field.id])}
                              onChange={(e) => handleCustomAnswerChange(field.id, e.target.checked)}
                              className="w-4 h-4 mt-0.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                            />
                            <span className="text-xs text-slate-800 leading-snug">
                              {field.label} {field.required && <span className="text-rose-500 font-bold">*</span>}
                            </span>
                          </label>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#0F162A] mb-1 uppercase tracking-wider">
                  Special Notes / Dietary / Room Needs
                </label>
                <textarea
                  rows={2}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="e.g. Vegetarian meal preference, single room supplement..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isSoldOut}
                className="w-full bg-[#0F162A] hover:bg-[#1E293B] text-white font-medium py-3.5 rounded-xl shadow-lg transition-all mt-4 text-sm active:scale-98 disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
              >
                {isSubmitting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Submitting Reservation...</span>
                  </>
                ) : isSoldOut ? (
                  <span>Expedition Sold Out</span>
                ) : (
                  <span>Confirm Seat Reservation</span>
                )}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
