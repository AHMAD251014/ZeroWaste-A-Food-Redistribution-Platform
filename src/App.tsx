import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Bell,
  Compass,
  Flag,
  Info,
  LogIn,
  LogOut,
  Map as MapIcon,
  PackagePlus,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  Users,
} from 'lucide-react';
import {
  KARACHI_HUBS,
  KARACHI_SAMPLE_ANNOUNCEMENTS,
  KARACHI_SAMPLE_NGOS,
  KARACHI_SAMPLE_REVIEWS,
  buildKarachiSampleDonations,
} from './data/karachiLocations';
import type {
  AiVerificationRecord,
  Announcement,
  AppNotification,
  AppView,
  Donation,
  DonorReview,
  FoodRequest,
  IncidentReport,
  NgoProfile,
  UserProfile,
  UserRole,
} from './types/zerowaste';
import {
  auth,
  isAdminEmail,
  signOutUser,
  testFirestoreConnection,
} from './services/firebase';
import {
  ensureUserProfile,
  submitFoodRequest,
  subscribeAiLogs,
  subscribeAllNgosForAdmin,
  subscribeAllUsersForAdmin,
  subscribeAnnouncements,
  subscribeDonations,
  subscribeMyNgoProfile,
  subscribeReviews,
  subscribeUserNotifications,
  subscribeUserReports,
  subscribeUserRequests,
  subscribeVerifiedNgos,
} from './services/firestoreService';
import { AuthModal } from './components/AuthModal';
import { DonationDetailModal } from './components/DonationDetailModal';
import { ExploreView } from './components/views/ExploreView';
import { MapView } from './components/views/MapView';
import { DonorView } from './components/views/DonorView';
import { NgoView } from './components/views/NgoView';
import { AiInspectionView } from './components/views/AiInspectionView';
import { ReportsView } from './components/views/ReportsView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { AdminView } from './components/views/AdminView';
import {
  AboutView,
  NotificationsView,
  ProfileView,
} from './components/views/WorkspaceExtraViews';

export default function App() {
  const [view, setView] = useState<AppView>('explore');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [preferredRole, setPreferredRole] = useState<UserRole>('donor');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Public & user-scoped data
  const [liveDonations, setLiveDonations] = useState<Donation[]>([]);
  const [verifiedNgos, setVerifiedNgos] = useState<NgoProfile[]>([]);
  const [myNgo, setMyNgo] = useState<NgoProfile | null>(null);
  const [donorRequests, setDonorRequests] = useState<FoodRequest[]>([]);
  const [ngoRequests, setNgoRequests] = useState<FoodRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [reviews, setReviews] = useState<DonorReview[]>([]);
  const [reports, setReports] = useState<IncidentReport[]>([]);
  const [aiLogs, setAiLogs] = useState<AiVerificationRecord[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  // Admin-only collections
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allNgos, setAllNgos] = useState<NgoProfile[]>([]);

  // Interactive selections
  const [selectedDonation, setSelectedDonation] = useState<Donation | null>(null);
  const [reportTargetDonation, setReportTargetDonation] = useState<Donation | null>(null);
  const [userLocation, setUserLocation] = useState({
    latitude: KARACHI_HUBS[0].latitude,
    longitude: KARACHI_HUBS[0].longitude,
    label: 'SMIU Saddar, Karachi',
  });

  const isAdmin = useMemo(
    () => Boolean(firebaseUser?.emailVerified && isAdminEmail(firebaseUser.email)),
    [firebaseUser]
  );

  // Boot check & auth listener
  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const profile = await ensureUserProfile(user, preferredRole);
          setUserProfile(profile);
        } catch (err) {
          console.error('Unable to sync user profile:', err);
        }
      } else {
        setUserProfile(null);
        setMyNgo(null);
        setDonorRequests([]);
        setNgoRequests([]);
        setNotifications([]);
        setReports([]);
        setAiLogs([]);
        setAllUsers([]);
        setAllNgos([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [preferredRole]);

  // Public Firestore subscriptions
  useEffect(() => {
    const u1 = subscribeDonations(setLiveDonations);
    const u2 = subscribeVerifiedNgos(setVerifiedNgos);
    const u3 = subscribeReviews(setReviews);
    const u4 = subscribeAnnouncements(setAnnouncements);
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, []);

  // Authenticated user-scoped subscriptions
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const u1 = subscribeMyNgoProfile(firebaseUser.uid, setMyNgo);
    const u2 = subscribeUserRequests(firebaseUser.uid, 'donorId', setDonorRequests);
    const u3 = subscribeUserRequests(firebaseUser.uid, 'receiverId', setNgoRequests);
    const u4 = subscribeUserNotifications(firebaseUser.uid, setNotifications);
    const u5 = subscribeUserReports(firebaseUser.uid, isAdmin, setReports);
    const u6 = subscribeAiLogs(firebaseUser.uid, isAdmin, setAiLogs);

    let u7 = () => {};
    let u8 = () => {};
    if (isAdmin) {
      u7 = subscribeAllUsersForAdmin(setAllUsers);
      u8 = subscribeAllNgosForAdmin(setAllNgos);
    }

    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
      u7();
      u8();
    };
  }, [authReady, firebaseUser, isAdmin]);

  // Fallback Karachi dataset when Firestore has no records yet
  const donations = useMemo(() => {
    if (liveDonations.length > 0) return liveDonations;
    return buildKarachiSampleDonations();
  }, [liveDonations]);

  const displayNgos = useMemo(() => {
    if (verifiedNgos.length > 0) return verifiedNgos;
    return KARACHI_SAMPLE_NGOS;
  }, [verifiedNgos]);

  const displayReviews = useMemo(() => {
    if (reviews.length > 0) return reviews;
    return KARACHI_SAMPLE_REVIEWS;
  }, [reviews]);

  const displayAnnouncements = useMemo(() => {
    if (announcements.length > 0) return announcements;
    return KARACHI_SAMPLE_ANNOUNCEMENTS;
  }, [announcements]);

  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const handleRequestFood = async (donation: Donation, qty: number, notes: string) => {
    if (!userProfile || !myNgo) {
      throw new Error('Verified NGO profile is required to submit a request.');
    }
    await submitFoodRequest({
      donation,
      receiverId: userProfile.uid,
      receiverOrgName: myNgo.organizationName,
      requestedQuantity: qty,
      collectionNotes: notes,
    });
  };

  const handleOpenReportForDonation = (donation: Donation) => {
    setReportTargetDonation(donation);
    setView('reports');
  };

  const handleSignOut = async () => {
    await signOutUser();
    setView('explore');
  };

  const sidebarItems: Array<{ id: AppView; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'explore', label: 'Explore Food', icon: <Compass className="w-4 h-4" /> },
    { id: 'map', label: 'Karachi Map', icon: <MapIcon className="w-4 h-4" /> },
    { id: 'donor', label: 'Donor Hub', icon: <PackagePlus className="w-4 h-4" /> },
    { id: 'ngo', label: 'NGO Hub', icon: <Users className="w-4 h-4" /> },
    { id: 'ai', label: 'AI Inspection', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'reports', label: 'Report Issue', icon: <Flag className="w-4 h-4" /> },
    { id: 'analytics', label: 'Analytics & PDF', icon: <BarChart3 className="w-4 h-4" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="w-4 h-4" />,
      badge: unreadNotifs,
    },
    ...(isAdmin
      ? [{ id: 'admin' as AppView, label: 'Admin Console', icon: <ShieldCheck className="w-4 h-4" /> }]
      : []),
    { id: 'profile', label: 'Profile & Settings', icon: <UserIcon className="w-4 h-4" /> },
    { id: 'about', label: 'About ZeroWaste', icon: <Info className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8F5] text-[#263238]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#E2E8E2] no-print">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setView('explore')}
            className="text-xl font-bold tracking-tight text-[#1B5E20] font-display whitespace-nowrap shrink-0 cursor-pointer"
          >
            ZeroWaste
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#546E7A]">
            <button
              type="button"
              onClick={() => setView('explore')}
              className={`whitespace-nowrap shrink-0 hover:text-[#263238] transition-colors ${
                view === 'explore' ? 'text-[#1B5E20] font-semibold' : ''
              }`}
            >
              Explore
            </button>
            <button
              type="button"
              onClick={() => setView('map')}
              className={`whitespace-nowrap shrink-0 hover:text-[#263238] transition-colors ${
                view === 'map' ? 'text-[#1B5E20] font-semibold' : ''
              }`}
            >
              Karachi Map
            </button>
            <button
              type="button"
              onClick={() => setView('donor')}
              className={`whitespace-nowrap shrink-0 hover:text-[#263238] transition-colors ${
                view === 'donor' ? 'text-[#1B5E20] font-semibold' : ''
              }`}
            >
              Donate
            </button>
            <button
              type="button"
              onClick={() => setView('ngo')}
              className={`whitespace-nowrap shrink-0 hover:text-[#263238] transition-colors ${
                view === 'ngo' ? 'text-[#1B5E20] font-semibold' : ''
              }`}
            >
              NGO Hub
            </button>
            <button
              type="button"
              onClick={() => setView('reports')}
              className={`whitespace-nowrap shrink-0 hover:text-[#263238] transition-colors ${
                view === 'reports' ? 'text-[#1B5E20] font-semibold' : ''
              }`}
            >
              Report Issue
            </button>
          </nav>

          <div className="shrink-0">
            {userProfile ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E2E8E2] bg-white text-xs font-semibold text-[#263238] hover:bg-[#F5F8F5] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold hover:bg-[#154A19] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace Container */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col lg:flex-row gap-6">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-60 shrink-0 no-print">
          <div className="sticky top-24 bg-white border border-[#E2E8E2] rounded-xl p-3 space-y-1">
            {userProfile && (
              <div className="px-3 py-2.5 mb-2 border-b border-[#E2E8E2]">
                <div className="text-sm font-semibold text-[#263238] truncate">
                  {userProfile.fullName}
                </div>
                <div className="text-xs text-[#546E7A] truncate">
                  {isAdmin ? 'Admin' : userProfile.role.toUpperCase()} · {userProfile.area || 'Karachi'}
                </div>
              </div>
            )}
            {sidebarItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                  view === item.id
                    ? 'bg-[#1B5E20] text-white font-medium'
                    : 'text-[#546E7A] hover:text-[#263238] hover:bg-[#F5F8F5]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      view === item.id ? 'text-white' : 'text-[#1B5E20] font-semibold'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </aside>

        {/* Mobile Quick Switcher (compact single-row scroll under sticky cap) */}
        <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1 no-print">
          {sidebarItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border ${
                view === item.id
                  ? 'bg-[#1B5E20] text-white border-[#1B5E20]'
                  : 'bg-white text-[#546E7A] border-[#E2E8E2]'
              }`}
            >
              {item.label}
              {item.badge ? ` (${item.badge})` : ''}
            </button>
          ))}
        </div>

        {/* Active View Viewport */}
        <main className="flex-1 min-w-0">
          {view === 'explore' && (
            <ExploreView
              donations={donations}
              ngos={displayNgos}
              announcements={displayAnnouncements}
              userLocation={userLocation}
              onSelectDonation={setSelectedDonation}
              onReportDonation={handleOpenReportForDonation}
              onNavigate={(target) => setView(target)}
            />
          )}

          {view === 'map' && (
            <MapView
              donations={donations}
              ngos={displayNgos}
              userLocation={userLocation}
              onChangeUserLocation={setUserLocation}
              onSelectDonation={setSelectedDonation}
            />
          )}

          {view === 'donor' && (
            <DonorView
              currentUser={userProfile}
              donations={liveDonations}
              incomingRequests={donorRequests}
              onRequireSignIn={() => setAuthModalOpen(true)}
            />
          )}

          {view === 'ngo' && (
            <NgoView
              currentUser={userProfile}
              myNgo={myNgo}
              myRequests={ngoRequests}
              donations={donations}
              onRequireSignIn={() => setAuthModalOpen(true)}
              onExploreListings={() => setView('explore')}
            />
          )}

          {view === 'ai' && <AiInspectionView currentUser={userProfile} logs={aiLogs} />}

          {view === 'reports' && (
            <ReportsView
              currentUser={userProfile}
              donations={donations}
              reports={reports}
              prefillDonation={reportTargetDonation}
              onClearPrefill={() => setReportTargetDonation(null)}
              onRequireSignIn={() => setAuthModalOpen(true)}
            />
          )}

          {view === 'analytics' && <AnalyticsView donations={donations} ngos={displayNgos} />}

          {view === 'admin' && (
            <AdminView
              currentUser={userProfile}
              isAdmin={isAdmin}
              users={allUsers}
              ngos={allNgos}
              donations={donations}
              reports={reports}
              aiLogs={aiLogs}
              announcements={displayAnnouncements}
            />
          )}

          {view === 'notifications' && (
            <NotificationsView notifications={notifications} onNavigate={setView} />
          )}

          {view === 'profile' && (
            <ProfileView
              currentUser={userProfile}
              isAdmin={isAdmin}
              onRequireSignIn={() => setAuthModalOpen(true)}
            />
          )}

          {view === 'about' && <AboutView />}
        </main>
      </div>

      <footer className="border-t border-[#E2E8E2] bg-white py-5 px-6 text-xs text-[#546E7A] no-print">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>
            ZeroWaste — Save Food, Share Hope · Sindh Madarsatul Islam University, Karachi
          </span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setView('reports')} className="hover:text-[#263238]">
              Report an Issue
            </button>
            <button type="button" onClick={() => setView('about')} className="hover:text-[#263238]">
              Project Credits
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={(role) => setPreferredRole(role)}
      />

      <DonationDetailModal
        donation={selectedDonation}
        onClose={() => setSelectedDonation(null)}
        currentUser={userProfile}
        myNgo={myNgo}
        userLocation={userLocation}
        reviews={displayReviews}
        onSubmitRequest={handleRequestFood}
        onOpenReport={handleOpenReportForDonation}
        onRequireSignIn={() => {
          setSelectedDonation(null);
          setAuthModalOpen(true);
        }}
        onGoToNgoSetup={() => setView('ngo')}
      />
    </div>
  );
}
