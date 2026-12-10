import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Save, AlertCircle, FileText } from 'lucide-react';
import type { Booking, CustomAnswer } from '../../types/booking';
import type { Trip } from '../../types/trip';
import { api, notifyTripsRefresh } from '../../services/api';
import { ADMIN_BOOKINGS_UPDATED_EVENT } from './AdminLayout';

interface EditRegistrationModalProps {
  booking: Booking | null;
  trip?: Trip | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (updated: Booking) => void;
}

export const EditRegistrationModal: React.FC<EditRegistrationModalProps> = ({
  booking,
  trip,
  isOpen,
  onClose,
  onSaved
}) => {
  const [customerName, setCustomerName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [numberOfParticipants, setNumberOfParticipants] = useState(1);
  const [paymentReference, setPaymentReference] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [answers, setAnswers] = useState<CustomAnswer[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !booking) return;
    setCustomerName(booking.customerName);
    setPhoneNumber(booking.phoneNumber);
    setEmail(booking.email);
    setNumberOfParticipants(booking.numberOfParticipants || 1);
    setPaymentReference(booking.paymentReference || '');
    setSpecialRequests(booking.specialRequests || '');
    setAnswers((booking.customAnswers || []).map((a) => ({ ...a })));
    setError('');
  }, [isOpen, booking]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !booking) return null;

  const updateAnswer = (index: number, value: CustomAnswer['value']) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], value };
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      const updated = await api.updateAdminBooking(booking.id, {
        customerName: customerName.trim(),
        phoneNumber: phoneNumber.trim(),
        email: email.trim(),
        numberOfParticipants,
        paymentReference: paymentReference.trim(),
        specialRequests: specialRequests.trim(),
        customAnswers: answers
      });
      window.dispatchEvent(new Event(ADMIN_BOOKINGS_UPDATED_EVENT));
      notifyTripsRefresh();
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update registration.');
    } finally {
      setSaving(false);
    }
  };

  const fieldDefs = trip?.customFields || booking.formSnapshot?.fields || [];

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-sm overflow-hidden font-poppins">
      <div className="relative w-full max-w-2xl max-h-[92dvh] bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div>
            <h3 className="font-volkhov font-bold text-lg text-slate-900">
              Edit Registration · <span className="font-mono">{booking.bookingReference}</span>
            </h3>
            <p className="text-xs text-slate-500">{booking.tripTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs sm:text-sm">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone / WhatsApp *</label>
              <input
                type="text"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Participants *</label>
              <input
                type="number"
                min={1}
                max={50}
                required
                value={numberOfParticipants}
                onChange={(e) => setNumberOfParticipants(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Reference / IBFT ID</label>
              <input
                type="text"
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                placeholder="Optional IBFT / transaction ID"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Special Requests</label>
              <textarea
                rows={2}
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>
          </div>

          {answers.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Form Responses
              </h4>
              <div className="space-y-3">
                {answers.map((ans, idx) => {
                  const def = fieldDefs.find((f) => f.id === ans.fieldId);
                  const fieldType = ans.fieldType || def?.type || 'short_text';

                  return (
                    <div key={`${ans.fieldId}-${idx}`} className="bg-slate-50 p-3 rounded-xl border border-slate-200/70 space-y-1.5">
                      <label className="block text-xs font-semibold text-slate-800">{ans.label}</label>
                      {ans.fileUrl || fieldType === 'file_upload' ? (
                        <div className="flex items-center space-x-2 text-xs text-slate-600">
                          <FileText className="w-3.5 h-3.5 text-slate-500" />
                          <span>{ans.fileName || String(ans.value || 'No file uploaded')}</span>
                        </div>
                      ) : fieldType === 'checkbox' || typeof ans.value === 'boolean' ? (
                        <label className="inline-flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(ans.value)}
                            onChange={(e) => updateAnswer(idx, e.target.checked)}
                            className="w-4 h-4 rounded border-slate-300 text-slate-900"
                          />
                          <span>Agreed / Yes</span>
                        </label>
                      ) : Array.isArray(ans.value) ? (
                        <input
                          type="text"
                          value={ans.value.join(', ')}
                          onChange={(e) =>
                            updateAnswer(
                              idx,
                              e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean)
                            )
                          }
                          placeholder="Comma-separated values"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                      ) : (def?.type === 'dropdown' || def?.type === 'select' || def?.type === 'multiple_choice') &&
                        def.options &&
                        def.options.length > 0 ? (
                        <select
                          value={String(ans.value ?? '')}
                          onChange={(e) => updateAnswer(idx, e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                        >
                          <option value="">Select...</option>
                          {def.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : fieldType === 'long_text' || fieldType === 'textarea' ? (
                        <textarea
                          rows={2}
                          value={String(ans.value ?? '')}
                          onChange={(e) => updateAnswer(idx, e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                      ) : (
                        <input
                          type={fieldType === 'date' ? 'date' : fieldType === 'number' ? 'number' : 'text'}
                          value={String(ans.value ?? '')}
                          onChange={(e) =>
                            updateAnswer(
                              idx,
                              fieldType === 'number' && e.target.value !== ''
                                ? Number(e.target.value)
                                : e.target.value
                            )
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
