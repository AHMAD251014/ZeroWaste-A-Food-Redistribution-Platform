import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  BarChart3,
  Bell,
  Camera,
  CheckSquare,
  Compass,
  HelpCircle,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Settings,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  AiVerificationLog,
  BOOTSTRAP_ADMIN_EMAIL,
  DonationRequest,
  DonorReview,
  FoodDonation,
  NgoProfile,
  NotificationItem,
  PlatformAnnouncement,
  UserPublicProfile,
  UserReport,
} from './types/zerowaste';
import { markExpiredDonationsBatch } from './services/firestoreService';
import { getExpiryInfo } from './utils/helpers';
import { LandingView, OnboardingScreen } from './components/LandingAndAuth';
import { DonationFormView, DonorDashboardView } from './components/DonorViews';
import {
  BrowseDonationsView,
  NgoDashboardView,
  NgoVerificationStatusView,
  RequestTrackingView,
} from './components/NgoViews';
import {
  AdminDashboardView,
  AdminModerationView,
  AdminNgoApprovalsView,
} from './components/AdminViews';
import { AiFoodAnalyzer } from './components/AiFoodAnalyzer';
import {
  DocsAndHelpView,
  HistoryAndReviewsView,
  NotificationsView,
  ProfileAndSettingsView,
} from './components/SharedViews';

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [mapsApiKey, setMapsApiKey] = useState<string>(
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  );

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [profileLoaded, setProfileLoaded] = useState(false);
  const [userProfile, setUserProfile] = useState<UserPublicProfile | null>(null);
  const [ngoProfile, setNgoProfile] = useState<NgoProfile | null>(null);

  // Real-time Firestore collections
  const [donations, setDonations] = useState<FoodDonation[]>([]);
  const [requests, setRequests] = useState<DonationRequest[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [reviews, setReviews] = useState<DonorReview[]>([]);
  const [aiLogs, setAiLogs] = useState<AiVerificationLog[]>([]);
  const [announcements, setAnnouncements] = useState<PlatformAnnouncement[]>([]);
  const [allUsers, setAllUsers] = useState<UserPublicProfile[]>([]);
  const [allNgos, setAllNgos] = useState<NgoProfile[]>([]);
  const [reports, setReports] = useState<UserReport[]>([]);

  // Navigation
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [editingDonation, setEditingDonation] = useState<FoodDonation | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Maps quota listener & server config fetch
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);

    fetch('/api/config')
      .then((r) => r.json())
      .then((cfg) => {
        if (cfg?.mapsApiKey) {
          setMapsApiKey(cfg.mapsApiKey);
        }
      })
      .catch(() => {});

    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setUserProfile(null);
        setNgoProfile(null);
        setProfileLoaded(false);
      }
    });
    return unsub;
  }, []);

  const isAdmin = useMemo(() => {
    if (!firebaseUser) return false;
    return (
      (firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL && firebaseUser.emailVerified) ||
      userProfile?.role === 'admin'
    );
  }, [firebaseUser, userProfile]);

  // Listen to current user profile & NGO profile
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const userPath = `users/${firebaseUser.uid}`;
    const unsubUser = onSnapshot(
      doc(db, 'users', firebaseUser.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserPublicProfile;
          setUserProfile(data);
        } else {
          setUserProfile(null);
        }
        setProfileLoaded(true);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, userPath);
      }
    );

    const ngoPath = `ngos/${firebaseUser.uid}`;
    const unsubNgo = onSnapshot(
      doc(db, 'ngos', firebaseUser.uid),
      (snap) => {
        setNgoProfile(snap.exists() ? (snap.data() as NgoProfile) : null);
      },
      () => {
        // Non-NGOs may not have an NGO doc
      }
    );

    return () => {
      unsubUser();
      unsubNgo();
    };
  }, [authReady, firebaseUser]);

  // Set default tab when profile loads
  useEffect(() => {
    if (!userProfile && isAdmin && profileLoaded) {
      setActiveTab('admin-dashboard');
    } else if (userProfile) {
      if (userProfile.role === 'ngo' && activeTab === 'dashboard') {
        setActiveTab('ngo-dashboard');
      } else if (userProfile.role === 'admin' && activeTab === 'dashboard') {
        setActiveTab('admin-dashboard');
      }
    }
  }, [userProfile?.role, isAdmin, profileLoaded]);

  // Real-time Firestore data listeners (only when authenticated)
  useEffect(() => {
    if (!authReady || !firebaseUser || (!userProfile && !isAdmin)) return;

    const unsubs: Array<() => void> = [];

    // Donations
    unsubs.push(
      onSnapshot(
        collection(db, 'donations'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as FoodDonation);
          list.sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() ?? 0;
            const tb = b.createdAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
          setDonations(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'donations')
      )
    );

    // Requests
    const reqQuery = isAdmin
      ? collection(db, 'requests')
      : userProfile?.role === 'ngo'
      ? query(collection(db, 'requests'), where('receiverId', '==', firebaseUser.uid))
      : query(collection(db, 'requests'), where('donorId', '==', firebaseUser.uid));

    unsubs.push(
      onSnapshot(
        reqQuery,
        (snap) => {
          const list = snap.docs.map((d) => d.data() as DonationRequest);
          list.sort((a, b) => {
            const ta = a.requestedAt?.toMillis?.() ?? 0;
            const tb = b.requestedAt?.toMillis?.() ?? 0;
            return tb - ta;
          });
          setRequests(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'requests')
      )
    );

    // Notifications
    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('userId', '==', firebaseUser.uid)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as NotificationItem);
          list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
          setNotifications(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    // Reviews
    unsubs.push(
      onSnapshot(
        collection(db, 'reviews'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as DonorReview);
          list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
          setReviews(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
      )
    );

    // Announcements
    unsubs.push(
      onSnapshot(
        collection(db, 'announcements'),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as PlatformAnnouncement);
          list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
          setAnnouncements(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'announcements')
      )
    );

    // AI Verifications
    const aiQuery = isAdmin
      ? collection(db, 'ai_verifications')
      : query(collection(db, 'ai_verifications'), where('userId', '==', firebaseUser.uid));
    unsubs.push(
      onSnapshot(
        aiQuery,
        (snap) => {
          const list = snap.docs.map((d) => d.data() as AiVerificationLog);
          list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
          setAiLogs(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'ai_verifications')
      )
    );

    // Admin-only collections
    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          collection(db, 'users'),
          (snap) => setAllUsers(snap.docs.map((d) => d.data() as UserPublicProfile)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'ngos'),
          (snap) => setAllNgos(snap.docs.map((d) => d.data() as NgoProfile)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'ngos')
        )
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'reports'),
          (snap) => setReports(snap.docs.map((d) => d.data() as UserReport)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'reports')
        )
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [authReady, firebaseUser, userProfile?.uid, userProfile?.role, isAdmin]);

  // Automatic Expiry Sweep (60s interval)
  useEffect(() => {
    if (!firebaseUser || donations.length === 0) return;
    void markExpiredDonationsBatch(donations, firebaseUser.uid, isAdmin);
    const id = setInterval(() => {
      void markExpiredDonationsBatch(donations, firebaseUser.uid, isAdmin);
    }, 60000);
    return () => clearInterval(id);
  }, [donations, firebaseUser?.uid, isAdmin]);

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In failed. Please try again.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab('dashboard');
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const urgentUserDonations = useMemo(() => {
    if (!firebaseUser) return [];
    return donations.filter(
      (d) =>
        d.donorId === firebaseUser.uid &&
        ['Available', 'Requested'].includes(d.status) &&
        getExpiryInfo(d.pickupDeadline).isWarning6h &&
        !getExpiryInfo(d.pickupDeadline).isExpired
    );
  }, [donations, firebaseUser]);

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F5F8F5] flex items-center justify-center">
        {quotaBanner}
        <div className="text-center space-y-2">
          <p className="font-display text-2xl font-bold text-[#1B5E20]">ZeroWaste</p>
          <p className="text-xs text-[#546E7A]">Connecting to Firebase...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <>
        {quotaBanner}
        <LandingView
          onGoogleSignIn={handleGoogleSignIn}
          authLoading={authLoading}
          authError={authError}
        />
      </>
    );
  }

  if (!profileLoaded) {
    return (
      <div className="min-h-screen bg-[#F5F8F5] flex items-center justify-center">
        {quotaBanner}
        <p className="text-sm text-[#546E7A]">Loading your ZeroWaste workspace...</p>
      </div>
    );
  }

  if (!userProfile && !isAdmin) {
    return (
      <>
        {quotaBanner}
        <OnboardingScreen
          firebaseUser={firebaseUser}
          mapsApiKey={mapsApiKey}
          onCompleted={() => {}}
          onSignOut={handleSignOut}
        />
      </>
    );
  }

  const effectiveUser: UserPublicProfile = userProfile || {
    uid: firebaseUser.uid,
    fullName: firebaseUser.displayName || 'Platform Administrator',
    role: 'admin',
    city: 'Karachi',
    accountStatus: 'active',
    createdAt: null,
    updatedAt: null,
  };

  if (effectiveUser.accountStatus === 'suspended') {
    return (
      <div className="min-h-screen bg-[#F5F8F5] flex items-center justify-center p-6">
        {quotaBanner}
        <div className="max-w-md w-full bg-white border border-red-200 rounded-xl p-6 space-y-4">
          <h1 className="text-lg font-bold text-red-800">Account Suspended</h1>
          <p className="text-sm text-[#546E7A]">
            Your ZeroWaste account has been temporarily suspended by an administrator. Contact SMIU ZeroWaste support for review.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#263238] text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Build role-appropriate navigation
  const navItems: Array<{ id: string; label: string; icon: React.ReactNode; badge?: number }> = [];

  if (effectiveUser.role === 'donor' || isAdmin) {
    navItems.push(
      { id: 'dashboard', label: 'Donor Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
      { id: 'post-food', label: 'Post Surplus Food', icon: <PlusCircle className="w-4 h-4" /> }
    );
  }
  if (effectiveUser.role === 'ngo') {
    navItems.push(
      { id: 'ngo-dashboard', label: 'NGO Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
      { id: 'browse', label: 'Browse & Nearby Map', icon: <Compass className="w-4 h-4" /> },
      { id: 'requests', label: 'My Requests', icon: <CheckSquare className="w-4 h-4" /> },
      { id: 'ngo-status', label: 'Verification Status', icon: <ShieldCheck className="w-4 h-4" /> }
    );
  } else {
    navItems.push(
      { id: 'browse', label: 'Live Food Map', icon: <Compass className="w-4 h-4" /> }
    );
  }

  navItems.push(
    { id: 'ai-check', label: 'AI Food Screening', icon: <Camera className="w-4 h-4" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { id: 'history', label: 'History & Reviews', icon: <History className="w-4 h-4" /> }
  );

  if (isAdmin) {
    navItems.push(
      { id: 'admin-dashboard', label: 'Admin Analytics', icon: <BarChart3 className="w-4 h-4" /> },
      {
        id: 'admin-ngos',
        label: 'NGO Approvals',
        icon: <Shield className="w-4 h-4" />,
        badge: allNgos.filter((n) => n.verificationStatus === 'pending').length || undefined,
      },
      { id: 'admin-mod', label: 'Moderation', icon: <ShieldCheck className="w-4 h-4" /> }
    );
  }

  navItems.push(
    { id: 'settings', label: 'Profile & Settings', icon: <Settings className="w-4 h-4" /> },
    { id: 'docs', label: 'About & FYP Docs', icon: <HelpCircle className="w-4 h-4" /> }
  );

  const activeLabel = navItems.find((i) => i.id === activeTab)?.label || 'ZeroWaste';

  return (
    <div className="min-h-screen bg-[#F5F8F5] text-[#263238] flex flex-col">
      {quotaBanner}

      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-[#DCE5DC] shrink-0">
          <div className="px-6 py-5 border-b border-[#DCE5DC]">
            <p className="font-display text-xl font-bold text-[#1B5E20]">ZeroWaste</p>
            <p className="text-xs text-[#546E7A] mt-0.5 truncate">
              {effectiveUser.fullName}
            </p>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setEditingDonation(null);
                  setActiveTab(item.id);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeTab === item.id
                    ? 'bg-[#1B5E20] text-white'
                    : 'text-[#546E7A] hover:bg-[#F5F8F5] hover:text-[#263238]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded ${
                      activeTab === item.id
                        ? 'bg-white/20 text-white'
                        : 'bg-[#F5F8F5] text-[#1B5E20]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="p-3 border-t border-[#DCE5DC]">
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[#546E7A] hover:text-red-700 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Context Header */}
          <header className="bg-white border-b border-[#DCE5DC] px-6 py-3.5 flex items-center justify-between gap-4 sticky top-0 z-30">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-1.5 rounded-lg border border-[#DCE5DC] text-[#263238]"
              >
                <Menu className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#546E7A] truncate">
                ZeroWaste / <span className="font-semibold text-[#263238]">{activeLabel}</span>
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('notifications')}
                className="relative p-2 rounded-lg border border-[#DCE5DC] text-[#263238] hover:bg-[#F5F8F5]"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#FF9800] text-white text-[10px] font-mono flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {effectiveUser.role === 'donor' && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDonation(null);
                    setActiveTab('post-food');
                  }}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27] whitespace-nowrap"
                >
                  Post Food
                </button>
              )}
            </div>
          </header>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 lg:hidden flex">
              <div
                className="fixed inset-0 bg-black/40"
                onClick={() => setMobileMenuOpen(false)}
              />
              <div className="relative w-72 max-w-[80vw] bg-white h-full flex flex-col z-10 border-r border-[#DCE5DC]">
                <div className="px-5 py-4 border-b border-[#DCE5DC] flex items-center justify-between">
                  <span className="font-display text-lg font-bold text-[#1B5E20]">ZeroWaste</span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1 text-[#546E7A]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                  {navItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setEditingDonation(null);
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium ${
                        activeTab === item.id
                          ? 'bg-[#1B5E20] text-white'
                          : 'text-[#546E7A]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        {item.icon}
                        <span>{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span className="font-mono text-xs">{item.badge}</span>
                      )}
                    </button>
                  ))}
                </nav>
                <div className="p-3 border-t border-[#DCE5DC]">
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-700"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Main Viewport */}
          <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-5">
            {/* Active Announcement Banner */}
            {announcements.length > 0 && (
              <div
                className={`px-4 py-3 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                  announcements[0].severity === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-950'
                    : 'bg-white border-[#DCE5DC] text-[#263238]'
                }`}
              >
                <div>
                  <span className="font-semibold">{announcements[0].title}:</span>{' '}
                  <span className="text-[#546E7A]">{announcements[0].message}</span>
                </div>
              </div>
            )}

            {/* Expiry Alert Reminder Banner */}
            {urgentUserDonations.length > 0 && (
              <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-center justify-between gap-4">
                <span>
                  Expiry Alert: {urgentUserDonations.length} of your active donations have pickup deadlines within 6 hours.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className="font-semibold underline whitespace-nowrap"
                >
                  Review Batches
                </button>
              </div>
            )}

            {activeTab === 'dashboard' && (
              <DonorDashboardView
                currentUser={effectiveUser}
                donations={donations}
                requests={requests}
                reviews={reviews}
                onOpenNewDonation={() => {
                  setEditingDonation(null);
                  setActiveTab('post-food');
                }}
                onEditDonation={(d) => {
                  setEditingDonation(d);
                  setActiveTab('post-food');
                }}
              />
            )}

            {activeTab === 'post-food' && (
              <DonationFormView
                currentUser={effectiveUser}
                mapsApiKey={mapsApiKey}
                editingDonation={editingDonation}
                onDone={() => {
                  setEditingDonation(null);
                  setActiveTab('dashboard');
                }}
                onCancel={() => {
                  setEditingDonation(null);
                  setActiveTab('dashboard');
                }}
              />
            )}

            {activeTab === 'ngo-dashboard' && (
              <NgoDashboardView
                currentUser={effectiveUser}
                ngoProfile={ngoProfile}
                donations={donations}
                requests={requests}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'ngo-status' && (
              <NgoVerificationStatusView
                currentUser={effectiveUser}
                ngoProfile={ngoProfile}
                mapsApiKey={mapsApiKey}
              />
            )}

            {activeTab === 'browse' && (
              <BrowseDonationsView
                currentUser={effectiveUser}
                ngoProfile={ngoProfile}
                donations={donations}
                mapsApiKey={mapsApiKey}
              />
            )}

            {activeTab === 'requests' && (
              <RequestTrackingView
                currentUser={effectiveUser}
                requests={requests}
              />
            )}

            {activeTab === 'ai-check' && (
              <AiFoodAnalyzer
                currentUser={effectiveUser}
                logs={aiLogs}
              />
            )}

            {activeTab === 'notifications' && (
              <NotificationsView
                notifications={notifications}
                onNavigate={setActiveTab}
              />
            )}

            {activeTab === 'history' && (
              <HistoryAndReviewsView
                donations={donations}
                reviews={reviews}
                currentUser={effectiveUser}
              />
            )}

            {activeTab === 'admin-dashboard' && isAdmin && (
              <AdminDashboardView
                currentUser={effectiveUser}
                users={allUsers}
                ngos={allNgos}
                donations={donations}
                requests={requests}
              />
            )}

            {activeTab === 'admin-ngos' && isAdmin && (
              <AdminNgoApprovalsView ngos={allNgos} />
            )}

            {activeTab === 'admin-mod' && isAdmin && (
              <AdminModerationView
                users={allUsers}
                donations={donations}
                reports={reports}
                aiLogs={aiLogs}
              />
            )}

            {activeTab === 'settings' && (
              <ProfileAndSettingsView
                currentUser={effectiveUser}
                email={firebaseUser.email || ''}
                onProfileSaved={() => {}}
              />
            )}

            {activeTab === 'docs' && <DocsAndHelpView />}
          </main>
        </div>
      </div>
    </div>
  );
}
