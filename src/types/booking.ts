export type BookingStatus = 'Pending' | 'Confirmed' | 'Cancelled';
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
  value: string | number | boolean;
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
  bookingStatus: BookingStatus;   // Pending | Confirmed | Cancelled
  payment: PaymentDetails;
  specialRequests?: string;
  customAnswers?: CustomAnswer[]; // Customer responses to Google Form style trip questions
  paymentReceiptUrl?: string;
  paymentReference?: string;
  paymentVerifiedAt?: string;
  paymentVerifiedBy?: string;
  auditTrail: BookingAuditLog[];
}
