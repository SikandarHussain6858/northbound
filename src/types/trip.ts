export type TripSeason = 'autumn-winter' | 'spring-summer';
export type TripStatus = 'Draft' | 'Published' | 'Completed';
export type CustomFieldType = 'text' | 'textarea' | 'number' | 'select' | 'checkbox';

export interface TripCustomField {
  id: string;
  label: string;
  type: CustomFieldType;
  required: boolean;
  options?: string[]; // for 'select'
  placeholder?: string;
  helpText?: string;
}

export interface TripItineraryDay {
  day: number;
  title: string;
  description: string;
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  location: string;
  season: TripSeason;
  dates: string;
  departureDate: string;          // ISO date format (YYYY-MM-DD)
  returnDate: string;             // ISO date format (YYYY-MM-DD)
  duration: string;               // e.g., "8 Days / 7 Nights"
  pricePerPerson: number;         // e.g., 89000
  formattedPrice: string;         // e.g., "PKR 89,000"
  price?: string;                 // backwards-compatible alias for formattedPrice
  groupSize: string;              // e.g., "Max 12 explorers"
  totalSeats: number;
  bookedSeats: number;
  spotsLeft: number;              // computed: totalSeats - bookedSeats
  badge?: string;
  badgeColor?: string;
  image: string;                  // Cover image
  fallbackImage?: string;
  additionalImages?: string[];
  description: string;
  highlights: string[];
  itinerary: TripItineraryDay[];
  included: string[];
  excluded: string[];
  instructions: string[];
  customFields?: TripCustomField[]; // Dynamic Google Form style reservation fields
  whatsappGroupLink?: string;       // Optional WhatsApp group invite link
  status: TripStatus;             // Draft | Published | Completed
  isFinanciallyReconciled?: boolean; // Trip finance closed & reconciled
  reconciledAt?: string;          // ISO date timestamp when reconciled
  createdAt: string;
  updatedAt: string;
}
