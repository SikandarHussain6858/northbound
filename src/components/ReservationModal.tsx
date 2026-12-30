import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Phone,
  Mail,
  User,
  AlertCircle,
  Upload,
  ShieldCheck,
  CreditCard,
  FileText,
  X,
  Lock,
  Download,
  ExternalLink,
  Users,
  Tag,
  Check
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { api, notifyTripsRefresh, type CreateBookingParticipantPayload, type FileUploadPayload } from '../services/api';
import { fileToOptimizedDataUrl } from '../utils/imageUtils';
import { Booking, CustomAnswer } from '../types/booking';
import { Trip, TripCustomField } from '../types/trip';
import { calculateTripPricing, formatDiscountValue, isEarlyBirdActive } from '../types/pricing';

interface GuestTravelerDraft {
  name: string;
  phoneNumber: string;
  email: string;
  customAnswers: Record<string, string | number | boolean | string[]>;
  fileUploads: Record<string, FileUploadPayload>;
}

const createEmptyGuestDraft = (): GuestTravelerDraft => ({
  name: '',
  phoneNumber: '',
  email: '',
  customAnswers: {},
  fileUploads: {}
});

interface ReservationModalProps {
  isOpen: boolean;
  onClose: () => void;
  trip: Trip | null;
}

const MAX_BINARY_BYTES = 2.5 * 1024 * 1024;
const MAX_TOTAL_BASE64_CHARS = 3.6 * 1024 * 1024;

function isReceiptImageFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  if (mime === 'image/jpeg' || mime === 'image/jpg' || mime === 'image/png' || mime === 'image/webp') {
    return true;
  }
  return !mime && /\.(jpe?g|png|webp)$/i.test(file.name);
}

async function readFileAsUploadPayload(file: File): Promise<FileUploadPayload> {
  const mime = (file.type || '').toLowerCase();
  if (mime === 'image/jpeg' || mime === 'image/jpg' || mime === 'image/png' || mime === 'image/webp') {
    const compressedDataUrl = await fileToOptimizedDataUrl(file, 1600, 0.82);
    const base64Part = compressedDataUrl.includes(',') ? compressedDataUrl.split(',')[1] : compressedDataUrl;
    const approxBytes = Math.ceil((base64Part.length * 3) / 4);
    if (approxBytes > MAX_BINARY_BYTES) {
      throw new Error('Compressed image is still too large. Please choose an image under 2.5 MB.');
    }
    return {
      fileName: file.name.replace(/\.[^.]+$/, '') + '.jpg',
      mimeType: 'image/jpeg',
      fileBase64: compressedDataUrl
    };
  }

  return new Promise((resolve, reject) => {
    if (file.size > MAX_BINARY_BYTES) {
      reject(new Error('PDF file size must be 2.5 MB or less.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve({
        fileName: file.name,
        mimeType: file.type,
        fileBase64: result
      });
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export const ReservationModal: React.FC<ReservationModalProps> = ({
  isOpen,
  onClose,
  trip
}) => {
  const [liveTrip, setLiveTrip] = useState<Trip | null>(trip);
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');

  const [customerName, setCustomerName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [numberOfParticipants, setNumberOfParticipants] = useState(1);
  const [guestTravelers, setGuestTravelers] = useState<GuestTravelerDraft[]>([]);
  const [specialRequests, setSpecialRequests] = useState('');
  const [customAnswers, setCustomAnswers] = useState<Record<string, string | number | boolean | string[]>>({});
  const [fileUploads, setFileUploads] = useState<Record<string, FileUploadPayload>>({});
  const [policyAcks, setPolicyAcks] = useState<Record<string, boolean>>({});
  const [initialReceiptFile, setInitialReceiptFile] = useState<FileUploadPayload | null>(null);
  const [paymentRefInput, setPaymentRefInput] = useState('');

  const [validationError, setValidationError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [receiptUploaded, setReceiptUploaded] = useState(false);
  const [receiptError, setReceiptError] = useState('');

  useEffect(() => {
    if (!isOpen || !trip) return;
    setLiveTrip(trip);
    setNumberOfParticipants(1);
    setGuestTravelers([]);
    setPolicyAcks({});
    setIdempotencyKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`
    );
    let active = true;
    void api
      .getPublicTrip(trip.id)
      .then((fresh) => {
        if (active) setLiveTrip(fresh);
      })
      .catch(() => {
        // Keep passed trip snapshot
      });
    return () => {
      active = false;
    };
  }, [isOpen, trip]);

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

  const activeTrip = liveTrip || trip;
  const maxParticipants =
    activeTrip && !activeTrip.unlimitedCapacity && activeTrip.spotsLeft !== null
      ? Math.max(1, Math.min(12, activeTrip.spotsLeft))
      : 12;
  const safeParticipants = Math.max(1, Math.min(maxParticipants, numberOfParticipants));

  useEffect(() => {
    const neededGuests = Math.max(0, safeParticipants - 1);
    setGuestTravelers((prev) => {
      if (prev.length === neededGuests) return prev;
      if (prev.length < neededGuests) {
        return [
          ...prev,
          ...Array.from({ length: neededGuests - prev.length }, () => createEmptyGuestDraft())
        ];
      }
      return prev.slice(0, neededGuests);
    });
  }, [safeParticipants]);

  if (!isOpen || !trip || !activeTrip) return null;

  const pricePerPerson = activeTrip.pricePerPerson || 0;
  const earlyBirdActive = isEarlyBirdActive(activeTrip.discounts?.earlyBird);
  const earlyBirdPerPerson = earlyBirdActive
    ? calculateTripPricing(pricePerPerson, 1, { earlyBird: activeTrip.discounts?.earlyBird })
        .finalPricePerPerson
    : pricePerPerson;
  const pricingBreakdown = calculateTripPricing(
    pricePerPerson,
    safeParticipants,
    activeTrip.discounts
  );
  const groupOffer = activeTrip.discounts?.group?.enabled ? activeTrip.discounts.group : null;
  const receiptEnabled = activeTrip.receiptUploadEnabled !== false;
  const receiptRequired = receiptEnabled && Boolean(activeTrip.receiptUploadRequired);
  const isClosed = activeTrip.registrationOpen === false;
  const isSoldOut = !activeTrip.unlimitedCapacity && (activeTrip.spotsLeft ?? 0) <= 0;
  const activePolicies = activeTrip.policies || [];
  const requiredPolicies = activePolicies.filter((pol) => pol.required);
  const allRequiredPoliciesAccepted = requiredPolicies.every((pol) => Boolean(policyAcks[pol.id]));
  const isSubmitLockedByPolicies = requiredPolicies.length > 0 && !allRequiredPoliciesAccepted;

  const handleCustomAnswerChange = (
    fieldId: string,
    value: string | number | boolean | string[]
  ) => {
    setCustomAnswers((prev) => ({
      ...prev,
      [fieldId]: value
    }));
  };

  const handleMultiCheckboxToggle = (fieldId: string, option: string) => {
    const current = Array.isArray(customAnswers[fieldId]) ? (customAnswers[fieldId] as string[]) : [];
    const next = current.includes(option)
      ? current.filter((o) => o !== option)
      : [...current, option];
    handleCustomAnswerChange(fieldId, next);
  };

  const handleFieldFileSelect = async (fieldId: string, file?: File) => {
    if (!file) return;
    setValidationError('');
    try {
      const payload = await readFileAsUploadPayload(file);
      setFileUploads((prev) => ({ ...prev, [fieldId]: payload }));
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Invalid file.');
    }
  };

  const updateGuestField = (
    guestIdx: number,
    key: 'name' | 'phoneNumber' | 'email',
    value: string
  ) => {
    setGuestTravelers((prev) =>
      prev.map((g, i) => (i === guestIdx ? { ...g, [key]: value } : g))
    );
  };

  const updateGuestCustomAnswer = (
    guestIdx: number,
    fieldId: string,
    value: string | number | boolean | string[]
  ) => {
    setGuestTravelers((prev) =>
      prev.map((g, i) =>
        i === guestIdx
          ? { ...g, customAnswers: { ...g.customAnswers, [fieldId]: value } }
          : g
      )
    );
  };

  const toggleGuestMultiCheckbox = (guestIdx: number, fieldId: string, option: string) => {
    setGuestTravelers((prev) =>
      prev.map((g, i) => {
        if (i !== guestIdx) return g;
        const current = Array.isArray(g.customAnswers[fieldId])
          ? (g.customAnswers[fieldId] as string[])
          : [];
        const next = current.includes(option)
          ? current.filter((o) => o !== option)
          : [...current, option];
        return { ...g, customAnswers: { ...g.customAnswers, [fieldId]: next } };
      })
    );
  };

  const handleGuestFieldFileSelect = async (
    guestIdx: number,
    fieldId: string,
    file?: File
  ) => {
    if (!file) return;
    setValidationError('');
    try {
      const payload = await readFileAsUploadPayload(file);
      setGuestTravelers((prev) =>
        prev.map((g, i) =>
          i === guestIdx
            ? { ...g, fileUploads: { ...g.fileUploads, [fieldId]: payload } }
            : g
        )
      );
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Invalid file.');
    }
  };

  const removeGuestFile = (guestIdx: number, fieldId: string) => {
    setGuestTravelers((prev) =>
      prev.map((g, i) => {
        if (i !== guestIdx) return g;
        const nextFiles = { ...g.fileUploads };
        delete nextFiles[fieldId];
        return { ...g, fileUploads: nextFiles };
      })
    );
  };

  const handleInitialReceiptSelect = async (file?: File) => {
    if (!file) return;
    setValidationError('');
    if (!isReceiptImageFile(file)) {
      setValidationError('Payment receipt must be an image file (JPG, PNG, or WEBP).');
      return;
    }
    try {
      const payload = await readFileAsUploadPayload(file);
      setInitialReceiptFile(payload);
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Invalid receipt file.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setValidationError('');

    const fields = activeTrip.customFields || [];

    const validateFieldsForTraveler = (
      answersMap: Record<string, string | number | boolean | string[]>,
      uploadsMap: Record<string, FileUploadPayload>,
      travelerPrefix: string
    ): string | null => {
      for (const field of fields) {
        if (field.type === 'file_upload') {
          if (field.required && !uploadsMap[field.id]) {
            return `${travelerPrefix}Please upload the required file: "${field.label}"`;
          }
          continue;
        }
        if (field.type === 'checkboxes') {
          const arr = Array.isArray(answersMap[field.id])
            ? (answersMap[field.id] as string[])
            : [];
          if (field.required && arr.length === 0) {
            return `${travelerPrefix}Please select at least one option for: "${field.label}"`;
          }
          continue;
        }
        if (field.type === 'checkbox') {
          if (field.required && !answersMap[field.id]) {
            return `${travelerPrefix}Please check and agree to: "${field.label}"`;
          }
          continue;
        }
        const val = answersMap[field.id];
        if (field.required && (val === undefined || val === null || String(val).trim() === '')) {
          return `${travelerPrefix}Please answer the required question: "${field.label}"`;
        }
      }
      return null;
    };

    const leadFieldErr = validateFieldsForTraveler(
      customAnswers,
      fileUploads,
      safeParticipants > 1 ? 'Traveler 1: ' : ''
    );
    if (leadFieldErr) {
      setValidationError(leadFieldErr);
      return;
    }

    if (safeParticipants > 1) {
      for (let i = 0; i < safeParticipants - 1; i++) {
        const guest = guestTravelers[i] || createEmptyGuestDraft();
        const label = `Traveler ${i + 2}`;
        if (guest.name.trim().length < 2) {
          setValidationError(`${label}: Full name must be at least 2 characters.`);
          return;
        }
        if (guest.phoneNumber.trim().length < 7) {
          setValidationError(`${label}: Please enter a valid phone or WhatsApp number.`);
          return;
        }
        const trimmedGuestEmail = guest.email.trim();
        if (!trimmedGuestEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedGuestEmail)) {
          setValidationError(`${label}: Please enter a valid email address.`);
          return;
        }
        const guestFieldErr = validateFieldsForTraveler(
          guest.customAnswers,
          guest.fileUploads,
          `${label}: `
        );
        if (guestFieldErr) {
          setValidationError(guestFieldErr);
          return;
        }
      }
    }

    const policies = activeTrip.policies || [];
    for (const pol of policies) {
      if (pol.required && !policyAcks[pol.id]) {
        setValidationError(`Please acknowledge the required trip policy: "${pol.title}"`);
        return;
      }
    }

    if (receiptRequired && !initialReceiptFile) {
      setValidationError('Please upload your payment receipt before submitting.');
      return;
    }

    const guestUploadsTotalLen = guestTravelers
      .slice(0, Math.max(0, safeParticipants - 1))
      .reduce(
        (sum, g) =>
          sum + Object.values(g.fileUploads).reduce((s, f) => s + (f.fileBase64?.length || 0), 0),
        0
      );

    const totalBase64Len =
      (initialReceiptFile?.fileBase64.length || 0) +
      Object.values(fileUploads).reduce((sum, f) => sum + (f.fileBase64?.length || 0), 0) +
      guestUploadsTotalLen;
    if (totalBase64Len > MAX_TOTAL_BASE64_CHARS) {
      setValidationError('Combined uploaded files exceed 3.5 MB. Please attach smaller files and try again.');
      return;
    }

    const buildAnswersPayload = (
      answersMap: Record<string, string | number | boolean | string[]>,
      uploadsMap: Record<string, FileUploadPayload>
    ): Array<CustomAnswer & { file?: FileUploadPayload }> =>
      fields.map((field) => {
        if (field.type === 'file_upload') {
          const filePayload = uploadsMap[field.id];
          return {
            fieldId: field.id,
            label: field.label,
            fieldType: field.type,
            value: filePayload ? filePayload.fileName : 'No file uploaded',
            file: filePayload
          };
        }
        const val = answersMap[field.id];
        return {
          fieldId: field.id,
          label: field.label,
          fieldType: field.type,
          value:
            val !== undefined
              ? val
              : field.type === 'checkbox'
              ? false
              : field.type === 'checkboxes'
              ? []
              : 'Not answered'
        };
      });

    const formattedCustomAnswers = buildAnswersPayload(customAnswers, fileUploads);
    const participantsPayload: CreateBookingParticipantPayload[] | undefined =
      safeParticipants > 1
        ? [
            {
              name: customerName.trim(),
              phoneNumber: phoneNumber.trim(),
              email: email.trim(),
              customAnswers: formattedCustomAnswers
            },
            ...guestTravelers.slice(0, safeParticipants - 1).map((g) => ({
              name: g.name.trim(),
              phoneNumber: g.phoneNumber.trim(),
              ...(g.email.trim() ? { email: g.email.trim() } : {}),
              customAnswers: buildAnswersPayload(g.customAnswers, g.fileUploads)
            }))
          ]
        : undefined;

    const policyAcknowledgements = policies.map((pol) => ({
      policyId: pol.id,
      accepted: Boolean(policyAcks[pol.id])
    }));

    setIsSubmitting(true);
    try {
      const res = await api.createBooking({
        tripId: activeTrip.id,
        customerName: customerName.trim(),
        phoneNumber: phoneNumber.trim(),
        email: email.trim(),
        numberOfParticipants: safeParticipants,
        participants: participantsPayload,
        specialRequests: specialRequests.trim() || undefined,
        idempotencyKey,
        customAnswers: formattedCustomAnswers,
        policyAcknowledgements,
        paymentReceipt: receiptEnabled && initialReceiptFile ? initialReceiptFile : undefined,
        paymentReference: paymentRefInput.trim() || undefined
      });

      setConfirmedBooking(res.booking);
      if (res.booking.paymentReceiptUrl) {
        setReceiptUploaded(true);
      }
      notifyTripsRefresh();
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Unable to submit registration. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !confirmedBooking) return;
    setReceiptError('');
    if (!isReceiptImageFile(file)) {
      setReceiptError('Payment receipt must be an image file (JPG, PNG, or WEBP).');
      e.target.value = '';
      return;
    }
    setReceiptUploading(true);
    try {
      const payload = await readFileAsUploadPayload(file);
      const updated = await api.uploadPaymentProof(confirmedBooking.bookingReference, {
        paymentReference: paymentRefInput.trim() || undefined,
        ...payload
      });
      setConfirmedBooking(updated);
      setReceiptUploaded(true);
    } catch (err) {
      setReceiptError(err instanceof Error ? err.message : 'Failed to upload receipt.');
    } finally {
      setReceiptUploading(false);
    }
  };

  const handleClose = () => {
    setConfirmedBooking(null);
    setCustomerName('');
    setPhoneNumber('');
    setEmail('');
    setNumberOfParticipants(1);
    setGuestTravelers([]);
    setSpecialRequests('');
    setCustomAnswers({});
    setFileUploads({});
    setPolicyAcks({});
    setInitialReceiptFile(null);
    setPaymentRefInput('');
    setReceiptUploaded(false);
    setReceiptError('');
    setValidationError('');
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/60 backdrop-blur-sm overflow-hidden font-poppins">
      <div className="relative w-full max-w-2xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] md:max-h-[92dvh] bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-100 overflow-y-auto overscroll-contain">
        <button
          onClick={handleClose}
          aria-label="Close registration form"
          className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 text-base transition-colors"
        >
          ✕
        </button>

        {confirmedBooking ? (
          <div className="py-6 text-center space-y-4 animate-fadeIn">
            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <h3 className="font-volkhov font-bold text-2xl text-[#0F162A]">
              Registration Submitted!
            </h3>

            <p className="text-xs sm:text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">
              Thank you, <strong>{confirmedBooking.customerName}</strong>. Your registration for{' '}
              <strong>{confirmedBooking.tripTitle}</strong> has been received and an acknowledgement email has been sent.
            </p>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 max-w-xs mx-auto text-left space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Booking ID:</span>
                <span className="font-mono font-bold text-slate-900">{confirmedBooking.bookingReference}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Travelers:</span>
                <span className="font-semibold text-slate-900">
                  {confirmedBooking.numberOfParticipants}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Amount:</span>
                <span className="font-bold text-slate-900">{confirmedBooking.formattedAmount}</span>
              </div>
              {confirmedBooking.pricingBreakdown && confirmedBooking.pricingBreakdown.totalDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>You Saved:</span>
                  <span>-PKR {confirmedBooking.pricingBreakdown.totalDiscount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400">Status:</span>
                <span className="font-semibold text-amber-700">Pending</span>
              </div>
            </div>

            {receiptEnabled && (
              <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200/80 max-w-xs mx-auto text-left space-y-2.5 text-xs">
                <p className="font-semibold text-emerald-950">
                  {receiptUploaded ? 'Payment Receipt Uploaded' : 'Upload Payment Receipt (Optional)'}
                </p>
                {receiptUploaded ? (
                  <p className="text-emerald-700 font-medium">
                    Receipt received! Your booking remains Pending until our team manually verifies your payment and sends your Boarding Pass PDF.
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
                        accept="image/jpeg,image/png,image/webp"
                        disabled={receiptUploading}
                        onChange={handleReceiptFileChange}
                        className="block w-full text-[11px] text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-700 file:text-white hover:file:bg-emerald-800 cursor-pointer"
                      />
                    </label>
                    <p className="text-[11px] text-emerald-800/80">
                      Supported formats: JPG, PNG, WEBP (images only)
                    </p>
                    {receiptUploading && <p className="text-emerald-700">Uploading receipt...</p>}
                    {receiptError && <p className="text-rose-600 font-medium">{receiptError}</p>}
                  </>
                )}
              </div>
            )}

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
            <div className="text-center mb-5">
              <div className="flex justify-center mb-2">
                <BrandLogo variant="dark" imgClassName="h-8" />
              </div>
              <h3 className="font-volkhov font-bold text-2xl text-[#0F162A]">
                Trip Registration
              </h3>
              <p className="text-xs text-[#475569] mt-1">
                Complete the form below to register for this expedition
              </p>
            </div>

            {/* Selected Trip Snapshot — Flat Editorial Strip */}
            <div className="py-4 border-y border-slate-100 mb-6 flex items-center gap-4">
              <div className="w-14 h-14 rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center flex-shrink-0">
                {activeTrip.image && (
                  <img
                    src={activeTrip.image}
                    alt=""
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-volkhov font-bold text-base text-[#0F162A] truncate">
                  {activeTrip.title}
                </h4>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                  <span>{activeTrip.dates}</span>
                  <span>·</span>
                  <span
                    className={`font-semibold ${
                      isClosed ? 'text-amber-700' : isSoldOut ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {isClosed
                      ? 'Registration Closed'
                      : isSoldOut
                      ? 'Sold Out'
                      : !activeTrip.unlimitedCapacity && activeTrip.spotsLeft !== null
                      ? `${activeTrip.spotsLeft} seats left`
                      : 'Open Registration'}
                  </span>
                </div>
              </div>
              <div className="text-right shrink-0">
                {earlyBirdActive && earlyBirdPerPerson < pricePerPerson ? (
                  <>
                    <span className="text-[11px] text-slate-400 line-through block leading-none">
                      PKR {pricePerPerson.toLocaleString()}
                    </span>
                    <span className="font-volkhov font-bold text-base sm:text-lg text-emerald-700">
                      PKR {earlyBirdPerPerson.toLocaleString()}
                    </span>
                  </>
                ) : (
                  <span className="font-volkhov font-bold text-base sm:text-lg text-[#0F162A]">
                    {activeTrip.formattedPrice || `PKR ${pricePerPerson.toLocaleString()}`}
                  </span>
                )}
                <span className="text-[10px] text-slate-400 block">per person</span>
              </div>
            </div>

            {isClosed || isSoldOut ? (
              <div className="py-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <h4 className="font-volkhov font-bold text-xl text-[#0F162A]">
                  {isClosed ? 'Registration is Currently Closed' : 'This Expedition is Full'}
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 max-w-sm mx-auto">
                  {isClosed
                    ? 'The organizer has paused new responses for this trip. Please check back later or subscribe below for future departures.'
                    : 'All available seats for this departure have been reserved.'}
                </p>
                <button
                  type="button"
                  onClick={handleClose}
                  className="bg-[#0F162A] hover:bg-[#1E293B] text-white font-medium py-2.5 px-6 rounded-xl text-xs sm:text-sm"
                >
                  Close
                </button>
              </div>
            ) : (
            <>

            {/* Validation Error Banner */}
            {validationError && (
              <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6 text-xs sm:text-sm">
              {/* Lead Traveler Contact */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                    {safeParticipants > 1 ? 'Traveler 1 — Lead Contact' : 'Your Contact Details'}
                  </span>
                  {safeParticipants > 1 && (
                    <span className="text-[11px] text-slate-400">
                      Receives confirmation &amp; boarding pass
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Ayesha Siddiqui"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Phone / WhatsApp <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="+92 300 1234567"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Email Address <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Travelers & Pricing Summary — Clean Hairline Section */}
              <div className="pt-5 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold text-[#0F162A] flex items-center space-x-1.5">
                      <Users className="w-3.5 h-3.5 text-slate-500" />
                      <span>Number of Travelers</span>
                    </span>
                    <span className="text-[11px] text-slate-500">
                      PKR {pricePerPerson.toLocaleString()} per person
                    </span>
                  </div>
                  <div className="inline-flex items-center rounded-full border border-slate-200 bg-white overflow-hidden shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setNumberOfParticipants((prev) => Math.max(1, prev - 1))}
                      disabled={safeParticipants <= 1}
                      aria-label="Decrease travelers"
                      className="px-3 py-1.5 text-sm font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      −
                    </button>
                    <span className="px-3.5 py-1.5 text-sm font-bold text-[#0F162A] min-w-[2.25rem] text-center">
                      {safeParticipants}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setNumberOfParticipants((prev) => Math.min(maxParticipants, prev + 1))
                      }
                      disabled={safeParticipants >= maxParticipants}
                      aria-label="Increase travelers"
                      className="px-3 py-1.5 text-sm font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>

                {groupOffer && safeParticipants < groupOffer.minParticipants && (
                  <p className="text-xs text-indigo-700 flex items-center space-x-1.5">
                    <Tag className="w-3.5 h-3.5 shrink-0 text-indigo-600" />
                    <span>
                      Add {groupOffer.minParticipants - safeParticipants} more traveler
                      {groupOffer.minParticipants - safeParticipants === 1 ? '' : 's'} to unlock{' '}
                      <strong>{groupOffer.label || `Group ${groupOffer.minParticipants}+`}</strong> (
                      {formatDiscountValue(groupOffer.type, groupOffer.value)}/person).
                    </span>
                  </p>
                )}

                <div className="pt-3 border-t border-dashed border-slate-200 space-y-1.5 text-xs">
                  {pricingBreakdown.totalDiscount > 0 && (
                    <>
                      <div className="flex items-center justify-between text-slate-500">
                        <span>
                          Subtotal ({safeParticipants} × PKR {pricePerPerson.toLocaleString()})
                        </span>
                        <span>PKR {pricingBreakdown.subtotal.toLocaleString()}</span>
                      </div>
                      {pricingBreakdown.appliedDiscounts.map((d, idx) => (
                        <div
                          key={`${d.kind}-${idx}`}
                          className="flex items-center justify-between text-emerald-700 font-semibold"
                        >
                          <span>{d.label}</span>
                          <span>-PKR {d.totalSavings.toLocaleString()}</span>
                        </div>
                      ))}
                    </>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Total Payable
                    </span>
                    <span className="font-volkhov font-bold text-base sm:text-lg text-[#0F162A]">
                      PKR {pricingBreakdown.finalTotal.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Dynamic Custom Registration Questions (Traveler 1) */}
              {activeTrip.customFields && activeTrip.customFields.length > 0 && (() => {
                const renderFieldsList = (
                  fieldsList: TripCustomField[],
                  answersMap: Record<string, string | number | boolean | string[]>,
                  uploadsMap: Record<string, FileUploadPayload>,
                  travelerIdx: number,
                  onAnswer: (fieldId: string, val: string | number | boolean | string[]) => void,
                  onToggleMulti: (fieldId: string, option: string) => void,
                  onSelectFile: (fieldId: string, file?: File) => Promise<void>,
                  onRemoveFile: (fieldId: string) => void
                ) => (
                  <div className="space-y-4">
                    {fieldsList.map((field) => (
                      <div key={`${travelerIdx}-${field.id}`} className="space-y-1.5">
                        {field.type !== 'checkbox' && (
                          <label className="block text-xs font-semibold text-slate-700">
                            {field.label} {field.required && <span className="text-rose-500">*</span>}
                          </label>
                        )}
                        {field.helpText && (
                          <p className="text-[11px] text-slate-500">{field.helpText}</p>
                        )}

                        {(field.type === 'short_text' || field.type === 'text') && (
                          <input
                            type="text"
                            required={field.required}
                            value={(answersMap[field.id] as string) || ''}
                            onChange={(e) => onAnswer(field.id, e.target.value)}
                            placeholder={field.placeholder || 'Your answer'}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                          />
                        )}

                        {(field.type === 'long_text' || field.type === 'textarea') && (
                          <textarea
                            rows={2}
                            required={field.required}
                            value={(answersMap[field.id] as string) || ''}
                            onChange={(e) => onAnswer(field.id, e.target.value)}
                            placeholder={field.placeholder || 'Your answer'}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                          />
                        )}

                        {field.type === 'number' && (
                          <input
                            type="number"
                            required={field.required}
                            value={(answersMap[field.id] as number) ?? ''}
                            onChange={(e) => onAnswer(field.id, Number(e.target.value))}
                            placeholder={field.placeholder || '0'}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                          />
                        )}

                        {field.type === 'date' && (
                          <input
                            type="date"
                            required={field.required}
                            value={(answersMap[field.id] as string) || ''}
                            onChange={(e) => onAnswer(field.id, e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                          />
                        )}

                        {(field.type === 'dropdown' || field.type === 'select') && (
                          <select
                            required={field.required}
                            value={(answersMap[field.id] as string) || ''}
                            onChange={(e) => onAnswer(field.id, e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm font-medium focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                          >
                            <option value="">Select an option...</option>
                            {field.options?.map((opt, i) => (
                              <option key={i} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        )}

                        {field.type === 'multiple_choice' && (
                          <div className="flex flex-wrap gap-2 pt-0.5">
                            {field.options?.map((opt, i) => {
                              const isSelected = answersMap[field.id] === opt;
                              return (
                                <label
                                  key={i}
                                  className={`inline-flex items-center px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-all select-none ${
                                    isSelected
                                      ? 'bg-[#0F162A] text-white border-[#0F162A] shadow-xs'
                                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name={`mc-${travelerIdx}-${field.id}`}
                                    required={field.required}
                                    checked={isSelected}
                                    onChange={() => onAnswer(field.id, opt)}
                                    className="sr-only"
                                  />
                                  <span>{opt}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        {field.type === 'checkboxes' && (
                          <div className="flex flex-wrap gap-2 pt-0.5">
                            {field.options?.map((opt, i) => {
                              const selected = Array.isArray(answersMap[field.id])
                                ? (answersMap[field.id] as string[]).includes(opt)
                                : false;
                              return (
                                <label
                                  key={i}
                                  className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-all select-none ${
                                    selected
                                      ? 'bg-[#0F162A] text-white border-[#0F162A] shadow-xs'
                                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selected}
                                    onChange={() => onToggleMulti(field.id, opt)}
                                    className="sr-only"
                                  />
                                  {selected && <Check className="w-3 h-3" strokeWidth={3} />}
                                  <span>{opt}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        {field.type === 'file_upload' && (
                          <div className="pt-0.5">
                            {uploadsMap[field.id] ? (
                              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40 text-xs">
                                <span className="flex items-center space-x-1.5 text-emerald-800 font-medium truncate">
                                  <FileText className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{uploadsMap[field.id].fileName}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onRemoveFile(field.id)}
                                  className="text-slate-400 hover:text-rose-600 p-0.5"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 hover:border-slate-500 hover:bg-slate-50/60 text-xs text-slate-600 cursor-pointer transition-colors">
                                <span className="inline-flex items-center space-x-2">
                                  <Upload className="w-3.5 h-3.5 text-slate-500" />
                                  <span>Choose file (JPG, PNG, WEBP, or PDF)</span>
                                </span>
                                <span className="text-[11px] font-semibold text-[#0F162A]">Browse</span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,application/pdf"
                                  onChange={(e) => void onSelectFile(field.id, e.target.files?.[0])}
                                  className="sr-only"
                                />
                              </label>
                            )}
                          </div>
                        )}

                        {field.type === 'checkbox' && (
                          <label className="flex items-start space-x-2.5 cursor-pointer pt-0.5">
                            <input
                              type="checkbox"
                              required={field.required}
                              checked={Boolean(answersMap[field.id])}
                              onChange={(e) => onAnswer(field.id, e.target.checked)}
                              className="w-4 h-4 mt-0.5 rounded border-slate-300 text-[#0F162A]"
                            />
                            <span className="text-xs text-slate-700 leading-snug">
                              {field.label} {field.required && <span className="text-rose-500 font-bold">*</span>}
                            </span>
                          </label>
                        )}
                      </div>
                    ))}
                  </div>
                );

                return (
                  <>
                    <div className="pt-5 border-t border-slate-100 space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                          {safeParticipants > 1
                            ? 'Traveler 1 — Registration Details'
                            : 'Traveler Details'}
                        </h4>
                        <span className="text-[10px] font-mono text-slate-400">
                          Form v{activeTrip.activeFormVersionNumber ?? 1}
                        </span>
                      </div>

                      {renderFieldsList(
                        activeTrip.customFields,
                        customAnswers,
                        fileUploads,
                        0,
                        handleCustomAnswerChange,
                        handleMultiCheckboxToggle,
                        handleFieldFileSelect,
                        (fieldId) =>
                          setFileUploads((prev) => {
                            const next = { ...prev };
                            delete next[fieldId];
                            return next;
                          })
                      )}
                    </div>

                    {safeParticipants > 1 &&
                      guestTravelers.slice(0, safeParticipants - 1).map((guest, gIdx) => (
                        <div
                          key={`guest-traveler-${gIdx + 2}`}
                          className="pt-6 border-t border-slate-200/80 space-y-4"
                        >
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 text-[#0F162A] text-[11px] font-bold uppercase tracking-wider">
                              Traveler {gIdx + 2}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              Group member details
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="sm:col-span-2">
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Full Name <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={guest.name}
                                onChange={(e) => updateGuestField(gIdx, 'name', e.target.value)}
                                placeholder={`Traveler ${gIdx + 2} full name`}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Phone / WhatsApp <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="tel"
                                required
                                value={guest.phoneNumber}
                                onChange={(e) =>
                                  updateGuestField(gIdx, 'phoneNumber', e.target.value)
                                }
                                placeholder="+92 300 1234567"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Email Address <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="email"
                                required
                                value={guest.email}
                                onChange={(e) => updateGuestField(gIdx, 'email', e.target.value)}
                                placeholder="traveler@domain.com"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                              />
                            </div>
                          </div>

                          {renderFieldsList(
                            activeTrip.customFields!,
                            guest.customAnswers,
                            guest.fileUploads,
                            gIdx + 1,
                            (fid, val) => updateGuestCustomAnswer(gIdx, fid, val),
                            (fid, opt) => toggleGuestMultiCheckbox(gIdx, fid, opt),
                            (fid, file) => handleGuestFieldFileSelect(gIdx, fid, file),
                            (fid) => removeGuestFile(gIdx, fid)
                          )}
                        </div>
                      ))}
                  </>
                );
              })()}

              {/* Guest Travelers Contact Cards when trip has NO custom questions */}
              {(!activeTrip.customFields || activeTrip.customFields.length === 0) &&
                safeParticipants > 1 &&
                guestTravelers.slice(0, safeParticipants - 1).map((guest, gIdx) => (
                  <div
                    key={`guest-only-${gIdx + 2}`}
                    className="pt-6 border-t border-slate-200/80 space-y-3.5"
                  >
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 text-[#0F162A] text-[11px] font-bold uppercase tracking-wider">
                      Traveler {gIdx + 2}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Full Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={guest.name}
                          onChange={(e) => updateGuestField(gIdx, 'name', e.target.value)}
                          placeholder={`Traveler ${gIdx + 2} full name`}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Phone / WhatsApp <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          value={guest.phoneNumber}
                          onChange={(e) => updateGuestField(gIdx, 'phoneNumber', e.target.value)}
                          placeholder="+92 300 1234567"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Email Address <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          value={guest.email}
                          onChange={(e) => updateGuestField(gIdx, 'email', e.target.value)}
                          placeholder="traveler@domain.com"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                        />
                      </div>
                    </div>
                  </div>
                ))}

              {/* Payment Instructions & Optional/Required Receipt Upload */}
              {(activeTrip.paymentInstructions || receiptEnabled) && (
                <div className="pt-5 border-t border-slate-100 space-y-3.5">
                  <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest flex items-center space-x-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                    <span>Payment &amp; Receipt</span>
                  </h4>

                  {activeTrip.paymentInstructions && (
                    <div className="border-l-2 border-[#0F162A] bg-slate-50/70 pl-4 pr-4 py-3 rounded-r-xl text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                      {activeTrip.paymentInstructions}
                    </div>
                  )}

                  {receiptEnabled && (
                    <div className="space-y-2.5">
                      <label className="block text-xs font-semibold text-slate-700">
                        Payment Receipt {receiptRequired ? <span className="text-rose-500">*</span> : <span className="text-slate-400 font-normal">(Optional)</span>}
                      </label>
                      <input
                        type="text"
                        value={paymentRefInput}
                        onChange={(e) => setPaymentRefInput(e.target.value)}
                        placeholder="Transaction / IBFT Reference ID (optional)"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                      />
                      {initialReceiptFile ? (
                        <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40 text-xs">
                          <span className="flex items-center space-x-1.5 text-emerald-800 font-medium truncate">
                            <Upload className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{initialReceiptFile.fileName}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setInitialReceiptFile(null)}
                            className="text-slate-400 hover:text-rose-600 p-0.5"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <label className="flex items-center justify-between px-4 py-3 rounded-xl border border-dashed border-slate-300 hover:border-emerald-600 hover:bg-emerald-50/30 text-xs text-slate-600 cursor-pointer transition-colors">
                          <span className="inline-flex items-center space-x-2">
                            <Upload className="w-4 h-4 text-emerald-700" />
                            <span>Choose receipt image (JPG, PNG, WEBP)</span>
                          </span>
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-semibold">
                            Upload
                          </span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => void handleInitialReceiptSelect(e.target.files?.[0])}
                            className="sr-only"
                          />
                        </label>
                      )}
                      <p className="text-[11px] text-slate-400">
                        Supported formats: JPG, PNG, WEBP (images only). Payments are verified manually by our team.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Trip Policies & Compulsory Acknowledgements */}
              {activePolicies.length > 0 && (
                <div className="pt-5 border-t border-slate-100 space-y-3.5">
                  <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest flex items-center space-x-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                    <span>Trip Policies &amp; Acknowledgements</span>
                  </h4>

                  <div className="space-y-3">
                    {activePolicies.map((pol) => {
                      const downloadUrl =
                        pol.pdfUrl && pol.pdfUrl.startsWith('/api/media/')
                          ? `${pol.pdfUrl}?download=1`
                          : pol.pdfUrl;
                      const ackLabel =
                        pol.checkboxLabel ||
                        (pol.pdfUrl
                          ? 'I have read and agree to all trip policies and details.'
                          : 'I have read and agree to this policy');
                      const showCheckbox = pol.required || !pol.pdfUrl;

                      return (
                        <div key={pol.id} className="space-y-2.5">
                          {pol.pdfUrl ? (
                            <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200">
                              <div className="flex items-center space-x-2.5 min-w-0">
                                <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                                  <FileText className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 truncate">
                                    {pol.pdfName || pol.title || 'Trip Policies & Details.pdf'}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    Official trip policies &amp; details (PDF)
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center space-x-2 shrink-0">
                                <a
                                  href={pol.pdfUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold transition-colors"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>View</span>
                                </a>
                                {downloadUrl && (
                                  <a
                                    href={downloadUrl}
                                    download={pol.pdfName || 'trip-policies.pdf'}
                                    className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-[#0F162A] hover:bg-[#1E293B] text-white text-[11px] font-semibold transition-colors"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>Download</span>
                                  </a>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="text-xs font-semibold text-slate-900">{pol.title}</div>
                          )}

                          {pol.content && (
                            <p className="text-[11px] text-slate-600 leading-relaxed whitespace-pre-line">
                              {pol.content}
                            </p>
                          )}

                          {showCheckbox && (
                            <label className="flex items-start space-x-2.5 cursor-pointer pt-0.5">
                              <input
                                type="checkbox"
                                required={pol.required}
                                checked={Boolean(policyAcks[pol.id])}
                                onChange={(e) =>
                                  setPolicyAcks((prev) => ({ ...prev, [pol.id]: e.target.checked }))
                                }
                                className="w-4 h-4 mt-0.5 rounded border-slate-300 text-[#0F162A]"
                              />
                              <span className="text-xs font-medium text-slate-800">
                                {ackLabel}{' '}
                                {pol.required && <span className="text-rose-500 font-bold">*</span>}
                              </span>
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-5 border-t border-slate-100">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Special Notes / Dietary / Room Needs <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="e.g. Vegetarian meal preference, single room supplement..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                />
              </div>

              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  disabled={isSubmitting || isSubmitLockedByPolicies}
                  className="w-full bg-[#0F162A] hover:bg-[#1E293B] text-white font-semibold py-3.5 rounded-xl shadow-lg transition-all text-sm active:scale-98 disabled:opacity-55 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                >
                  {isSubmitting ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Submitting Registration...</span>
                    </>
                  ) : isSubmitLockedByPolicies ? (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>Acknowledge Policy to Unlock Submit</span>
                    </>
                  ) : (
                    <span>Submit Registration</span>
                  )}
                </button>

                {isSubmitLockedByPolicies && (
                  <p className="text-[11px] text-amber-700 text-center flex items-center justify-center space-x-1.5">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>Tick the policy acknowledgement checkbox above to enable submission.</span>
                  </p>
                )}
              </div>
            </form>
            </>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
