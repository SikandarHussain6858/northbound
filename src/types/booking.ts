import type { DiscountValueType, TripCustomField, TripPolicy } from './trip';

export type BookingStatus = 'Pending' | 'Confirmed' | 'Rejected' | 'Cancelled';
export type PaymentStatus = 'Paid' | 'Unpaid';
export type PaymentMethod = 'Cash' | 'Bank Transfer';

export interface Participant {
  name: string;
  phoneNumber?: string;
  email?: string;
  age?: number;
  gender?: string;
  cnicOrPassport?: string;
  customAnswers?: CustomAnswer[];
}

export interface PaymentDetails {
  status: PaymentStatus;
  method?: PaymentMethod;
  amountReceived: number;
  paymentDate?: string;
  notes?: string;
}

export interface BookingAuditLog {
  timestamp: string;
  action: string;
  actor: string;
  note?: string;
}

export interface CustomAnswer {
  fieldId: string;
  label: string;
  fieldType?: string;
  value: string | number | boolean | string[];
  fileId?: string;
  fileName?: string;
  fileUrl?: string;
  mimeType?: string;
}

export interface PolicyAcknowledgement {
  policyId: string;
  title: string;
  accepted: boolean;
  acceptedAt: string;
}

export interface BookingUploadedFile {
  fieldId: string;
  label: string;
  fileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
}

export interface BookingInternalNote {
  id: number;
  bookingId: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface BookingEmailLog {
  id: number;
  template: string;
  recipientEmail: string;
  subject: string;
  status: string;
  provider: string;
  errorMessage?: string;
  attachmentName?: string;
  attempts: number;
  createdAt: string;
}

export interface BookingFormSnapshot {
  versionNumber: number;
  fields: TripCustomField[];
  policies: TripPolicy[];
  receiptUploadEnabled: boolean;
  paymentInstructions?: string;
}

export interface AppliedDiscountItem {
  kind: 'early_bird' | 'group';
  label: string;
  type: DiscountValueType;
  value: number;
  savingsPerPerson: number;
  totalSavings: number;
}

export interface BookingPricingBreakdown {
  basePricePerPerson: number;
  participants: number;
  subtotal: number;
  appliedDiscounts: AppliedDiscountItem[];
  totalDiscount: number;
  finalPricePerPerson: number;
  finalTotal: number;
}

export interface Booking {
  id: string;
  bookingReference: string;       // e.g., "NB-2026-8812"
  tripId: string;
  tripTitle: string;
  customerName: string;
  phoneNumber: string;
  email: string;
  numberOfParticipants: number;
  participants: Participant[];
  totalBookingAmount: number;
  formattedAmount: string;        // e.g., "PKR 178,000"
  pricingBreakdown?: BookingPricingBreakdown;
  bookingDate: string;            // ISO date string
  bookingStatus: BookingStatus;   // Pending | Confirmed | Rejected | Cancelled
  payment: PaymentDetails;
  specialRequests?: string;
  customAnswers?: CustomAnswer[]; // Customer responses to Google Form style trip questions
  formVersionId?: string;
  formVersionNumber?: number;
  formSnapshot?: BookingFormSnapshot;
  policyAcknowledgements?: PolicyAcknowledgement[];
  uploadedFiles?: BookingUploadedFile[];
  rejectionReason?: string;
  internalNotes?: BookingInternalNote[];
  boardingPassFileId?: string;
  boardingPassAvailable?: boolean;
  confirmationEmailSentAt?: string;
  emailLogs?: BookingEmailLog[];
  paymentReceiptUrl?: string;
  paymentReference?: string;
  paymentVerifiedAt?: string;
  paymentVerifiedBy?: string;
  auditTrail: BookingAuditLog[];
}

export type ExcelCoreColumnId =
  | 'booking_ref'
  | 'status'
  | 'submitted_at'
  | 'trip'
  | 'customer_name'
  | 'phone'
  | 'email'
  | 'participants'
  | 'total_amount'
  | 'discount_applied'
  | 'payment_status'
  | 'payment_ref'
  | 'receipt_uploaded'
  | 'special_requests'
  | 'policies_accepted'
  | 'internal_notes'
  | 'form_version';

export const EXCEL_CORE_COLUMNS: ReadonlyArray<{
  id: ExcelCoreColumnId;
  label: string;
  essential: boolean;
  isText?: boolean;
}> = [
  { id: 'booking_ref', label: 'Booking Ref', essential: true, isText: true },
  { id: 'status', label: 'Status', essential: true },
  { id: 'submitted_at', label: 'Submitted At', essential: false },
  { id: 'trip', label: 'Trip', essential: false },
  { id: 'customer_name', label: 'Customer Name', essential: true },
  { id: 'phone', label: 'Phone / WhatsApp', essential: true, isText: true },
  { id: 'email', label: 'Email', essential: false },
  { id: 'participants', label: 'Participants', essential: true },
  { id: 'total_amount', label: 'Total Amount (PKR)', essential: false },
  { id: 'discount_applied', label: 'Discount Applied', essential: false },
  { id: 'payment_status', label: 'Payment Status', essential: false },
  { id: 'payment_ref', label: 'Payment Ref', essential: false, isText: true },
  { id: 'receipt_uploaded', label: 'Receipt Uploaded', essential: false },
  { id: 'special_requests', label: 'Special Requests', essential: true },
  { id: 'policies_accepted', label: 'Policies Accepted', essential: false },
  { id: 'internal_notes', label: 'Internal Notes', essential: false },
  { id: 'form_version', label: 'Form Version', essential: false }
];
