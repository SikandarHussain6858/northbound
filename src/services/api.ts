import { useState, useEffect, useCallback } from 'react';
import type { Trip } from '../types/trip';
import type { Booking, BookingStatus, CustomAnswer } from '../types/booking';
import type { AdminUser, AuthSession } from '../types/auth';

export const SESSION_STORAGE_KEY = 'northbound_admin_session_v1';
export const TRIPS_REFRESH_EVENT = 'northbound-trips-refresh';
export const AUTH_EXPIRED_EVENT = 'northbound-auth-expired';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface CreateBookingPayload {
  tripId: string;
  customerName: string;
  phoneNumber: string;
  email: string;
  numberOfParticipants: number;
  specialRequests?: string;
  customAnswers?: CustomAnswer[];
}

export interface BookingCounts {
  total: number;
  pending: number;
  confirmed: number;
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
  ): Promise<{ booking: Booking; tripSpotsLeft: number }> {
    return request<{ booking: Booking; tripSpotsLeft: number }>('/bookings', {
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
  }
};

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
