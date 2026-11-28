import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  Download,
  Megaphone,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import {
  AiVerificationLog,
  DonationRequest,
  FoodDonation,
  NgoProfile,
  UserPublicProfile,
  UserReport,
} from '../types/zerowaste';
import {
  adminMarkDonationExpiredOrRemove,
  adminPostAnnouncement,
  adminSetUserStatus,
  adminUpdateReportStatus,
  adminVerifyNgo,
} from '../services/firestoreService';
import { estimateKg, formatDateTime } from '../utils/helpers';
import { exportImpactPdfReport } from '../utils/pdfReport';

interface AdminDashboardViewProps {
  currentUser: UserPublicProfile;
  users: UserPublicProfile[];
  ngos: NgoProfile[];
  donations: FoodDonation[];
  requests: DonationRequest[];
}

export function AdminDashboardView({
  currentUser,
  users,
  ngos,
  donations,
  requests,
}: AdminDashboardViewProps) {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annSeverity, setAnnSeverity] = useState<'info' | 'warning'>('info');
  const [annSaved, setAnnSaved] = useState('');

  const activeDonors = users.filter((u) => u.role === 'donor' && u.accountStatus === 'active').length;
  const verifiedNgos = ngos.filter((n) => n.verificationStatus === 'verified').length;
  const pendingNgos = ngos.filter((n) => n.verificationStatus === 'pending').length;
  const completedDonations = donations.filter((d) =>
    ['Completed', 'Collected'].includes(d.status)
  );
  const expiredDonations = donations.filter((d) => d.status === 'Expired');
  const pendingRequests = requests.filter((r) => r.requestStatus === 'Pending').length;

  const estimatedSavedKg = completedDonations.reduce(
    (acc, d) => acc + (d.estimatedKg ?? estimateKg(d.totalQuantity, d.unit)),
    0
  );
  const expiredKg = expiredDonations.reduce(
    (acc, d) => acc + (d.estimatedKg ?? estimateKg(d.totalQuantity, d.unit)),
    0
  );
  const successRate =
    donations.length > 0
      ? Math.round((completedDonations.length / donations.length) * 100)
      : 0;

  const categoryChartData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const d of donations) {
      map[d.category] = (map[d.category] || 0) + (d.estimatedKg ?? estimateKg(d.totalQuantity, d.unit));
    }
    return Object.entries(map).map(([name, kg]) => ({
      name: name.replace(' & ', '/'),
      kg: Math.round(kg * 10) / 10,
    }));
  }, [donations]);

  const locationChartData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const d of donations) {
      const area = d.cityArea || 'Karachi';
      map[area] = (map[area] || 0) + 1;
    }
    return Object.entries(map)
      .map(([area, count]) => ({ area, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [donations]);

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) return;
    await adminPostAnnouncement(currentUser.uid, annTitle, annMessage, annSeverity);
    setAnnTitle('');
    setAnnMessage('');
    setAnnSaved('Platform announcement published to all active dashboards.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#263238]">
            Administrator Analytics & Oversight
          </h1>
          <p className="text-xs text-[#546E7A] mt-0.5">
            Real-time platform metrics · Estimated kg derived from donor unit conversions
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-mono border border-[#DCE5DC] rounded-lg bg-white"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-mono border border-[#DCE5DC] rounded-lg bg-white"
          />
          <button
            type="button"
            onClick={() =>
              exportImpactPdfReport({
                donations,
                users,
                ngos,
                startDate,
                endDate,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export PDF Report
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Users', value: users.length },
          { label: 'Active Donors', value: activeDonors },
          { label: 'Verified NGOs', value: `${verifiedNgos} (${pendingNgos} pending)` },
          { label: 'Total Listings', value: donations.length },
          { label: 'Completed Pickups', value: `${completedDonations.length} (${successRate}%)` },
          { label: 'Pending Requests', value: pendingRequests },
          { label: 'Est. Food Saved', value: `${estimatedSavedKg.toFixed(1)} kg` },
          { label: 'Expired Food', value: `${expiredKg.toFixed(1)} kg` },
          { label: 'Active Areas', value: locationChartData.length },
          { label: 'Completion Rate', value: `${successRate}%` },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-[#DCE5DC] rounded-xl p-4">
            <p className="text-xs text-[#546E7A]">{k.label}</p>
            <p className="text-xl font-bold font-mono tabular-nums text-[#263238] mt-1">
              {k.value}
            </p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#263238] mb-4">
            Estimated Food Volume by Category (kg)
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5ECE5" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#546E7A' }} />
                <YAxis tick={{ fontSize: 11, fill: '#546E7A' }} />
                <Tooltip />
                <Bar dataKey="kg" fill="#1B5E20" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#263238] mb-4">
            Most Active Redistribution Neighborhoods
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={locationChartData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E5ECE5" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#546E7A' }} />
                <YAxis
                  dataKey="area"
                  type="category"
                  width={120}
                  tick={{ fontSize: 11, fill: '#263238' }}
                />
                <Tooltip />
                <Bar dataKey="count" fill="#43A047" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Platform Announcements */}
      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <Megaphone className="w-4 h-4 text-[#1B5E20]" />
          <h2 className="text-base font-semibold text-[#263238]">
            Broadcast Platform Announcement
          </h2>
        </div>
        <form onSubmit={handlePublishAnnouncement} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={annTitle}
            onChange={(e) => setAnnTitle(e.target.value)}
            placeholder="Announcement title..."
            className="px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
          />
          <input
            type="text"
            required
            value={annMessage}
            onChange={(e) => setAnnMessage(e.target.value)}
            placeholder="Message to donors & NGOs..."
            className="px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg md:col-span-2"
          />
          <div className="flex gap-2">
            <select
              value={annSeverity}
              onChange={(e) => setAnnSeverity(e.target.value as 'info' | 'warning')}
              className="px-3 py-2 text-xs border border-[#DCE5DC] rounded-lg bg-white"
            >
              <option value="info">Info</option>
              <option value="warning">Urgent</option>
            </select>
            <button
              type="submit"
              className="flex-1 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27]"
            >
              Publish
            </button>
          </div>
        </form>
        {annSaved && <p className="text-xs text-[#1B5E20] mt-2">{annSaved}</p>}
      </div>
    </div>
  );
}

interface AdminNgoApprovalsProps {
  ngos: NgoProfile[];
}

export function AdminNgoApprovalsView({ ngos }: AdminNgoApprovalsProps) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleDecision = async (ngo: NgoProfile, decision: 'verified' | 'rejected') => {
    setBusyId(ngo.ngoId);
    try {
      await adminVerifyNgo(ngo, decision, notes[ngo.ngoId] || '');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#263238]">
          NGO Verification Queue
        </h1>
        <p className="text-xs text-[#546E7A] mt-0.5">
          Audit registration certificates and service radius before unlocking food claims.
        </p>
      </div>

      {ngos.length === 0 ? (
        <div className="bg-white border border-[#DCE5DC] rounded-xl p-10 text-center">
          <p className="text-sm text-[#546E7A]">No NGO applications submitted yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {ngos.map((ngo) => (
            <div
              key={ngo.ngoId}
              className="bg-white border border-[#DCE5DC] rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-[#263238]">
                    {ngo.organizationName}
                  </h2>
                  <p className="text-xs text-[#546E7A] mt-0.5">
                    Reg #: {ngo.registrationNumber} · Radius: {ngo.serviceRadiusKm} km ·{' '}
                    {ngo.address}
                  </p>
                  <p className="text-xs text-[#546E7A] mt-0.5">
                    Contact: {ngo.contactPerson || '—'} · {ngo.contactPhone || '—'} · Document:{' '}
                    {ngo.documentName || 'Uploaded'}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold capitalize ${
                    ngo.verificationStatus === 'verified'
                      ? 'text-[#1B5E20]'
                      : ngo.verificationStatus === 'rejected'
                      ? 'text-red-700'
                      : 'text-amber-700'
                  }`}
                >
                  Status: {ngo.verificationStatus}
                </span>
              </div>

              {ngo.documentDataUrl && ngo.documentDataUrl.startsWith('data:image') && (
                <img
                  src={ngo.documentDataUrl}
                  alt="NGO registration certificate"
                  className="max-h-40 rounded-lg border border-[#DCE5DC]"
                />
              )}

              <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-[#DCE5DC]">
                <input
                  type="text"
                  placeholder="Optional admin verification note..."
                  value={notes[ngo.ngoId] || ''}
                  onChange={(e) =>
                    setNotes((prev) => ({ ...prev, [ngo.ngoId]: e.target.value }))
                  }
                  className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-[#DCE5DC] rounded-lg"
                />
                <button
                  type="button"
                  disabled={busyId === ngo.ngoId}
                  onClick={() => handleDecision(ngo, 'verified')}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27]"
                >
                  <Check className="w-3.5 h-3.5" />
                  Approve NGO
                </button>
                <button
                  type="button"
                  disabled={busyId === ngo.ngoId}
                  onClick={() => handleDecision(ngo, 'rejected')}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-[#DCE5DC] text-red-700 hover:bg-red-50"
                >
                  <X className="w-3.5 h-3.5" />
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface AdminModerationViewProps {
  users: UserPublicProfile[];
  donations: FoodDonation[];
  reports: UserReport[];
  aiLogs: AiVerificationLog[];
}

export function AdminModerationView({
  users,
  donations,
  reports,
  aiLogs,
}: AdminModerationViewProps) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#263238]">
        Platform Moderation & User Governance
      </h1>

      {/* Users Management */}
      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#263238] mb-4">
          Registered Accounts ({users.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DCE5DC] text-xs text-[#546E7A]">
                <th className="py-2 pr-4 font-medium">Name</th>
                <th className="py-2 pr-4 font-medium">Role</th>
                <th className="py-2 pr-4 font-medium">City</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE5DC]">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-2.5 pr-4 font-medium text-[#263238]">{u.fullName}</td>
                  <td className="py-2.5 pr-4 text-xs capitalize text-[#546E7A]">{u.role}</td>
                  <td className="py-2.5 pr-4 text-xs text-[#546E7A]">{u.city || '—'}</td>
                  <td className="py-2.5 pr-4 text-xs font-medium capitalize">{u.accountStatus}</td>
                  <td className="py-2.5 text-right">
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={() =>
                          adminSetUserStatus(
                            u.uid,
                            u.accountStatus === 'active' ? 'suspended' : 'active'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-[#DCE5DC] hover:bg-[#F5F8F5]"
                      >
                        {u.accountStatus === 'active' ? (
                          <>
                            <UserX className="w-3.5 h-3.5 text-red-700" />
                            Suspend
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5 text-[#1B5E20]" />
                            Restore
                          </>
                        )}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Donation Moderation */}
      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#263238] mb-4">
          Food Listings Moderation ({donations.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DCE5DC] text-xs text-[#546E7A]">
                <th className="py-2 pr-4 font-medium">Listing</th>
                <th className="py-2 pr-4 font-medium">Donor</th>
                <th className="py-2 pr-4 font-medium">Status</th>
                <th className="py-2 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE5DC]">
              {donations.map((d) => (
                <tr key={d.donationId}>
                  <td className="py-2.5 pr-4 font-medium text-[#263238]">{d.foodName}</td>
                  <td className="py-2.5 pr-4 text-xs text-[#546E7A]">{d.donorName}</td>
                  <td className="py-2.5 pr-4 text-xs font-medium">{d.status}</td>
                  <td className="py-2.5 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => adminMarkDonationExpiredOrRemove(d.donationId, 'expire')}
                      className="px-2.5 py-1 text-xs rounded-md border border-[#DCE5DC] text-[#546E7A] hover:text-[#263238]"
                    >
                      Mark Expired
                    </button>
                    <button
                      type="button"
                      onClick={() => adminMarkDonationExpiredOrRemove(d.donationId, 'delete')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-[#DCE5DC] text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reports & AI Reviews */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#263238] mb-3">
            User Safety Reports ({reports.length})
          </h2>
          {reports.length === 0 ? (
            <p className="text-xs text-[#546E7A]">No user complaints filed.</p>
          ) : (
            <div className="space-y-3">
              {reports.map((rep) => (
                <div
                  key={rep.reportId}
                  className="p-3 rounded-lg border border-[#DCE5DC] bg-[#F5F8F5] space-y-2"
                >
                  <p className="text-xs text-[#263238] font-medium">{rep.reason}</p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#546E7A]">Status: {rep.status}</span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => adminUpdateReportStatus(rep.reportId, 'Resolved')}
                        className="px-2 py-1 rounded bg-[#1B5E20] text-white"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => adminUpdateReportStatus(rep.reportId, 'Dismissed')}
                        className="px-2 py-1 rounded border border-[#DCE5DC] bg-white"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="w-4 h-4 text-[#1B5E20]" />
            <h2 className="text-base font-semibold text-[#263238]">
              AI Advisory Audit Trail ({aiLogs.length})
            </h2>
          </div>
          {aiLogs.length === 0 ? (
            <p className="text-xs text-[#546E7A]">No AI photo screenings logged yet.</p>
          ) : (
            <div className="space-y-2.5">
              {aiLogs.slice(0, 6).map((l) => (
                <div
                  key={l.verificationId}
                  className="p-3 rounded-lg border border-[#DCE5DC] text-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-semibold text-[#263238]">
                      {l.foodNameHint || l.predictedCategory}
                    </p>
                    <p className="text-[#546E7A]">
                      {l.reviewStatus} · {Math.round(l.confidence)}%
                    </p>
                  </div>
                  <span className="text-[#546E7A] tabular-nums">
                    {formatDateTime(l.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
