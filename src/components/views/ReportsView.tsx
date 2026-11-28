import { useEffect, useState } from 'react';
import { CheckCircle2, Flag, ShieldAlert } from 'lucide-react';
import type {
  Donation,
  IncidentReport,
  ReportCategory,
  UserProfile,
} from '../../types/zerowaste';
import { KARACHI_HUBS } from '../../data/karachiLocations';
import { formatShortDate } from '../../utils/formatters';
import { submitIncidentReport } from '../../services/firestoreService';

interface ReportsViewProps {
  currentUser: UserProfile | null;
  donations: Donation[];
  reports: IncidentReport[];
  prefillDonation: Donation | null;
  onClearPrefill: () => void;
  onRequireSignIn: () => void;
}

const REPORT_CATEGORIES: ReportCategory[] = [
  'Food Safety / Spoilage',
  'Expired Listing',
  'No-Show / Collection Issue',
  'Fraud / Misrepresentation',
  'General Feedback',
];

export function ReportsView({
  currentUser,
  donations,
  reports,
  prefillDonation,
  onClearPrefill,
  onRequireSignIn,
}: ReportsViewProps) {
  const [category, setCategory] = useState<ReportCategory>('Food Safety / Spoilage');
  const [targetType, setTargetType] = useState<'donation' | 'user' | 'platform'>(
    prefillDonation ? 'donation' : 'platform'
  );
  const [targetId, setTargetId] = useState(prefillDonation?.donationId || '');
  const [targetLabel, setTargetLabel] = useState(prefillDonation?.foodName || '');
  const [locationArea, setLocationArea] = useState(prefillDonation?.area || 'Saddar');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (prefillDonation) {
      setTargetType('donation');
      setTargetId(prefillDonation.donationId);
      setTargetLabel(prefillDonation.foodName);
      setLocationArea(prefillDonation.area);
    }
  }, [prefillDonation]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireSignIn();
      return;
    }
    setFeedback(null);
    setSubmitting(true);
    try {
      const reportId = await submitIncidentReport({
        reportedBy: currentUser.uid,
        reporterName: currentUser.fullName,
        reporterEmail: currentUser.email,
        category,
        targetType,
        targetId,
        targetLabel,
        description,
        locationArea,
      });
      setDescription('');
      onClearPrefill();
      setFeedback({
        type: 'ok',
        text: `Report ${reportId} submitted to ZeroWaste Karachi Moderation Team.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit report.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-[#263238]">Safety &amp; Issue Reporting Center</h2>
        <p className="text-sm text-[#546E7A] mt-1">
          Customers, donors, and NGOs can report spoiled food, expired listings, pickup no-shows, or platform feedback directly for Admin review.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 bg-white border border-[#E2E8E2] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-[#E2E8E2] pb-3">
            <Flag className="w-4 h-4 text-[#1B5E20]" />
            <h3 className="text-base font-semibold text-[#263238]">Submit a Report</h3>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#546E7A] mb-1">Issue Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ReportCategory)}
              className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white"
            >
              {REPORT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Subject Type</label>
              <select
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as 'donation' | 'user' | 'platform')}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white"
              >
                <option value="donation">Food Listing</option>
                <option value="user">Donor / NGO Account</option>
                <option value="platform">Platform / General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Karachi Area</label>
              <select
                value={locationArea}
                onChange={(e) => setLocationArea(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white"
              >
                {Array.from(new Set(KARACHI_HUBS.map((h) => h.area))).map((area) => (
                  <option key={area} value={area}>
                    {area}, Karachi
                  </option>
                ))}
              </select>
            </div>
          </div>

          {targetType === 'donation' && (
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">
                Related Food Listing
              </label>
              <select
                value={targetId}
                onChange={(e) => {
                  const found = donations.find((d) => d.donationId === e.target.value);
                  setTargetId(e.target.value);
                  setTargetLabel(found?.foodName || '');
                  if (found?.area) setLocationArea(found.area);
                }}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white"
              >
                <option value="">Select a Karachi listing (optional)</option>
                {donations.map((d) => (
                  <option key={d.donationId} value={d.donationId}>
                    {d.foodName} — {d.area}
                  </option>
                ))}
              </select>
            </div>
          )}

          {targetType !== 'donation' && (
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">
                Subject / Name (Optional)
              </label>
              <input
                type="text"
                maxLength={160}
                placeholder="e.g., Pickup gate issue or user name"
                value={targetLabel}
                onChange={(e) => setTargetLabel(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#546E7A] mb-1">
              Incident Details
            </label>
            <textarea
              required
              minLength={8}
              maxLength={1000}
              rows={4}
              placeholder="Describe what happened, food condition observed, pickup timing, or suggested improvement..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm focus:outline-none focus:border-[#1B5E20]"
            />
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-lg text-xs flex items-start gap-2 border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            {!currentUser ? (
              <button
                type="button"
                onClick={onRequireSignIn}
                className="w-full py-2.5 px-4 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19]"
              >
                Sign in with Google to Submit Report
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19] disabled:opacity-60"
              >
                {submitting ? 'Submitting Report...' : 'Submit Report to Admin'}
              </button>
            )}
          </div>
        </form>

        {/* User's Submitted Reports */}
        <div className="lg:col-span-6 bg-white border border-[#E2E8E2] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8E2] flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#263238]">Your Submitted Reports</h3>
            <span className="text-xs font-mono tabular-nums text-[#546E7A]">{reports.length}</span>
          </div>

          {!currentUser ? (
            <div className="p-8 text-center text-sm text-[#546E7A] space-y-2">
              <ShieldAlert className="w-6 h-6 text-[#546E7A] mx-auto" />
              <p>Sign in with Google to track status updates and Admin resolutions for your reports.</p>
            </div>
          ) : reports.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#546E7A]">
              No incident or feedback reports submitted yet.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8E2] max-h-[520px] overflow-y-auto">
              {reports.map((rep) => (
                <div key={rep.reportId} className="p-5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#546E7A]">
                    <span>
                      {rep.category} · {rep.locationArea || 'Karachi'}
                    </span>
                    <span className="font-semibold text-[#263238]">{rep.status}</span>
                  </div>
                  {rep.targetLabel && (
                    <div className="text-sm font-semibold text-[#263238]">{rep.targetLabel}</div>
                  )}
                  <p className="text-xs text-[#546E7A] leading-relaxed">{rep.description}</p>
                  {rep.adminResolution && (
                    <div className="mt-2 p-2.5 rounded-lg bg-[#F5F8F5] border border-[#E2E8E2] text-xs text-[#263238]">
                      <span className="font-semibold">Admin Resolution:</span> {rep.adminResolution}
                    </div>
                  )}
                  <div className="text-[11px] text-[#546E7A]">{formatShortDate(rep.createdAt)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
