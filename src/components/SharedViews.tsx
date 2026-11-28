import React, { useEffect, useState } from 'react';
import { Bell, Check, HelpCircle, History, Star, User as UserIcon } from 'lucide-react';
import {
  DONOR_ORG_TYPES,
  DonorReview,
  FoodDonation,
  NotificationItem,
  UserPublicProfile,
} from '../types/zerowaste';
import {
  getUserPrivateInfo,
  markNotificationRead,
  saveUserProfileAndPrivateInfo,
} from '../services/firestoreService';
import { compressImageToDataUrl, formatDateTime } from '../utils/helpers';

export function NotificationsView({
  notifications,
  onNavigate,
}: {
  notifications: NotificationItem[];
  onNavigate: (tab: string) => void;
}) {
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-[#263238]">Notifications Center</h1>
        <p className="text-xs text-[#546E7A] mt-0.5">
          Real-time updates for food requests, pickup readiness, expiry alerts, and NGO verification.
        </p>
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white border border-[#DCE5DC] rounded-xl p-10 text-center">
          <Bell className="w-6 h-6 text-[#546E7A] mx-auto mb-2" />
          <p className="text-sm text-[#546E7A]">No notifications yet.</p>
        </div>
      ) : (
        <div className="bg-white border border-[#DCE5DC] rounded-xl divide-y divide-[#DCE5DC]">
          {notifications.map((n) => (
            <div
              key={n.notificationId}
              className={`p-4 flex items-start justify-between gap-4 ${
                n.isRead ? 'bg-white' : 'bg-[#F5F8F5]'
              }`}
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#263238]">{n.title}</p>
                <p className="text-xs text-[#546E7A] leading-relaxed">{n.message}</p>
                <p className="text-xs text-[#546E7A] tabular-nums">
                  {formatDateTime(n.createdAt)} · {n.type}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.targetView && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!n.isRead) void markNotificationRead(n.notificationId);
                      onNavigate(n.targetView!);
                    }}
                    className="px-2.5 py-1 text-xs font-medium rounded-md border border-[#DCE5DC] bg-white hover:bg-[#F5F8F5]"
                  >
                    Open
                  </button>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => void markNotificationRead(n.notificationId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-[#1B5E20] text-white"
                  >
                    <Check className="w-3 h-3" />
                    Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function HistoryAndReviewsView({
  donations,
  reviews,
  currentUser,
}: {
  donations: FoodDonation[];
  reviews: DonorReview[];
  currentUser: UserPublicProfile;
}) {
  const historical = donations.filter((d) =>
    currentUser.role === 'admin' || d.donorId === currentUser.uid || ['Completed', 'Collected', 'Expired'].includes(d.status)
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <History className="w-5 h-5 text-[#1B5E20]" />
        <h1 className="text-2xl font-bold text-[#263238]">
          Donation Ledger & Ratings
        </h1>
      </div>

      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#263238] mb-4">
          Donation Activity History ({historical.length})
        </h2>
        {historical.length === 0 ? (
          <p className="text-sm text-[#546E7A]">No historical donation records yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#DCE5DC] text-xs text-[#546E7A]">
                  <th className="py-2 pr-4 font-medium">Food Item</th>
                  <th className="py-2 pr-4 font-medium">Donor</th>
                  <th className="py-2 pr-4 font-medium text-right">Quantity</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 font-medium text-right">Posted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5DC]">
                {historical.map((d) => (
                  <tr key={d.donationId}>
                    <td className="py-2.5 pr-4 font-medium text-[#263238]">{d.foodName}</td>
                    <td className="py-2.5 pr-4 text-xs text-[#546E7A]">{d.donorName}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-xs">
                      {d.totalQuantity} {d.unit}
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-medium">{d.status}</td>
                    <td className="py-2.5 text-right text-xs text-[#546E7A] tabular-nums">
                      {formatDateTime(d.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#263238] mb-4">
          Verified NGO Ratings & Feedback ({reviews.length})
        </h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-[#546E7A]">No donor reviews recorded yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((r) => (
              <div
                key={r.reviewId}
                className="p-4 rounded-xl border border-[#DCE5DC] bg-[#F5F8F5] space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#263238]">{r.ngoName}</span>
                  <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-amber-700">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    {r.rating}/5
                  </span>
                </div>
                <p className="text-xs text-[#546E7A] leading-relaxed">{r.comment}</p>
                <p className="text-xs text-[#546E7A] tabular-nums">
                  {formatDateTime(r.createdAt)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function ProfileAndSettingsView({
  currentUser,
  email,
  onProfileSaved,
}: {
  currentUser: UserPublicProfile;
  email: string;
  onProfileSaved: () => void;
}) {
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [orgType, setOrgType] = useState(currentUser.organizationType || DONOR_ORG_TYPES[0]);
  const [city, setCity] = useState(currentUser.city || 'Karachi');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [profileImage, setProfileImage] = useState(currentUser.profileImage || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    void getUserPrivateInfo(currentUser.uid).then((priv) => {
      if (priv) {
        setPhone(priv.phone || '');
        setAddress(priv.address || '');
      }
    });
  }, [currentUser.uid]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToDataUrl(file, 320, 0.75);
    setProfileImage(compressed);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg('');
    try {
      await saveUserProfileAndPrivateInfo({
        uid: currentUser.uid,
        fullName,
        role: currentUser.role,
        organizationType: orgType,
        city,
        profileImage,
        email,
        phone,
        address,
        isNew: false,
      });
      setMsg('Profile and private contact details updated.');
      onProfileSaved();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-[#DCE5DC] rounded-xl p-6 max-w-2xl space-y-6">
      <div className="flex items-center gap-4 pb-4 border-b border-[#DCE5DC]">
        {profileImage ? (
          <img
            src={profileImage}
            alt={fullName}
            className="w-14 h-14 rounded-full object-cover border border-[#DCE5DC]"
          />
        ) : (
          <div className="w-14 h-14 rounded-full bg-[#F5F8F5] border border-[#DCE5DC] flex items-center justify-center">
            <UserIcon className="w-6 h-6 text-[#1B5E20]" />
          </div>
        )}
        <div>
          <h1 className="text-xl font-bold text-[#263238]">Profile & Account Settings</h1>
          <p className="text-xs text-[#546E7A]">
            {email} · Role: <span className="capitalize font-semibold">{currentUser.role}</span>
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Display / Organization Name</span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#263238]">City</span>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="mt-1 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Organization Type</span>
            <input
              type="text"
              value={orgType}
              onChange={(e) => setOrgType(e.target.value)}
              className="mt-1 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Private Phone</span>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-[#263238]">Private Street Address</span>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="mt-1 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-[#263238]">Update Profile Photo</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleAvatarUpload}
            className="mt-1 block text-xs text-[#546E7A]"
          />
        </label>

        {msg && <p className="text-xs text-[#1B5E20] font-medium">{msg}</p>}

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27]"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
}

export function DocsAndHelpView() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <div className="flex items-center gap-2 mb-3">
          <HelpCircle className="w-5 h-5 text-[#1B5E20]" />
          <h1 className="text-xl font-bold text-[#263238]">
            About ZeroWaste & FYP System Documentation
          </h1>
        </div>
        <p className="text-sm text-[#546E7A] leading-relaxed">
          ZeroWaste is a Final Year Project developed at the Department of Computer Science, Sindh Madarsatul Islam University (SMIU), Karachi (BSCS 8th Semester, 2025–2026) under the supervision of Sir Azeem Inam by Hafsa Kareem, Waqar Ali, and Aliyan Pervaiz.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5 pt-5 border-t border-[#DCE5DC] text-xs text-[#546E7A] space-y-1">
          <div>
            <p className="font-semibold text-[#263238] mb-1">Database Collections (Firestore)</p>
            <p>users, users/private/info (PII isolated), ngos, donations, requests, notifications, reviews, ai_verifications, reports, announcements.</p>
          </div>
          <div>
            <p className="font-semibold text-[#263238] mb-1">Security & Integrity Guarantees</p>
            <p>Email-verified Google Sign-In, server-timestamp checks, SHA-256 pickup code hashing, atomic quantity transactions, and role-gated NGO claims.</p>
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#263238] mb-3">
          Core Verification Test Matrix
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#DCE5DC] text-[#546E7A]">
                <th className="py-2 pr-4 font-medium">Module</th>
                <th className="py-2 pr-4 font-medium">Test Scenario</th>
                <th className="py-2 font-medium">Enforced Behavior</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE5DC] text-[#263238]">
              <tr>
                <td className="py-2 pr-4 font-medium">RBAC & NGO Gate</td>
                <td className="py-2 pr-4">Pending NGO attempts to claim donation</td>
                <td className="py-2">Blocked in UI and rejected by Firestore rules</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-medium">Atomic Allocation</td>
                <td className="py-2 pr-4">Duplicate or over-quantity food request</td>
                <td className="py-2">Prevented via Firestore runTransaction</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-medium">Pickup Handover</td>
                <td className="py-2 pr-4">Incorrect 6-digit verification code</td>
                <td className="py-2">SHA-256 mismatch rejects collection confirmation</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-medium">AI Food Triage</td>
                <td className="py-2 pr-4">Food photo uploaded to /api/ai/analyze-food</td>
                <td className="py-2">Advisory category/spoilage screen + safety disclaimer</td>
              </tr>
              <tr>
                <td className="py-2 pr-4 font-medium">Expiry Automation</td>
                <td className="py-2 pr-4">Donation past pickupDeadline</td>
                <td className="py-2">Marked Expired automatically; requests blocked</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
