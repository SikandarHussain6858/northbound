import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Download,
  Mail,
  Search,
  CheckCircle2,
  History,
  UserCheck,
  Compass
} from 'lucide-react';
import { api, type EmailCampaignRecord } from '../../services/api';
import type { Trip } from '../../types/trip';
import type { PastTrip } from '../../types/pastTrip';
import { CampaignComposerModal } from './CampaignComposerModal';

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

const TEMPLATE_LABELS: Record<string, string> = {
  trip_launch: 'Trip Launch',
  last_call: 'Last Few Seats',
  past_trip_story: 'Past Trip Story',
  custom_announcement: 'Announcement',
  custom_email: 'Custom Email'
};

export const AdminAudienceView: React.FC = () => {
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [allContactsCount, setAllContactsCount] = useState(0);
  const [optedInCount, setOptedInCount] = useState(0);
  const [travelersCount, setTravelersCount] = useState(0);

  const [trips, setTrips] = useState<Trip[]>([]);
  const [pastTrips, setPastTrips] = useState<PastTrip[]>([]);
  const [campaigns, setCampaigns] = useState<EmailCampaignRecord[]>([]);

  const [activeTab, setActiveTab] = useState<'contacts' | 'campaigns'>('contacts');
  const [segment, setSegment] = useState<'all' | 'travelers' | 'newsletter' | 'opted_in'>('all');
  const [destination, setDestination] = useState('');
  const [search, setSearch] = useState('');

  const [composerOpen, setComposerOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4500);
  };

  const loadCustomers = useCallback(async () => {
    try {
      const data = await api.getAdminCustomers({ segment, destination, search });
      setCustomers(data.customers);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to load contacts.');
    }
  }, [segment, destination, search]);

  const loadSummaryAndCampaigns = useCallback(async () => {
    try {
      const [allRes, campRes] = await Promise.all([
        api.getAdminCustomers({ segment: 'all' }),
        api.getAdminCampaigns()
      ]);
      setAllContactsCount(allRes.customers.length);
      setOptedInCount(allRes.customers.filter((c) => c.marketingOptIn).length);
      setTravelersCount(allRes.customers.filter((c) => c.tripsCount > 0).length);
      setCampaigns(campRes.campaigns);
    } catch {
      // Non-blocking summary refresh
    }
  }, []);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  useEffect(() => {
    void loadSummaryAndCampaigns();
    void api.getAdminTrips().then(setTrips).catch(() => {});
    void api.getAdminPastTrips().then(setPastTrips).catch(() => {});
  }, [loadSummaryAndCampaigns]);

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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Contacts</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="font-volkhov font-bold text-2xl text-[#0F162A] mt-1">
            {allContactsCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Opted-In Reach</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-volkhov font-bold text-2xl text-emerald-700 mt-1">
            {optedInCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Past Travelers</span>
            <Compass className="w-4 h-4 text-slate-400" />
          </div>
          <div className="font-volkhov font-bold text-2xl text-[#0F162A] mt-1">
            {travelersCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Campaigns Sent</span>
            <Mail className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="font-volkhov font-bold text-2xl text-[#0F162A] mt-1">
            {campaigns.length}
          </div>
        </div>
      </div>

      {/* Top Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('contacts')}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'contacts'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Contacts ({customers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('campaigns')}
              className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === 'campaigns'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Campaign History ({campaigns.length})</span>
            </button>
          </div>

          {activeTab === 'contacts' && (
            <>
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, email, or phone..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/30"
                />
              </div>

              <select
                value={segment}
                onChange={(e) => setSegment(e.target.value as typeof segment)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="all">All Contacts</option>
                <option value="travelers">Past Travelers</option>
                <option value="newsletter">Newsletter Subscribers</option>
                <option value="opted_in">Marketing Opt-In</option>
              </select>

              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Filter by trip (e.g. Hunza)"
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 w-40"
              />
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2.5 rounded-xl bg-[#0F162A] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Create Email Campaign</span>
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

      {/* Contacts Table */}
      {activeTab === 'contacts' ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="px-5 py-3.5">Contact</th>
                  <th className="px-5 py-3.5">Phone</th>
                  <th className="px-5 py-3.5">Type</th>
                  <th className="px-5 py-3.5">Email Status</th>
                  <th className="px-5 py-3.5">Trips</th>
                  <th className="px-5 py-3.5">Last Trip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {customers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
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
                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            c.marketingOptIn
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500 border border-slate-200'
                          }`}
                        >
                          {c.marketingOptIn ? 'Subscribed' : 'Unsubscribed'}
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
      ) : (
        /* Campaign History Table */
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Template</th>
                  <th className="px-5 py-3.5">Subject</th>
                  <th className="px-5 py-3.5">Segment</th>
                  <th className="px-5 py-3.5">Delivered</th>
                  <th className="px-5 py-3.5">Sent By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {campaigns.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-slate-500 space-y-3">
                      <Mail className="w-6 h-6 mx-auto text-slate-300" />
                      <div>No marketing campaigns sent yet.</div>
                      <button
                        type="button"
                        onClick={() => setComposerOpen(true)}
                        className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#0F162A] text-white text-xs font-semibold hover:bg-[#1E293B]"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Create First Campaign</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  campaigns.map((cmp) => (
                    <tr key={cmp.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap">
                        {new Date(cmp.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                          {TEMPLATE_LABELS[cmp.templateType] || cmp.templateType}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900 max-w-xs truncate">
                        {cmp.subject}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 capitalize">
                        {cmp.segment}
                        {cmp.destinationFilter ? ` · ${cmp.destinationFilter}` : ''}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="font-semibold text-emerald-700">{cmp.sentCount}</span>
                        <span className="text-slate-400"> / {cmp.recipientsCount}</span>
                        {cmp.failedCount > 0 && (
                          <span className="ml-1.5 text-rose-600">({cmp.failedCount} failed)</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-500">{cmp.sentBy}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CampaignComposerModal
        isOpen={composerOpen}
        onClose={() => setComposerOpen(false)}
        trips={trips}
        pastTrips={pastTrips}
        initialSegment={segment}
        initialDestination={destination}
        onCampaignSent={(res) => {
          showNotice(
            `Campaign "${res.campaign.subject}" sent to ${res.sentCount} of ${res.recipientsCount} opted-in contacts.`
          );
          setActiveTab('campaigns');
          void loadSummaryAndCampaigns();
        }}
      />
    </div>
  );
};
