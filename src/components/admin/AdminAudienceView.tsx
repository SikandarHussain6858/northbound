import React, { useState, useEffect, useCallback } from 'react';
import { Users, Download, Mail, Search, CheckCircle2, Send, X } from 'lucide-react';
import { api } from '../../services/api';
import type { Trip } from '../../types/trip';

interface CustomerItem {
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
}

export const AdminAudienceView: React.FC = () => {
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [segment, setSegment] = useState<'all' | 'travelers' | 'newsletter' | 'opted_in'>('all');
  const [destination, setDestination] = useState('');
  const [search, setSearch] = useState('');
  const [showCampaignPanel, setShowCampaignPanel] = useState(false);
  const [launchTripId, setLaunchTripId] = useState('');
  const [launchMessage, setLaunchMessage] = useState('');
  const [sendingCampaign, setSendingCampaign] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const loadCustomers = useCallback(async () => {
    try {
      const data = await api.getAdminCustomers({ segment, destination, search });
      setCustomers(data.customers);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to load customers.');
    }
  }, [segment, destination, search]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  useEffect(() => {
    void api
      .getAdminTrips()
      .then((list) => {
        setTrips(list);
        if (list.length > 0 && !launchTripId) {
          setLaunchTripId(list[0].id);
        }
      })
      .catch(() => {});
  }, [launchTripId]);

  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!launchTripId || sendingCampaign) return;
    try {
      setSendingCampaign(true);
      const res = await api.sendTripLaunchCampaign(launchTripId, launchMessage.trim() || undefined);
      showNotice(`Trip launch email sent to ${res.sentCount} of ${res.recipientsCount} opted-in contacts.`);
      setLaunchMessage('');
      setShowCampaignPanel(false);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to send campaign.');
    } finally {
      setSendingCampaign(false);
    }
  };

  return (
    <div className="space-y-5 font-poppins">
      {notice && (
        <div className="p-3.5 rounded-2xl bg-[#0F162A] text-white text-xs sm:text-sm flex items-center justify-between shadow-md">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{notice}</span>
          </div>
          <button onClick={() => setNotice(null)} className="text-slate-400 hover:text-white px-2">
            ✕
          </button>
        </div>
      )}

      {/* Top Toolbar: Filters + 2 Clear Actions */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or phone..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/30"
            />
          </div>

          <select
            value={segment}
            onChange={(e) => setSegment(e.target.value as typeof segment)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
          >
            <option value="all">All Contacts ({customers.length})</option>
            <option value="travelers">Past Travelers</option>
            <option value="newsletter">Newsletter Subscribers</option>
            <option value="opted_in">Marketing Opt-In</option>
          </select>

          <input
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Filter by trip (e.g. Hunza)"
            className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 w-44"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCampaignPanel((v) => !v)}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Send Launch Email</span>
          </button>

          <button
            type="button"
            onClick={() => void api.downloadBroadcastCsv({ segment, destination, search })}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export WhatsApp List</span>
          </button>
        </div>
      </div>

      {/* Collapsible Trip Launch Email Panel */}
      {showCampaignPanel && (
        <form
          onSubmit={handleSendCampaign}
          className="bg-white rounded-2xl border border-indigo-200 p-5 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-slate-900">
              <Mail className="w-4 h-4 text-indigo-600" />
              <h2 className="font-semibold text-sm">Announce a Trip to Opted-In Contacts</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowCampaignPanel(false)}
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={launchTripId}
              onChange={(e) => setLaunchTripId(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white"
            >
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.dates})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={launchMessage}
              onChange={(e) => setLaunchMessage(e.target.value)}
              placeholder="Optional personal note for your email..."
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800"
            />
            <button
              type="submit"
              disabled={sendingCampaign || !launchTripId}
              className="inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sendingCampaign ? 'Sending...' : 'Send Announcement'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Contacts Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="px-5 py-3.5">Contact</th>
                <th className="px-5 py-3.5">Phone</th>
                <th className="px-5 py-3.5">Type</th>
                <th className="px-5 py-3.5">Trips</th>
                <th className="px-5 py-3.5">Last Trip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                    <Users className="w-6 h-6 mx-auto mb-2 opacity-50" />
                    No contacts match the current filters.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{c.fullName}</div>
                      <div className="text-slate-500">{c.email}</div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{c.phoneNumber || '—'}</td>
                    <td className="px-5 py-3.5">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                        {c.source === 'newsletter' ? 'Newsletter' : 'Traveler'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{c.tripsCount}</td>
                    <td className="px-5 py-3.5 text-slate-600">{c.lastTripTitle || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
