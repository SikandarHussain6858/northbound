import React, { useState, useEffect } from 'react';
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
  Infinity as InfinityIcon
} from 'lucide-react';
import {
  Trip,
  TripStatus,
  TripSeason,
  TripItineraryDay,
  TripCustomField,
  TripPolicy,
  CustomFieldType
} from '../../types/trip';
import { api } from '../../services/api';
import { fileToOptimizedDataUrl } from '../../utils/imageUtils';
import { TripPreviewModal } from './TripPreviewModal';

interface TripFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (trip: Trip) => void;
  initialTrip?: Trip | null;
}

const DEFAULT_FALLBACK_IMAGES = [
  { label: 'Hunza Autumn', url: '/assets/9b93e.png' },
  { label: 'Skardu Dunes', url: '/assets/f23d0.png' },
  { label: 'Fairy Meadows', url: '/assets/6194b.png' },
  { label: 'Kumrat Forest', url: '/assets/2e30a.png' }
];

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
  }
];

function hasChoices(type: CustomFieldType): boolean {
  return type === 'multiple_choice' || type === 'checkboxes' || type === 'dropdown' || type === 'select';
}

export const TripFormModal: React.FC<TripFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialTrip
}) => {
  const isEditing = !!initialTrip;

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
  const [image, setImage] = useState(
    initialTrip?.image || '/photos/hunza-autumn.jpg'
  );
  const [fallbackImage, setFallbackImage] = useState(initialTrip?.fallbackImage || '/assets/9b93e.png');
  const [badge, setBadge] = useState(initialTrip?.badge || 'Open Registration');
  const [totalSeatsInput, setTotalSeatsInput] = useState<string>(
    initialTrip?.totalSeats && initialTrip.totalSeats > 0 ? String(initialTrip.totalSeats) : ''
  );
  const [registrationOpen, setRegistrationOpen] = useState<boolean>(
    initialTrip?.registrationOpen ?? true
  );
  const [description, setDescription] = useState(
    initialTrip?.description ||
      'A breathtaking guided expedition through northern Pakistan with experienced mountain leads, executive transport, and verified boutique hotels.'
  );

  // Device Upload & Custom Questionnaire States
  const [uploadingImage, setUploadingImage] = useState(false);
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
  const [policies, setPolicies] = useState<TripPolicy[]>(
    initialTrip?.policies ? [...initialTrip.policies] : []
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
      : [
          { day: 1, title: 'Departure from Islamabad', description: 'Scenic mountain drive via Hazara Motorway with meal stops.' },
          { day: 2, title: 'Arrival at Destination', description: 'Check-in at boutique hotel and local orientation walk.' },
          { day: 3, title: 'Main Expedition & Exploration', description: 'Guided tour of valleys, lakes, and heritage sites.' }
        ]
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

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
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
    setImage(initialTrip?.image || '/photos/hunza-autumn.jpg');
    setFallbackImage(initialTrip?.fallbackImage || '/assets/9b93e.png');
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
    setPolicies(initialTrip?.policies ? [...initialTrip.policies] : []);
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
        : [
            { day: 1, title: 'Departure from Islamabad', description: 'Scenic mountain drive via Hazara Motorway with meal stops.' },
            { day: 2, title: 'Arrival at Destination', description: 'Check-in at boutique hotel and local orientation walk.' },
            { day: 3, title: 'Main Expedition & Exploration', description: 'Guided tour of valleys, lakes, and heritage sites.' }
          ]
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
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError('');
    setUploadingImage(true);
    try {
      const optimizedDataUrl = await fileToOptimizedDataUrl(file, 1200, 0.82);
      const uploaded = await api.uploadAdminMedia(optimizedDataUrl, file.name);
      setImage(uploaded.url);
    } catch {
      setUploadError('Failed to upload image file. Please choose a JPG, PNG or WEBP image.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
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
  const addPolicy = () => {
    setPolicies((prev) => [
      ...prev,
      {
        id: `pol-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        title: 'Cancellation & Safety Policy',
        content: 'Participants must follow expedition lead instructions and carry valid identification.',
        required: true
      }
    ]);
  };

  const updatePolicy = (index: number, updates: Partial<TripPolicy>) => {
    setPolicies((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...updates };
      return next;
    });
  };

  const removePolicy = (index: number) => {
    setPolicies((prev) => prev.filter((_, i) => i !== index));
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
      image,
      fallbackImage,
      description,
      activities: activities.map((a) => a.trim()).filter(Boolean),
      highlights: highlights.filter((h) => h.trim().length > 0),
      itinerary,
      included: included.filter((i) => i.trim().length > 0),
      excluded: excluded.filter((i) => i.trim().length > 0),
      instructions: instructions.filter((i) => i.trim().length > 0),
      policies: policies.filter((p) => p.title.trim().length > 0 || p.content.trim().length > 0),
      receiptUploadEnabled,
      receiptUploadRequired: receiptUploadEnabled ? receiptUploadRequired : false,
      paymentInstructions: paymentInstructions.trim() || undefined,
      activeFormVersionId: initialTrip?.activeFormVersionId,
      activeFormVersionNumber: initialTrip?.activeFormVersionNumber ?? 1,
      customFields: customFields.filter((f) => f.label.trim().length > 0),
      whatsappGroupLink: whatsappGroupLink.trim() || undefined,
      status: finalStatus,
      createdAt: initialTrip?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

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

    onSave(buildTripObject());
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
                <div className="flex items-center space-x-2">
                  <h3 className="font-volkhov font-bold text-lg sm:text-2xl text-slate-900 truncate">
                    {isEditing ? `Edit Trip: ${initialTrip?.title}` : 'Create New Trip'}
                  </h3>
                  {isEditing && (
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold shrink-0">
                      Form v{initialTrip?.activeFormVersionNumber ?? 1}
                    </span>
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
                  onClick={onClose}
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
                { id: 2 as const, label: '2. Cover Photo' },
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
              </div>

              {/* STEP 2: COVER PHOTO */}
              <div className={step === 2 ? 'space-y-6' : 'hidden'}>
                <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-2">
                      <ImageIcon className="w-4 h-4 text-slate-700" />
                      <span>Custom Cover Image</span>
                    </h4>
                  </div>

                  {uploadError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                      {uploadError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-start">
                    <div className="sm:col-span-2 space-y-4">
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
                                Upload Cover Image from Device
                              </div>
                              <div className="text-[11px] text-slate-500">
                                JPG, PNG, WEBP — saved securely to Northbound media storage
                              </div>
                            </div>
                          </div>

                          <label className="cursor-pointer inline-flex items-center space-x-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-all active:scale-95">
                            <Upload className="w-3.5 h-3.5" />
                            <span>{uploadingImage ? 'Uploading...' : 'Browse Photo'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              disabled={uploadingImage}
                              onChange={handleDeviceImageUpload}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Or Image URL / Path
                        </label>
                        <input
                          type="text"
                          value={image}
                          onChange={(e) => setImage(e.target.value)}
                          placeholder="/photos/hunza-autumn.jpg or https://..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Fallback Image
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {DEFAULT_FALLBACK_IMAGES.map((fb) => (
                            <button
                              key={fb.url}
                              type="button"
                              onClick={() => setFallbackImage(fb.url)}
                              className={`text-xs px-2.5 py-1.5 rounded-lg border transition-all ${
                                fallbackImage === fb.url
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {fb.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="w-full h-44 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 relative shadow-xs">
                      <img
                        src={image}
                        alt="Preview"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = fallbackImage;
                        }}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute bottom-2 right-2 bg-black/70 text-white text-[10px] font-semibold px-2 py-0.5 rounded-md">
                        Live Preview
                      </div>
                    </div>
                  </div>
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

                        <textarea
                          rows={2}
                          value={day.description}
                          onChange={(e) => updateItineraryDay(idx, 'description', e.target.value)}
                          placeholder="Day activity highlights..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
                        />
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

                  {/* Quick Question Presets */}
                  <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-2">
                    <div className="flex items-center space-x-1.5 text-[11px] font-semibold text-slate-700">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>Quick Field Templates:</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {QUESTION_PRESETS.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => addCustomQuestion(preset)}
                          className="text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 transition-colors inline-flex items-center space-x-1"
                        >
                          <Plus className="w-3 h-3 text-slate-500" />
                          <span>{preset.label}</span>
                        </button>
                      ))}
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
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-2">
                        <ShieldCheck className="w-4 h-4 text-slate-700" />
                        <span>Trip-Specific Policies &amp; Acknowledgements</span>
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Add trip rules, cancellation terms, or safety waivers with compulsory acknowledgement checkboxes.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addPolicy}
                      className="inline-flex items-center space-x-1 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-xl"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Policy</span>
                    </button>
                  </div>

                  {policies.length === 0 ? (
                    <div className="p-5 text-center rounded-xl bg-white border border-dashed border-slate-300 text-xs text-slate-500">
                      No trip-specific policies added yet. Click &quot;Add Policy&quot; to require policy acknowledgements.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {policies.map((pol, idx) => (
                        <div key={pol.id} className="bg-white p-4 rounded-xl border border-slate-200 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={pol.title}
                              onChange={(e) => updatePolicy(idx, { title: e.target.value })}
                              placeholder="Policy Title (e.g. Refund & Cancellation Policy)"
                              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs sm:text-sm font-semibold"
                            />
                            <label className="flex items-center space-x-1.5 text-xs text-slate-700 cursor-pointer shrink-0">
                              <input
                                type="checkbox"
                                checked={pol.required}
                                onChange={(e) => updatePolicy(idx, { required: e.target.checked })}
                                className="w-3.5 h-3.5 rounded border-slate-300 text-slate-900"
                              />
                              <span className="font-semibold">Compulsory</span>
                            </label>
                            <button
                              type="button"
                              onClick={() => removePolicy(idx)}
                              className="p-1 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <textarea
                            rows={2}
                            value={pol.content}
                            onChange={(e) => updatePolicy(idx, { content: e.target.value })}
                            placeholder="Policy details..."
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
                          />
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
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-semibold transition-colors"
              >
                Preview
              </button>

              {isEditing && step < 5 && (
                <button
                  type="submit"
                  form="trip-form"
                  className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-semibold transition-colors"
                >
                  Save Changes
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
                  className="inline-flex items-center space-x-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold px-6 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isEditing ? 'Save Changes' : 'Save Trip'}</span>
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
