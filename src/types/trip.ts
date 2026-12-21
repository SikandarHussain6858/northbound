export type TripSeason = 'autumn-winter' | 'spring-summer';
export type TripStatus = 'Draft' | 'Published' | 'Archived' | 'Completed';
export type DiscountValueType = 'fixed' | 'percentage';
export type DiscountStackingMode = 'best' | 'stack';

export interface EarlyBirdDiscount {
  enabled: boolean;
  type: DiscountValueType;
  value: number;          // PKR off per person (fixed) or 1..100 (percentage)
  validUntil: string;     // YYYY-MM-DD (inclusive, PKT)
  label?: string;         // default: "Early Bird Discount"
}

export interface GroupDiscount {
  enabled: boolean;
  minParticipants: number; // integer >= 2
  type: DiscountValueType;
  value: number;           // PKR off per person (fixed) or 1..100 (percentage)
  label?: string;          // default: "Group Discount"
}

export interface TripDiscounts {
  earlyBird?: EarlyBirdDiscount;
  group?: GroupDiscount;
  stackingMode?: DiscountStackingMode; // default: 'best'
}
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
  pdfUrl?: string;
  pdfName?: string;
  checkboxLabel?: string;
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
  groupSize: string;              // e.g., "Open Registration" or "Max 12 participants"
  totalSeats: number;             // 0 = unlimited capacity, >0 = optional seat cap
  bookedSeats: number;
  spotsLeft: number | null;       // null when unlimited capacity
  unlimitedCapacity?: boolean;    // true when totalSeats <= 0
  registrationOpen?: boolean;     // Google-Form-style accepting responses toggle (default true)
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
  discounts?: TripDiscounts;        // Optional Early Bird & Group discounts
  status: TripStatus;             // Draft | Published | Archived | Completed
  isFinanciallyReconciled?: boolean; // Trip finance closed & reconciled
  reconciledAt?: string;          // ISO date timestamp when reconciled
  createdAt: string;
  updatedAt: string;
}
