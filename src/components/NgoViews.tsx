import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Flag,
  List,
  MapPin,
  Navigation,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import {
  DEFAULT_CENTER,
  DonationRequest,
  FOOD_CATEGORIES,
  FoodCategory,
  FoodDonation,
  NgoProfile,
  UserPublicProfile,
} from '../types/zerowaste';
import {
  ngoConfirmCollectionTransaction,
  submitDonorReview,
  submitFoodRequestTransaction,
  submitNgoApplication,
  submitUserReport,
} from '../services/firestoreService';
import { calculateDistanceKm, estimateKg, getExpiryInfo } from '../utils/helpers';
import { LocationPickerMap, NearbyDonationsMap } from './MapsView';

interface NgoDashboardProps {
  currentUser: UserPublicProfile;
  ngoProfile: NgoProfile | null;
  donations: FoodDonation[];
  requests: DonationRequest[];
  onNavigate: (tab: string) => void;
}

export function NgoDashboardView({
  currentUser,
  ngoProfile,
  donations,
  requests,
  onNavigate,
}: NgoDashboardProps) {
  const myRequests = requests.filter((r) => r.receiverId === currentUser.uid);
  const completedReqs = myRequests.filter((r) =>
    ['Completed', 'Collected'].includes(r.requestStatus)
  );
  const receivedKg = completedReqs.reduce(
    (acc, r) => acc + estimateKg(r.approvedQuantity || r.requestedQuantity, r.unit),
    0
  );
  const activeReqs = myRequests.filter((r) =>
    ['Pending', 'Accepted', 'Ready for Pickup'].includes(r.requestStatus)
  );
  const availableNearby = donations.filter(
    (d) => d.status === 'Available' && !getExpiryInfo(d.pickupDeadline).isExpired
  );

  const isVerified = ngoProfile?.verificationStatus === 'verified';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#263238]">
            NGO Redistribution Portal
          </h1>
          <p className="text-sm text-[#546E7A] mt-0.5">
            {ngoProfile?.organizationName || currentUser.fullName} · Service Radius:{' '}
            {ngoProfile?.serviceRadiusKm ?? 15} km
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('browse')}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27] whitespace-nowrap"
        >
          Browse Nearby Food ({availableNearby.length})
        </button>
      </div>

      {/* Verification Gate Banner */}
      {!isVerified && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-sm font-semibold text-amber-950">
              {ngoProfile?.verificationStatus === 'rejected'
                ? 'NGO Verification Rejected — Action Required'
                : 'NGO Verification Pending Admin Approval'}
            </p>
            <p className="text-xs text-amber-900 leading-relaxed">
              Only verified NGOs may submit food collection requests. You can browse active listings and review your registration details while awaiting approval.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ngo-status')}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#263238] text-white hover:bg-slate-800 whitespace-nowrap"
          >
            View Verification Status
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Available Listings', value: availableNearby.length },
          { label: 'Active Claims', value: activeReqs.length },
          { label: 'Completed Pickups', value: completedReqs.length },
          { label: 'Est. Food Received', value: `${receivedKg.toFixed(1)} kg` },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-[#DCE5DC] rounded-xl p-5">
            <p className="text-xs text-[#546E7A]">{k.label}</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#263238] mt-1">
              {k.value}
            </p>
          </div>
        ))}
      </div>

      {/* Urgent Expiring Soon Preview */}
      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-base font-semibold text-[#263238]">
            Urgent Surplus Batches Near You
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('browse')}
            className="text-xs font-semibold text-[#1B5E20] hover:underline"
          >
            Open Full Discovery & Map
          </button>
        </div>
        {availableNearby.length === 0 ? (
          <p className="text-sm text-[#546E7A]">
            No active surplus listings available at this moment.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {availableNearby.slice(0, 4).map((d) => {
              const exp = getExpiryInfo(d.pickupDeadline);
              const dist = calculateDistanceKm(
                ngoProfile?.latitude ?? DEFAULT_CENTER.lat,
                ngoProfile?.longitude ?? DEFAULT_CENTER.lng,
                d.latitude,
                d.longitude
              );
              return (
                <div
                  key={d.donationId}
                  className="border border-[#DCE5DC] rounded-xl p-4 flex gap-4 bg-[#F5F8F5]"
                >
                  <img
                    src={d.images[0]}
                    alt={d.foodName}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-lg object-cover border border-[#DCE5DC] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-[#263238] truncate">
                      {d.foodName}
                    </h3>
                    <p className="text-xs text-[#546E7A] mt-0.5 truncate">
                      {d.donorName} · {d.availableQuantity} {d.unit}
                    </p>
                    <p className="text-xs text-[#546E7A] mt-1 tabular-nums">
                      {dist} km away ·{' '}
                      <span className={exp.isUrgent2h ? 'text-amber-700 font-semibold' : ''}>
                        {exp.label}
                      </span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

interface NgoVerificationStatusViewProps {
  currentUser: UserPublicProfile;
  ngoProfile: NgoProfile | null;
  mapsApiKey: string;
}

export function NgoVerificationStatusView({
  currentUser,
  ngoProfile,
  mapsApiKey,
}: NgoVerificationStatusViewProps) {
  const [orgName, setOrgName] = useState(ngoProfile?.organizationName || '');
  const [regNumber, setRegNumber] = useState(ngoProfile?.registrationNumber || '');
  const [phone, setPhone] = useState(ngoProfile?.contactPhone || '');
  const [address, setAddress] = useState(ngoProfile?.address || 'Saddar, Karachi');
  const [radius, setRadius] = useState(ngoProfile?.serviceRadiusKm || 15);
  const [lat, setLat] = useState(ngoProfile?.latitude || DEFAULT_CENTER.lat);
  const [lng, setLng] = useState(ngoProfile?.longitude || DEFAULT_CENTER.lng);
  const [docName, setDocName] = useState(ngoProfile?.documentName || '');
  const [docDataUrl, setDocDataUrl] = useState(ngoProfile?.documentDataUrl || '');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleDocUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const val = String(reader.result || '');
      if (val.length <= 180000) setDocDataUrl(val);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    try {
      await submitNgoApplication({
        uid: currentUser.uid,
        organizationName: orgName,
        registrationNumber: regNumber,
        documentName: docName,
        documentDataUrl: docDataUrl,
        contactPerson: currentUser.fullName,
        contactPhone: phone,
        address,
        latitude: lat,
        longitude: lng,
        serviceRadiusKm: radius,
        existing: ngoProfile,
      });
      setStatusMsg('NGO profile and hub coordinates saved.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to save NGO details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#DCE5DC]">
          <div>
            <h1 className="text-xl font-bold text-[#263238]">
              NGO Verification & Coverage Profile
            </h1>
            <p className="text-xs text-[#546E7A] mt-1">
              Registration No: {ngoProfile?.registrationNumber || 'Not submitted'}
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck
              className={`w-5 h-5 ${
                ngoProfile?.verificationStatus === 'verified'
                  ? 'text-[#1B5E20]'
                  : ngoProfile?.verificationStatus === 'rejected'
                  ? 'text-red-600'
                  : 'text-amber-600'
              }`}
            />
            <span className="capitalize">
              {ngoProfile?.verificationStatus || 'pending'}
            </span>
          </div>
        </div>

        {ngoProfile?.adminNote && (
          <p className="mt-4 text-xs text-[#263238] bg-[#F5F8F5] border border-[#DCE5DC] rounded-lg px-3.5 py-2.5">
            Administrator Review Note: {ngoProfile.adminNote}
          </p>
        )}

        <form onSubmit={handleSave} className="space-y-5 pt-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[#263238]">Organization Name</span>
              <input
                type="text"
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#263238]">Registration Number</span>
              <input
                type="text"
                required
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#263238]">Collection Focal Phone</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#263238]">Service Radius (km)</span>
              <input
                type="number"
                min={1}
                max={200}
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                className="mt-1.5 w-full px-3.5 py-2 text-sm font-mono border border-[#DCE5DC] rounded-lg"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Distribution Center Address</span>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#263238]">
              Update Registration Document ({docName || 'None'})
            </span>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={handleDocUpload}
              className="mt-1.5 block text-xs text-[#546E7A]"
            />
          </label>

          <LocationPickerMap
            mapsApiKey={mapsApiKey}
            latitude={lat}
            longitude={lng}
            address={address}
            onChange={(newLat, newLng, newAddr) => {
              setLat(newLat);
              setLng(newLng);
              if (newAddr) setAddress(newAddr);
            }}
          />

          {statusMsg && (
            <p className="text-xs text-[#1B5E20] font-medium">{statusMsg}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27]"
          >
            {saving ? 'Saving...' : 'Save NGO Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}

interface BrowseDonationsViewProps {
  currentUser: UserPublicProfile;
  ngoProfile: NgoProfile | null;
  donations: FoodDonation[];
  mapsApiKey: string;
}

export function BrowseDonationsView({
  currentUser,
  ngoProfile,
  donations,
  mapsApiKey,
}: BrowseDonationsViewProps) {
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(
    ngoProfile?.serviceRadiusKm || 30
  );
  const [minQty, setMinQty] = useState<number>(0);
  const [urgentOnly, setUrgentOnly] = useState(false);

  const [selectedDonation, setSelectedDonation] = useState<FoodDonation | null>(null);
  const [reqQty, setReqQty] = useState<number>(1);
  const [collectionNotes, setCollectionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reqFeedback, setReqFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
    code?: string;
  } | null>(null);

  const userLoc = useMemo(
    () => ({
      lat: ngoProfile?.latitude ?? DEFAULT_CENTER.lat,
      lng: ngoProfile?.longitude ?? DEFAULT_CENTER.lng,
    }),
    [ngoProfile]
  );

  const isVerifiedNgo = ngoProfile?.verificationStatus === 'verified';

  const filtered = useMemo(() => {
    return donations
      .filter((d) => ['Available', 'Requested'].includes(d.status) && d.availableQuantity > 0)
      .filter((d) => !getExpiryInfo(d.pickupDeadline).isExpired)
      .filter((d) => {
        if (categoryFilter !== 'All' && d.category !== categoryFilter) return false;
        if (minQty > 0 && d.availableQuantity < minQty) return false;
        if (urgentOnly && !getExpiryInfo(d.pickupDeadline).isWarning6h) return false;
        const dist = calculateDistanceKm(userLoc.lat, userLoc.lng, d.latitude, d.longitude);
        if (dist > maxDistanceKm) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            d.foodName.toLowerCase().includes(q) ||
            d.donorName.toLowerCase().includes(q) ||
            d.address.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort(
        (a, b) =>
          calculateDistanceKm(userLoc.lat, userLoc.lng, a.latitude, a.longitude) -
          calculateDistanceKm(userLoc.lat, userLoc.lng, b.latitude, b.longitude)
      );
  }, [donations, categoryFilter, minQty, urgentOnly, maxDistanceKm, search, userLoc]);

  const openModalForDonation = (d: FoodDonation) => {
    setSelectedDonation(d);
    setReqQty(d.allowPartial ? Math.min(10, d.availableQuantity) : d.availableQuantity);
    setCollectionNotes('');
    setReqFeedback(null);
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDonation || !ngoProfile) return;
    if (!isVerifiedNgo) {
      setReqFeedback({
        type: 'err',
        text: 'Only verified NGOs may submit food requests.',
      });
      return;
    }
    setSubmitting(true);
    setReqFeedback(null);
    try {
      const res = await submitFoodRequestTransaction({
        donation: selectedDonation,
        ngo: ngoProfile,
        requestedQuantity: Number(reqQty),
        collectionNotes,
      });
      setReqFeedback({
        type: 'ok',
        text: `Request submitted to ${selectedDonation.donorName}. Keep your 6-digit pickup verification code safe for collection.`,
        code: res.pickupCode,
      });
    } catch (err) {
      setReqFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit request.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#263238]">
            Discover Surplus Food
          </h1>
          <p className="text-xs text-[#546E7A] mt-0.5 tabular-nums">
            Showing {filtered.length} active batches within {maxDistanceKm} km
          </p>
        </div>

        {/* Segmented List / Map Toggle */}
        <div className="flex items-center gap-1 p-1 bg-white border border-[#DCE5DC] rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'list'
                ? 'bg-[#1B5E20] text-white'
                : 'text-[#546E7A] hover:text-[#263238]'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            List View
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              viewMode === 'map'
                ? 'bg-[#1B5E20] text-white'
                : 'text-[#546E7A] hover:text-[#263238]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            Nearby Map
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#DCE5DC] rounded-xl p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search food, donor, or area..."
            className="px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg md:col-span-2"
          />

          <label className="flex items-center justify-between gap-2 px-3 py-2 border border-[#DCE5DC] rounded-lg text-xs">
            <span className="text-[#546E7A] whitespace-nowrap">Radius: {maxDistanceKm} km</span>
            <input
              type="range"
              min={2}
              max={60}
              value={maxDistanceKm}
              onChange={(e) => setMaxDistanceKm(Number(e.target.value))}
              className="w-28 accent-[#1B5E20]"
            />
          </label>

          <div className="flex items-center gap-3">
            <input
              type="number"
              min={0}
              value={minQty || ''}
              onChange={(e) => setMinQty(Number(e.target.value) || 0)}
              placeholder="Min qty"
              className="w-24 px-3 py-2 text-xs font-mono border border-[#DCE5DC] rounded-lg"
            />
            <label className="inline-flex items-center gap-1.5 text-xs text-[#263238] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={urgentOnly}
                onChange={(e) => setUrgentOnly(e.target.checked)}
                className="rounded border-[#DCE5DC]"
              />
              <span>&lt; 6h Left</span>
            </label>
          </div>
        </div>

        {/* Interactive Category Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {['All', ...FOOD_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-[#1B5E20] text-white'
                  : 'bg-[#F5F8F5] text-[#546E7A] hover:text-[#263238]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'map' ? (
        <NearbyDonationsMap
          mapsApiKey={mapsApiKey}
          donations={filtered}
          userLocation={userLoc}
          radiusKm={maxDistanceKm}
          selectedDonation={selectedDonation}
          onSelectDonation={(d) => {
            if (d) openModalForDonation(d);
            else setSelectedDonation(null);
          }}
          showRouteToSelected={Boolean(selectedDonation)}
        />
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-[#DCE5DC] rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-[#263238]">
            No donations match your current filters.
          </p>
          <p className="text-xs text-[#546E7A] mt-1">
            Try widening your search radius or resetting category filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((d) => {
            const dist = calculateDistanceKm(userLoc.lat, userLoc.lng, d.latitude, d.longitude);
            const exp = getExpiryInfo(d.pickupDeadline);
            return (
              <div
                key={d.donationId}
                className="bg-white border border-[#DCE5DC] rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <img
                    src={d.images[0]}
                    alt={d.foodName}
                    referrerPolicy="no-referrer"
                    className="w-full h-44 object-cover border-b border-[#DCE5DC]"
                  />
                  <div className="p-5 space-y-2">
                    <h3 className="text-base font-semibold text-[#263238] leading-snug">
                      {d.foodName}
                    </h3>
                    <p className="text-xs text-[#546E7A]">
                      {d.category} · {d.foodType} · {d.foodCondition}
                    </p>
                    <p className="text-xs text-[#546E7A] line-clamp-2 leading-relaxed">
                      {d.description}
                    </p>
                    <div className="pt-2 border-t border-[#DCE5DC] flex items-center justify-between text-xs tabular-nums">
                      <span className="font-mono font-semibold text-[#263238]">
                        {d.availableQuantity} {d.unit}
                      </span>
                      <span className="text-[#546E7A]">{dist} km away</span>
                      <span
                        className={
                          exp.isUrgent2h
                            ? 'text-amber-700 font-semibold'
                            : 'text-[#1B5E20] font-medium'
                        }
                      >
                        {exp.label}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => openModalForDonation(d)}
                    className="w-full py-2 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27] transition-colors"
                  >
                    Inspect & Request Pickup
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail & Request Modal */}
      {selectedDonation && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#DCE5DC] rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#DCE5DC] pb-4">
              <div>
                <h2 className="text-xl font-bold text-[#263238]">
                  {selectedDonation.foodName}
                </h2>
                <p className="text-xs text-[#546E7A] mt-1">
                  Donor: {selectedDonation.donorName} · {selectedDonation.category} ·{' '}
                  {selectedDonation.foodType}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDonation(null)}
                className="p-1.5 rounded-lg border border-[#DCE5DC] text-[#546E7A] hover:text-[#263238]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-3">
                <img
                  src={selectedDonation.images[0]}
                  alt={selectedDonation.foodName}
                  referrerPolicy="no-referrer"
                  className="w-full h-44 object-cover rounded-xl border border-[#DCE5DC]"
                />
                <p className="text-sm text-[#546E7A] leading-relaxed">
                  {selectedDonation.description}
                </p>
                <div className="text-xs space-y-1.5 text-[#263238] bg-[#F5F8F5] p-3.5 rounded-xl border border-[#DCE5DC]">
                  <p>
                    <span className="text-[#546E7A]">Available:</span>{' '}
                    <span className="font-mono font-semibold">
                      {selectedDonation.availableQuantity} {selectedDonation.unit}
                    </span>{' '}
                    ({selectedDonation.allowPartial ? 'Partial allowed' : 'Full batch only'})
                  </p>
                  <p>
                    <span className="text-[#546E7A]">Storage:</span>{' '}
                    {selectedDonation.storageRequirements || 'Standard hygienic transport'}
                  </p>
                  <p>
                    <span className="text-[#546E7A]">Allergens:</span>{' '}
                    {selectedDonation.allergens || 'None specified'}
                  </p>
                  <p>
                    <span className="text-[#546E7A]">AI Photo Screening:</span>{' '}
                    {selectedDonation.aiAdvisoryLabel || 'Not run — inspect physically'}
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <NearbyDonationsMap
                  mapsApiKey={mapsApiKey}
                  donations={[selectedDonation]}
                  userLocation={userLoc}
                  radiusKm={maxDistanceKm}
                  selectedDonation={selectedDonation}
                  onSelectDonation={() => {}}
                  showRouteToSelected={true}
                />

                <a
                  href={`https://www.google.com/maps/dir/?api=1&origin=${userLoc.lat},${userLoc.lng}&destination=${selectedDonation.latitude},${selectedDonation.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#1B5E20] hover:underline"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Launch Google Maps Turn-by-Turn Navigation
                </a>
              </div>
            </div>

            {reqFeedback && (
              <div
                className={`p-4 rounded-xl border text-xs ${
                  reqFeedback.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                <p>{reqFeedback.text}</p>
                {reqFeedback.code && (
                  <p className="mt-2 font-mono text-sm font-bold">
                    Pickup Verification Code: {reqFeedback.code}
                  </p>
                )}
              </div>
            )}

            {currentUser.role === 'ngo' && (
              <form
                onSubmit={handleSubmitRequest}
                className="pt-4 border-t border-[#DCE5DC] space-y-4"
              >
                {!isVerifiedNgo ? (
                  <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      Your NGO account must be verified by an administrator before submitting collection requests.
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="block">
                        <span className="text-xs font-medium text-[#263238]">
                          Request Quantity ({selectedDonation.unit})
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={selectedDonation.availableQuantity}
                          disabled={!selectedDonation.allowPartial}
                          value={reqQty}
                          onChange={(e) => setReqQty(Number(e.target.value))}
                          className="mt-1 w-full px-3 py-2 text-sm font-mono border border-[#DCE5DC] rounded-lg"
                        />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="text-xs font-medium text-[#263238]">
                          Collection Vehicle / Arrival Notes
                        </span>
                        <input
                          type="text"
                          value={collectionNotes}
                          onChange={(e) => setCollectionNotes(e.target.value)}
                          placeholder="e.g., Volunteer van arriving in 35 mins with insulated crates"
                          className="mt-1 w-full px-3 py-2 text-sm border border-[#DCE5DC] rounded-lg"
                        />
                      </label>
                    </div>
                    <div className="flex justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedDonation(null)}
                        className="px-4 py-2 text-xs font-medium rounded-lg border border-[#DCE5DC]"
                      >
                        Close
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-5 py-2 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27] disabled:opacity-60"
                      >
                        {submitting ? 'Reserving Batch...' : 'Submit Collection Request'}
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface RequestTrackingViewProps {
  currentUser: UserPublicProfile;
  requests: DonationRequest[];
}

export function RequestTrackingView({
  currentUser,
  requests,
}: RequestTrackingViewProps) {
  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const [reviewTarget, setReviewTarget] = useState<DonationRequest | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const [reportTarget, setReportTarget] = useState<DonationRequest | null>(null);
  const [reportReason, setReportReason] = useState('');

  const myRequests = requests.filter((r) => r.receiverId === currentUser.uid);

  const handleConfirmPickup = async (req: DonationRequest, markCompleted: boolean) => {
    const code = codeInputs[req.requestId] || req.pickupCodeDisplay || '';
    if (!code.trim()) {
      setFeedback('Enter the 6-digit pickup verification code first.');
      return;
    }
    setBusyId(req.requestId);
    setFeedback('');
    try {
      await ngoConfirmCollectionTransaction({
        request: req,
        enteredCode: code,
        markCompleted,
      });
      setFeedback(
        markCompleted
          ? `Distribution completed for "${req.foodName}".`
          : `Collection verified for "${req.foodName}".`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    await submitDonorReview({
      donationId: reviewTarget.donationId,
      requestId: reviewTarget.requestId,
      donorId: reviewTarget.donorId,
      receiverId: currentUser.uid,
      ngoName: reviewTarget.ngoName,
      rating,
      comment,
    });
    setReviewTarget(null);
    setComment('');
    setFeedback(`Thank you! Review submitted for ${reviewTarget.donorName}.`);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || !reportReason.trim()) return;
    await submitUserReport({
      reportedBy: currentUser.uid,
      reportedUserId: reportTarget.donorId,
      donationId: reportTarget.donationId,
      reason: reportReason,
    });
    setReportTarget(null);
    setReportReason('');
    setFeedback('Safety/quality report logged for administrator review.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#263238]">
          Collection Requests & Handover
        </h1>
        <p className="text-xs text-[#546E7A] mt-0.5">
          Track approvals, confirm pickup with your 6-digit code, and rate donors after distribution.
        </p>
      </div>

      {feedback && (
        <div className="px-4 py-3 rounded-lg bg-white border border-[#DCE5DC] text-xs text-[#263238]">
          {feedback}
        </div>
      )}

      {myRequests.length === 0 ? (
        <div className="bg-white border border-[#DCE5DC] rounded-xl p-10 text-center">
          <p className="text-sm text-[#546E7A]">
            You have not submitted any collection requests yet.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {myRequests.map((req) => (
            <div
              key={req.requestId}
              className="bg-white border border-[#DCE5DC] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[#263238]">{req.foodName}</h2>
                <p className="text-xs text-[#546E7A] tabular-nums">
                  Donor: {req.donorName} · Requested: {req.requestedQuantity} {req.unit} · Status:{' '}
                  <span className="font-semibold text-[#1B5E20]">{req.requestStatus}</span>
                </p>
                {req.pickupCodeDisplay && (
                  <p className="text-xs font-mono text-[#263238]">
                    Your 6-Digit Pickup Code:{' '}
                    <span className="font-bold text-[#1B5E20]">{req.pickupCodeDisplay}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {['Accepted', 'Ready for Pickup'].includes(req.requestStatus) && (
                  <>
                    <input
                      type="text"
                      maxLength={6}
                      placeholder={req.pickupCodeDisplay || '6-digit code'}
                      value={codeInputs[req.requestId] ?? req.pickupCodeDisplay ?? ''}
                      onChange={(e) =>
                        setCodeInputs((prev) => ({
                          ...prev,
                          [req.requestId]: e.target.value,
                        }))
                      }
                      className="w-28 px-2.5 py-1.5 text-xs font-mono border border-[#DCE5DC] rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={busyId === req.requestId}
                      onClick={() => handleConfirmPickup(req, true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Confirm Pickup & Complete
                    </button>
                  </>
                )}

                {['Collected', 'Completed'].includes(req.requestStatus) && (
                  <button
                    type="button"
                    onClick={() => setReviewTarget(req)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DCE5DC] text-[#263238] hover:bg-[#F5F8F5]"
                  >
                    <Star className="w-3.5 h-3.5 text-amber-500" />
                    Rate Donor
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setReportTarget(req)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg border border-[#DCE5DC] text-[#546E7A] hover:text-red-700"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Report
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReview}
            className="bg-white border border-[#DCE5DC] rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-[#263238]">
              Rate Donor: {reviewTarget.donorName}
            </h3>
            <label className="block">
              <span className="text-xs font-medium text-[#263238]">Rating (1–5)</span>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="mt-1 w-full px-3 py-2 text-sm border border-[#DCE5DC] rounded-lg bg-white"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} Stars
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#263238]">Feedback</span>
              <textarea
                rows={3}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share packaging condition, handover speed, and food quality..."
                className="mt-1 w-full px-3 py-2 text-sm border border-[#DCE5DC] rounded-lg"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="px-3.5 py-1.5 text-xs rounded-lg border border-[#DCE5DC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white"
              >
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}

      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReport}
            className="bg-white border border-[#DCE5DC] rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-[#263238]">
              Report Listing or Safety Issue
            </h3>
            <textarea
              rows={3}
              required
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Describe the concern (e.g., spoiled batch, wrong quantity, unhygienic storage)..."
              className="w-full px-3 py-2 text-sm border border-[#DCE5DC] rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-3.5 py-1.5 text-xs rounded-lg border border-[#DCE5DC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-red-700 text-white"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
