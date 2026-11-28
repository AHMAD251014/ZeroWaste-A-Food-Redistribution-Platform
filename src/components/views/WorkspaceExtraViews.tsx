import { useState } from 'react';
import { Bell, Check, GraduationCap, Mail, MapPin, ShieldCheck, User } from 'lucide-react';
import type { AppNotification, AppView, UserProfile, UserRole } from '../../types/zerowaste';
import { KARACHI_HUBS } from '../../data/karachiLocations';
import { formatShortDate } from '../../utils/formatters';
import { markNotificationRead, updateUserProfile } from '../../services/firestoreService';

export function NotificationsView({
  notifications,
  onNavigate,
}: {
  notifications: AppNotification[];
  onNavigate: (view: AppView) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#263238]">Notifications</h2>
        <p className="text-sm text-[#546E7A]">
          Real-time updates on NGO requests, pickup codes, verification approvals, and expiry reminders.
        </p>
      </div>

      <div className="bg-white border border-[#E2E8E2] rounded-xl divide-y divide-[#E2E8E2]">
        {notifications.length === 0 ? (
          <div className="p-10 text-center space-y-2 text-sm text-[#546E7A]">
            <Bell className="w-6 h-6 mx-auto text-[#546E7A]" />
            <p>You are all caught up. Notifications appear here as requests and approvals occur.</p>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.notificationId}
              className={`p-5 flex flex-wrap items-center justify-between gap-4 ${
                n.isRead ? 'bg-white' : 'bg-[#F5F8F5]'
              }`}
            >
              <div className="space-y-1">
                <div className="text-xs text-[#546E7A]">
                  {n.type} · {formatShortDate(n.createdAt)} {n.isRead ? '' : '· Unread'}
                </div>
                <div className="text-sm font-semibold text-[#263238]">{n.title}</div>
                <p className="text-xs text-[#546E7A]">{n.message}</p>
              </div>
              <div className="flex items-center gap-2">
                {n.targetView && (
                  <button
                    type="button"
                    onClick={() => onNavigate(n.targetView as AppView)}
                    className="px-3 py-1.5 rounded-lg border border-[#E2E8E2] text-xs font-medium text-[#263238]"
                  >
                    Open
                  </button>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.notificationId)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1B5E20] text-white text-xs font-medium"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function ProfileView({
  currentUser,
  isAdmin,
  onRequireSignIn,
}: {
  currentUser: UserProfile | null;
  isAdmin: boolean;
  onRequireSignIn: () => void;
}) {
  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [role, setRole] = useState<UserRole>(currentUser?.role === 'ngo' ? 'ngo' : 'donor');
  const [orgType, setOrgType] = useState(currentUser?.organizationType || 'Restaurant');
  const [area, setArea] = useState(currentUser?.area || 'Saddar');
  const [address, setAddress] = useState(currentUser?.address || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  if (!currentUser) {
    return (
      <div className="bg-white border border-[#E2E8E2] rounded-xl p-10 text-center space-y-4">
        <User className="w-8 h-8 mx-auto text-[#546E7A]" />
        <h2 className="text-xl font-semibold text-[#263238]">Account &amp; Profile Settings</h2>
        <p className="text-sm text-[#546E7A]">
          Sign in with Google to customize your donor or NGO profile and Karachi neighborhood defaults.
        </p>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="px-5 py-2.5 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      await updateUserProfile(currentUser.uid, {
        fullName,
        phone,
        role: role === 'ngo' ? 'ngo' : 'donor',
        organizationType: orgType,
        area,
        address,
        city: 'Karachi, Sindh, Pakistan',
      });
      setSavedMsg('Profile updated in Firestore.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="max-w-2xl bg-white border border-[#E2E8E2] rounded-xl p-6 space-y-5"
    >
      <div className="border-b border-[#E2E8E2] pb-3 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#263238]">Profile &amp; Settings</h2>
          <p className="text-xs text-[#546E7A]">{currentUser.email}</p>
        </div>
        {isAdmin && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B5E20]">
            <ShieldCheck className="w-4 h-4" />
            Verified Admin
          </span>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#546E7A] mb-1">Full / Organization Name</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#546E7A] mb-1">Contact Phone</label>
          <input
            type="text"
            placeholder="+92 300 0000000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#546E7A] mb-1">Primary Workspace Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white"
          >
            <option value="donor">Food Donor</option>
            <option value="ngo">NGO / Food Receiver</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#546E7A] mb-1">Organization Type</label>
          <input
            type="text"
            value={orgType}
            onChange={(e) => setOrgType(e.target.value)}
            placeholder="Restaurant, Bakery, Wedding Hall, Trust"
            className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#546E7A] mb-1">Karachi Area</label>
          <select
            value={area}
            onChange={(e) => setArea(e.target.value)}
            className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white"
          >
            {Array.from(new Set(KARACHI_HUBS.map((h) => h.area))).map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#546E7A] mb-1">Street Address</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
          />
        </div>
      </div>

      {savedMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
          {savedMsg}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19] disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </div>
    </form>
  );
}

export function AboutView() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white border border-[#E2E8E2] rounded-xl p-6 sm:p-8 space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-[#1B5E20]">
          <GraduationCap className="w-4 h-4" />
          Final Year Project · BS Computer Science (2025–2026)
        </div>
        <h2 className="text-2xl font-bold text-[#263238]">
          ZeroWaste — Save Food, Feed People, Reduce Waste.
        </h2>
        <p className="text-sm text-[#546E7A] leading-relaxed">
          ZeroWaste is a centralized surplus food rescue and redistribution platform built for Karachi, Sindh, Pakistan. It bridges restaurants, wedding halls, bakeries, supermarkets, and households with verified welfare NGOs through real-time geolocation discovery, 6-digit pickup verification, AI visual food inspection advisory, and transparent safety reporting.
        </p>

        <div className="grid sm:grid-cols-2 gap-6 pt-4 border-t border-[#E2E8E2] text-sm">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#263238]">Academic Institution</div>
            <p className="text-[#546E7A]">Sindh Madarsatul Islam University (SMIU), Karachi</p>
            <p className="text-xs text-[#546E7A]">Department of Computer Science · 8th Semester</p>
            <p className="text-xs text-[#546E7A] flex items-center gap-1 pt-1">
              <MapPin className="w-3.5 h-3.5 text-[#1B5E20]" />
              Aiwan-e-Tijarat Road, Saddar, Karachi, Sindh
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#263238]">Project Team &amp; Supervision</div>
            <p className="text-xs text-[#263238]">
              <span className="text-[#546E7A]">Supervisor:</span> Sir Azeem Inam
            </p>
            <p className="text-xs text-[#263238]">
              <span className="text-[#546E7A]">Students:</span> Hafsa Kareem · Waqar Ali · Aliyan Pervaiz
            </p>
            <p className="text-xs text-[#546E7A] flex items-center gap-1 pt-1">
              <Mail className="w-3.5 h-3.5 text-[#1B5E20]" />
              Use the Reporting Center for safety inquiries or feedback.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
