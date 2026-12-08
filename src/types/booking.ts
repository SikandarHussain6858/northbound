import type { TripCustomField, TripPolicy } from './trip';

export type BookingStatus = 'Pending' | 'Confirmed' | 'Rejected' | 'Cancelled';
export type PaymentStatus = 'Paid' | 'Unpaid';
export type PaymentMethod = 'Cash' | 'Bank Transfer';

export interface Participant {
  name: string;
  age?: number;
  gender?: string;
  cnicOrPassport?: string;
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
