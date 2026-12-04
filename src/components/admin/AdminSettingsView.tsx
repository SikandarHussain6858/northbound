import React, { useState, useEffect } from 'react';
import { Save, CheckCircle2, Building, Mail, Share2, Landmark, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';
import { DEFAULT_COMPANY_SETTINGS, CompanySettings } from '../../types/settings';

export const AdminSettingsView: React.FC = () => {
  const [formData, setFormData] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void api
      .getAdminSettings()
      .then((s) => {
        if (active) setFormData(s);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load company settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);
    setSaving(true);
    try {
      const updated = await api.updateAdminSettings(formData);
      setFormData(updated);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn font-poppins max-w-4xl">
      <div>
        <h2 className="font-volkhov font-bold text-2xl text-slate-900">
          Website Content & Company Profile
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Manage public contact details, company introduction, WhatsApp, and social channels
        </p>
      </div>

      {savedSuccess && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center space-x-3 text-sm animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <span>Website content, bank details, and contact information saved to database!</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-center space-x-3 text-sm">
          <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs font-medium">
          Loading company settings from SQLite...
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Company Identity */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <h3 className="font-volkhov font-bold text-base text-slate-900 border-b border-slate-100 pb-3 flex items-center space-x-2">
            <Building className="w-4 h-4 text-slate-700" />
            <span>Company Branding</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Company Name
              </label>
              <input
                type="text"
                required
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Tagline
              </label>
              <input
                type="text"
                value={formData.tagline}
                onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Introduction & Brand Bio
            </label>
            <textarea
              rows={3}
              value={formData.introduction}
              onChange={(e) => setFormData({ ...formData, introduction: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
            />
          </div>
        </div>

        {/* Contact Information */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <h3 className="font-volkhov font-bold text-base text-slate-900 border-b border-slate-100 pb-3 flex items-center space-x-2">
            <Mail className="w-4 h-4 text-slate-700" />
            <span>Contact & Support Information</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Contact Email
              </label>
              <input
                type="email"
                required
                value={formData.contactEmail}
                onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Official Phone Number
              </label>
              <input
                type="text"
                required
                value={formData.supportPhone}
                onChange={(e) => setFormData({ ...formData, supportPhone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                WhatsApp Business Number
              </label>
              <input
                type="text"
                required
                value={formData.whatsappNumber}
                onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Physical Office Address
            </label>
            <input
              type="text"
              value={formData.officeAddress}
              onChange={(e) => setFormData({ ...formData, officeAddress: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
            />
          </div>
        </div>

        {/* Social Media Links */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <h3 className="font-volkhov font-bold text-base text-slate-900 border-b border-slate-100 pb-3 flex items-center space-x-2">
            <Share2 className="w-4 h-4 text-slate-700" />
            <span>Social Media Handles</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Instagram URL
              </label>
              <input
                type="url"
                value={formData.socialLinks.instagram}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    socialLinks: { ...formData.socialLinks, instagram: e.target.value }
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Facebook Page URL
              </label>
              <input
                type="url"
                value={formData.socialLinks.facebook}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    socialLinks: { ...formData.socialLinks, facebook: e.target.value }
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                YouTube Channel URL
              </label>
              <input
                type="url"
                value={formData.socialLinks.youtube}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    socialLinks: { ...formData.socialLinks, youtube: e.target.value }
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Twitter / X Profile URL
              </label>
              <input
                type="url"
                value={formData.socialLinks.twitter}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    socialLinks: { ...formData.socialLinks, twitter: e.target.value }
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>
          </div>
        </div>

        {/* Bank Account & IBFT Instructions */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs space-y-4">
          <h3 className="font-volkhov font-bold text-base text-slate-900 border-b border-slate-100 pb-3 flex items-center space-x-2">
            <Landmark className="w-4 h-4 text-slate-700" />
            <span>Bank Account &amp; IBFT Payment Instructions (Used in Booking Emails)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Bank Name
              </label>
              <input
                type="text"
                value={formData.bankDetails?.bankName || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    bankDetails: {
                      bankName: e.target.value,
                      accountTitle: formData.bankDetails?.accountTitle || '',
                      accountNumber: formData.bankDetails?.accountNumber || '',
                      iban: formData.bankDetails?.iban || '',
                      instructions: formData.bankDetails?.instructions || ''
                    }
                  })
                }
                placeholder="e.g. Meezan Bank Limited"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Account Title
              </label>
              <input
                type="text"
                value={formData.bankDetails?.accountTitle || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    bankDetails: {
                      bankName: formData.bankDetails?.bankName || '',
                      accountTitle: e.target.value,
                      accountNumber: formData.bankDetails?.accountNumber || '',
                      iban: formData.bankDetails?.iban || '',
                      instructions: formData.bankDetails?.instructions || ''
                    }
                  })
                }
                placeholder="e.g. Northbound by HBR"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Account Number
              </label>
              <input
                type="text"
                value={formData.bankDetails?.accountNumber || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    bankDetails: {
                      bankName: formData.bankDetails?.bankName || '',
                      accountTitle: formData.bankDetails?.accountTitle || '',
                      accountNumber: e.target.value,
                      iban: formData.bankDetails?.iban || '',
                      instructions: formData.bankDetails?.instructions || ''
                    }
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                IBAN
              </label>
              <input
                type="text"
                value={formData.bankDetails?.iban || ''}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    bankDetails: {
                      bankName: formData.bankDetails?.bankName || '',
                      accountTitle: formData.bankDetails?.accountTitle || '',
                      accountNumber: formData.bankDetails?.accountNumber || '',
                      iban: e.target.value,
                      instructions: formData.bankDetails?.instructions || ''
                    }
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              IBFT Transfer Instructions
            </label>
            <textarea
              rows={2}
              value={formData.bankDetails?.instructions || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  bankDetails: {
                    bankName: formData.bankDetails?.bankName || '',
                    accountTitle: formData.bankDetails?.accountTitle || '',
                    accountNumber: formData.bankDetails?.accountNumber || '',
                    iban: formData.bankDetails?.iban || '',
                    instructions: e.target.value
                  }
                })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving || loading}
            className="inline-flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm px-6 py-3 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
