import React, { useState, useEffect } from 'react';
import {
  X,
  Search,
  AlertCircle,
  CheckCircle2,
  Clock,
  XCircle,
  Printer,
  MessageCircle,
  MapPin,
  Calendar,
  Users,
  Ticket,
  ArrowLeft,
  Download
} from 'lucide-react';
import { api } from '../services/api';

interface TrackBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type TrackResult = Awaited<ReturnType<typeof api.trackBooking>>;

export const TrackBookingModal: React.FC<TrackBookingModalProps> = ({ isOpen, onClose }) => {
  const [bookingReference, setBookingReference] = useState('');
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<TrackResult | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');

    if (!bookingReference.trim() || !contact.trim()) {
      setError('Please enter both your Booking Reference and Email or Phone Number.');
      return;
    }

    try {
      setLoading(true);
      const data = await api.trackBooking(bookingReference.trim(), contact.trim());
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to find booking.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setResult(null);
    setError('');
    onClose();
  };

  const activeTravelerName = result?.matchedParticipant?.name || result?.booking.customerName || '';
  const activeCustomAnswers =
    result?.matchedParticipant?.customAnswers && result.matchedParticipant.customAnswers.length > 0
      ? result.matchedParticipant.customAnswers
      : result?.booking.customAnswers;
  const pickupAnswer = activeCustomAnswers?.find((a) =>
    a.label.toLowerCase().includes('pickup')
  );
  const pickupPoint = pickupAnswer
    ? String(pickupAnswer.value)
    : 'Shared 48 hours before departure';

  const isPaymentVerified =
    result?.booking.bookingStatus === 'Confirmed' || result?.booking.payment?.status === 'Paid';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fadeIn overflow-y-auto font-poppins">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #boarding-pass-card, #boarding-pass-card * { visibility: visible !important; }
          #boarding-pass-card {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            box-shadow: none !important;
            border: 1px solid #cbd5e1 !important;
          }
        }
      `}</style>

      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-100 my-8 overflow-hidden">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close booking tracker"
          className="absolute top-4 right-4 z-10 p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {!result ? (
          <div className="p-6 sm:p-8 space-y-6">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[#0F162A] text-white flex items-center justify-center mx-auto">
                <Ticket className="w-6 h-6" />
              </div>
              <h2 className="font-volkhov font-bold text-2xl text-[#0F162A]">
                Track My Booking
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                Check your reservation status, view your Digital Boarding Pass, and unlock your trip WhatsApp group once confirmed.
              </p>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLookup} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F162A] mb-1.5 uppercase tracking-wider">
                  Booking Reference *
                </label>
                <input
                  type="text"
                  required
                  value={bookingReference}
                  onChange={(e) => setBookingReference(e.target.value)}
                  placeholder="e.g. NB-2026-8812"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F162A] mb-1.5 uppercase tracking-wider">
                  Email or Phone Number *
                </label>
                <input
                  type="text"
                  required
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="you@domain.com or 03001234567"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center space-x-2 bg-[#0F162A] hover:bg-[#1E293B] text-white font-semibold py-3.5 px-6 rounded-xl text-sm shadow-md transition-all disabled:opacity-60"
              >
                <Search className="w-4 h-4" />
                <span>{loading ? 'Looking up booking...' : 'View Booking & Boarding Pass'}</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="p-6 sm:p-8 space-y-5 max-h-[88vh] overflow-y-auto">
            {/* Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
              <button
                type="button"
                onClick={() => setResult(null)}
                className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Look up another booking</span>
              </button>

              <span
                className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                  result.booking.bookingStatus === 'Confirmed'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : result.booking.bookingStatus === 'Pending'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
              >
                {result.booking.bookingStatus === 'Confirmed' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : result.booking.bookingStatus === 'Pending' ? (
                  <Clock className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                <span>{result.booking.bookingStatus}</span>
              </span>
            </div>

            {/* Rejected Reason Callout */}
            {result.booking.bookingStatus === 'Rejected' && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1 text-xs">
                <p className="font-bold text-rose-900 uppercase tracking-wider">Registration Rejected</p>
                <p className="text-rose-800">
                  {result.booking.rejectionReason || 'Your registration could not be confirmed at this time.'}
                </p>
              </div>
            )}

            {/* Pending Notice */}
            {result.booking.bookingStatus === 'Pending' && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <strong>Status: Pending Verification.</strong> Your personalized Boarding Pass PDF will be unlocked and emailed to you once our team confirms your payment.
              </div>
            )}

            {/* Auto-Unlocked WhatsApp Group Card (Confirmed Only) */}
            {result.booking.bookingStatus === 'Confirmed' && result.trip?.whatsappGroupLink && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-emerald-950">
                    Your seat is confirmed! Join your expedition WhatsApp group
                  </p>
                  <p className="text-[11px] text-emerald-800 mt-0.5">
                    Get departure updates, weather alerts, and meet fellow travelers.
                  </p>
                </div>
                <a
                  href={result.trip.whatsappGroupLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Join Trip WhatsApp Group</span>
                </a>
              </div>
            )}

            {/* Printable Digital Boarding Pass (Hidden when Rejected) */}
            {result.booking.bookingStatus !== 'Rejected' && (
              <div
                id="boarding-pass-card"
                className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm"
              >
              <div className="bg-[#0F162A] text-white px-5 py-4 flex items-center justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-slate-300 font-semibold">
                    Northbound by HBR · Digital Boarding Pass
                  </p>
                  <h3 className="font-volkhov font-bold text-lg sm:text-xl mt-0.5">
                    {result.booking.tripTitle}
                  </h3>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase tracking-wider text-slate-300 block">
                    Booking Ref
                  </span>
                  <span className="font-mono font-bold text-sm sm:text-base text-emerald-300">
                    {result.booking.bookingReference}
                  </span>
                </div>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <div>
                    <span className="text-slate-400 block text-[11px]">Traveler</span>
                    <span className="font-semibold text-slate-900 text-sm">
                      {activeTravelerName}
                    </span>
                    {result.booking.numberOfParticipants > 1 && result.matchedParticipant && (
                      <span className="block text-[10px] font-semibold text-emerald-700 mt-0.5">
                        Traveler {result.matchedParticipant.index + 1} of{' '}
                        {result.matchedParticipant.total} · Group Booking
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px] flex items-center space-x-1">
                      <Users className="w-3 h-3 inline mr-1" />
                      <span>Seats Reserved</span>
                    </span>
                    <span className="font-semibold text-slate-900 text-sm">
                      {result.booking.numberOfParticipants}{' '}
                      {result.booking.numberOfParticipants === 1 ? 'Seat' : 'Seats'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px] flex items-center space-x-1">
                      <Calendar className="w-3 h-3 inline mr-1" />
                      <span>Dates</span>
                    </span>
                    <span className="font-semibold text-slate-900">
                      {result.trip?.dates || 'Confirmed dates'}
                    </span>
                  </div>
                  <div className="col-span-2 sm:col-span-2">
                    <span className="text-slate-400 block text-[11px] flex items-center space-x-1">
                      <MapPin className="w-3 h-3 inline mr-1" />
                      <span>Pickup Point</span>
                    </span>
                    <span className="font-semibold text-slate-900">{pickupPoint}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Payment</span>
                    <span className="font-bold text-slate-900">
                      {isPaymentVerified
                        ? `Verified (${result.booking.formattedAmount})`
                        : `${result.booking.formattedAmount} · Pending Verification`}
                    </span>
                  </div>
                </div>

                {result.trip?.itinerary && result.trip.itinerary.length > 0 && (
                  <div className="pt-3 border-t border-dashed border-slate-200">
                    <p className="font-semibold text-slate-800 mb-2">Itinerary Summary</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                      {result.trip.itinerary.slice(0, 6).map((day) => (
                        <div key={day.day} className="truncate">
                          <span className="font-semibold text-slate-800">Day {day.day}:</span>{' '}
                          {day.title}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {result.trip?.instructions && result.trip.instructions.length > 0 && (
                  <div className="pt-3 border-t border-slate-100">
                    <p className="font-semibold text-slate-800 mb-1">Traveler Guidelines</p>
                    <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-600">
                      {result.trip.instructions.slice(0, 3).map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
            )}

            {/* Footer Action */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-slate-400">
                {result.booking.bookingStatus === 'Confirmed'
                  ? 'Download your official Boarding Pass PDF for check-in at departure.'
                  : 'Check back here for live status updates.'}
              </p>
              {result.booking.bookingStatus === 'Confirmed' && (
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() =>
                      void api.downloadTrackedBoardingPassPdf(
                        result.booking.bookingReference,
                        contact.trim()
                      )
                    }
                    className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shadow-sm"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Boarding Pass PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-[#0F162A] hover:bg-[#1E293B] text-white text-xs font-semibold shadow-sm"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
