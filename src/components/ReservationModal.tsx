import React, { useState, useEffect, useRef } from 'react';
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
  Check,
  Copy,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  Pencil
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import {
  api,
  notifyTripsRefresh,
  type CreateBookingParticipantPayload,
  type FileUploadPayload
} from '../services/api';
import { fileToOptimizedDataUrl } from '../utils/imageUtils';
import { Booking, CustomAnswer } from '../types/booking';
import { Trip, TripCustomField } from '../types/trip';
import { calculateTripPricing, formatDiscountValue, isEarlyBirdActive } from '../types/pricing';

type WizardStep = 'lead' | 'group' | 'payment';

interface GuestTravelerDraft {
  name: string;
  phoneNumber: string;
  email: string;
  customAnswers: Record<string, string | number | boolean | string[]>;
  fileUploads: Record<string, FileUploadPayload>;
}

interface StoredRegistrationDraft {
  customerName: string;
  phoneNumber: string;
  email: string;
  numberOfParticipants: number;
  guestTravelers: Array<{
    name: string;
    phoneNumber: string;
    email: string;
    customAnswers: Record<string, string | number | boolean | string[]>;
  }>;
  specialRequests: string;
  customAnswers: Record<string, string | number | boolean | string[]>;
  paymentRefInput: string;
  step: WizardStep;
  activeGuestIndex: number;
  updatedAt: number;
}

const DRAFT_STORAGE_PREFIX = 'nb_registration_draft_v1_';
const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  const [step, setStep] = useState<WizardStep>('lead');
  const [activeGuestIndex, setActiveGuestIndex] = useState(0);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [draftHydratedTripId, setDraftHydratedTripId] = useState<string | null>(null);
  const [instructionsCopied, setInstructionsCopied] = useState(false);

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

  const bodyScrollRef = useRef<HTMLDivElement | null>(null);

  const scrollBodyToTop = () => {
    bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!isOpen || !trip) {
      setDraftHydratedTripId(null);
      return;
    }

    setLiveTrip(trip);
    setPolicyAcks({});
    setValidationError('');
    setInstructionsCopied(false);
    setIdempotencyKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`
    );

    // Restore draft if available and not expired
    const draftKey = `${DRAFT_STORAGE_PREFIX}${trip.id}`;
    let restored = false;
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredRegistrationDraft;
        if (parsed && typeof parsed.updatedAt === 'number' && Date.now() - parsed.updatedAt < DRAFT_MAX_AGE_MS) {
          const count = Math.max(1, Number(parsed.numberOfParticipants) || 1);
          setCustomerName(parsed.customerName || '');
          setPhoneNumber(parsed.phoneNumber || '');
          setEmail(parsed.email || '');
          setNumberOfParticipants(count);
          setGuestTravelers(
            Array.isArray(parsed.guestTravelers)
              ? parsed.guestTravelers.map((g) => ({
                  name: g?.name || '',
                  phoneNumber: g?.phoneNumber || '',
                  email: g?.email || '',
                  customAnswers: g?.customAnswers || {},
                  fileUploads: {}
                }))
              : []
          );
          setSpecialRequests(parsed.specialRequests || '');
          setCustomAnswers(parsed.customAnswers || {});
          setPaymentRefInput(parsed.paymentRefInput || '');
          const restoredStep: WizardStep =
            parsed.step === 'group' && count <= 1
              ? 'lead'
              : parsed.step === 'group' || parsed.step === 'payment'
              ? parsed.step
              : 'lead';
          setStep(restoredStep);
          setActiveGuestIndex(
            Math.max(0, Math.min(Math.max(0, count - 2), Number(parsed.activeGuestIndex) || 0))
          );
          setHasSavedDraft(true);
          restored = true;
        } else {
          localStorage.removeItem(draftKey);
        }
      }
    } catch {
      // Ignore malformed draft
    }

    if (!restored) {
      setCustomerName('');
      setPhoneNumber('');
      setEmail('');
      setNumberOfParticipants(1);
      setGuestTravelers([]);
      setSpecialRequests('');
      setCustomAnswers({});
      setPaymentRefInput('');
      setStep('lead');
      setActiveGuestIndex(0);
      setHasSavedDraft(false);
    }

    setFileUploads({});
    setInitialReceiptFile(null);
    setDraftHydratedTripId(trip.id);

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
    if (safeParticipants <= 1 && step === 'group') {
      setStep('lead');
    }
    if (activeGuestIndex > Math.max(0, neededGuests - 1)) {
      setActiveGuestIndex(Math.max(0, neededGuests - 1));
    }
  }, [safeParticipants, step, activeGuestIndex]);

  // Auto-save draft to localStorage while modal is open and unsubmitted
  useEffect(() => {
    if (!isOpen || !trip || draftHydratedTripId !== trip.id || confirmedBooking) return;
    const hasContent =
      Boolean(customerName.trim()) ||
      Boolean(phoneNumber.trim()) ||
      Boolean(email.trim()) ||
      numberOfParticipants > 1 ||
      Boolean(specialRequests.trim()) ||
      Boolean(paymentRefInput.trim()) ||
      Object.keys(customAnswers).length > 0 ||
      guestTravelers.some(
        (g) =>
          Boolean(g.name.trim()) ||
          Boolean(g.phoneNumber.trim()) ||
          Boolean(g.email.trim()) ||
          Object.keys(g.customAnswers).length > 0
      );

    const draftKey = `${DRAFT_STORAGE_PREFIX}${trip.id}`;
    if (!hasContent) {
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // Ignore storage errors
      }
      setHasSavedDraft(false);
      return;
    }

    const payload: StoredRegistrationDraft = {
      customerName,
      phoneNumber,
      email,
      numberOfParticipants: safeParticipants,
      guestTravelers: guestTravelers.map((g) => ({
        name: g.name,
        phoneNumber: g.phoneNumber,
        email: g.email,
        customAnswers: g.customAnswers
      })),
      specialRequests,
      customAnswers,
      paymentRefInput,
      step,
      activeGuestIndex,
      updatedAt: Date.now()
    };

    try {
      localStorage.setItem(draftKey, JSON.stringify(payload));
      setHasSavedDraft(true);
    } catch {
      // Ignore quota errors
    }
  }, [
    isOpen,
    trip,
    draftHydratedTripId,
    confirmedBooking,
    customerName,
    phoneNumber,
    email,
    numberOfParticipants,
    safeParticipants,
    guestTravelers,
    specialRequests,
    customAnswers,
    paymentRefInput,
    step,
    activeGuestIndex
  ]);

  if (!isOpen || !trip || !activeTrip) return null;

  const fields = activeTrip.customFields || [];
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

  const validateLeadStep = (): string | null => {
    if (customerName.trim().length < 2) {
      return 'Full name must be at least 2 characters.';
    }
    if (phoneNumber.trim().length < 7) {
      return 'Please enter a valid phone or WhatsApp number.';
    }
    if (!EMAIL_RE.test(email.trim())) {
      return 'Please enter a valid email address.';
    }
    return validateFieldsForTraveler(
      customAnswers,
      fileUploads,
      safeParticipants > 1 ? 'Traveler 1: ' : ''
    );
  };

  const validateGuestAt = (guestIdx: number): string | null => {
    const guest = guestTravelers[guestIdx] || createEmptyGuestDraft();
    const label = `Traveler ${guestIdx + 2}`;
    if (guest.name.trim().length < 2) {
      return `${label}: Full name must be at least 2 characters.`;
    }
    if (guest.phoneNumber.trim().length < 7) {
      return `${label}: Please enter a valid phone or WhatsApp number.`;
    }
    const trimmedGuestEmail = guest.email.trim();
    if (!trimmedGuestEmail || !EMAIL_RE.test(trimmedGuestEmail)) {
      return `${label}: Please enter a valid email address.`;
    }
    return validateFieldsForTraveler(guest.customAnswers, guest.fileUploads, `${label}: `);
  };

  const isGuestComplete = (guestIdx: number): boolean => validateGuestAt(guestIdx) === null;

  const completedGuestsCount = Array.from(
    { length: Math.max(0, safeParticipants - 1) },
    (_, i) => i
  ).filter((i) => isGuestComplete(i)).length;

  const handleResetDraft = () => {
    try {
      localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${trip.id}`);
    } catch {
      // Ignore
    }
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
    setValidationError('');
    setStep('lead');
    setActiveGuestIndex(0);
    setHasSavedDraft(false);
    scrollBodyToTop();
  };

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

  const handleCopyPaymentInstructions = async () => {
    if (!activeTrip.paymentInstructions) return;
    try {
      await navigator.clipboard.writeText(activeTrip.paymentInstructions);
      setInstructionsCopied(true);
      setTimeout(() => setInstructionsCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const goToStep = (target: WizardStep, guestIdx?: number) => {
    setValidationError('');
    if (typeof guestIdx === 'number') {
      setActiveGuestIndex(guestIdx);
    }
    setStep(target);
    scrollBodyToTop();
  };

  const handleStepContinue = () => {
    setValidationError('');
    if (step === 'lead') {
      const err = validateLeadStep();
      if (err) {
        setValidationError(err);
        return;
      }
      if (safeParticipants > 1) {
        goToStep('group', 0);
      } else {
        goToStep('payment');
      }
      return;
    }

    if (step === 'group') {
      const err = validateGuestAt(activeGuestIndex);
      if (err) {
        setValidationError(err);
        return;
      }
      if (activeGuestIndex < safeParticipants - 2) {
        setActiveGuestIndex(activeGuestIndex + 1);
        scrollBodyToTop();
        return;
      }
      // Last guest: validate all guests before advancing to payment
      for (let i = 0; i < safeParticipants - 1; i++) {
        const gErr = validateGuestAt(i);
        if (gErr) {
          setActiveGuestIndex(i);
          setValidationError(gErr);
          scrollBodyToTop();
          return;
        }
      }
      goToStep('payment');
    }
  };

  const handleStepBack = () => {
    setValidationError('');
    if (step === 'group') {
      if (activeGuestIndex > 0) {
        setActiveGuestIndex(activeGuestIndex - 1);
        scrollBodyToTop();
      } else {
        goToStep('lead');
      }
      return;
    }
    if (step === 'payment') {
      if (safeParticipants > 1) {
        goToStep('group', Math.max(0, safeParticipants - 2));
      } else {
        goToStep('lead');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (step !== 'payment') {
      handleStepContinue();
      return;
    }
    setValidationError('');

    const leadErr = validateLeadStep();
    if (leadErr) {
      setStep('lead');
      setValidationError(leadErr);
      return;
    }

    if (safeParticipants > 1) {
      for (let i = 0; i < safeParticipants - 1; i++) {
        const guestErr = validateGuestAt(i);
        if (guestErr) {
          setStep('group');
          setActiveGuestIndex(i);
          setValidationError(guestErr);
          return;
        }
      }
    }

    for (const pol of activePolicies) {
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

    const policyAcknowledgements = activePolicies.map((pol) => ({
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

      try {
        localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${trip.id}`);
      } catch {
        // Ignore
      }
      setHasSavedDraft(false);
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
    setReceiptUploaded(false);
    setReceiptError('');
    setValidationError('');
    onClose();
  };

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
          {field.helpText && <p className="text-[11px] text-slate-500">{field.helpText}</p>}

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

  const visibleSteps: Array<{ id: WizardStep; label: string; num: number }> =
    safeParticipants > 1
      ? [
          { id: 'lead', label: 'Group & Lead', num: 1 },
          { id: 'group', label: 'Group Members', num: 2 },
          { id: 'payment', label: 'Payment & Confirm', num: 3 }
        ]
      : [
          { id: 'lead', label: 'Your Details', num: 1 },
          { id: 'payment', label: 'Payment & Confirm', num: 2 }
        ];

  const currentStepIndex = visibleSteps.findIndex((s) => s.id === step);
  const quickCounts = [1, 2, 3, 4].filter((n) => n <= maxParticipants);

  const activeGuest = guestTravelers[activeGuestIndex] || createEmptyGuestDraft();
  const activeGuestEmailNorm = activeGuest.email.trim().toLowerCase();
  const hasDuplicateGuestEmail =
    Boolean(activeGuestEmailNorm) &&
    (activeGuestEmailNorm === email.trim().toLowerCase() ||
      guestTravelers.some(
        (g, i) => i !== activeGuestIndex && g.email.trim().toLowerCase() === activeGuestEmailNorm
      ));

  const allTravelersSummary = [
    {
      label: safeParticipants > 1 ? 'Traveler 1 · Lead' : 'Traveler',
      name: customerName.trim() || 'Traveler 1',
      email: email.trim(),
      onEdit: () => goToStep('lead')
    },
    ...guestTravelers.slice(0, Math.max(0, safeParticipants - 1)).map((g, i) => ({
      label: `Traveler ${i + 2}`,
      name: g.name.trim() || `Traveler ${i + 2}`,
      email: g.email.trim(),
      onEdit: () => goToStep('group', i)
    }))
  ];

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/60 backdrop-blur-sm overflow-hidden font-poppins">
      <div className="relative w-full max-w-2xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] md:max-h-[92dvh] bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
        {confirmedBooking ? (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-6 sm:p-8 text-center space-y-4 animate-fadeIn">
            <button
              onClick={handleClose}
              aria-label="Close registration confirmation"
              className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 text-base transition-colors"
            >
              ✕
            </button>

            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-2">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <h3 className="font-volkhov font-bold text-2xl text-[#0F162A]">
              Registration Submitted!
            </h3>

            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Thank you, <strong>{confirmedBooking.customerName}</strong>. Your registration for{' '}
              <strong>{confirmedBooking.tripTitle}</strong> has been received and an acknowledgement email has been sent.
            </p>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 max-w-sm mx-auto text-left space-y-1.5 text-xs">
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

            {confirmedBooking.participants && confirmedBooking.participants.length > 1 && (
              <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200/70 max-w-sm mx-auto text-left space-y-2 text-xs">
                <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                  Registered Travelers ({confirmedBooking.participants.length})
                </p>
                <div className="space-y-1.5">
                  {confirmedBooking.participants.map((p, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-slate-800 truncate">
                        {idx + 1}. {p.name}
                      </span>
                      <span className="text-slate-500 truncate">
                        {p.email || (idx === 0 ? confirmedBooking.email : '')}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-emerald-800 pt-1 border-t border-slate-200/70">
                  Once our team verifies payment, every traveler listed above will receive their own personalized Boarding Pass PDF by email.
                </p>
              </div>
            )}

            {receiptEnabled && (
              <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200/80 max-w-sm mx-auto text-left space-y-2.5 text-xs">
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
              className="bg-[#0F162A] hover:bg-[#1E293B] text-white font-medium py-3 px-8 rounded-xl text-sm transition-all shadow-md mt-2"
            >
              Done
            </button>
          </div>
        ) : isClosed || isSoldOut ? (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-6 sm:p-8 text-center space-y-4">
            <button
              onClick={handleClose}
              aria-label="Close registration form"
              className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 text-base transition-colors"
            >
              ✕
            </button>
            <div className="flex justify-center mb-2">
              <BrandLogo variant="dark" imgClassName="h-8" />
            </div>
            <h3 className="font-volkhov font-bold text-2xl text-[#0F162A]">{activeTrip.title}</h3>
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
          <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
            {/* Sticky Header */}
            <div className="px-5 sm:px-7 pt-4 pb-3.5 border-b border-slate-100 bg-white shrink-0 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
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
                  <div className="min-w-0">
                    <h3 className="font-volkhov font-bold text-base sm:text-lg text-[#0F162A] truncate">
                      {activeTrip.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                      <span>{activeTrip.dates}</span>
                      <span>·</span>
                      <span className="font-semibold text-emerald-700">
                        {!activeTrip.unlimitedCapacity && activeTrip.spotsLeft !== null
                          ? `${activeTrip.spotsLeft} seats left`
                          : 'Open Registration'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                      Total ({safeParticipants})
                    </span>
                    <span className="font-volkhov font-bold text-sm sm:text-base text-[#0F162A]">
                      PKR {pricingBreakdown.finalTotal.toLocaleString()}
                    </span>
                    {pricingBreakdown.totalDiscount > 0 && (
                      <span className="block text-[10px] font-semibold text-emerald-700">
                        Save PKR {pricingBreakdown.totalDiscount.toLocaleString()}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleClose}
                    aria-label="Close registration form"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 text-base transition-colors"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Step Progress Bar + Draft Indicator */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto">
                  {visibleSteps.map((s, idx) => {
                    const isActive = s.id === step;
                    const isDone = idx < currentStepIndex;
                    return (
                      <React.Fragment key={s.id}>
                        <button
                          type="button"
                          disabled={!isDone}
                          onClick={() => {
                            if (isDone) goToStep(s.id);
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            isActive
                              ? 'bg-[#0F162A] text-white'
                              : isDone
                              ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 cursor-pointer'
                              : 'bg-slate-100 text-slate-400 cursor-default'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${
                              isActive
                                ? 'bg-white text-[#0F162A]'
                                : isDone
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-200 text-slate-500'
                            }`}
                          >
                            {isDone ? <Check className="w-2.5 h-2.5" strokeWidth={3} /> : s.num}
                          </span>
                          <span>{s.label}</span>
                        </button>
                        {idx < visibleSteps.length - 1 && (
                          <span className="text-slate-300 text-xs select-none">/</span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                {hasSavedDraft && (
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="text-emerald-700 font-medium">Draft saved</span>
                    <button
                      type="button"
                      onClick={handleResetDraft}
                      className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-600 font-semibold transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Scrollable Body */}
            <div
              ref={bodyScrollRef}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-7 py-5 space-y-6 text-xs sm:text-sm"
            >
              {step === 'lead' && (
                <>
                  {/* 1. Group Size & Live Pricing */}
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold text-[#0F162A] flex items-center space-x-1.5">
                          <Users className="w-3.5 h-3.5 text-slate-600" />
                          <span>Number of Travelers</span>
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {earlyBirdActive && earlyBirdPerPerson < pricePerPerson ? (
                            <>
                              <span className="line-through mr-1">
                                PKR {pricePerPerson.toLocaleString()}
                              </span>
                              <span className="text-emerald-700 font-semibold">
                                PKR {earlyBirdPerPerson.toLocaleString()} / person
                              </span>
                            </>
                          ) : (
                            `PKR ${pricePerPerson.toLocaleString()} per person`
                          )}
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

                    {/* Quick Count Pills + One-Click Group Offer */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {quickCounts.map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setNumberOfParticipants(n)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                            safeParticipants === n
                              ? 'bg-[#0F162A] text-white border-[#0F162A]'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                          }`}
                        >
                          {n === 1 ? '1 (Solo)' : `${n} Travelers`}
                        </button>
                      ))}
                      {groupOffer && groupOffer.minParticipants <= maxParticipants && (
                        <button
                          type="button"
                          onClick={() => setNumberOfParticipants(groupOffer.minParticipants)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                            safeParticipants >= groupOffer.minParticipants
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
                          }`}
                        >
                          <Tag className="w-3 h-3" />
                          <span>
                            Group {groupOffer.minParticipants}+ · Save{' '}
                            {formatDiscountValue(groupOffer.type, groupOffer.value)}/person
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-dashed border-slate-200 space-y-1 text-xs">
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
                      <div className="flex items-center justify-between pt-0.5">
                        <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Total Payable
                        </span>
                        <span className="font-volkhov font-bold text-base text-[#0F162A]">
                          PKR {pricingBreakdown.finalTotal.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {safeParticipants > 1 && (
                      <p className="text-[11px] text-slate-600 bg-white/80 rounded-xl px-3 py-2 border border-slate-200/70">
                        You'll enter details for Travelers 2–{safeParticipants} on the next step. Every traveler receives their own personalized boarding pass by email once verified.
                      </p>
                    )}
                  </div>

                  {/* 2. Traveler 1 (Lead Contact) + Custom Questions Unified */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400 block">
                          {safeParticipants > 1 ? 'Traveler 1 — Lead Contact' : 'Your Contact Details'}
                        </span>
                        {safeParticipants > 1 && (
                          <span className="text-[11px] text-slate-500">
                            Lead contact for booking updates; every traveler receives their own boarding pass
                          </span>
                        )}
                      </div>
                      {fields.length > 0 && (
                        <span className="text-[10px] font-mono text-slate-400">
                          Form v{activeTrip.activeFormVersionNumber ?? 1}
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

                    {fields.length > 0 && (
                      <div className="pt-2">
                        {renderFieldsList(
                          fields,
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
                    )}
                  </div>
                </>
              )}

              {step === 'group' && safeParticipants > 1 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F162A]">
                        Group Members ({completedGuestsCount} of {safeParticipants - 1} complete)
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Each traveler gets their own confirmation email &amp; personalized boarding pass.
                      </p>
                    </div>
                  </div>

                  {/* Horizontal Traveler Pill Switcher */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {guestTravelers.slice(0, safeParticipants - 1).map((guest, gIdx) => {
                      const isActive = gIdx === activeGuestIndex;
                      const complete = isGuestComplete(gIdx);
                      const shortName = guest.name.trim().split(/\s+/)[0] || `Traveler ${gIdx + 2}`;
                      return (
                        <button
                          key={`pill-${gIdx}`}
                          type="button"
                          onClick={() => {
                            setValidationError('');
                            setActiveGuestIndex(gIdx);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all whitespace-nowrap shrink-0 ${
                            isActive
                              ? 'bg-[#0F162A] text-white border-[#0F162A] shadow-xs'
                              : complete
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                          }`}
                        >
                          {complete && !isActive && <Check className="w-3 h-3 text-emerald-600" strokeWidth={3} />}
                          <span>
                            {gIdx + 2}. {shortName}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Guest Card */}
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
                        Traveler {activeGuestIndex + 2}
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
                          value={activeGuest.name}
                          onChange={(e) => updateGuestField(activeGuestIndex, 'name', e.target.value)}
                          placeholder={`Traveler ${activeGuestIndex + 2} full name`}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Phone / WhatsApp <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          value={activeGuest.phoneNumber}
                          onChange={(e) =>
                            updateGuestField(activeGuestIndex, 'phoneNumber', e.target.value)
                          }
                          placeholder="+92 300 1234567"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Email Address <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          value={activeGuest.email}
                          onChange={(e) => updateGuestField(activeGuestIndex, 'email', e.target.value)}
                          placeholder="traveler@domain.com"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                        />
                      </div>
                    </div>

                    {hasDuplicateGuestEmail && (
                      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                        Note: Same email as another traveler — both boarding passes will be sent there.
                      </p>
                    )}

                    {fields.length > 0 &&
                      renderFieldsList(
                        fields,
                        activeGuest.customAnswers,
                        activeGuest.fileUploads,
                        activeGuestIndex + 1,
                        (fid, val) => updateGuestCustomAnswer(activeGuestIndex, fid, val),
                        (fid, opt) => toggleGuestMultiCheckbox(activeGuestIndex, fid, opt),
                        (fid, file) => handleGuestFieldFileSelect(activeGuestIndex, fid, file),
                        (fid) => removeGuestFile(activeGuestIndex, fid)
                      )}
                  </div>
                </div>
              )}

              {step === 'payment' && (
                <>
                  {/* Travelers Summary Roster */}
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
                        Travelers Summary ({safeParticipants})
                      </span>
                      <span className="text-xs font-bold text-[#0F162A]">
                        PKR {pricingBreakdown.finalTotal.toLocaleString()}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-200/70">
                      {allTravelersSummary.map((t, idx) => (
                        <div
                          key={idx}
                          className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900">{t.name}</span>
                            <span className="text-slate-400 mx-1.5">·</span>
                            <span className="text-slate-500 text-[11px]">{t.label}</span>
                            {t.email && (
                              <span className="block text-[11px] text-slate-500 truncate">
                                {t.email}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={t.onEdit}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-600 hover:text-[#0F162A] hover:bg-white border border-transparent hover:border-slate-200 shrink-0 transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Payment Instructions & Optional/Required Receipt Upload */}
                  {(activeTrip.paymentInstructions || receiptEnabled) && (
                    <div className="pt-4 border-t border-slate-100 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest flex items-center space-x-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                          <span>Payment &amp; Receipt</span>
                        </h4>
                        {activeTrip.paymentInstructions && (
                          <button
                            type="button"
                            onClick={() => void handleCopyPaymentInstructions()}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-[#0F162A]"
                          >
                            {instructionsCopied ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-700">Copied!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy details</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {activeTrip.paymentInstructions && (
                        <div className="border-l-2 border-[#0F162A] bg-slate-50/70 pl-4 pr-4 py-3 rounded-r-xl text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                          {activeTrip.paymentInstructions}
                        </div>
                      )}

                      {receiptEnabled && (
                        <div className="space-y-2.5">
                          <label className="block text-xs font-semibold text-slate-700">
                            Payment Receipt{' '}
                            {receiptRequired ? (
                              <span className="text-rose-500">*</span>
                            ) : (
                              <span className="text-slate-400 font-normal">(Optional)</span>
                            )}
                          </label>
                          <input
                            type="text"
                            value={paymentRefInput}
                            onChange={(e) => setPaymentRefInput(e.target.value)}
                            placeholder="Transaction / IBFT Reference ID (optional)"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                          />
                          {initialReceiptFile ? (
                            <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-emerald-200 bg-emerald-50/40 text-xs">
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={initialReceiptFile.fileBase64}
                                  alt="Receipt preview"
                                  className="w-12 h-12 rounded-lg object-cover border border-emerald-200 bg-white shrink-0"
                                />
                                <div className="min-w-0">
                                  <span className="block text-emerald-900 font-semibold truncate">
                                    {initialReceiptFile.fileName}
                                  </span>
                                  <span className="text-[11px] text-emerald-700">
                                    Receipt image ready to submit
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setInitialReceiptFile(null)}
                                aria-label="Remove receipt"
                                className="text-slate-400 hover:text-rose-600 p-1 shrink-0"
                              >
                                <X className="w-4 h-4" />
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
                    <div className="pt-4 border-t border-slate-100 space-y-3.5">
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

                  {/* Special Notes */}
                  <div className="pt-4 border-t border-slate-100">
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Special Notes / Dietary / Room Needs{' '}
                      <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <textarea
                      rows={2}
                      value={specialRequests}
                      onChange={(e) => setSpecialRequests(e.target.value)}
                      placeholder="e.g. Vegetarian meal preference, single room supplement..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0F162A] focus:ring-2 focus:ring-[#0F162A]/10 transition-colors"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Sticky Footer */}
            <div className="px-5 sm:px-7 py-4 border-t border-slate-100 bg-white shrink-0 space-y-2.5">
              {validationError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              {step === 'lead' && (
                <button
                  type="button"
                  onClick={handleStepContinue}
                  className="w-full bg-[#0F162A] hover:bg-[#1E293B] text-white font-semibold py-3.5 rounded-xl shadow-lg transition-all text-sm active:scale-98 flex items-center justify-center space-x-2"
                >
                  <span>
                    {safeParticipants > 1
                      ? 'Continue to Group Members'
                      : 'Continue to Payment'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              {step === 'group' && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleStepBack}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStepContinue}
                    className="flex-1 bg-[#0F162A] hover:bg-[#1E293B] text-white font-semibold py-3.5 rounded-xl shadow-lg transition-all text-sm active:scale-98 flex items-center justify-center space-x-2"
                  >
                    <span>
                      {activeGuestIndex < safeParticipants - 2
                        ? `Next: Traveler ${activeGuestIndex + 3}`
                        : 'Continue to Payment'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {step === 'payment' && (
                <>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleStepBack}
                      disabled={isSubmitting}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors shrink-0 disabled:opacity-50"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back</span>
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting || isSubmitLockedByPolicies}
                      className="flex-1 bg-[#0F162A] hover:bg-[#1E293B] text-white font-semibold py-3.5 rounded-xl shadow-lg transition-all text-sm active:scale-98 disabled:opacity-55 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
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
                  </div>

                  {isSubmitLockedByPolicies && (
                    <p className="text-[11px] text-amber-700 text-center flex items-center justify-center space-x-1.5">
                      <Lock className="w-3 h-3 shrink-0" />
                      <span>Tick the policy acknowledgement checkbox above to enable submission.</span>
                    </p>
                  )}
                </>
              )}
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};
