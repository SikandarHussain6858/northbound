import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Send,
  Sparkles,
  Flame,
  Camera,
  Megaphone,
  Monitor,
  Smartphone,
  Mail,
  Users,
  CheckCircle2,
  AlertCircle,
  Loader2,
  PenLine
} from 'lucide-react';
import {
  api,
  type CampaignTemplateType,
  type CampaignPayload,
  type EmailCampaignRecord
} from '../../services/api';
import { authService } from '../../services/authService';
import type { Trip } from '../../types/trip';
import type { PastTrip } from '../../types/pastTrip';

interface CampaignComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  trips: Trip[];
  pastTrips: PastTrip[];
  initialSegment: 'all' | 'travelers' | 'newsletter' | 'opted_in';
  initialDestination: string;
  onCampaignSent: (result: {
    campaign: EmailCampaignRecord;
    recipientsCount: number;
    sentCount: number;
    failedCount: number;
  }) => void;
}

const PRESETS: Array<{
  id: CampaignTemplateType;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'trip_launch',
    label: 'New Trip Launch',
    subtitle: 'Hero photo, highlights & Reserve CTA',
    icon: <Sparkles className="w-4 h-4" />
  },
  {
    id: 'last_call',
    label: 'Last Few Seats',
    subtitle: 'Urgency & scarcity follow-up',
    icon: <Flame className="w-4 h-4" />
  },
  {
    id: 'past_trip_story',
    label: 'Past Trip Story',
    subtitle: 'Reel/story + next departure bridge',
    icon: <Camera className="w-4 h-4" />
  },
  {
    id: 'custom_announcement',
    label: 'Announcement',
    subtitle: 'Custom letter & link',
    icon: <Megaphone className="w-4 h-4" />
  }
];

export const CampaignComposerModal: React.FC<CampaignComposerModalProps> = ({
  isOpen,
  onClose,
  trips,
  pastTrips,
  initialSegment,
  initialDestination,
  onCampaignSent
}) => {
  const adminUser = authService.getAdminUser();

  const [templateType, setTemplateType] = useState<CampaignTemplateType>('trip_launch');
  const [lastPreset, setLastPreset] = useState<CampaignTemplateType>('trip_launch');
  const [segment, setSegment] = useState<'all' | 'travelers' | 'newsletter' | 'opted_in'>('all');
  const [destination, setDestination] = useState('');
  const [tripId, setTripId] = useState('');
  const [pastTripId, setPastTripId] = useState('');

  const [subject, setSubject] = useState('');
  const [preheader, setPreheader] = useState('');
  const [eyebrow, setEyebrow] = useState('');
  const [headline, setHeadline] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaUrl, setCtaUrl] = useState('');

  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [previewData, setPreviewData] = useState<{
    subject: string;
    preheader: string;
    html: string;
    recipientsCount: number;
  } | null>(null);

  const [testEmail, setTestEmail] = useState(adminUser?.email || '');
  const [sendingTest, setSendingTest] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [confirmingSend, setConfirmingSend] = useState(false);
  const [sendingLive, setSendingLive] = useState(false);
  const [sendError, setSendError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSegment(initialSegment === 'opted_in' ? 'all' : initialSegment);
    setDestination(initialDestination);
    setTripId((prev) => prev || trips[0]?.id || '');
    setPastTripId((prev) => prev || pastTrips[0]?.id || '');
    setConfirmingSend(false);
    setSendError('');
    setTestFeedback(null);
  }, [isOpen, initialSegment, initialDestination, trips, pastTrips]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const payload: CampaignPayload = useMemo(
    () => ({
      templateType,
      tripId: tripId || undefined,
      pastTripId: pastTripId || undefined,
      segment,
      destination: destination.trim() || undefined,
      subject: subject.trim() || undefined,
      preheader: preheader.trim() || undefined,
      eyebrow: eyebrow.trim() || undefined,
      headline: headline.trim() || undefined,
      customMessage: customMessage.trim() || undefined,
      ctaLabel: ctaLabel.trim() || undefined,
      ctaUrl: ctaUrl.trim() || undefined
    }),
    [
      templateType,
      tripId,
      pastTripId,
      segment,
      destination,
      subject,
      preheader,
      eyebrow,
      headline,
      customMessage,
      ctaLabel,
      ctaUrl
    ]
  );

  useEffect(() => {
    if (!isOpen) return;
    const needsTrip = templateType === 'trip_launch' || templateType === 'last_call';
    if (needsTrip && !tripId) {
      setPreviewData(null);
      setPreviewError('Create or select a trip to preview this template.');
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError('');
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.previewCampaign(payload);
        if (!cancelled) {
          setPreviewData({
            subject: res.subject,
            preheader: res.preheader,
            html: res.html,
            recipientsCount: res.recipientsCount
          });
        }
      } catch (err) {
        if (!cancelled) {
          setPreviewError(err instanceof Error ? err.message : 'Could not render email preview.');
        }
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, payload, templateType, tripId]);

  const handleSelectPreset = (nextType: CampaignTemplateType) => {
    setTemplateType(nextType);
    if (nextType !== 'custom_email') {
      setLastPreset(nextType);
    }
    setConfirmingSend(false);
    setSendError('');
    // Clear overrides so the new preset's smart defaults or blank custom composer shine in preview
    setSubject('');
    setPreheader('');
    setEyebrow('');
    setHeadline('');
    setCustomMessage('');
    setCtaLabel('');
    setCtaUrl('');
  };

  const isCustomEmail = templateType === 'custom_email';
  const customEmailIncomplete = isCustomEmail && (!subject.trim() || !customMessage.trim());

  const handleSendTest = async () => {
    if (sendingTest) return;
    setSendingTest(true);
    setTestFeedback(null);
    try {
      const res = await api.sendTestCampaign({
        ...payload,
        testEmail: testEmail.trim() || undefined
      });
      setTestFeedback({
        ok: res.ok,
        text: res.ok
          ? `Test sent to ${res.to} (${res.provider}).`
          : res.error || 'Test delivery failed.'
      });
    } catch (err) {
      setTestFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to send test email.'
      });
    } finally {
      setSendingTest(false);
    }
  };

  const handleSendLive = async () => {
    if (sendingLive) return;
    setSendingLive(true);
    setSendError('');
    try {
      const res = await api.sendCampaign(payload);
      onCampaignSent(res);
      onClose();
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to send campaign.');
      setConfirmingSend(false);
    } finally {
      setSendingLive(false);
    }
  };

  if (!isOpen) return null;

  const recipientsCount = previewData?.recipientsCount ?? 0;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-sm overflow-hidden font-poppins">
      <div className="relative w-full max-w-6xl max-h-[calc(100dvh-1rem)] sm:max-h-[92dvh] bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-[#0F162A] text-white flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-volkhov font-bold text-lg text-[#0F162A]">
                Email Campaign Studio
              </h2>
              <p className="text-xs text-slate-500">
                Design, preview, test, and send targeted expedition emails with one-click unsubscribe
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close campaign studio"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2-Column Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left: Controls */}
          <div className="lg:col-span-5 overflow-y-auto p-5 space-y-5 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/60">
            {/* 1. Mode & Preset Selector */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                1. Email Mode
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-200/70 mb-3">
                <button
                  type="button"
                  onClick={() => {
                    if (isCustomEmail) {
                      handleSelectPreset(lastPreset === 'custom_email' ? 'trip_launch' : lastPreset);
                    }
                  }}
                  className={`inline-flex items-center justify-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                    !isCustomEmail
                      ? 'bg-white text-[#0F162A] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Readymade Drafts</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isCustomEmail) {
                      handleSelectPreset('custom_email');
                    }
                  }}
                  className={`inline-flex items-center justify-center space-x-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${
                    isCustomEmail
                      ? 'bg-[#0F162A] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>Write Custom Email</span>
                </button>
              </div>

              {!isCustomEmail && (
                <div className="grid grid-cols-2 gap-2">
                  {PRESETS.map((p) => {
                    const active = templateType === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleSelectPreset(p.id)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-[#0F162A] text-white border-[#0F162A] shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center space-x-2 font-semibold text-xs">
                          {p.icon}
                          <span>{p.label}</span>
                        </div>
                        <p className={`text-[11px] mt-1 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                          {p.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Target Audience */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  2. Audience Segment
                </label>
                <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                  <Users className="w-3 h-3" />
                  <span>{recipientsCount} opted-in</span>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={segment}
                  onChange={(e) => setSegment(e.target.value as typeof segment)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white"
                >
                  <option value="all">All Opted-In Contacts</option>
                  <option value="travelers">Past Travelers</option>
                  <option value="newsletter">Newsletter Leads</option>
                </select>
                <input
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="Filter by past trip..."
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                />
              </div>
            </div>

            {/* 3. Expedition / Story Source */}
            {(templateType === 'trip_launch' ||
              templateType === 'last_call' ||
              templateType === 'past_trip_story') && (
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-3">
                {templateType === 'past_trip_story' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Past Trip Story
                    </label>
                    <select
                      value={pastTripId}
                      onChange={(e) => setPastTripId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white"
                    >
                      <option value="">None (use custom story)</option>
                      {pastTrips.map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {pt.title} ({pt.dateLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {templateType === 'past_trip_story'
                      ? 'Promote Next Upcoming Trip (Optional)'
                      : 'Featured Expedition'}
                  </label>
                  <select
                    value={tripId}
                    onChange={(e) => setTripId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 bg-white"
                  >
                    {templateType === 'past_trip_story' && (
                      <option value="">No linked upcoming trip</option>
                    )}
                    {trips.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.dates})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* 4. Copy / Custom Email Composer */}
            {isCustomEmail ? (
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  3. Compose Custom Email
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Subject <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="e.g. Important Update for Our Travelers"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Body <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    rows={8}
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    placeholder="Write your full email message here..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Use <code className="px-1 py-0.5 rounded bg-slate-100 text-slate-600">{'{{name}}'}</code> to insert each recipient&apos;s first name.
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Optional Enhancements
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Headline
                      </label>
                      <input
                        type="text"
                        value={headline}
                        onChange={(e) => setHeadline(e.target.value)}
                        placeholder="Optional title above your message"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Inbox Preview Text
                      </label>
                      <input
                        type="text"
                        value={preheader}
                        onChange={(e) => setPreheader(e.target.value)}
                        placeholder="Short inbox snippet..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Button Label
                        </label>
                        <input
                          type="text"
                          value={ctaLabel}
                          onChange={(e) => setCtaLabel(e.target.value)}
                          placeholder="e.g. View Details"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Button Link
                        </label>
                        <input
                          type="text"
                          value={ctaUrl}
                          onChange={(e) => setCtaUrl(e.target.value)}
                          placeholder="https://... or /?trip=..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Button is only added if both label and link are filled.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                3. Customize Copy (Optional Overrides)
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Subject
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={previewData?.subject || 'Auto-generated from template'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Eyebrow Tag
                  </label>
                  <input
                    type="text"
                    value={eyebrow}
                    onChange={(e) => setEyebrow(e.target.value)}
                    placeholder="e.g. Early Bird"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Inbox Preview Text
                  </label>
                  <input
                    type="text"
                    value={preheader}
                    onChange={(e) => setPreheader(e.target.value)}
                    placeholder="Short inbox snippet..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Headline
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Auto-generated headline"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Personal Note / Message
                </label>
                <textarea
                  rows={4}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  placeholder="Write a personal note, highlights, or seasonal offer..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Button Label
                  </label>
                  <input
                    type="text"
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    placeholder="e.g. Reserve Seat"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Button Link
                  </label>
                  <input
                    type="text"
                    value={ctaUrl}
                    onChange={(e) => setCtaUrl(e.target.value)}
                    placeholder="https://... or /?trip=..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800"
                  />
                </div>
              </div>
            </div>
            )}
          </div>

          {/* Right: Live Preview */}
          <div className="lg:col-span-7 flex flex-col min-h-0 bg-slate-100">
            <div className="px-5 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Live Inbox Preview
                </div>
                <div className="text-xs font-semibold text-slate-900 truncate">
                  {previewData?.subject || 'Preparing preview...'}
                </div>
              </div>

              <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewMode('desktop')}
                  className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    previewMode === 'desktop'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('mobile')}
                  className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    previewMode === 'mobile'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Mobile</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-[320px] overflow-auto p-4 flex justify-center items-start">
              {previewLoading && !previewData ? (
                <div className="flex items-center space-x-2 text-xs text-slate-500 my-auto">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Rendering email preview...</span>
                </div>
              ) : previewError ? (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs my-auto">
                  {previewError}
                </div>
              ) : previewData ? (
                <iframe
                  title="Email campaign preview"
                  sandbox=""
                  srcDoc={previewData.html}
                  className={`bg-white rounded-xl border border-slate-200 shadow-sm transition-all duration-200 ${
                    previewMode === 'mobile' ? 'w-[375px] h-[620px]' : 'w-full max-w-[640px] h-[620px]'
                  }`}
                />
              ) : null}
            </div>
          </div>
        </div>

        {/* Footer: Test Send & Live Dispatch */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
          {/* Test Send */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="test@email.com"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 w-52"
            />
            <button
              type="button"
              onClick={handleSendTest}
              disabled={sendingTest || Boolean(previewError) || customEmailIncomplete}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50"
            >
              {sendingTest ? 'Sending Test...' : 'Send Test Email'}
            </button>
            {testFeedback && (
              <span
                className={`inline-flex items-center space-x-1 text-xs font-medium ${
                  testFeedback.ok ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {testFeedback.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5" />
                )}
                <span>{testFeedback.text}</span>
              </span>
            )}
          </div>

          {/* Live Send */}
          <div className="flex flex-wrap items-center gap-2 justify-end">
            {customEmailIncomplete && (
              <span className="text-xs text-slate-500">
                Enter subject &amp; email body to send
              </span>
            )}
            {sendError && <span className="text-xs text-rose-700 font-medium">{sendError}</span>}

            {confirmingSend ? (
              <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">
                <span className="text-xs font-semibold text-amber-900">
                  Send to {recipientsCount} opted-in contact{recipientsCount === 1 ? '' : 's'}?
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmingSend(false)}
                  disabled={sendingLive}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:bg-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSendLive}
                  disabled={sendingLive}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F162A] hover:bg-[#1E293B] text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingLive ? 'Sending...' : 'Yes, Send Now'}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingSend(true)}
                disabled={recipientsCount === 0 || Boolean(previewError) || customEmailIncomplete}
                className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-[#0F162A] hover:bg-[#1E293B] text-white text-xs font-semibold disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  Send Campaign ({recipientsCount})
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
