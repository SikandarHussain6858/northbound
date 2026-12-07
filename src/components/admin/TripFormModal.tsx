import React, { useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Upload,
  Image as ImageIcon,
  Sparkles,
  Sliders
} from 'lucide-react';
import {
  Trip,
  TripStatus,
  TripSeason,
  TripItineraryDay,
  TripCustomField,
  CustomFieldType
} from '../../types/trip';
import { api } from '../../services/api';
import { fileToOptimizedDataUrl } from '../../utils/imageUtils';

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
    type: 'text',
    required: true,
    placeholder: '35201-xxxxxxx-x or Passport ID'
  },
  {
    label: 'Emergency Contact Person & Phone',
    type: 'text',
    required: true,
    placeholder: 'e.g. Brother: Ali (+92 300 0000000)'
  },
  {
    label: 'Preferred Islamabad Pickup Point',
    type: 'select',
    required: true,
    options: ['Islamabad Airport (ISB)', 'Centaurus Mall F-8', 'I-8 Markaz Habibi', 'Faizabad Terminal']
  },
  {
    label: 'Trekking Jacket / T-Shirt Size',
    type: 'select',
    required: false,
    options: ['Small', 'Medium', 'Large', 'Extra Large (XL)']
  },
  {
    label: 'Gear Rental Needed (Sleeping Bag / Poles)?',
    type: 'select',
    required: false,
    options: [
      'No, I will bring my own gear',
      'Sleeping bag required (+PKR 1,500)',
      'Trekking poles required (+PKR 800)',
      'Both sleeping bag & poles required'
    ]
  },
  {
    label: 'Prior Trekking / High Altitude Experience',
    type: 'textarea',
    required: false,
    placeholder: 'Mention any previous treks or altitude sickness history...'
  },
  {
    label: 'I accept mountain expedition safety guidelines & code of conduct',
    type: 'checkbox',
    required: true
  }
];

export const TripFormModal: React.FC<TripFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialTrip
}) => {
  if (!isOpen) return null;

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
  const [totalSeats, setTotalSeats] = useState<number>(initialTrip?.totalSeats || 12);
  const [bookedSeats, setBookedSeats] = useState<number>(initialTrip?.bookedSeats || 0);
  const [status, setStatus] = useState<TripStatus>(initialTrip?.status || 'Published');
  const [image, setImage] = useState(
    initialTrip?.image ||
      'https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=800&q=80'
  );
  const [fallbackImage, setFallbackImage] = useState(initialTrip?.fallbackImage || '/assets/9b93e.png');
  const [badge, setBadge] = useState(initialTrip?.badge || 'Filling Fast');
  const [groupSize, setGroupSize] = useState(initialTrip?.groupSize || 'Max 12 explorers');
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

  // Arrays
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

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  React.useEffect(() => {
    if (isOpen) setStep(1);
  }, [isOpen, initialTrip?.id]);

  const [error, setError] = useState('');

  // Handle Date Auto-Formatting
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
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      setDuration(`${diffDays} Days / ${Math.max(1, diffDays - 1)} Nights`);
      const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
      setDatesDisplay(`${d1.toLocaleDateString('en-US', options)} - ${d2.toLocaleDateString('en-US', options)}`);
    } catch {
      // fallback
    }
  };

  // Device Image Upload Handler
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

  // Custom Fields (Google Form style questions) Helpers
  const addCustomQuestion = (preset?: Partial<TripCustomField>) => {
    const newField: TripCustomField = {
      id: `cf-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      label: preset?.label || 'New Question',
      type: preset?.type || 'text',
      required: preset?.required ?? false,
      placeholder: preset?.placeholder || '',
      options: preset?.options || (preset?.type === 'select' ? ['Option 1', 'Option 2'] : undefined)
    };
    setCustomFields((prev) => [...prev, newField]);
  };

  const removeCustomQuestion = (index: number) => {
    setCustomFields((prev) => prev.filter((_, i) => i !== index));
  };

  const updateCustomQuestion = (index: number, updates: Partial<TripCustomField>) => {
    setCustomFields((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], ...updates };
      return updated;
    });
  };

  // Itinerary Helpers
  const addItineraryDay = () => {
    const nextDay = itinerary.length + 1;
    setItinerary([...itinerary, { day: nextDay, title: `Day ${nextDay} Itinerary`, description: 'Detailed itinerary plan...' }]);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Trip title is required.');
      return;
    }
    if (!destination.trim()) {
      setError('Destination name is required.');
      return;
    }
    if (pricePerPerson <= 0) {
      setError('Price per person must be greater than zero.');
      return;
    }
    if (totalSeats <= 0) {
      setError('Total seats must be at least 1.');
      return;
    }
    if (bookedSeats > totalSeats) {
      setError('Booked seats cannot exceed total available seats.');
      return;
    }

    const spotsLeft = Math.max(0, totalSeats - bookedSeats);
    const formattedPrice = `PKR ${pricePerPerson.toLocaleString()}`;

    // Auto badge styling
    let badgeColor = 'bg-slate-100 text-slate-800 border-slate-200';
    if (badge.toLowerCase().includes('fast')) badgeColor = 'bg-amber-50 text-amber-800 border-amber-200';
    if (badge.toLowerCase().includes('guaranteed')) badgeColor = 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (badge.toLowerCase().includes('left')) badgeColor = 'bg-rose-50 text-rose-800 border-rose-200';
    if (badge.toLowerCase().includes('early')) badgeColor = 'bg-indigo-50 text-indigo-800 border-indigo-200';

    const savedTrip: Trip = {
      id: initialTrip?.id || `trip-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: title.trim(),
      destination: destination.trim(),
      location: location.trim() || `${destination.trim()} · Northern Pakistan`,
      season,
      dates: datesDisplay || 'Dates announced upon booking',
      departureDate: departureDate || new Date().toISOString().split('T')[0],
      returnDate: returnDate || new Date().toISOString().split('T')[0],
      duration,
      pricePerPerson,
      formattedPrice,
      price: formattedPrice,
      groupSize: groupSize || `Max ${totalSeats} explorers`,
      totalSeats,
      bookedSeats,
      spotsLeft,
      badge,
      badgeColor,
      image,
      fallbackImage,
      description,
      highlights: highlights.filter((h) => h.trim().length > 0),
      itinerary,
      included: included.filter((i) => i.trim().length > 0),
      excluded: excluded.filter((i) => i.trim().length > 0),
      instructions: instructions.filter((i) => i.trim().length > 0),
      customFields: customFields.filter((f) => f.label.trim().length > 0),
      whatsappGroupLink: whatsappGroupLink.trim() || undefined,
      status,
      createdAt: initialTrip?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    onSave(savedTrip);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm animate-fadeIn overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-100 my-8 max-h-[90vh] flex flex-col font-poppins">
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-slate-100 sticky top-0 bg-white z-10 rounded-t-3xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-volkhov font-bold text-xl sm:text-2xl text-slate-900">
                {isEditing ? `Edit Trip: ${initialTrip?.title}` : 'Add New Trip'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Step {step} of 4 — fill in the essentials first; you can edit any step anytime.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 4-Step Progress Stepper */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 1 as const, label: '1. Basics & Price' },
              { id: 2 as const, label: '2. Cover Photo' },
              { id: 3 as const, label: '3. Itinerary' },
              { id: 4 as const, label: '4. Form & WhatsApp' }
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStep(item.id)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold text-left transition-all border ${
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
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {error && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form id="trip-form" onSubmit={handleSubmit} className="space-y-6">
            <div className={step === 1 ? 'space-y-6' : 'hidden'}>
            {/* Section 1: Basic Information */}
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
                    Destination Region *
                  </label>
                  <input
                    type="text"
                    required
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="e.g. Hunza Valley, Skardu, Fairy Meadows"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Location Label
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
                    <option value="autumn-winter">Autumn / Winter (Foliage & Snow)</option>
                    <option value="spring-summer">Spring / Summer (Blossom & Green Valleys)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Publish Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TripStatus)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  >
                    <option value="Published">Published (Live on Public Website)</option>
                    <option value="Draft">Draft (Admin Only)</option>
                    <option value="Completed">Completed (Archived)</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Short Trip Description
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Dates, Seats & Pricing */}
            <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                2. Dates, Pricing & Seat Capacity
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Departure Date
                  </label>
                  <input
                    type="date"
                    value={departureDate}
                    onChange={(e) => handleDepartureChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Return Date
                  </label>
                  <input
                    type="date"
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
                    min={1}
                    value={pricePerPerson}
                    onChange={(e) => setPricePerPerson(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Total Available Seats *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={totalSeats}
                    onChange={(e) => setTotalSeats(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Already Booked Seats
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={totalSeats}
                    value={bookedSeats}
                    onChange={(e) => setBookedSeats(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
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
                    placeholder="e.g. Filling Fast, Guaranteed Departure"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Group Size Note
                  </label>
                  <input
                    type="text"
                    value={groupSize}
                    onChange={(e) => setGroupSize(e.target.value)}
                    placeholder="e.g. Max 12 explorers"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>

                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Public Date Label Display
                  </label>
                  <input
                    type="text"
                    value={datesDisplay}
                    onChange={(e) => setDatesDisplay(e.target.value)}
                    placeholder="e.g. Oct 18 - Oct 25, 2026"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>
              </div>
            </div>
            </div>

            <div className={step === 2 ? 'space-y-6' : 'hidden'}>
            {/* Section 3: Visual Media with Device Upload */}
            <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-2">
                  <ImageIcon className="w-4 h-4 text-slate-700" />
                  <span>3. Cover Image & Visuals</span>
                </h4>
                {image.startsWith('data:image') && (
                  <span className="text-[11px] font-medium bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md">
                    Custom Photo Uploaded from Device
                  </span>
                )}
              </div>

              {uploadError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {uploadError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-start">
                <div className="sm:col-span-2 space-y-4">
                  {/* Upload from Device Box */}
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
                            Upload Picture from Device
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Choose any photo from your phone or laptop (JPG, PNG, WEBP)
                          </div>
                        </div>
                      </div>

                      <label className="cursor-pointer inline-flex items-center space-x-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-all active:scale-95">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingImage ? 'Processing...' : 'Browse Photo'}</span>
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

                  {/* Or Enter Web Image URL */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Or Image Web URL (Unsplash, CDN, or Direct Link)
                    </label>
                    <input
                      type="url"
                      value={image.startsWith('data:image') ? '' : image}
                      onChange={(e) => setImage(e.target.value)}
                      placeholder={
                        image.startsWith('data:image')
                          ? 'Custom device photo uploaded (paste URL here to override)'
                          : 'https://images.unsplash.com/...'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Quick Fallback Asset (Optional)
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

                {/* Image Live Preview */}
                <div className="w-full h-44 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 relative shadow-xs">
                  <img
                    src={image}
                    alt="Preview"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = fallbackImage;
                    }}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-2 right-2 bg-black/70 text-white text-[10px] font-semibold px-2 py-0.5 rounded-md backdrop-blur-xs">
                    Live Preview
                  </div>
                </div>
              </div>
            </div>
            </div>

            <div className={step === 3 ? 'space-y-6' : 'hidden'}>
            {/* Section 4: Day-by-Day Itinerary */}
            <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  4. Day-by-Day Itinerary ({itinerary.length} Days)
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
                      placeholder="Day Title (e.g. Departure to Karimabad)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30"
                    />

                    <textarea
                      rows={2}
                      value={day.description}
                      onChange={(e) => updateItineraryDay(idx, 'description', e.target.value)}
                      placeholder="Day activity highlights, distance covered, hotel stay..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Section 5: Inclusions & Exclusions */}
            <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                5. What's Included & Excluded
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    What's Included (One per line)
                  </label>
                  <textarea
                    rows={4}
                    value={included.join('\n')}
                    onChange={(e) => setIncluded(e.target.value.split('\n'))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    What's Excluded (One per line)
                  </label>
                  <textarea
                    rows={4}
                    value={excluded.join('\n')}
                    onChange={(e) => setExcluded(e.target.value.split('\n'))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200/60">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expedition Highlights (One per line)
                  </label>
                  <textarea
                    rows={3}
                    value={highlights.join('\n')}
                    onChange={(e) => setHighlights(e.target.value.split('\n'))}
                    placeholder="e.g. Golden poplar foliage across Karimabad..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Important Traveler Instructions (One per line)
                  </label>
                  <textarea
                    rows={3}
                    value={instructions.join('\n')}
                    onChange={(e) => setInstructions(e.target.value.split('\n'))}
                    placeholder="e.g. Bring warm layered clothing..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                  />
                </div>
              </div>
            </div>
            </div>

            <div className={step === 4 ? 'space-y-6' : 'hidden'}>
            {/* Section 6: Google Form Style Flexible Reservation Questions */}
            <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-100 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center space-x-2">
                    <Sliders className="w-4 h-4 text-slate-700" />
                    <span>6. Flexible Reservation Form (Google Forms Style)</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Add custom questions for this trip. They will dynamically appear on the customer reservation modal!
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => addCustomQuestion()}
                  className="inline-flex items-center space-x-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-1.5 rounded-xl shadow-xs transition-all active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Question</span>
                </button>
              </div>

              {/* Quick Preset Chips */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-2">
                <div className="flex items-center space-x-1.5 text-[11px] font-semibold text-slate-700">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Quick Question Templates (Click to add):</span>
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

              {/* WhatsApp Group Link */}
              <div className="mb-4 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
                <label className="block text-xs font-semibold text-emerald-900 mb-1">
                  Trip WhatsApp Group Invite Link (Optional)
                </label>
                <input
                  type="url"
                  value={whatsappGroupLink}
                  onChange={(e) => setWhatsappGroupLink(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="w-full px-3 py-2 rounded-lg border border-emerald-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                />
                <p className="text-[11px] text-emerald-700 mt-1">
                  Included automatically in Confirmation Emails and Admin WhatsApp messages.
                </p>
              </div>

              {/* Questions List */}
              {customFields.length === 0 ? (
                <div className="p-6 text-center rounded-xl bg-white border border-dashed border-slate-300 space-y-2">
                  <p className="text-xs text-slate-500">
                    No custom questions added yet. The standard customer name, phone, and email will be requested.
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Click <strong>Add Question</strong> or choose a quick template above to ask for CNIC, pickup point, gear rental, or medical info.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {customFields.map((field, idx) => (
                    <div
                      key={field.id}
                      className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs space-y-3 relative"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <span className="text-xs font-bold text-slate-700 flex items-center space-x-1.5">
                          <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] flex items-center justify-center font-mono">
                            {idx + 1}
                          </span>
                          <span>Question {idx + 1}</span>
                        </span>

                        <div className="flex items-center space-x-3">
                          <label className="flex items-center space-x-1.5 text-xs text-slate-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={field.required}
                              onChange={(e) => updateCustomQuestion(idx, { required: e.target.checked })}
                              className="w-3.5 h-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                            />
                            <span className="font-semibold text-slate-700">Required</span>
                          </label>

                          <button
                            type="button"
                            onClick={() => removeCustomQuestion(idx)}
                            className="text-slate-400 hover:text-rose-600 p-1"
                            title="Delete Question"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Question Title / Label *
                          </label>
                          <input
                            type="text"
                            value={field.label}
                            onChange={(e) => updateCustomQuestion(idx, { label: e.target.value })}
                            placeholder="e.g. CNIC / Passport ID or Emergency Contact"
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-slate-900/30"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Answer Input Type
                          </label>
                          <select
                            value={field.type}
                            onChange={(e) => {
                              const newType = e.target.value as CustomFieldType;
                              updateCustomQuestion(idx, {
                                type: newType,
                                options:
                                  newType === 'select'
                                    ? field.options && field.options.length > 0
                                      ? field.options
                                      : ['Option 1', 'Option 2']
                                    : undefined
                              });
                            }}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-slate-900/30 bg-white"
                          >
                            <option value="text">Short Text Answer</option>
                            <option value="textarea">Paragraph / Long Text</option>
                            <option value="number">Number</option>
                            <option value="select">Dropdown / Choices</option>
                            <option value="checkbox">Agreement Checkbox</option>
                          </select>
                        </div>
                      </div>

                      {field.type === 'select' && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Dropdown Options (Separate with commas)
                          </label>
                          <input
                            type="text"
                            value={(field.options || []).join(', ')}
                            onChange={(e) =>
                              updateCustomQuestion(idx, {
                                options: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                              })
                            }
                            placeholder="Option A, Option B, Option C"
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/30"
                          />
                        </div>
                      )}

                      {field.type !== 'checkbox' && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Placeholder / Hint (Optional)
                          </label>
                          <input
                            type="text"
                            value={field.placeholder || ''}
                            onChange={(e) => updateCustomQuestion(idx, { placeholder: e.target.value })}
                            placeholder="e.g. 35201-xxxxxxx-x or +92 300 0000000"
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900/30"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            </div>
          </form>
        </div>

        {/* Modal Footer Actions */}
        <div className="p-5 border-t border-slate-100 bg-slate-50 rounded-b-3xl flex items-center justify-between gap-2">
          <div>
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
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
            {isEditing && step < 4 && (
              <button
                type="submit"
                form="trip-form"
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-semibold transition-colors"
              >
                Save Changes
              </button>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s))}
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
  );
};
