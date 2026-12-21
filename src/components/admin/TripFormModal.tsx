import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Upload,
  Image as ImageIcon,
  Sparkles,
  Sliders,
  Eye,
  ArrowUp,
  ArrowDown,
  Copy,
  ShieldCheck,
  CreditCard,
  Infinity as InfinityIcon,
  FileText,
  ExternalLink,
  Star,
  ChevronLeft,
  ChevronRight,
  Tag,
  Users
} from 'lucide-react';
import {
  Trip,
  TripStatus,
  TripSeason,
  TripItineraryDay,
  TripCustomField,
  TripPolicy,
  CustomFieldType,
  DiscountValueType,
  DiscountStackingMode,
  TripDiscounts
} from '../../types/trip';
import { calculateTripPricing, formatDiscountValue } from '../../types/pricing';
import { api, SESSION_STORAGE_KEY } from '../../services/api';
import type { AuthSession } from '../../types/auth';
import { fileToOptimizedDataUrl } from '../../utils/imageUtils';
import { TripPreviewModal } from './TripPreviewModal';

export const ACTIVE_TRIP_DRAFT_STORAGE_KEY = 'northbound_active_trip_draft_v1';

export function saveActiveTripDraftPointer(tripId: string, step: 1 | 2 | 3 | 4 | 5): void {
  try {
    sessionStorage.setItem(ACTIVE_TRIP_DRAFT_STORAGE_KEY, JSON.stringify({ tripId, step }));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearActiveTripDraftPointer(): void {
  try {
    sessionStorage.removeItem(ACTIVE_TRIP_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function getAuthTokenForKeepalive(): string | null {
  try {
    const raw =
      sessionStorage.getItem(SESSION_STORAGE_KEY) ||
      localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    return parsed?.token || null;
  } catch {
    return null;
  }
}

interface TripFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (trip: Trip, persistedTripId?: string | null) => Promise<void> | void;
  onDraftSynced?: (savedDraft: Trip) => void;
  initialTrip?: Trip | null;
  initialStep?: 1 | 2 | 3 | 4 | 5;
  restoredFromRefresh?: boolean;
}

const QUESTION_PRESETS: {
  label: string;
  type: CustomFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
}[] = [
  {
    label: 'CNIC / Passport Number',
    type: 'short_text',
    required: true,
    placeholder: '35201-xxxxxxx-x or Passport ID'
  },
  {
    label: 'Emergency Contact Person & Phone',
    type: 'short_text',
    required: true,
    placeholder: 'e.g. Brother: Ali (+92 300 0000000)'
  },
  {
    label: 'Preferred Islamabad Pickup Point',
    type: 'dropdown',
    required: true,
    options: ['Islamabad Airport (ISB)', 'Centaurus Mall F-8', 'I-8 Markaz Habibi', 'Faizabad Terminal']
  },
  {
    label: 'Gear Rental Needed',
    type: 'checkboxes',
    required: false,
    options: ['Sleeping Bag', 'Trekking Poles', 'Thermal Gloves']
  },
  {
    label: 'Date of Birth',
    type: 'date',
    required: false
  },
  {
    label: 'CNIC / Passport Scan Upload',
    type: 'file_upload',
    required: false
  },
  {
    label: 'Prior Trekking / Medical Notes',
    type: 'long_text',
    required: false,
    placeholder: 'Mention any previous treks or medical conditions...'
  },
  {
    label: 'Gender',
    type: 'multiple_choice',
    required: true,
    options: ['Male', 'Female', 'Prefer not to say']
  },
  {
    label: 'Age',
    type: 'short_text',
    required: true,
    placeholder: 'e.g. 24'
  },
  {
    label: 'Group Name',
    type: 'short_text',
    required: false,
    placeholder: 'e.g. Solo Traveler or Friends Group Name'
  },
  {
    label: 'Anything You Want Us to Know',
    type: 'long_text',
    required: false,
    placeholder: 'Any medical conditions, preferences, or notes for our team...'
  },
  {
    label: 'How You Got to Know About Us',
    type: 'dropdown',
    required: false,
    options: [
      'Instagram',
      'Friend / Family Referral',
      'WhatsApp',
      'Facebook',
      'TikTok',
      'Google / Website',
      'Returning Traveler',
      'Other'
    ]
  }
];

const DEFAULT_POLICY_ID = 'trip-policy-pdf';
const DEFAULT_POLICY_TITLE = 'Trip Policies & Details';
const DEFAULT_POLICY_ACK_LABEL = 'I have read and agree to all trip policies and details.';
const MAX_POLICY_PDF_BYTES = 3 * 1024 * 1024;
const MAX_COVER_PHOTOS = 10;

function extractCoverImages(trip?: Trip | null): string[] {
  if (!trip) return [];
  const raw = [trip.image, ...(trip.additionalImages || [])];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= MAX_COVER_PHOTOS) break;
  }
  return out;
}

function extractPolicyState(list?: TripPolicy[]): {
  policyId: string;
  pdfUrl: string;
  pdfName: string;
  required: boolean;
  checkboxLabel: string;
  legacyPolicies: TripPolicy[];
} {
  const items = Array.isArray(list) ? list : [];
  const primary = items.find(
    (p) => Boolean(p.pdfUrl) || p.id === DEFAULT_POLICY_ID || Boolean(p.checkboxLabel)
  );
  const legacyPolicies = primary ? items.filter((p) => p !== primary) : [...items];
  return {
    policyId: primary?.id || DEFAULT_POLICY_ID,
    pdfUrl: primary?.pdfUrl || '',
    pdfName: primary?.pdfName || '',
    required: primary ? Boolean(primary.required) : false,
    checkboxLabel: primary?.checkboxLabel || DEFAULT_POLICY_ACK_LABEL,
    legacyPolicies
  };
}

function hasChoices(type: CustomFieldType): boolean {
  return type === 'multiple_choice' || type === 'checkboxes' || type === 'dropdown' || type === 'select';
}

export const TripFormModal: React.FC<TripFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDraftSynced,
  initialTrip,
  initialStep = 1,
  restoredFromRefresh = false
}) => {
  const isEditing = !!initialTrip;
  const isAutoSaveEnabled = !initialTrip || initialTrip.status === 'Draft';

  const [title, setTitle] = useState(initialTrip?.title || '');
  const [destination, setDestination] = useState(initialTrip?.destination || '');
  const [location, setLocation] = useState(initialTrip?.location || '');
  const [season, setSeason] = useState<TripSeason>(initialTrip?.season || 'autumn-winter');
  const [departureDate, setDepartureDate] = useState(initialTrip?.departureDate || '');
  const [returnDate, setReturnDate] = useState(initialTrip?.returnDate || '');
  const [duration, setDuration] = useState(initialTrip?.duration || '7 Days / 6 Nights');
  const [datesDisplay, setDatesDisplay] = useState(initialTrip?.dates || '');
  const [pricePerPerson, setPricePerPerson] = useState<number>(initialTrip?.pricePerPerson || 75000);
  const [status, setStatus] = useState<TripStatus>(initialTrip?.status || 'Draft');
  const [coverImages, setCoverImages] = useState<string[]>(() => extractCoverImages(initialTrip));
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [badge, setBadge] = useState(initialTrip?.badge || 'Open Registration');
  const [totalSeatsInput, setTotalSeatsInput] = useState<string>(
    initialTrip?.totalSeats && initialTrip.totalSeats > 0 ? String(initialTrip.totalSeats) : ''
  );
  const [registrationOpen, setRegistrationOpen] = useState<boolean>(
    initialTrip?.registrationOpen ?? true
  );
  const [earlyBirdEnabled, setEarlyBirdEnabled] = useState<boolean>(
    Boolean(initialTrip?.discounts?.earlyBird?.enabled)
  );
  const [earlyBirdType, setEarlyBirdType] = useState<DiscountValueType>(
    initialTrip?.discounts?.earlyBird?.type || 'fixed'
  );
  const [earlyBirdValue, setEarlyBirdValue] = useState<number>(
    initialTrip?.discounts?.earlyBird?.value ?? 5000
  );
  const [earlyBirdValidUntil, setEarlyBirdValidUntil] = useState<string>(
    initialTrip?.discounts?.earlyBird?.validUntil || ''
  );
  const [earlyBirdLabel, setEarlyBirdLabel] = useState<string>(
    initialTrip?.discounts?.earlyBird?.label || ''
  );
  const [groupDiscountEnabled, setGroupDiscountEnabled] = useState<boolean>(
    Boolean(initialTrip?.discounts?.group?.enabled)
  );
  const [groupMinParticipants, setGroupMinParticipants] = useState<number>(
    initialTrip?.discounts?.group?.minParticipants ?? 3
  );
  const [groupDiscountType, setGroupDiscountType] = useState<DiscountValueType>(
    initialTrip?.discounts?.group?.type || 'fixed'
  );
  const [groupDiscountValue, setGroupDiscountValue] = useState<number>(
    initialTrip?.discounts?.group?.value ?? 3000
  );
  const [groupDiscountLabel, setGroupDiscountLabel] = useState<string>(
    initialTrip?.discounts?.group?.label || ''
  );
  const [discountStackingMode, setDiscountStackingMode] = useState<DiscountStackingMode>(
    initialTrip?.discounts?.stackingMode || 'best'
  );
  const [description, setDescription] = useState(
    initialTrip?.description ||
      'A breathtaking guided expedition through northern Pakistan with experienced mountain leads, executive transport, and verified boutique hotels.'
  );

  // Device Upload & Custom Questionnaire States
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [customFields, setCustomFields] = useState<TripCustomField[]>(
    initialTrip?.customFields ? [...initialTrip.customFields] : []
  );
  const [whatsappGroupLink, setWhatsappGroupLink] = useState<string>(
    initialTrip?.whatsappGroupLink || ''
  );

  // Policies & Payment Configuration
  const [receiptUploadEnabled, setReceiptUploadEnabled] = useState<boolean>(
    initialTrip?.receiptUploadEnabled ?? true
  );
  const [receiptUploadRequired, setReceiptUploadRequired] = useState<boolean>(
    initialTrip?.receiptUploadRequired ?? false
  );
  const [paymentInstructions, setPaymentInstructions] = useState<string>(
    initialTrip?.paymentInstructions || ''
  );
  const initialPolicyState = extractPolicyState(initialTrip?.policies);
  const [policyId, setPolicyId] = useState<string>(initialPolicyState.policyId);
  const [policyPdfUrl, setPolicyPdfUrl] = useState<string>(initialPolicyState.pdfUrl);
  const [policyPdfName, setPolicyPdfName] = useState<string>(initialPolicyState.pdfName);
  const [policyAckRequired, setPolicyAckRequired] = useState<boolean>(initialPolicyState.required);
  const [policyAckLabel, setPolicyAckLabel] = useState<string>(initialPolicyState.checkboxLabel);
  const [uploadingPolicyPdf, setUploadingPolicyPdf] = useState(false);
  const [policyUploadError, setPolicyUploadError] = useState('');
  const [legacyPolicies, setLegacyPolicies] = useState<TripPolicy[]>(
    initialPolicyState.legacyPolicies
  );

  // Arrays
  const [activities, setActivities] = useState<string[]>(
    initialTrip?.activities && initialTrip.activities.length > 0
      ? initialTrip.activities
      : ['Guided Mountain Trekking', 'Cultural Heritage Walk', 'Scenic Photography']
  );

  const [highlights, setHighlights] = useState<string[]>(
    initialTrip?.highlights && initialTrip.highlights.length > 0
      ? initialTrip.highlights
      : [
          'Panoramic views of snow-capped peaks and glacial valleys',
          'Executive coaster / 4x4 mountain safari with licensed drivers',
          'Traditional cultural dinner and local folklore storytelling'
        ]
  );

  const [itinerary, setItinerary] = useState<TripItineraryDay[]>(
    initialTrip?.itinerary && initialTrip.itinerary.length > 0
      ? initialTrip.itinerary
      : [{ day: 1, title: '', description: '' }]
  );

  const [included, setIncluded] = useState<string[]>(
    initialTrip?.included && initialTrip.included.length > 0
      ? initialTrip.included
      : [
          'AC transport / 4x4 jeeps throughout the tour',
          'Hotel accommodation on twin sharing basis',
          'Breakfast & dinner daily',
          'Professional mountain expedition guide'
        ]
  );

  const [excluded, setExcluded] = useState<string[]>(
    initialTrip?.excluded && initialTrip.excluded.length > 0
      ? initialTrip.excluded
      : [
          'Personal gear and laundry charges',
          'Boating and optional activity tickets',
          'Personal insurance and medical expenses'
        ]
  );

  const [instructions, setInstructions] = useState<string[]>(
    initialTrip?.instructions && initialTrip.instructions.length > 0
      ? initialTrip.instructions
      : [
          'Bring warm layered clothing and sturdy walking boots.',
          'Carry original CNIC or Passport for checkpoints.'
        ]
  );

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(initialStep);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [draftSaveState, setDraftSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    restoredFromRefresh ? 'saved' : 'idle'
  );
  const [lastSavedAt, setLastSavedAt] = useState<string>(restoredFromRefresh ? 'Restored' : '');
  const [draftSaveError, setDraftSaveError] = useState('');

  const draftIdRef = useRef<string | null>(initialTrip?.id ?? null);
  const saveInFlightRef = useRef(false);
  const pendingSaveRef = useRef(false);
  const isDirtyRef = useRef(false);
  const hydratedRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const latestStepRef = useRef<1 | 2 | 3 | 4 | 5>(initialStep);
  const latestBuildTripRef = useRef<((overrideStatus?: TripStatus) => Trip) | null>(null);

  useEffect(() => {
    latestStepRef.current = step;
    if (isOpen && isAutoSaveEnabled && draftIdRef.current) {
      saveActiveTripDraftPointer(draftIdRef.current, step);
    }
  }, [step, isOpen, isAutoSaveEnabled]);

  useEffect(() => {
    if (!isOpen) return;
    hydratedRef.current = false;
    isDirtyRef.current = false;
    draftIdRef.current = initialTrip?.id ?? null;
    setStep(initialStep);
    setDraftSaveState(restoredFromRefresh ? 'saved' : 'idle');
    setLastSavedAt(restoredFromRefresh ? 'Restored' : '');
    setDraftSaveError('');
    setIsSubmitting(false);
    setError('');
    setTitle(initialTrip?.title || '');
    setDestination(initialTrip?.destination || '');
    setLocation(initialTrip?.location || '');
    setSeason(initialTrip?.season || 'autumn-winter');
    setDepartureDate(initialTrip?.departureDate || '');
    setReturnDate(initialTrip?.returnDate || '');
    setDuration(initialTrip?.duration || '7 Days / 6 Nights');
    setDatesDisplay(initialTrip?.dates || '');
    setPricePerPerson(initialTrip?.pricePerPerson ?? 75000);
    setStatus(initialTrip?.status || 'Draft');
    setCoverImages(extractCoverImages(initialTrip));
    setImageUrlInput('');
    setUploadingImage(false);
    setUploadProgressText('');
    setUploadError('');
    setBadge(initialTrip?.badge || 'Open Registration');
    setTotalSeatsInput(
      initialTrip?.totalSeats && initialTrip.totalSeats > 0 ? String(initialTrip.totalSeats) : ''
    );
    setRegistrationOpen(initialTrip?.registrationOpen ?? true);
    setDescription(
      initialTrip?.description ||
        'A breathtaking guided expedition through northern Pakistan with experienced mountain leads, executive transport, and verified boutique hotels.'
    );
    setCustomFields(initialTrip?.customFields ? [...initialTrip.customFields] : []);
    setWhatsappGroupLink(initialTrip?.whatsappGroupLink || '');
    setReceiptUploadEnabled(initialTrip?.receiptUploadEnabled ?? true);
    setReceiptUploadRequired(initialTrip?.receiptUploadRequired ?? false);
    setPaymentInstructions(initialTrip?.paymentInstructions || '');
    const syncedPolicy = extractPolicyState(initialTrip?.policies);
    setPolicyId(syncedPolicy.policyId);
    setPolicyPdfUrl(syncedPolicy.pdfUrl);
    setPolicyPdfName(syncedPolicy.pdfName);
    setPolicyAckRequired(syncedPolicy.required);
    setPolicyAckLabel(syncedPolicy.checkboxLabel);
    setUploadingPolicyPdf(false);
    setPolicyUploadError('');
    setLegacyPolicies(syncedPolicy.legacyPolicies);
    setActivities(
      initialTrip?.activities && initialTrip.activities.length > 0
        ? initialTrip.activities
        : ['Guided Mountain Trekking', 'Cultural Heritage Walk', 'Scenic Photography']
    );
    setHighlights(
      initialTrip?.highlights && initialTrip.highlights.length > 0
        ? initialTrip.highlights
        : [
            'Panoramic views of snow-capped peaks and glacial valleys',
            'Executive coaster / 4x4 mountain safari with licensed drivers',
            'Traditional cultural dinner and local folklore storytelling'
          ]
    );
    setItinerary(
      initialTrip?.itinerary && initialTrip.itinerary.length > 0
        ? initialTrip.itinerary
        : [{ day: 1, title: '', description: '' }]
    );
    setIncluded(
      initialTrip?.included && initialTrip.included.length > 0
        ? initialTrip.included
        : [
            'AC transport / 4x4 jeeps throughout the tour',
            'Hotel accommodation on twin sharing basis',
            'Breakfast & dinner daily',
            'Professional mountain expedition guide'
          ]
    );
    setExcluded(
      initialTrip?.excluded && initialTrip.excluded.length > 0
        ? initialTrip.excluded
        : [
            'Personal gear and laundry charges',
            'Boating and optional activity tickets',
            'Personal insurance and medical expenses'
          ]
    );
    setInstructions(
      initialTrip?.instructions && initialTrip.instructions.length > 0
        ? initialTrip.instructions
        : [
            'Bring warm layered clothing and sturdy walking boots.',
            'Carry original CNIC or Passport for checkpoints.'
          ]
    );
  }, [isOpen, initialTrip]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !previewOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, previewOpen, onClose]);

  const [error, setError] = useState('');

  const handleDepartureChange = (val: string) => {
    setDepartureDate(val);
    if (val && returnDate) {
      updateDatesDisplay(val, returnDate);
    }
  };

  const handleReturnChange = (val: string) => {
    setReturnDate(val);
    if (departureDate && val) {
      updateDatesDisplay(departureDate, val);
    }
  };

  const updateDatesDisplay = (start: string, end: string) => {
    try {
      const d1 = new Date(start);
      const d2 = new Date(end);
      const diffTime = Math.abs(d2.getTime() - d1.getTime());
      const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1);
      setDuration(`${diffDays} Days / ${Math.max(0, diffDays - 1)} Nights`);
      const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
      setDatesDisplay(`${d1.toLocaleDateString('en-US', options)} - ${d2.toLocaleDateString('en-US', options)}`);
    } catch {
      // fallback
    }
  };

  const handleDeviceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setUploadError('');
    const remainingSlots = MAX_COVER_PHOTOS - coverImages.length;
    if (remainingSlots <= 0) {
      setUploadError(`You can upload up to ${MAX_COVER_PHOTOS} cover photos per trip.`);
      e.target.value = '';
      return;
    }

    const batch = files.slice(0, remainingSlots);
    const wasTruncated = files.length > remainingSlots;

    setUploadingImage(true);
    try {
      const uploadedUrls: string[] = [];
      for (let i = 0; i < batch.length; i++) {
        setUploadProgressText(`Uploading ${i + 1} of ${batch.length}...`);
        const file = batch[i];
        const optimizedDataUrl = await fileToOptimizedDataUrl(file, 1200, 0.82);
        const uploaded = await api.uploadAdminMedia(optimizedDataUrl, file.name);
        uploadedUrls.push(uploaded.url);
      }
      setCoverImages((prev) => {
        const seen = new Set(prev);
        const next = [...prev];
        for (const url of uploadedUrls) {
          if (!seen.has(url)) {
            seen.add(url);
            next.push(url);
          }
        }
        return next.slice(0, MAX_COVER_PHOTOS);
      });
      if (wasTruncated) {
        setUploadError(`Added ${batch.length} photo(s). Maximum of ${MAX_COVER_PHOTOS} cover photos reached.`);
      }
    } catch {
      setUploadError('Failed to upload one or more images. Please choose JPG, PNG, or WEBP files.');
    } finally {
      setUploadingImage(false);
      setUploadProgressText('');
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    setUploadError('');
    if (coverImages.length >= MAX_COVER_PHOTOS) {
      setUploadError(`You can add up to ${MAX_COVER_PHOTOS} cover photos per trip.`);
      return;
    }
    if (coverImages.includes(trimmed)) {
      setUploadError('This image URL is already in the cover photo list.');
      return;
    }
    setCoverImages((prev) => [...prev, trimmed]);
    setImageUrlInput('');
  };

  const setPrimaryCover = (index: number) => {
    if (index <= 0 || index >= coverImages.length) return;
    setCoverImages((prev) => {
      const selected = prev[index];
      return [selected, ...prev.filter((_, i) => i !== index)];
    });
  };

  const moveCoverImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= coverImages.length) return;
    setCoverImages((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeCoverImage = (index: number) => {
    setCoverImages((prev) => prev.filter((_, i) => i !== index));
  };

  // Custom Fields Helpers
  const addCustomQuestion = (preset?: Partial<TripCustomField>) => {
    const fieldType = preset?.type || 'short_text';
    const newField: TripCustomField = {
      id: `cf-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      label: preset?.label || 'New Question',
      type: fieldType,
      required: preset?.required ?? false,
      placeholder: preset?.placeholder || '',
      helpText: preset?.helpText || '',
      options: preset?.options || (hasChoices(fieldType) ? ['Option 1', 'Option 2'] : undefined)
    };
    setCustomFields((prev) => [...prev, newField]);
  };

  const removeCustomQuestion = (index: number) => {
    setCustomFields((prev) => prev.filter((_, i) => i !== index));
  };

  const duplicateCustomQuestion = (index: number) => {
    setCustomFields((prev) => {
      const target = prev[index];
      const copy: TripCustomField = {
        ...target,
        id: `cf-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        label: `${target.label} (Copy)`,
        options: target.options ? [...target.options] : undefined
      };
      const next = [...prev];
      next.splice(index + 1, 0, copy);
      return next;
    });
  };

  const moveCustomQuestion = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= customFields.length) return;
    setCustomFields((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(targetIdx, 0, item);
      return next;
    });
  };

  const updateCustomQuestion = (index: number, updates: Partial<TripCustomField>) => {
    setCustomFields((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], ...updates };
      return updated;
    });
  };

  // Policies Helpers
  const handlePolicyPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPolicyUploadError('');
    const isPdf =
      file.type.toLowerCase() === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setPolicyUploadError('Please select a valid PDF (.pdf) file.');
      e.target.value = '';
      return;
    }
    if (file.size === 0 || file.size > MAX_POLICY_PDF_BYTES) {
      setPolicyUploadError('Policy PDF must be between 1 byte and 3 MB.');
      e.target.value = '';
      return;
    }

    setUploadingPolicyPdf(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const raw = typeof reader.result === 'string' ? reader.result : '';
          if (!raw) {
            reject(new Error('Could not read the selected PDF file.'));
            return;
          }
          const normalized = raw.startsWith('data:application/pdf;base64,')
            ? raw
            : raw.replace(/^data:[^;]*;base64,/i, 'data:application/pdf;base64,');
          resolve(normalized);
        };
        reader.onerror = () => reject(new Error('Could not read the selected PDF file.'));
        reader.readAsDataURL(file);
      });

      const uploaded = await api.uploadAdminMedia(dataUrl, file.name);
      setPolicyPdfUrl(uploaded.url);
      setPolicyPdfName(file.name);
      setPolicyAckRequired(true);
      if (!policyAckLabel.trim()) {
        setPolicyAckLabel(DEFAULT_POLICY_ACK_LABEL);
      }
    } catch (err) {
      setPolicyUploadError(
        err instanceof Error ? err.message : 'Failed to upload policy PDF. Please try again.'
      );
    } finally {
      setUploadingPolicyPdf(false);
      e.target.value = '';
    }
  };

  const removeLegacyPolicy = (index: number) => {
    setLegacyPolicies((prev) => prev.filter((_, i) => i !== index));
  };

  // Itinerary Helpers
  const addItineraryDay = () => {
    const nextDay = itinerary.length + 1;
    setItinerary([
      ...itinerary,
      { day: nextDay, title: `Day ${nextDay} Itinerary`, description: 'Detailed itinerary plan...' }
    ]);
  };

  const removeItineraryDay = (index: number) => {
    const updated = itinerary.filter((_, i) => i !== index).map((item, idx) => ({ ...item, day: idx + 1 }));
    setItinerary(updated);
  };

  const updateItineraryDay = (index: number, field: 'title' | 'description', value: string) => {
    const updated = [...itinerary];
    updated[index][field] = value;
    setItinerary(updated);
  };

  const buildTripObject = (overrideStatus?: TripStatus): Trip => {
    const finalStatus = overrideStatus ?? status;
    const formattedPrice = `PKR ${pricePerPerson.toLocaleString()}`;
    const parsedSeats = Number(totalSeatsInput);
    const totalSeats = Number.isInteger(parsedSeats) && parsedSeats > 0 ? parsedSeats : 0;
    const bookedSeats = initialTrip?.bookedSeats || 0;
    const unlimitedCapacity = totalSeats <= 0;
    const spotsLeft = unlimitedCapacity ? null : Math.max(0, totalSeats - bookedSeats);

    let badgeColor = 'bg-slate-100 text-slate-800 border-slate-200';
    if (badge.toLowerCase().includes('fast')) badgeColor = 'bg-amber-50 text-amber-800 border-amber-200';
    if (badge.toLowerCase().includes('guaranteed') || badge.toLowerCase().includes('open'))
      badgeColor = 'bg-emerald-50 text-emerald-800 border-emerald-200';

    return {
      id: initialTrip?.id || `trip-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: title.trim(),
      destination: destination.trim(),
      location: location.trim() || `${destination.trim()} · Northern Pakistan`,
      season,
      dates: datesDisplay || `${departureDate} - ${returnDate}`,
      departureDate: departureDate || new Date().toISOString().split('T')[0],
      returnDate: returnDate || new Date().toISOString().split('T')[0],
      duration,
      pricePerPerson,
      formattedPrice,
      price: formattedPrice,
      groupSize: unlimitedCapacity ? 'Open Registration' : `Max ${totalSeats} participants`,
      totalSeats,
      bookedSeats,
      spotsLeft,
      unlimitedCapacity,
      registrationOpen,
      badge,
      badgeColor,
      image: coverImages[0] || '',
      fallbackImage: '',
      additionalImages: coverImages.slice(1),
      description,
      activities: activities.map((a) => a.trim()).filter(Boolean),
      highlights: highlights.filter((h) => h.trim().length > 0),
      itinerary,
      included: included.filter((i) => i.trim().length > 0),
      excluded: excluded.filter((i) => i.trim().length > 0),
      instructions: instructions.filter((i) => i.trim().length > 0),
      policies: [
        ...(policyPdfUrl || policyAckRequired
          ? [
              {
                id: policyId || DEFAULT_POLICY_ID,
                title: DEFAULT_POLICY_TITLE,
                content: '',
                checkboxLabel: policyAckLabel.trim() || DEFAULT_POLICY_ACK_LABEL,
                required: policyAckRequired,
                ...(policyPdfUrl
                  ? { pdfUrl: policyPdfUrl, pdfName: policyPdfName || 'Trip-Policies.pdf' }
                  : {})
              }
            ]
          : []),
        ...legacyPolicies.filter((p) => p.title.trim().length > 0 || p.content.trim().length > 0)
      ],
      receiptUploadEnabled,
      receiptUploadRequired: receiptUploadEnabled ? receiptUploadRequired : false,
      paymentInstructions: paymentInstructions.trim() || undefined,
      activeFormVersionId: initialTrip?.activeFormVersionId,
      activeFormVersionNumber: initialTrip?.activeFormVersionNumber ?? 1,
      customFields: customFields.filter((f) => f.label.trim().length > 0),
      whatsappGroupLink: whatsappGroupLink.trim() || undefined,
      discounts: (() => {
        if (!earlyBirdEnabled && !groupDiscountEnabled) return undefined;
        const d: TripDiscounts = { stackingMode: discountStackingMode };
        if (earlyBirdEnabled) {
          d.earlyBird = {
            enabled: true,
            type: earlyBirdType,
            value: Number(earlyBirdValue) || 0,
            validUntil: earlyBirdValidUntil.trim(),
            ...(earlyBirdLabel.trim() ? { label: earlyBirdLabel.trim() } : {})
          };
        }
        if (groupDiscountEnabled) {
          d.group = {
            enabled: true,
            minParticipants: Math.max(2, Math.floor(Number(groupMinParticipants) || 2)),
            type: groupDiscountType,
            value: Number(groupDiscountValue) || 0,
            ...(groupDiscountLabel.trim() ? { label: groupDiscountLabel.trim() } : {})
          };
        }
        return d;
      })(),
      status: finalStatus,
      createdAt: initialTrip?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    if (status === 'Published') {
      if (!title.trim()) {
        setError('Trip title is required.');
        setStep(1);
        return;
      }
      if (!destination.trim()) {
        setError('Destination name is required.');
        setStep(1);
        return;
      }
      if (!departureDate || !returnDate) {
        setError('Departure date and return date are required.');
        setStep(1);
        return;
      }
      if (pricePerPerson < 0 || !Number.isFinite(pricePerPerson)) {
        setError('Price per person must be a valid non-negative number.');
        setStep(1);
        return;
      }
      if (coverImages.length === 0) {
        setError('Please upload or add at least one cover photo for this trip.');
        setStep(2);
        return;
      }
    } else {
      if (pricePerPerson < 0 || !Number.isFinite(pricePerPerson)) {
        setError('Price per person must be a valid non-negative number.');
        setStep(1);
        return;
      }
    }

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    setIsSubmitting(true);
    try {
      let waitCount = 0;
      while (saveInFlightRef.current && waitCount < 40) {
        await new Promise((r) => setTimeout(r, 100));
        waitCount++;
      }

      const payload = buildTripObject();
      if (!payload.title) {
        payload.title = 'Untitled Draft Expedition';
      }
      await onSave(payload, draftIdRef.current);
      isDirtyRef.current = false;
      clearActiveTripDraftPointer();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save trip. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  latestBuildTripRef.current = buildTripObject;

  const persistDraft = useCallback(
    async (force = false) => {
      if (!isAutoSaveEnabled && !force) return;
      if (saveInFlightRef.current) {
        pendingSaveRef.current = true;
        return;
      }
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      const builder = latestBuildTripRef.current;
      if (!builder) return;

      saveInFlightRef.current = true;
      setDraftSaveState('saving');
      setDraftSaveError('');

      try {
        const draftPayload = builder('Draft');
        if (!draftPayload.title) {
          draftPayload.title = 'Untitled Draft Expedition';
        }

        let savedDraft: Trip;
        if (draftIdRef.current) {
          savedDraft = await api.updateAdminTrip(draftIdRef.current, draftPayload);
        } else {
          savedDraft = await api.createAdminTrip(draftPayload);
          draftIdRef.current = savedDraft.id;
        }

        saveActiveTripDraftPointer(savedDraft.id, latestStepRef.current);
        isDirtyRef.current = false;
        setDraftSaveState('saved');
        setLastSavedAt(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
        onDraftSynced?.(savedDraft);
      } catch (err) {
        setDraftSaveState('error');
        setDraftSaveError(err instanceof Error ? err.message : 'Could not auto-save draft.');
      } finally {
        saveInFlightRef.current = false;
        if (pendingSaveRef.current) {
          pendingSaveRef.current = false;
          void persistDraft(force);
        }
      }
    },
    [isAutoSaveEnabled, onDraftSynced]
  );

  // Debounced auto-save whenever form fields change on a new trip or Draft trip
  useEffect(() => {
    if (!isOpen || !isAutoSaveEnabled) return;
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      return;
    }
    isDirtyRef.current = true;
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      void persistDraft(false);
    }, 900);

    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [
    isOpen,
    isAutoSaveEnabled,
    persistDraft,
    title,
    destination,
    location,
    season,
    departureDate,
    returnDate,
    duration,
    datesDisplay,
    pricePerPerson,
    status,
    coverImages,
    badge,
    totalSeatsInput,
    registrationOpen,
    earlyBirdEnabled,
    earlyBirdType,
    earlyBirdValue,
    earlyBirdValidUntil,
    earlyBirdLabel,
    groupDiscountEnabled,
    groupMinParticipants,
    groupDiscountType,
    groupDiscountValue,
    groupDiscountLabel,
    discountStackingMode,
    description,
    customFields,
    whatsappGroupLink,
    receiptUploadEnabled,
    receiptUploadRequired,
    paymentInstructions,
    policyId,
    policyPdfUrl,
    policyPdfName,
    policyAckRequired,
    policyAckLabel,
    legacyPolicies,
    activities,
    highlights,
    itinerary,
    included,
    excluded,
    instructions
  ]);

  // Best-effort keepalive flush on browser refresh / tab close
  useEffect(() => {
    if (!isOpen || !isAutoSaveEnabled) return;
    const handleBeforeUnload = () => {
      if (draftIdRef.current) {
        saveActiveTripDraftPointer(draftIdRef.current, latestStepRef.current);
      }
      if (!isDirtyRef.current || !latestBuildTripRef.current) return;
      const token = getAuthTokenForKeepalive();
      if (!token) return;
      const payload = latestBuildTripRef.current('Draft');
      if (!payload.title) {
        payload.title = 'Untitled Draft Expedition';
      }
      const url = draftIdRef.current
        ? `/api/admin/trips/${encodeURIComponent(draftIdRef.current)}`
        : '/api/admin/trips';
      const method = draftIdRef.current ? 'PUT' : 'POST';
      try {
        void fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload),
          keepalive: true
        });
      } catch {
        // Ignore network errors during unload
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isOpen, isAutoSaveEnabled]);

  const handleDismiss = () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    clearActiveTripDraftPointer();
    onClose();
  };

  if (!isOpen) return null;

  return createPortal(
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/70 backdrop-blur-sm overflow-hidden">
        <div className="relative w-full max-w-4xl max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] md:max-h-[92dvh] bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200/80 flex flex-col overflow-hidden font-poppins">
          {/* Modal Header */}
          <div className="flex-shrink-0 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 bg-white space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-volkhov font-bold text-lg sm:text-2xl text-slate-900 truncate">
                    {isEditing ? `Edit Trip: ${initialTrip?.title}` : 'Create New Trip'}
                  </h3>
                  {isEditing && (
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold shrink-0">
                      Form v{initialTrip?.activeFormVersionNumber ?? 1}
                    </span>
                  )}
                  {isAutoSaveEnabled && draftSaveState === 'saving' && (
                    <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium shrink-0">
                      <span className="w-3 h-3 border-2 border-slate-500 border-t-transparent rounded-full animate-spin" />
                      <span>Saving draft...</span>
                    </span>
                  )}
                  {isAutoSaveEnabled && draftSaveState === 'saved' && (
                    <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>
                        {lastSavedAt === 'Restored'
                          ? 'Draft restored'
                          : `Draft saved${lastSavedAt ? ` · ${lastSavedAt}` : ''}`}
                      </span>
                    </span>
                  )}
                  {isAutoSaveEnabled && draftSaveState === 'error' && (
                    <button
                      type="button"
                      onClick={() => void persistDraft(true)}
                      title={draftSaveError}
                      className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold shrink-0 hover:bg-rose-100"
                    >
                      <AlertCircle className="w-3 h-3" />
                      <span>Draft save failed · Retry</span>
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Step {step} of 5 —{' '}
                  {totalSeatsInput && Number(totalSeatsInput) > 0
                    ? `Seat cap: ${totalSeatsInput}`
                    : 'Open capacity'}
                  {' · '}
                  {registrationOpen ? 'Accepting responses' : 'Responses closed'}
                </p>
              </div>

              <div className="flex items-center space-x-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Preview Trip</span>
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label="Close modal"
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* 5-Step Progress Stepper */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 sm:gap-2">
              {[
                { id: 1 as const, label: '1. Basics & Dates' },
                { id: 2 as const, label: '2. Cover Photos' },
                { id: 3 as const, label: '3. Activities & Plan' },
                { id: 4 as const, label: '4. Form Builder' },
                { id: 5 as const, label: '5. Policies & Pay' }
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStep(item.id)}
                  className={`px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl text-[11px] sm:text-xs font-semibold text-left transition-all border truncate ${
                    step === item.id
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : step > item.id
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Modal Body */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5 space-y-6">
            {error && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form id="trip-form" onSubmit={handleSubmit} className="space-y-6">
              {/* STEP 1: BASICS & DATES */}
              <div className={step === 1 ? 'space-y-6' : 'hidden'}>
                <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    1. Basic Expedition Information
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Trip Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g. Autumn in Hunza & Khunjerab Pass"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Destination *
                      </label>
                      <input
                        type="text"
                        required
                        value={destination}
                        onChange={(e) => setDestination(e.target.value)}
                        placeholder="e.g. Hunza Valley, Skardu"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Location Subtitle
                      </label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. Gilgit-Baltistan · Karakoram Highway"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Season Category
                      </label>
                      <select
                        value={season}
                        onChange={(e) => setSeason(e.target.value as TripSeason)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      >
                        <option value="autumn-winter">Autumn / Winter (Foliage &amp; Snow)</option>
                        <option value="spring-summer">Spring / Summer (Blossom &amp; Green Valleys)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Trip Status
                      </label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as TripStatus)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      >
                        <option value="Draft">Draft (Admin Only)</option>
                        <option value="Published">Published (Live on Public Website)</option>
                        <option value="Archived">Archived (Hidden from Public)</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Trip Description *
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      2. Dates, Pricing &amp; Registration Access
                    </h4>
                    <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-semibold">
                      <InfinityIcon className="w-3.5 h-3.5" />
                      <span>
                        {totalSeatsInput && Number(totalSeatsInput) > 0
                          ? `Seat Cap: ${totalSeatsInput}`
                          : 'Unlimited Capacity'}
                      </span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Departure Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={departureDate}
                        onChange={(e) => handleDepartureChange(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Return Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={returnDate}
                        onChange={(e) => handleReturnChange(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Duration Text
                      </label>
                      <input
                        type="text"
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                        placeholder="e.g. 8 Days / 7 Nights"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Price Per Person (PKR) *
                      </label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={pricePerPerson}
                        onChange={(e) => setPricePerPerson(Number(e.target.value))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Badge Label
                      </label>
                      <input
                        type="text"
                        value={badge}
                        onChange={(e) => setBadge(e.target.value)}
                        placeholder="e.g. Open Registration"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Public Date Label
                      </label>
                      <input
                        type="text"
                        value={datesDisplay}
                        onChange={(e) => setDatesDisplay(e.target.value)}
                        placeholder="e.g. Oct 18 - Oct 25, 2026"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Seat Cap (Optional)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={totalSeatsInput}
                        onChange={(e) => setTotalSeatsInput(e.target.value)}
                        placeholder="Leave blank for Unlimited"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      />
                    </div>

                    <div className="sm:col-span-2 flex items-center">
                      <label className="flex items-center space-x-3 cursor-pointer bg-white px-4 py-2.5 rounded-xl border border-slate-200 w-full">
                        <input
                          type="checkbox"
                          checked={registrationOpen}
                          onChange={(e) => setRegistrationOpen(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300 text-slate-900"
                        />
                        <div>
                          <span className="text-xs font-semibold text-slate-900 block">
                            Accepting Responses (Registration Open)
                          </span>
                          <span className="text-[11px] text-slate-500">
                            Uncheck to pause new form submissions while keeping the trip visible.
                          </span>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Discounts & Offers Configuration */}
                <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-2">
                        <Tag className="w-4 h-4 text-emerald-700" />
                        <span>3. Discounts &amp; Offers (Optional)</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Configure Early Bird or Group Discounts. Applied automatically on checkout and verified server-side.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Early Bird Discount Card */}
                    <div
                      className={`p-4 rounded-xl border transition-colors space-y-3 ${
                        earlyBirdEnabled
                          ? 'bg-white border-emerald-300 shadow-xs'
                          : 'bg-white/60 border-slate-200'
                      }`}
                    >
                      <label className="flex items-center justify-between cursor-pointer">
                        <div className="flex items-center space-x-2.5">
                          <input
                            type="checkbox"
                            checked={earlyBirdEnabled}
                            onChange={(e) => setEarlyBirdEnabled(e.target.checked)}
                            className="w-4 h-4 rounded border-slate-300 text-emerald-700"
                          />
                          <div>
                            <span className="text-xs font-bold text-slate-900 block">
                              Early Bird Discount
                            </span>
                            <span className="text-[11px] text-slate-500">
                              Discount for travelers registering before a cutoff date
                            </span>
                          </div>
                        </div>
                      </label>

                      {earlyBirdEnabled && (
                        <div className="space-y-3 pt-2 border-t border-slate-100">
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Discount Type
                              </label>
                              <select
                                value={earlyBirdType}
                                onChange={(e) =>
                                  setEarlyBirdType(e.target.value as DiscountValueType)
                                }
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                              >
                                <option value="fixed">Fixed PKR Off</option>
                                <option value="percentage">Percentage (%)</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                {earlyBirdType === 'percentage' ? 'Percent Off (%)' : 'Amount Off (PKR)'}
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={earlyBirdType === 'percentage' ? 100 : undefined}
                                value={earlyBirdValue}
                                onChange={(e) => setEarlyBirdValue(Number(e.target.value))}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Valid Until (Inclusive, PKT) *
                              </label>
                              <input
                                type="date"
                                value={earlyBirdValidUntil}
                                onChange={(e) => setEarlyBirdValidUntil(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Offer Label (Optional)
                              </label>
                              <input
                                type="text"
                                value={earlyBirdLabel}
                                onChange={(e) => setEarlyBirdLabel(e.target.value)}
                                placeholder="e.g. Early Bird Offer"
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Group Discount Card */}
                    <div
                      className={`p-4 rounded-xl border transition-colors space-y-3 ${
                        groupDiscountEnabled
                          ? 'bg-white border-emerald-300 shadow-xs'
                          : 'bg-white/60 border-slate-200'
                      }`}
                    >
                      <label className="flex items-center justify-between cursor-pointer">
                        <div className="flex items-center space-x-2.5">
                          <input
                            type="checkbox"
                            checked={groupDiscountEnabled}
                            onChange={(e) => setGroupDiscountEnabled(e.target.checked)}
                            className="w-4 h-4 rounded border-slate-300 text-emerald-700"
                          />
                          <div>
                            <span className="text-xs font-bold text-slate-900 flex items-center space-x-1">
                              <span>Group Discount</span>
                              <Users className="w-3.5 h-3.5 text-slate-500" />
                            </span>
                            <span className="text-[11px] text-slate-500">
                              Discount per person when booking multiple seats together
                            </span>
                          </div>
                        </div>
                      </label>

                      {groupDiscountEnabled && (
                        <div className="space-y-3 pt-2 border-t border-slate-100">
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Min Travelers
                              </label>
                              <input
                                type="number"
                                min={2}
                                max={12}
                                value={groupMinParticipants}
                                onChange={(e) => setGroupMinParticipants(Number(e.target.value))}
                                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Type
                              </label>
                              <select
                                value={groupDiscountType}
                                onChange={(e) =>
                                  setGroupDiscountType(e.target.value as DiscountValueType)
                                }
                                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                              >
                                <option value="fixed">PKR Off</option>
                                <option value="percentage">% Off</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Value
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={groupDiscountType === 'percentage' ? 100 : undefined}
                                value={groupDiscountValue}
                                onChange={(e) => setGroupDiscountValue(Number(e.target.value))}
                                className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Offer Label (Optional)
                            </label>
                            <input
                              type="text"
                              value={groupDiscountLabel}
                              onChange={(e) => setGroupDiscountLabel(e.target.value)}
                              placeholder={`e.g. Group Discount (${Math.max(2, groupMinParticipants)}+ travelers)`}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Stacking Rule & Live Price Preview */}
                  {(earlyBirdEnabled || groupDiscountEnabled) && (
                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs text-emerald-950 space-y-1">
                        <div className="font-bold">Live Effective Per-Person Price Preview</div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                          <span>
                            Standard: <strong>PKR {(Number(pricePerPerson) || 0).toLocaleString()}</strong>
                          </span>
                          {earlyBirdEnabled && (
                            <span>
                              · Early Bird:{' '}
                              <strong>
                                PKR{' '}
                                {calculateTripPricing(pricePerPerson, 1, {
                                  earlyBird: {
                                    enabled: true,
                                    type: earlyBirdType,
                                    value: Number(earlyBirdValue) || 0,
                                    validUntil: ''
                                  }
                                }).finalPricePerPerson.toLocaleString()}
                              </strong>{' '}
                              ({formatDiscountValue(earlyBirdType, earlyBirdValue)})
                            </span>
                          )}
                          {groupDiscountEnabled && (
                            <span>
                              · Group ({Math.max(2, Math.floor(groupMinParticipants || 2))}+):{' '}
                              <strong>
                                PKR{' '}
                                {calculateTripPricing(
                                  pricePerPerson,
                                  Math.max(2, Math.floor(groupMinParticipants || 2)),
                                  {
                                    group: {
                                      enabled: true,
                                      minParticipants: Math.max(2, Math.floor(groupMinParticipants || 2)),
                                      type: groupDiscountType,
                                      value: Number(groupDiscountValue) || 0
                                    }
                                  }
                                ).finalPricePerPerson.toLocaleString()}
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>

                      {earlyBirdEnabled && groupDiscountEnabled && (
                        <div className="shrink-0">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-emerald-900 mb-1">
                            When Both Qualify
                          </label>
                          <select
                            value={discountStackingMode}
                            onChange={(e) =>
                              setDiscountStackingMode(e.target.value as DiscountStackingMode)
                            }
                            className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs font-semibold text-slate-900"
                          >
                            <option value="best">Apply Best Single Discount</option>
                            <option value="stack">Stack Both Discounts</option>
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* STEP 2: COVER PHOTOS */}
              <div className={step === 2 ? 'space-y-6' : 'hidden'}>
                <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-2">
                        <ImageIcon className="w-4 h-4 text-slate-700" />
                        <span>Trip Cover Photos</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Upload multiple photos. Instagram grid (4:5 / 1:1) and landscape photos are automatically framed without cropping.
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 shrink-0">
                      {coverImages.length} / {MAX_COVER_PHOTOS} photos
                    </span>
                  </div>

                  {uploadError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  {/* Multi-file upload dropzone */}
                  <div className="p-4 rounded-2xl border-2 border-dashed border-slate-300 bg-white hover:border-slate-400 transition-colors">
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                      <div className="flex items-center space-x-3 text-center sm:text-left">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0">
                          {uploadingImage ? (
                            <div className="w-5 h-5 border-2 border-slate-600 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Upload className="w-5 h-5" />
                          )}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            Upload Cover Photos from Device
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Select one or multiple JPG, PNG, WEBP images — saved securely to Northbound media storage
                          </div>
                        </div>
                      </div>

                      <label
                        className={`inline-flex items-center space-x-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-all active:scale-95 shrink-0 ${
                          uploadingImage || coverImages.length >= MAX_COVER_PHOTOS
                            ? 'opacity-50 cursor-not-allowed'
                            : 'cursor-pointer'
                        }`}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadProgressText || (uploadingImage ? 'Uploading...' : 'Browse Photos')}</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={uploadingImage || coverImages.length >= MAX_COVER_PHOTOS}
                          onChange={(e) => void handleDeviceImageUpload(e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Add Image by URL / Path */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Or Add Image URL / Path
                      </label>
                      <input
                        type="text"
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddImageUrl();
                          }
                        }}
                        placeholder="https://... or /photos/hunza-autumn.jpg"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddImageUrl}
                      disabled={!imageUrlInput.trim() || coverImages.length >= MAX_COVER_PHOTOS}
                      className="inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add URL</span>
                    </button>
                  </div>

                  {/* Cover Photo Grid */}
                  {coverImages.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-slate-300 bg-white text-center text-slate-400">
                      <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-60" />
                      <p className="text-xs font-medium text-slate-500">
                        No cover photos added yet. Upload photos or paste an image URL above.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {coverImages.map((url, idx) => (
                        <div
                          key={`${url}-${idx}`}
                          className={`group rounded-2xl overflow-hidden border bg-white shadow-xs flex flex-col ${
                            idx === 0 ? 'border-emerald-400 ring-2 ring-emerald-500/20' : 'border-slate-200'
                          }`}
                        >
                          <div className="relative aspect-[4/5] bg-slate-950 overflow-hidden">
                            <img
                              src={url}
                              alt=""
                              aria-hidden="true"
                              className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-50 brightness-75 pointer-events-none"
                            />
                            <img
                              src={url}
                              alt={`Cover photo ${idx + 1}`}
                              className="relative z-10 w-full h-full object-contain"
                            />
                            <span
                              className={`absolute top-2 left-2 z-20 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs ${
                                idx === 0
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-black/65 text-white'
                              }`}
                            >
                              {idx === 0 ? 'Primary Cover' : `Photo ${idx + 1}`}
                            </span>
                          </div>

                          <div className="p-2 flex items-center justify-between gap-1 border-t border-slate-100">
                            <div className="flex items-center space-x-1">
                              {idx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setPrimaryCover(idx)}
                                  className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-[10px] font-semibold transition-colors"
                                  title="Make Primary Cover"
                                >
                                  <Star className="w-3 h-3" />
                                  <span>Primary</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => moveCoverImage(idx, -1)}
                                disabled={idx === 0}
                                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30"
                                title="Move Left"
                              >
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveCoverImage(idx, 1)}
                                disabled={idx === coverImages.length - 1}
                                className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30"
                                title="Move Right"
                              >
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => removeCoverImage(idx)}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Remove Photo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* STEP 3: ACTIVITIES & ITINERARY */}
              <div className={step === 3 ? 'space-y-6' : 'hidden'}>
                <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-3">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Trip Activities (One per line)
                  </h4>
                  <textarea
                    rows={3}
                    value={activities.join('\n')}
                    onChange={(e) => setActivities(e.target.value.split('\n'))}
                    placeholder="e.g. Attabad Lake Boating&#10;Passu Suspension Bridge Hike&#10;Khunjerab Pass Safari"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>

                <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Day-by-Day Itinerary ({itinerary.length} Days)
                    </h4>
                    <button
                      type="button"
                      onClick={addItineraryDay}
                      className="inline-flex items-center space-x-1 text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Day</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {itinerary.map((day, idx) => (
                      <div
                        key={idx}
                        className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs space-y-2 relative"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-md">
                            Day {day.day}
                          </span>
                          {itinerary.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeItineraryDay(idx)}
                              className="text-slate-400 hover:text-rose-600 p-1"
                              title="Delete Day"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <input
                          type="text"
                          value={day.title}
                          onChange={(e) => updateItineraryDay(idx, 'title', e.target.value)}
                          placeholder="Day Title"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30"
                        />

                        <div className="space-y-1">
                          <textarea
                            rows={5}
                            value={day.description}
                            onChange={(e) => updateItineraryDay(idx, 'description', e.target.value)}
                            placeholder={
                              'Enter schedule line by line, e.g.:\n06:00 AM – Departure from Islamabad\n09:30 AM – Refreshment stop\n12:00 PM – Arrival & activities'
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 leading-relaxed"
                          />
                          <p className="text-[11px] text-slate-500">
                            One activity or timestamp per line — displayed line by line on the trip page.
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Inclusions, Exclusions &amp; Highlights
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        What&apos;s Included (One per line)
                      </label>
                      <textarea
                        rows={3}
                        value={included.join('\n')}
                        onChange={(e) => setIncluded(e.target.value.split('\n'))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        What&apos;s Excluded (One per line)
                      </label>
                      <textarea
                        rows={3}
                        value={excluded.join('\n')}
                        onChange={(e) => setExcluded(e.target.value.split('\n'))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Highlights (One per line)
                      </label>
                      <textarea
                        rows={3}
                        value={highlights.join('\n')}
                        onChange={(e) => setHighlights(e.target.value.split('\n'))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Traveler Guidelines (One per line)
                      </label>
                      <textarea
                        rows={3}
                        value={instructions.join('\n')}
                        onChange={(e) => setInstructions(e.target.value.split('\n'))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* STEP 4: GOOGLE FORMS-STYLE REGISTRATION FORM BUILDER */}
              <div className={step === 4 ? 'space-y-6' : 'hidden'}>
                <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-2">
                        <Sliders className="w-4 h-4 text-slate-700" />
                        <span>Custom Registration Form Builder</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Supports Short Answer, Long Answer, Multiple Choice, Checkboxes, Dropdown, Date, and File Upload.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => addCustomQuestion()}
                      className="inline-flex items-center space-x-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-xl shadow-xs transition-all active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Question</span>
                    </button>
                  </div>

                  {isEditing && initialTrip?.status === 'Published' && (
                    <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900">
                      <strong>Form Versioning Active:</strong> Editing this published form will automatically publish{' '}
                      <strong>Form v{(initialTrip?.activeFormVersionNumber ?? 1) + 1}</strong>. Existing registrations will preserve their original form version and answers.
                    </div>
                  )}

                  {/* Question Bank */}
                  <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-2">
                    <div className="flex items-center space-x-1.5 text-[11px] font-semibold text-slate-700">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>Question Bank (Click to Add):</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {QUESTION_PRESETS.map((preset, idx) => {
                        const alreadyAdded = customFields.some(
                          (f) => f.label.trim().toLowerCase() === preset.label.trim().toLowerCase()
                        );
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => addCustomQuestion(preset)}
                            className={`text-[11px] font-medium px-2.5 py-1 rounded-lg border transition-colors inline-flex items-center space-x-1 ${
                              alreadyAdded
                                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-200'
                            }`}
                          >
                            {alreadyAdded ? (
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Plus className="w-3 h-3 text-slate-500" />
                            )}
                            <span>{preset.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Questions List */}
                  {customFields.length === 0 ? (
                    <div className="p-6 text-center rounded-xl bg-white border border-dashed border-slate-300 space-y-2">
                      <p className="text-xs text-slate-500">
                        No custom questions added yet. Standard traveler contact fields (Full Name, Phone, Email) are always included.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {customFields.map((field, idx) => (
                        <div
                          key={field.id}
                          className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                            <span className="text-xs font-bold text-slate-700 flex items-center space-x-1.5">
                              <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] flex items-center justify-center font-mono">
                                {idx + 1}
                              </span>
                              <span>Question {idx + 1}</span>
                            </span>

                            <div className="flex items-center space-x-2">
                              <label className="flex items-center space-x-1.5 text-xs text-slate-700 cursor-pointer mr-2">
                                <input
                                  type="checkbox"
                                  checked={field.required}
                                  onChange={(e) => updateCustomQuestion(idx, { required: e.target.checked })}
                                  className="w-3.5 h-3.5 rounded border-slate-300 text-slate-900"
                                />
                                <span className="font-semibold">Compulsory</span>
                              </label>

                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveCustomQuestion(idx, -1)}
                                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                title="Move Up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === customFields.length - 1}
                                onClick={() => moveCustomQuestion(idx, 1)}
                                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                title="Move Down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => duplicateCustomQuestion(idx)}
                                className="p-1 text-slate-400 hover:text-slate-700"
                                title="Duplicate Question"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeCustomQuestion(idx)}
                                className="p-1 text-slate-400 hover:text-rose-600"
                                title="Delete Question"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2">
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Question Label *
                              </label>
                              <input
                                type="text"
                                value={field.label}
                                onChange={(e) => updateCustomQuestion(idx, { label: e.target.value })}
                                placeholder="Enter your question..."
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                Field Type
                              </label>
                              <select
                                value={field.type}
                                onChange={(e) => {
                                  const newType = e.target.value as CustomFieldType;
                                  updateCustomQuestion(idx, {
                                    type: newType,
                                    options: hasChoices(newType)
                                      ? field.options && field.options.length > 0
                                        ? field.options
                                        : ['Option 1', 'Option 2']
                                      : undefined
                                  });
                                }}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm font-medium bg-white"
                              >
                                <option value="short_text">Short Answer</option>
                                <option value="long_text">Long Answer</option>
                                <option value="multiple_choice">Multiple Choice</option>
                                <option value="checkboxes">Checkboxes</option>
                                <option value="dropdown">Dropdown</option>
                                <option value="date">Date</option>
                                <option value="file_upload">File Upload</option>
                              </select>
                            </div>
                          </div>

                          {hasChoices(field.type) && (
                            <div className="space-y-2 bg-slate-50 p-3 rounded-lg border border-slate-200/70">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-slate-600">
                                  Options ({(field.options || []).length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCustomQuestion(idx, {
                                      options: [
                                        ...(field.options || []),
                                        `Option ${(field.options?.length || 0) + 1}`
                                      ]
                                    })
                                  }
                                  className="text-[11px] font-semibold text-slate-800 hover:underline inline-flex items-center space-x-1"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Add Option</span>
                                </button>
                              </div>
                              <div className="space-y-1.5">
                                {(field.options || []).map((opt, optIdx) => (
                                  <div key={optIdx} className="flex items-center space-x-2">
                                    <input
                                      type="text"
                                      value={opt}
                                      onChange={(e) => {
                                        const nextOpts = [...(field.options || [])];
                                        nextOpts[optIdx] = e.target.value;
                                        updateCustomQuestion(idx, { options: nextOpts });
                                      }}
                                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                                    />
                                    {(field.options?.length || 0) > 1 && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const nextOpts = (field.options || []).filter((_, i) => i !== optIdx);
                                          updateCustomQuestion(idx, { options: nextOpts });
                                        }}
                                        className="text-slate-400 hover:text-rose-600 p-1"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {field.type !== 'file_upload' && field.type !== 'checkbox' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  Placeholder (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={field.placeholder || ''}
                                  onChange={(e) => updateCustomQuestion(idx, { placeholder: e.target.value })}
                                  placeholder="e.g. Enter details..."
                                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  Help Text (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={field.helpText || ''}
                                  onChange={(e) => updateCustomQuestion(idx, { helpText: e.target.value })}
                                  placeholder="Shown under question..."
                                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* STEP 5: POLICIES, PAYMENT INSTRUCTIONS & RECEIPT UPLOAD CONFIG */}
              <div className={step === 5 ? 'space-y-6' : 'hidden'}>
                <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-2">
                    <CreditCard className="w-4 h-4 text-slate-700" />
                    <span>Payment Configuration &amp; Receipt Uploads</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex items-start space-x-3 p-4 rounded-xl bg-white border border-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={receiptUploadEnabled}
                        onChange={(e) => {
                          setReceiptUploadEnabled(e.target.checked);
                          if (!e.target.checked) setReceiptUploadRequired(false);
                        }}
                        className="w-4 h-4 mt-0.5 rounded border-slate-300 text-slate-900"
                      />
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">
                          Enable Payment Receipt Upload
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Allow travelers to upload IBFT/bank transfer receipts. Payments remain Pending until manually verified.
                        </span>
                      </div>
                    </label>

                    <label
                      className={`flex items-start space-x-3 p-4 rounded-xl bg-white border border-slate-200 ${
                        receiptUploadEnabled ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={!receiptUploadEnabled}
                        checked={receiptUploadEnabled && receiptUploadRequired}
                        onChange={(e) => setReceiptUploadRequired(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded border-slate-300 text-slate-900"
                      />
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">
                          Require Receipt on Submission
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Make uploading a payment receipt compulsory during registration.
                        </span>
                      </div>
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Trip Payment Instructions
                    </label>
                    <textarea
                      rows={3}
                      value={paymentInstructions}
                      onChange={(e) => setPaymentInstructions(e.target.value)}
                      placeholder="e.g. Bank: Meezan Bank | Account Title: Northbound by HBR | IBAN: PK00MEZN...&#10;Please transfer 50% advance or full amount and upload your receipt."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Trip WhatsApp Group Link (Optional — unlocked on Confirmation)
                    </label>
                    <input
                      type="url"
                      value={whatsappGroupLink}
                      onChange={(e) => setWhatsappGroupLink(e.target.value)}
                      placeholder="https://chat.whatsapp.com/..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white"
                    />
                  </div>
                </div>

                {/* Trip-Specific Policies */}
                <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
                  <div>
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-2">
                      <ShieldCheck className="w-4 h-4 text-slate-700" />
                      <span>Trip-Specific Policies &amp; Acknowledgements</span>
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Upload a PDF containing all trip policies &amp; details and configure the compulsory acknowledgement checkbox that unlocks the Submit button for travelers.
                    </p>
                  </div>

                  {policyUploadError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{policyUploadError}</span>
                    </div>
                  )}

                  {/* Policy PDF Upload Card */}
                  {policyPdfUrl ? (
                    <div className="p-4 rounded-xl bg-white border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center space-x-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                            {policyPdfName || 'Trip Policies.pdf'}
                          </p>
                          <p className="text-[11px] text-emerald-700 font-medium">
                            PDF uploaded &amp; attached to trip registration
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <a
                          href={policyPdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>View PDF</span>
                        </a>

                        <label
                          className={`inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors ${
                            uploadingPolicyPdf ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadingPolicyPdf ? 'Uploading...' : 'Replace PDF'}</span>
                          <input
                            type="file"
                            accept="application/pdf,.pdf"
                            disabled={uploadingPolicyPdf}
                            onChange={(e) => void handlePolicyPdfUpload(e)}
                            className="sr-only"
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => {
                            setPolicyPdfUrl('');
                            setPolicyPdfName('');
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Remove Policy PDF"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label
                      className={`flex flex-col items-center justify-center p-6 rounded-xl bg-white border border-dashed border-slate-300 hover:border-slate-400 transition-colors text-center ${
                        uploadingPolicyPdf ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center mb-2">
                        {uploadingPolicyPdf ? (
                          <span className="w-4 h-4 border-2 border-slate-700 border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                      </div>
                      <span className="text-xs font-bold text-slate-900">
                        {uploadingPolicyPdf ? 'Uploading PDF...' : 'Upload Policy PDF'}
                      </span>
                      <span className="text-[11px] text-slate-500 mt-0.5">
                        PDF only · Max 3 MB · Contains all trip policies, rules &amp; details
                      </span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        disabled={uploadingPolicyPdf}
                        onChange={(e) => void handlePolicyPdfUpload(e)}
                        className="sr-only"
                      />
                    </label>
                  )}

                  {/* Acknowledgement Checkbox Config Card */}
                  <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                    <label className="flex items-start space-x-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={policyAckRequired}
                        onChange={(e) => setPolicyAckRequired(e.target.checked)}
                        className="w-4 h-4 mt-0.5 rounded border-slate-300 text-slate-900"
                      />
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">
                          Require acknowledgement checkbox to unlock Submit button
                        </span>
                        <span className="text-[11px] text-slate-500">
                          The registration Submit button stays locked until travelers check this box.
                        </span>
                      </div>
                    </label>

                    {policyAckRequired && (
                      <div className="pt-1">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Checkbox Text Shown to Travelers
                        </label>
                        <input
                          type="text"
                          value={policyAckLabel}
                          onChange={(e) => setPolicyAckLabel(e.target.value)}
                          placeholder={DEFAULT_POLICY_ACK_LABEL}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/20"
                        />
                      </div>
                    )}
                  </div>

                  {/* Legacy Text Policies (if any existed on older trips) */}
                  {legacyPolicies.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        Existing Text Policies
                      </div>
                      {legacyPolicies.map((pol, idx) => (
                        <div
                          key={pol.id}
                          className="bg-white p-3 rounded-xl border border-slate-200 flex items-start justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900">{pol.title}</div>
                            {pol.content && (
                              <p className="text-slate-600 mt-0.5 whitespace-pre-line">{pol.content}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeLegacyPolicy(idx)}
                            className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                            title="Remove text policy"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </form>
          </div>

          {/* Modal Footer Actions */}
          <div className="flex-shrink-0 px-4 py-3.5 sm:px-6 sm:py-4 border-t border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div>
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4 | 5) : s))}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  ← Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-semibold transition-colors"
              >
                Preview
              </button>

              {isAutoSaveEnabled && (
                <button
                  type="button"
                  onClick={() => void persistDraft(true)}
                  disabled={draftSaveState === 'saving' || uploadingPolicyPdf || uploadingImage}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {draftSaveState === 'saving' ? 'Saving...' : 'Save Draft'}
                </button>
              )}

              {isEditing && step < 5 && (
                <button
                  type="submit"
                  form="trip-form"
                  disabled={isSubmitting || uploadingPolicyPdf || uploadingImage}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              )}

              {step < 5 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s < 5 ? ((s + 1) as 1 | 2 | 3 | 4 | 5) : s))}
                  className="inline-flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold px-6 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
                >
                  <span>Next Step →</span>
                </button>
              ) : (
                <button
                  type="submit"
                  form="trip-form"
                  disabled={isSubmitting || uploadingPolicyPdf || uploadingImage}
                  className="inline-flex items-center space-x-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold px-6 py-2.5 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Save Trip'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <TripPreviewModal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        trip={buildTripObject()}
      />
    </>,
    document.body
  );
};
