export type TripSeason = 'autumn-winter' | 'spring-summer';
export type TripStatus = 'Draft' | 'Published' | 'Archived' | 'Completed';
export type CustomFieldType =
  | 'short_text'
  | 'long_text'
  | 'multiple_choice'
  | 'checkboxes'
  | 'dropdown'
  | 'date'
  | 'file_upload'
  | 'text'
  | 'textarea'
  | 'number'
  | 'select'
  | 'checkbox';

export interface TripCustomField {
  id: string;
  label: string;
  type: CustomFieldType;
  required: boolean;
  options?: string[]; // for 'multiple_choice', 'checkboxes', 'dropdown', 'select'
  placeholder?: string;
  helpText?: string;
}

export interface TripPolicy {
  id: string;
  title: string;
  content: string;
  required: boolean;
}

export interface TripFormVersion {
  id: string;
  tripId: string;
  versionNumber: number;
  fields: TripCustomField[];
  policies: TripPolicy[];
  receiptUploadEnabled: boolean;
  receiptUploadRequired: boolean;
  paymentInstructions?: string;
  isPublished: boolean;
  createdAt: string;
  submissionCount?: number;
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
  groupSize: string;              // e.g., "Open Group"
  totalSeats: number;
  bookedSeats: number;
  spotsLeft: number;              // unlimited capacity
  unlimitedCapacity?: boolean;    // always true
  badge?: string;
  badgeColor?: string;
  image: string;                  // Cover image
  fallbackImage?: string;
  additionalImages?: string[];
  description: string;
  activities?: string[];
  highlights: string[];
  itinerary: TripItineraryDay[];
  included: string[];
  excluded: string[];
  instructions: string[];
  policies?: TripPolicy[];
  receiptUploadEnabled?: boolean;
  receiptUploadRequired?: boolean;
  paymentInstructions?: string;
  activeFormVersionId?: string;
  activeFormVersionNumber?: number;
  customFields?: TripCustomField[]; // Dynamic Google Form style reservation fields
  whatsappGroupLink?: string;       // Optional WhatsApp group invite link
  status: TripStatus;             // Draft | Published | Archived | Completed
  isFinanciallyReconciled?: boolean; // Trip finance closed & reconciled
  reconciledAt?: string;          // ISO date timestamp when reconciled
  createdAt: string;
  updatedAt: string;
}
