import { useState } from 'react';
import {
  CheckCircle2,
  Database,
  Megaphone,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import type {
  AiVerificationRecord,
  Announcement,
  Donation,
  IncidentReport,
  NgoProfile,
  ReportStatus,
  UserProfile,
} from '../../types/zerowaste';
import { formatShortDate } from '../../utils/formatters';
import {
  createAnnouncement,
  deleteAnnouncement,
  deleteDonation,
  markAiVerificationReviewed,
  reviewNgoApplication,
  seedKarachiDemoData,
  toggleUserAccountStatus,
  updateDonation,
  updateReportStatus,
} from '../../services/firestoreService';

interface AdminViewProps {
  currentUser: UserProfile | null;
  isAdmin: boolean;
  users: UserProfile[];
  ngos: NgoProfile[];
  donations: Donation[];
  reports: IncidentReport[];
  aiLogs: AiVerificationRecord[];
  announcements: Announcement[];
}

export function AdminView({
  currentUser,
  isAdmin,
  users,
  ngos,
  donations,
  reports,
  aiLogs,
  announcements,
}: AdminViewProps) {
  const [tab, setTab] = useState<'ngos' | 'reports' | 'listings' | 'users' | 'ai' | 'notices'>('ngos');
  const [adminNote, setAdminNote] = useState<Record<string, string>>({});
  const [resolutionText, setResolutionText] = useState<Record<string, string>>({});
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annPriority, setAnnPriority] = useState<'Normal' | 'Urgent'>('Normal');
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!currentUser || !isAdmin) {
    return (
      <div className="bg-white border border-[#E2E8E2] rounded-xl p-10 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-amber-700 mx-auto" />
        <h2 className="text-xl font-semibold text-[#263238]">Restricted Admin Console</h2>
        <p className="text-sm text-[#546E7A] max-w-md mx-auto">
          Administrative privileges are assigned strictly via verified backend roles, never client-side role switches. Sign in with an authorized administrator account to access NGO approvals, user moderation, and safety report triage.
        </p>
      </div>
    );
  }

  const pendingNgos = ngos.filter((n) => n.verificationStatus === 'pending');
  const openReports = reports.filter((r) => r.status === 'Open' || r.status === 'Under Review');

  const handleSeedKarachi = async () => {
    setSeeding(true);
    setFeedback(null);
    try {
      await seedKarachiDemoData(currentUser.uid);
      setFeedback({
        type: 'ok',
        text: 'Karachi sample food listings, verified NGOs, reviews, and launch notice published to Firestore.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to seed Karachi sample dataset.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleNgoDecision = async (ngoId: string, decision: 'verified' | 'rejected') => {
    setFeedback(null);
    try {
      await reviewNgoApplication(ngoId, decision, adminNote[ngoId] || '');
      setFeedback({ type: 'ok', text: `NGO application marked as ${decision}.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to review NGO.',
      });
    }
  };

  const handleReportUpdate = async (reportId: string, status: ReportStatus) => {
    setFeedback(null);
    try {
      await updateReportStatus(
        reportId,
        status,
        resolutionText[reportId] || `Marked ${status} by ZeroWaste Admin`
      );
      setFeedback({ type: 'ok', text: `Report updated to ${status}.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update report.',
      });
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await createAnnouncement(currentUser.uid, annTitle, annMessage, annPriority);
      setAnnTitle('');
      setAnnMessage('');
      setFeedback({ type: 'ok', text: 'Platform announcement published.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to publish announcement.',
      });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#263238]">Administration Console</h2>
          <p className="text-sm text-[#546E7A]">
            Verify Karachi NGOs, triage safety reports, moderate listings, and manage platform notices.
          </p>
        </div>

        <button
          type="button"
          disabled={seeding}
          onClick={handleSeedKarachi}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold hover:bg-[#154A19] disabled:opacity-60"
        >
          <Database className="w-3.5 h-3.5" />
          {seeding ? 'Publishing...' : 'Publish Karachi Sample Dataset'}
        </button>
      </div>

      {/* Admin KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-4">
          <div className="text-xs text-[#546E7A]">Registered Users</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#263238] mt-1">
            {users.length}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-4">
          <div className="text-xs text-[#546E7A]">Verified NGOs</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#1B5E20] mt-1">
            {ngos.filter((n) => n.verificationStatus === 'verified').length}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-4">
          <div className="text-xs text-[#546E7A]">Pending NGO Reviews</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {pendingNgos.length}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-4">
          <div className="text-xs text-[#546E7A]">Open Safety Reports</div>
          <div className="text-xl font-bold font-mono tabular-nums text-red-700 mt-1">
            {openReports.length}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-[#546E7A]">Total Listings</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#263238] mt-1">
            {donations.filter((d) => !d.isSample).length}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg text-sm border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#E2E8E2] rounded-lg w-fit">
        {(
          [
            ['ngos', `NGO Approvals (${pendingNgos.length})`],
            ['reports', `Safety Reports (${openReports.length})`],
            ['listings', 'Listings'],
            ['users', 'Users'],
            ['ai', 'AI Logs'],
            ['notices', 'Announcements'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              tab === key
                ? 'bg-[#1B5E20] text-white'
                : 'text-[#546E7A] hover:text-[#263238] hover:bg-[#F5F8F5]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'ngos' && (
        <section className="bg-white border border-[#E2E8E2] rounded-xl divide-y divide-[#E2E8E2]">
          {ngos.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#546E7A]">No NGO applications found.</div>
          ) : (
            ngos.map((ngo) => (
              <div key={ngo.ngoId} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-[#546E7A]">
                      {ngo.verificationStatus.toUpperCase()} · Reg #: {ngo.registrationNumber} · {ngo.area}
                    </div>
                    <div className="text-base font-semibold text-[#263238]">
                      {ngo.organizationName}
                    </div>
                    <div className="text-xs text-[#546E7A] mt-0.5">
                      {ngo.contactEmail} · {ngo.contactPhone} · {ngo.address}
                    </div>
                    {ngo.documentSummary && (
                      <p className="text-xs text-[#263238] mt-1">{ngo.documentSummary}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Admin verification notes..."
                    value={adminNote[ngo.ngoId] ?? ngo.adminNotes ?? ''}
                    onChange={(e) =>
                      setAdminNote((prev) => ({ ...prev, [ngo.ngoId]: e.target.value }))
                    }
                    className="flex-1 min-w-[200px] px-3 py-1.5 border border-[#E2E8E2] rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleNgoDecision(ngo.ngoId, 'verified')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNgoDecision(ngo.ngoId, 'rejected')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E8E2] text-red-700 text-xs font-medium hover:bg-red-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {tab === 'reports' && (
        <section className="bg-white border border-[#E2E8E2] rounded-xl divide-y divide-[#E2E8E2]">
          {reports.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#546E7A]">No incident reports submitted.</div>
          ) : (
            reports.map((rep) => (
              <div key={rep.reportId} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#546E7A]">
                  <span>
                    {rep.category} · {rep.locationArea || 'Karachi'} · By {rep.reporterName}
                  </span>
                  <span className="font-semibold text-[#263238]">{rep.status}</span>
                </div>
                {rep.targetLabel && (
                  <div className="text-sm font-semibold text-[#263238]">{rep.targetLabel}</div>
                )}
                <p className="text-sm text-[#546E7A]">{rep.description}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Resolution note for reporter..."
                    value={resolutionText[rep.reportId] ?? rep.adminResolution ?? ''}
                    onChange={(e) =>
                      setResolutionText((prev) => ({ ...prev, [rep.reportId]: e.target.value }))
                    }
                    className="flex-1 min-w-[200px] px-3 py-1.5 border border-[#E2E8E2] rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleReportUpdate(rep.reportId, 'Under Review')}
                    className="px-3 py-1.5 rounded-lg border border-[#E2E8E2] text-xs font-medium text-[#263238]"
                  >
                    Under Review
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReportUpdate(rep.reportId, 'Resolved')}
                    className="px-3 py-1.5 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold"
                  >
                    Mark Resolved
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReportUpdate(rep.reportId, 'Dismissed')}
                    className="px-3 py-1.5 rounded-lg border border-[#E2E8E2] text-xs font-medium text-[#546E7A]"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {tab === 'listings' && (
        <section className="bg-white border border-[#E2E8E2] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F5F8F5] text-xs text-[#546E7A] border-b border-[#E2E8E2]">
              <tr>
                <th className="py-3 px-4 font-medium">Food Name</th>
                <th className="py-3 px-4 font-medium">Donor</th>
                <th className="py-3 px-4 font-medium">Area</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Moderation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E2]">
              {donations
                .filter((d) => !d.isSample)
                .map((d) => (
                  <tr key={d.donationId}>
                    <td className="py-3 px-4 font-medium text-[#263238]">{d.foodName}</td>
                    <td className="py-3 px-4 text-[#546E7A]">{d.donorName}</td>
                    <td className="py-3 px-4 text-[#546E7A]">{d.area}</td>
                    <td className="py-3 px-4 text-xs text-[#263238]">{d.status}</td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => updateDonation(d.donationId, { status: 'Expired' })}
                        className="text-xs text-amber-700 hover:underline"
                      >
                        Mark Expired
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDonation(d.donationId)}
                        className="inline-flex items-center text-xs text-red-700 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === 'users' && (
        <section className="bg-white border border-[#E2E8E2] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F5F8F5] text-xs text-[#546E7A] border-b border-[#E2E8E2]">
              <tr>
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Account</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8E2]">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-3 px-4 font-medium text-[#263238]">{u.fullName}</td>
                  <td className="py-3 px-4 text-[#546E7A]">{u.email}</td>
                  <td className="py-3 px-4 text-xs text-[#263238]">{u.role}</td>
                  <td className="py-3 px-4 text-xs text-[#263238]">{u.accountStatus}</td>
                  <td className="py-3 px-4 text-right">
                    {u.accountStatus === 'active' ? (
                      <button
                        type="button"
                        onClick={() => toggleUserAccountStatus(u.uid, 'suspended')}
                        className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        Suspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleUserAccountStatus(u.uid, 'active')}
                        className="inline-flex items-center gap-1 text-xs text-[#1B5E20] hover:underline"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Reactivate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === 'ai' && (
        <section className="bg-white border border-[#E2E8E2] rounded-xl divide-y divide-[#E2E8E2]">
          {aiLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#546E7A]">No AI food inspections logged yet.</div>
          ) : (
            aiLogs.map((log) => (
              <div key={log.verificationId} className="p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs text-[#546E7A]">
                    {log.advisoryStatus} · {log.confidence}% · {formatShortDate(log.createdAt)}
                  </div>
                  <div className="text-sm font-semibold text-[#263238]">
                    {log.donationTitle || 'Inspection'} ({log.predictedCategory})
                  </div>
                  <p className="text-xs text-[#546E7A]">{log.spoilageIndicators}</p>
                </div>
                {log.reviewStatus === 'Pending Review' ? (
                  <button
                    type="button"
                    onClick={() => markAiVerificationReviewed(log.verificationId)}
                    className="px-3 py-1.5 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold"
                  >
                    Mark Reviewed
                  </button>
                ) : (
                  <span className="text-xs text-[#1B5E20] font-medium">Reviewed</span>
                )}
              </div>
            ))
          )}
        </section>
      )}

      {tab === 'notices' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <form
            onSubmit={handlePublishAnnouncement}
            className="bg-white border border-[#E2E8E2] rounded-xl p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-[#263238] flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#1B5E20]" />
              Publish Platform Announcement
            </h3>
            <input
              type="text"
              required
              placeholder="Announcement title"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
            />
            <select
              value={annPriority}
              onChange={(e) => setAnnPriority(e.target.value as 'Normal' | 'Urgent')}
              className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white"
            >
              <option value="Normal">Normal Notice</option>
              <option value="Urgent">Urgent Advisory</option>
            </select>
            <textarea
              required
              rows={3}
              placeholder="Message for Karachi donors and verified NGOs..."
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold"
            >
              Publish Announcement
            </button>
          </form>

          <div className="bg-white border border-[#E2E8E2] rounded-xl divide-y divide-[#E2E8E2]">
            {announcements.filter((a) => a.announcementId !== 'ann_karachi_launch').length === 0 ? (
              <div className="p-6 text-sm text-[#546E7A]">No live announcements stored yet.</div>
            ) : (
              announcements
                .filter((a) => a.announcementId !== 'ann_karachi_launch')
                .map((a) => (
                  <div key={a.announcementId} className="p-4 flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-[#546E7A]">{a.priority}</div>
                      <div className="text-sm font-semibold text-[#263238]">{a.title}</div>
                      <p className="text-xs text-[#546E7A] mt-0.5">{a.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteAnnouncement(a.announcementId)}
                      className="text-xs text-red-700 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
