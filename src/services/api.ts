import { useState, useEffect, useCallback } from 'react';
import type { Trip, TripFormVersion } from '../types/trip';
import type { PastTrip } from '../types/pastTrip';
import type {
  Booking,
  BookingInternalNote,
  BookingStatus,
  CustomAnswer
} from '../types/booking';
import type { AdminUser, AuthSession } from '../types/auth';
import { DEFAULT_COMPANY_SETTINGS, type CompanySettings } from '../types/settings';

export const SESSION_STORAGE_KEY = 'northbound_admin_session_v1';
export const TRIPS_REFRESH_EVENT = 'northbound-trips-refresh';
export const PAST_TRIPS_REFRESH_EVENT = 'northbound-past-trips-refresh';
export const SETTINGS_REFRESH_EVENT = 'northbound-settings-refresh';
export const AUTH_EXPIRED_EVENT = 'northbound-auth-expired';

export type CampaignTemplateType =
  | 'trip_launch'
  | 'last_call'
  | 'past_trip_story'
  | 'custom_announcement'
  | 'custom_email';

export interface EmailCampaignRecord {
  id: string;
  templateType: CampaignTemplateType | string;
  subject: string;
  preheader?: string;
  tripId?: string;
  pastTripId?: string;
  segment: string;
  destinationFilter?: string;
  headline?: string;
  customMessage?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  recipientsCount: number;
  sentCount: number;
  failedCount: number;
  sentBy: string;
  createdAt: string;
}

export interface CampaignPayload {
  templateType: CampaignTemplateType;
  tripId?: string;
  pastTripId?: string;
  segment?: 'all' | 'travelers' | 'newsletter' | 'opted_in';
  destination?: string;
  search?: string;
  subject?: string;
  preheader?: string;
  eyebrow?: string;
  headline?: string;
  customMessage?: string;
  ctaLabel?: string;
  ctaUrl?: string;
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface FileUploadPayload {
  fileName: string;
  mimeType: string;
  fileBase64: string;
}

export interface CreateBookingParticipantPayload {
  name: string;
  phoneNumber?: string;
  email?: string;
  customAnswers?: Array<CustomAnswer & { file?: FileUploadPayload }>;
}

export interface CreateBookingPayload {
  tripId: string;
  customerName: string;
  phoneNumber: string;
  email: string;
  numberOfParticipants: number;
  participants?: CreateBookingParticipantPayload[];
  specialRequests?: string;
  idempotencyKey?: string;
  customAnswers?: Array<CustomAnswer & { file?: FileUploadPayload }>;
  policyAcknowledgements?: Array<{ policyId: string; accepted: boolean }>;
  paymentReceipt?: FileUploadPayload;
  paymentReference?: string;
}

export interface BookingCounts {
  total: number;
  pending: number;
  confirmed: number;
  rejected: number;
  cancelled: number;
}

function getStoredToken(): string | null {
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

async function request<T>(path: string, options: RequestInit = {}, auth = false): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {})
  };

  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers
    });
  } catch {
    throw new ApiError(0, 'Unable to reach the Northbound server. Please check your connection.');
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response fallback
  }

  if (!response.ok) {
    if (auth && response.status === 401) {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    const msg =
      typeof data.error === 'string'
        ? data.error
        : `Request failed with status ${response.status}.`;
    throw new ApiError(response.status, msg);
  }

  return data as T;
}

export function notifyTripsRefresh(): void {
  window.dispatchEvent(new Event(TRIPS_REFRESH_EVENT));
}

export const api = {
  async getPublicTrips(): Promise<Trip[]> {
    const res = await request<{ trips: Trip[] }>('/trips');
    return res.trips;
  },

  async getPublicTrip(id: string): Promise<Trip> {
    const res = await request<{ trip: Trip }>(`/trips/${encodeURIComponent(id)}`);
    return res.trip;
  },

  async createBooking(
    payload: CreateBookingPayload
  ): Promise<{ booking: Booking; tripSpotsLeft: number | null }> {
    return request<{ booking: Booking; tripSpotsLeft: number | null }>('/bookings', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async adminLogin(email: string, password: string): Promise<AuthSession> {
    return request<AuthSession>('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
  },

  async adminMe(): Promise<{ user: AdminUser }> {
    return request<{ user: AdminUser }>('/admin/me', {}, true);
  },

  async adminLogout(): Promise<void> {
    await request<{ success: boolean }>('/admin/logout', { method: 'POST' }, true);
  },

  async getAdminBookings(filters?: {
    status?: string;
    tripId?: string;
    search?: string;
  }): Promise<{ bookings: Booking[]; counts: BookingCounts }> {
    const params = new URLSearchParams();
    if (filters?.status && filters.status !== 'All') params.set('status', filters.status);
    if (filters?.tripId && filters.tripId !== 'All') params.set('tripId', filters.tripId);
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    const qs = params.toString();
    return request<{ bookings: Booking[]; counts: BookingCounts }>(
      `/admin/bookings${qs ? `?${qs}` : ''}`,
      {},
      true
    );
  },

  async updateBookingStatus(
    id: string,
    status: BookingStatus,
    note?: string
  ): Promise<Booking> {
    const res = await request<{ booking: Booking }>(
      `/admin/bookings/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, note })
      },
      true
    );
    return res.booking;
  },

  async getAdminTrips(): Promise<Trip[]> {
    const data = await request<{ trips: Trip[] }>('/admin/trips', {}, true);
    return data.trips;
  },

  async createAdminTrip(payload: Partial<Trip>): Promise<Trip> {
    const data = await request<{ trip: Trip }>(
      '/admin/trips',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      },
      true
    );
    window.dispatchEvent(new Event(TRIPS_REFRESH_EVENT));
    return data.trip;
  },

  async updateAdminTrip(id: string, payload: Partial<Trip>): Promise<Trip> {
    const data = await request<{ trip: Trip }>(
      `/admin/trips/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload)
      },
      true
    );
    window.dispatchEvent(new Event(TRIPS_REFRESH_EVENT));
    return data.trip;
  },

  async updateAdminTripStatus(id: string, status: Trip['status']): Promise<Trip> {
    const data = await request<{ trip: Trip }>(
      `/admin/trips/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status })
      },
      true
    );
    window.dispatchEvent(new Event(TRIPS_REFRESH_EVENT));
    return data.trip;
  },

  async toggleTripRegistration(id: string, registrationOpen: boolean): Promise<Trip> {
    const data = await request<{ trip: Trip }>(
      `/admin/trips/${encodeURIComponent(id)}/registration`,
      {
        method: 'PATCH',
        body: JSON.stringify({ registrationOpen })
      },
      true
    );
    window.dispatchEvent(new Event(TRIPS_REFRESH_EVENT));
    return data.trip;
  },

  async deleteAdminTrip(id: string, force = false): Promise<void> {
    const qs = force ? '?force=true' : '';
    await request<{ deleted: boolean }>(
      `/admin/trips/${encodeURIComponent(id)}${qs}`,
      { method: 'DELETE' },
      true
    );
    window.dispatchEvent(new Event(TRIPS_REFRESH_EVENT));
  },

  async downloadTripManifestCsv(id: string, status?: string): Promise<void> {
    const token = getStoredToken();
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await fetch(`/api/admin/trips/${encodeURIComponent(id)}/manifest.csv${qs}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!response.ok) {
      if (response.status === 401) {
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      }
      let message = 'Failed to export manifest CSV.';
      try {
        const errData = (await response.json()) as { error?: string };
        if (errData.error) message = errData.error;
      } catch {
        // Ignore non-JSON error
      }
      throw new ApiError(response.status, message);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `manifest-${id}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  async uploadPaymentProof(
    bookingReference: string,
    payload: { paymentReference?: string; fileName: string; mimeType: string; fileBase64: string }
  ): Promise<Booking> {
    const data = await request<{ booking: Booking }>(
      `/bookings/${encodeURIComponent(bookingReference)}/payment-proof`,
      {
        method: 'POST',
        body: JSON.stringify(payload)
      },
      false
    );
    return data.booking;
  },

  async verifyBookingPayment(id: string): Promise<Booking> {
    const data = await request<{ booking: Booking }>(
      `/admin/bookings/${encodeURIComponent(id)}/verify-payment`,
      { method: 'POST' },
      true
    );
    return data.booking;
  },

  async approveBooking(id: string, note?: string): Promise<{ booking: Booking; alreadyConfirmed?: boolean }> {
    return request<{ booking: Booking; alreadyConfirmed?: boolean }>(
      `/admin/bookings/${encodeURIComponent(id)}/approve`,
      {
        method: 'POST',
        body: JSON.stringify({ note })
      },
      true
    );
  },

  async rejectBooking(id: string, reason: string): Promise<Booking> {
    const data = await request<{ booking: Booking }>(
      `/admin/bookings/${encodeURIComponent(id)}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ reason })
      },
      true
    );
    return data.booking;
  },

  async addBookingNote(id: string, content: string): Promise<{ note: BookingInternalNote; booking: Booking }> {
    return request<{ note: BookingInternalNote; booking: Booking }>(
      `/admin/bookings/${encodeURIComponent(id)}/notes`,
      {
        method: 'POST',
        body: JSON.stringify({ content })
      },
      true
    );
  },

  async getTripFormVersions(tripId: string): Promise<TripFormVersion[]> {
    const data = await request<{ versions: TripFormVersion[] }>(
      `/admin/trips/${encodeURIComponent(tripId)}/form-versions`,
      {},
      true
    );
    return data.versions;
  },

  async downloadBoardingPassPdf(id: string, bookingReference?: string): Promise<void> {
    const token = getStoredToken();
    const response = await fetch(`/api/admin/bookings/${encodeURIComponent(id)}/boarding-pass.pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!response.ok) {
      if (response.status === 401) {
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      }
      let message = 'Failed to download boarding pass PDF.';
      try {
        const errData = (await response.json()) as { error?: string };
        if (errData.error) message = errData.error;
      } catch {
        // Ignore
      }
      throw new ApiError(response.status, message);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `boarding-pass-${bookingReference || id}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  async fetchProtectedFileBlobUrl(url: string): Promise<{ blobUrl: string; mimeType: string }> {
    const token = getStoredToken();
    const response = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!response.ok) {
      if (response.status === 401) {
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      }
      throw new ApiError(response.status, 'Failed to load protected file.');
    }
    const mimeType = response.headers.get('Content-Type') || 'application/octet-stream';
    const blob = await response.blob();
    return { blobUrl: URL.createObjectURL(blob), mimeType };
  },

  async resendBookingEmail(id: string): Promise<{ ok: boolean; template: string; status: string; provider?: string }> {
    return request<{ ok: boolean; template: string; status: string; provider?: string }>(
      `/admin/bookings/${encodeURIComponent(id)}/resend-email`,
      { method: 'POST' },
      true
    );
  },

  async getConfirmedPhones(tripId: string): Promise<{ tripId: string; count: number; phones: string[] }> {
    return request<{ tripId: string; count: number; phones: string[] }>(
      `/admin/trips/${encodeURIComponent(tripId)}/confirmed-phones`,
      {},
      true
    );
  },

  async subscribeNewsletter(email: string, fullName?: string): Promise<{ deduplicated: boolean }> {
    return request<{ deduplicated: boolean }>(
      '/subscribers',
      {
        method: 'POST',
        body: JSON.stringify({ email, fullName })
      },
      false
    );
  },

  async getAdminCustomers(filters?: {
    segment?: string;
    destination?: string;
    search?: string;
  }): Promise<{
    customers: Array<{
      id: string;
      fullName: string;
      email: string;
      phoneNumber?: string;
      source: string;
      marketingOptIn: boolean;
      tripsCount: number;
      lastTripId?: string;
      lastTripTitle?: string;
      createdAt: string;
    }>;
    total: number;
  }> {
    const params = new URLSearchParams();
    if (filters?.segment) params.set('segment', filters.segment);
    if (filters?.destination) params.set('destination', filters.destination);
    if (filters?.search) params.set('search', filters.search);
    const qs = params.toString();
    return request(`/admin/customers${qs ? `?${qs}` : ''}`, {}, true);
  },

  async downloadBroadcastCsv(filters?: { segment?: string; destination?: string; search?: string }): Promise<void> {
    const params = new URLSearchParams();
    if (filters?.segment) params.set('segment', filters.segment);
    if (filters?.destination) params.set('destination', filters.destination);
    if (filters?.search) params.set('search', filters.search);
    const qs = params.toString();
    const token = getStoredToken();
    const response = await fetch(`/api/admin/customers/broadcast.csv${qs ? `?${qs}` : ''}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!response.ok) throw new ApiError(response.status, 'Failed to export WhatsApp broadcast list.');
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'whatsapp-broadcast-list.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  async sendTripLaunchCampaign(
    tripId: string,
    message?: string
  ): Promise<{ ok: boolean; recipientsCount: number; sentCount: number }> {
    return request(
      '/admin/campaigns/trip-launch',
      {
        method: 'POST',
        body: JSON.stringify({ tripId, message })
      },
      true
    );
  },

  async getAdminCampaigns(): Promise<{ campaigns: EmailCampaignRecord[] }> {
    return request<{ campaigns: EmailCampaignRecord[] }>('/admin/campaigns', {}, true);
  },

  async previewCampaign(payload: CampaignPayload): Promise<{
    templateType: CampaignTemplateType;
    subject: string;
    preheader: string;
    html: string;
    text: string;
    recipientsCount: number;
  }> {
    return request(
      '/admin/campaigns/preview',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      },
      true
    );
  },

  async sendTestCampaign(
    payload: CampaignPayload & { testEmail?: string }
  ): Promise<{ ok: boolean; to: string; status: string; provider: string; error?: string }> {
    return request(
      '/admin/campaigns/test',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      },
      true
    );
  },

  async sendCampaign(payload: CampaignPayload): Promise<{
    ok: boolean;
    campaign: EmailCampaignRecord;
    recipientsCount: number;
    sentCount: number;
    failedCount: number;
  }> {
    return request(
      '/admin/campaigns/send',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      },
      true
    );
  },

  async getPublicSettings(): Promise<CompanySettings> {
    const data = await request<{ settings: CompanySettings }>('/settings');
    return data.settings;
  },

  async getAdminSettings(): Promise<CompanySettings> {
    const data = await request<{ settings: CompanySettings }>('/admin/settings', {}, true);
    return data.settings;
  },

  async updateAdminSettings(payload: CompanySettings): Promise<CompanySettings> {
    const data = await request<{ settings: CompanySettings }>(
      '/admin/settings',
      {
        method: 'PUT',
        body: JSON.stringify(payload)
      },
      true
    );
    window.dispatchEvent(new Event(SETTINGS_REFRESH_EVENT));
    return data.settings;
  },

  async updateAdminBooking(
    id: string,
    payload: {
      customerName?: string;
      phoneNumber?: string;
      email?: string;
      numberOfParticipants?: number;
      specialRequests?: string;
      paymentReference?: string;
      customAnswers?: CustomAnswer[];
      editNote?: string;
    }
  ): Promise<Booking> {
    const data = await request<{ booking: Booking }>(
      `/admin/bookings/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload)
      },
      true
    );
    return data.booking;
  },

  async deleteAdminBooking(id: string): Promise<void> {
    await request<{ deleted: boolean }>(
      `/admin/bookings/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      true
    );
  },

  async downloadRegistrationsExcel(filters?: {
    tripId?: string;
    status?: string;
    search?: string;
    columns?: string[];
  }): Promise<void> {
    const token = getStoredToken();
    const params = new URLSearchParams();
    if (filters?.status && filters.status !== 'All') params.set('status', filters.status);
    if (filters?.tripId && filters.tripId !== 'All') params.set('tripId', filters.tripId);
    if (filters?.search?.trim()) params.set('search', filters.search.trim());
    if (filters?.columns && filters.columns.length > 0) {
      for (const colId of filters.columns) {
        params.append('col', colId);
      }
    }
    const qs = params.toString();
    const response = await fetch(`/api/admin/bookings/export.xlsx${qs ? `?${qs}` : ''}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!response.ok) {
      if (response.status === 401) {
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      }
      let message = 'Failed to export Excel workbook.';
      try {
        const errData = (await response.json()) as { error?: string };
        if (errData.error) message = errData.error;
      } catch {
        // Ignore non-JSON error
      }
      throw new ApiError(response.status, message);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const scope =
      filters?.tripId && filters.tripId !== 'All'
        ? filters.tripId.replace(/[^A-Za-z0-9_-]/g, '_')
        : 'all';
    link.download = `northbound-registrations-${scope}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  async downloadTripResponsesExcel(
    tripId: string,
    options?: string | { status?: string; columns?: string[] }
  ): Promise<void> {
    const token = getStoredToken();
    const status = typeof options === 'string' ? options : options?.status;
    const columns = typeof options === 'object' && options !== null ? options.columns : undefined;
    const params = new URLSearchParams();
    if (status && status !== 'All') {
      params.set('status', status);
    }
    if (columns && columns.length > 0) {
      for (const colId of columns) {
        params.append('col', colId);
      }
    }
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(
      `/api/admin/trips/${encodeURIComponent(tripId)}/responses.xlsx${qs}`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      }
    );
    if (!response.ok) {
      if (response.status === 401) {
        window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
      }
      let message = 'Failed to export trip responses Excel workbook.';
      try {
        const errData = (await response.json()) as { error?: string };
        if (errData.error) message = errData.error;
      } catch {
        // Ignore non-JSON error
      }
      throw new ApiError(response.status, message);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `responses-${tripId}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  async trackBooking(
    bookingReference: string,
    contact: string
  ): Promise<{
    booking: {
      bookingReference: string;
      tripId: string;
      tripTitle: string;
      customerName: string;
      email: string;
      phoneNumber: string;
      numberOfParticipants: number;
      totalBookingAmount: number;
      formattedAmount: string;
      bookingDate: string;
      bookingStatus: BookingStatus;
      rejectionReason?: string;
      boardingPassAvailable?: boolean;
      payment: Booking['payment'];
      specialRequests?: string;
      customAnswers?: CustomAnswer[];
    };
    matchedParticipant?: {
      index: number;
      total: number;
      name: string;
      email?: string;
      phoneNumber?: string;
      customAnswers?: CustomAnswer[];
    };
    trip: {
      id: string;
      title: string;
      destination: string;
      location: string;
      dates: string;
      departureDate: string;
      returnDate: string;
      duration: string;
      itinerary: Trip['itinerary'];
      instructions: string[];
      whatsappGroupLink?: string;
    } | null;
  }> {
    return request(
      '/bookings/track',
      {
        method: 'POST',
        body: JSON.stringify({ bookingReference, contact })
      },
      false
    );
  },

  async downloadTrackedBoardingPassPdf(bookingReference: string, contact: string): Promise<void> {
    const response = await fetch('/api/bookings/track/boarding-pass', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bookingReference, contact })
    });
    if (!response.ok) {
      let message = 'Failed to download boarding pass PDF.';
      try {
        const errData = (await response.json()) as { error?: string };
        if (errData.error) message = errData.error;
      } catch {
        // Ignore
      }
      throw new ApiError(response.status, message);
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `boarding-pass-${bookingReference}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  async uploadAdminMedia(
    dataUrl: string,
    filename?: string
  ): Promise<{ id: string; url: string; filename?: string; mimeType: string; sizeBytes: number }> {
    return request(
      '/admin/media',
      {
        method: 'POST',
        body: JSON.stringify({ dataUrl, filename })
      },
      true
    );
  },

  async getPublicPastTrips(): Promise<PastTrip[]> {
    const data = await request<{ pastTrips: PastTrip[] }>('/past-trips');
    return data.pastTrips || [];
  },

  async getAdminPastTrips(): Promise<PastTrip[]> {
    const data = await request<{ pastTrips: PastTrip[] }>('/admin/past-trips', {}, true);
    return data.pastTrips || [];
  },

  async createAdminPastTrip(
    payload: Omit<PastTrip, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<PastTrip> {
    const data = await request<{ pastTrip: PastTrip }>(
      '/admin/past-trips',
      {
        method: 'POST',
        body: JSON.stringify(payload)
      },
      true
    );
    window.dispatchEvent(new Event(PAST_TRIPS_REFRESH_EVENT));
    return data.pastTrip;
  },

  async updateAdminPastTrip(
    id: string,
    payload: Partial<Omit<PastTrip, 'id' | 'createdAt' | 'updatedAt'>>
  ): Promise<PastTrip> {
    const data = await request<{ pastTrip: PastTrip }>(
      `/admin/past-trips/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload)
      },
      true
    );
    window.dispatchEvent(new Event(PAST_TRIPS_REFRESH_EVENT));
    return data.pastTrip;
  },

  async deleteAdminPastTrip(id: string): Promise<void> {
    await request<{ deleted: boolean }>(
      `/admin/past-trips/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      true
    );
    window.dispatchEvent(new Event(PAST_TRIPS_REFRESH_EVENT));
  }
};

export function usePublicSettings(): CompanySettings {
  const [settings, setSettings] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);

  useEffect(() => {
    let active = true;
    const load = () => {
      void api
        .getPublicSettings()
        .then((s) => {
          if (active) setSettings(s);
        })
        .catch(() => {
          // Keep defaults if offline
        });
    };
    load();
    window.addEventListener(SETTINGS_REFRESH_EVENT, load);
    return () => {
      active = false;
      window.removeEventListener(SETTINGS_REFRESH_EVENT, load);
    };
  }, []);

  return settings;
}

export function usePublicTrips() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTrips = useCallback(async () => {
    try {
      setError(null);
      const data = await api.getPublicTrips();
      setTrips(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load expeditions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTrips();
    const handleRefresh = () => {
      void loadTrips();
    };
    window.addEventListener(TRIPS_REFRESH_EVENT, handleRefresh);
    return () => window.removeEventListener(TRIPS_REFRESH_EVENT, handleRefresh);
  }, [loadTrips]);

  return {
    trips,
    loading,
    error,
    refreshTrips: loadTrips
  };
}

export function usePublicPastTrips() {
  const [pastTrips, setPastTrips] = useState<PastTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPastTrips = useCallback(async () => {
    try {
      setError(null);
      const data = await api.getPublicPastTrips();
      setPastTrips(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load past trips.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPastTrips();
    const handleRefresh = () => {
      void loadPastTrips();
    };
    window.addEventListener(PAST_TRIPS_REFRESH_EVENT, handleRefresh);
    return () => window.removeEventListener(PAST_TRIPS_REFRESH_EVENT, handleRefresh);
  }, [loadPastTrips]);

  return {
    pastTrips,
    loading,
    error,
    refreshPastTrips: loadPastTrips
  };
}
