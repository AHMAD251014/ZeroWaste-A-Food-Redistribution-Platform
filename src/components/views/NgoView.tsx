import { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react';
import type { Donation, FoodRequest, NgoProfile, UserProfile } from '../../types/zerowaste';
import { KARACHI_HUBS } from '../../data/karachiLocations';
import { KarachiMap } from '../KarachiMap';
import { buildGoogleMapsDirectionsUrl } from '../../utils/geo';
import {
  confirmPickupByNgo,
  markDistributionCompleted,
  submitDonorReview,
  upsertNgoApplication,
} from '../../services/firestoreService';

interface NgoViewProps {
  currentUser: UserProfile | null;
  myNgo: NgoProfile | null;
  myRequests: FoodRequest[];
  donations: Donation[];
  onRequireSignIn: () => void;
  onExploreListings: () => void;
}

export function NgoView({
  currentUser,
  myNgo,
  myRequests,
  donations,
  onRequireSignIn,
  onExploreListings,
}: NgoViewProps) {
  const [editing, setEditing] = useState(!myNgo);
  const [orgName, setOrgName] = useState(myNgo?.organizationName || '');
  const [regNo, setRegNo] = useState(myNgo?.registrationNumber || '');
  const [phone, setPhone] = useState(myNgo?.contactPhone || '');
  const [email, setEmail] = useState(myNgo?.contactEmail || currentUser?.email || '');
  const [docSummary, setDocSummary] = useState(
    myNgo?.documentSummary || 'Registered under Sindh Social Welfare Department / Trust Act'
  );
  const [docFileName, setDocFileName] = useState(myNgo?.documentFileName || 'ngo_registration.pdf');
  const [hubId, setHubId] = useState(KARACHI_HUBS[0].id);
  const [area, setArea] = useState(myNgo?.area || KARACHI_HUBS[0].area);
  const [address, setAddress] = useState(myNgo?.address || KARACHI_HUBS[0].address);
  const [latitude, setLatitude] = useState(myNgo?.latitude || KARACHI_HUBS[0].latitude);
  const [longitude, setLongitude] = useState(myNgo?.longitude || KARACHI_HUBS[0].longitude);
  const [radiusKm, setRadiusKm] = useState(myNgo?.serviceRadiusKm || 15);
  const [saving, setSaving] = useState(false);

  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});
  const [ratingTarget, setRatingTarget] = useState<FoodRequest | null>(null);
  const [ratingScore, setRatingScore] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!currentUser) {
    return (
      <div className="bg-white border border-[#E2E8E2] rounded-xl p-10 text-center space-y-4">
        <h2 className="text-xl font-semibold text-[#263238]">NGO & Food Receiver Hub</h2>
        <p className="text-sm text-[#546E7A] max-w-md mx-auto">
          Sign in with Google to register your welfare organization for verification, request surplus food donations in Karachi, and verify pickup codes.
        </p>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="px-5 py-2.5 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19]"
        >
          Sign in to NGO Hub
        </button>
      </div>
    );
  }

  const handleHubChange = (id: string) => {
    setHubId(id);
    const hub = KARACHI_HUBS.find((h) => h.id === id);
    if (hub) {
      setArea(hub.area);
      setAddress(hub.address);
      setLatitude(hub.latitude);
      setLongitude(hub.longitude);
    }
  };

  const handleSaveNgo = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      await upsertNgoApplication(currentUser.uid, {
        organizationName: orgName,
        registrationNumber: regNo,
        contactPhone: phone,
        contactEmail: email || currentUser.email,
        documentSummary: docSummary,
        documentFileName: docFileName,
        address,
        area,
        latitude,
        longitude,
        serviceRadiusKm: radiusKm,
      });
      setEditing(false);
      setFeedback({
        type: 'ok',
        text: 'NGO registration submitted for ZeroWaste Admin verification.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save NGO registration.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyPickup = async (req: FoodRequest) => {
    setFeedback(null);
    try {
      await confirmPickupByNgo(req, codeInputs[req.requestId] || '');
      setFeedback({
        type: 'ok',
        text: `Pickup verified for "${req.foodName}". Mark distribution completed once delivered.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Pickup verification failed.',
      });
    }
  };

  const handleComplete = async (req: FoodRequest) => {
    setFeedback(null);
    try {
      await markDistributionCompleted(req);
      setFeedback({ type: 'ok', text: `Distribution completed for "${req.foodName}".` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to mark distribution completed.',
      });
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingTarget || !myNgo) return;
    setFeedback(null);
    try {
      await submitDonorReview({
        donationId: ratingTarget.donationId,
        donorId: ratingTarget.donorId,
        receiverId: currentUser.uid,
        reviewerName: myNgo.organizationName,
        rating: ratingScore,
        comment: ratingComment,
      });
      setRatingTarget(null);
      setRatingComment('');
      setFeedback({ type: 'ok', text: 'Donor feedback recorded.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save rating.',
      });
    }
  };

  const showRegistrationForm = !myNgo || editing;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#263238]">NGO & Receiver Hub</h2>
          <p className="text-sm text-[#546E7A]">
            Manage NGO verification status, track collection requests, and verify 6-digit pickup codes.
          </p>
        </div>
        {myNgo?.verificationStatus === 'verified' && (
          <button
            type="button"
            onClick={onExploreListings}
            className="px-4 py-2 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19]"
          >
            Browse Available Food
          </button>
        )}
      </div>

      {/* Verification Status Banner */}
      {myNgo && (
        <div
          className={`p-5 rounded-xl border flex flex-wrap items-center justify-between gap-4 ${
            myNgo.verificationStatus === 'verified'
              ? 'bg-emerald-50/70 border-emerald-200'
              : myNgo.verificationStatus === 'rejected'
              ? 'bg-red-50 border-red-200'
              : 'bg-amber-50 border-amber-200'
          }`}
        >
          <div className="flex items-start gap-3">
            {myNgo.verificationStatus === 'verified' ? (
              <ShieldCheck className="w-5 h-5 text-[#1B5E20] mt-0.5 shrink-0" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-amber-700 mt-0.5 shrink-0" />
            )}
            <div className="space-y-0.5">
              <div className="text-sm font-semibold text-[#263238]">
                {myNgo.organizationName} · Status: {myNgo.verificationStatus.toUpperCase()}
              </div>
              <div className="text-xs text-[#546E7A]">
                Reg #: {myNgo.registrationNumber} · Coverage: {myNgo.area} ({myNgo.serviceRadiusKm} km radius)
              </div>
              {myNgo.adminNotes && (
                <div className="text-xs text-[#263238] pt-1">Admin Note: {myNgo.adminNotes}</div>
              )}
            </div>
          </div>

          {myNgo.verificationStatus !== 'verified' && (
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="px-3.5 py-1.5 rounded-lg bg-white border border-[#E2E8E2] text-xs font-medium text-[#263238]"
            >
              {editing ? 'Cancel Edit' : 'Update Application'}
            </button>
          )}
        </div>
      )}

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

      {/* NGO Registration / Verification Form */}
      {showRegistrationForm && (
        <form
          onSubmit={handleSaveNgo}
          className="bg-white border border-[#E2E8E2] rounded-xl p-6 space-y-5"
        >
          <div className="border-b border-[#E2E8E2] pb-3">
            <h3 className="text-lg font-semibold text-[#263238]">NGO Verification Registration</h3>
            <p className="text-xs text-[#546E7A]">
              Only admin-verified NGOs can request food donations. Submit official trust details below.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Organization Name</label>
              <input
                type="text"
                required
                minLength={2}
                placeholder="e.g., Edhi Food Relief Saddar"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">
                Registration / Trust Number
              </label>
              <input
                type="text"
                required
                minLength={2}
                placeholder="e.g., SWD-KHI-2025-104"
                value={regNo}
                onChange={(e) => setRegNo(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Contact Phone</label>
              <input
                type="text"
                required
                minLength={5}
                placeholder="+92 300 1234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Official Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">
                Registration Certificate File Reference
              </label>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => setDocFileName(e.target.files?.[0]?.name || 'ngo_certificate.pdf')}
                className="w-full text-xs text-[#546E7A] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#E2E8E2] file:bg-[#F5F8F5] file:text-[#263238]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">
                Service Radius (km)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm font-mono tabular-nums"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#546E7A] mb-1">
                Verification Document Summary
              </label>
              <textarea
                rows={2}
                value={docSummary}
                onChange={(e) => setDocSummary(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Karachi Hub</label>
              <select
                value={hubId}
                onChange={(e) => handleHubChange(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white"
              >
                {KARACHI_HUBS.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.area} — {h.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Office Address</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
              />
            </div>
          </div>

          <KarachiMap
            mode="picker"
            selectedPosition={{ latitude, longitude }}
            onSelectPosition={(lat, lng) => {
              setLatitude(lat);
              setLongitude(lng);
            }}
            heightClass="h-[240px]"
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19] disabled:opacity-60"
            >
              {saving ? 'Submitting...' : 'Submit for Admin Verification'}
            </button>
          </div>
        </form>
      )}

      {/* Request Tracking & Pickup Confirmation */}
      <section className="bg-white border border-[#E2E8E2] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8E2]">
          <h3 className="text-base font-semibold text-[#263238]">Your Collection Requests</h3>
        </div>
        {myRequests.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#546E7A]">
            No active or past food requests yet. Verified NGOs can claim surplus listings from Explore or the Karachi Map.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8E2]">
            {myRequests.map((req) => {
              const linkedDonation = donations.find((d) => d.donationId === req.donationId);
              return (
                <div key={req.requestId} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs text-[#546E7A]">
                        Status: <span className="font-semibold text-[#263238]">{req.requestStatus}</span> ·{' '}
                        {req.requestedQuantity} {req.unit}
                      </div>
                      <div className="text-base font-semibold text-[#263238]">{req.foodName}</div>
                      <div className="text-xs text-[#546E7A]">
                        Donor: {req.donorName}
                        {linkedDonation ? ` · ${linkedDonation.address}, ${linkedDonation.area}` : ''}
                      </div>
                    </div>

                    {linkedDonation && (
                      <a
                        href={buildGoogleMapsDirectionsUrl(
                          linkedDonation.latitude,
                          linkedDonation.longitude,
                          myNgo?.latitude,
                          myNgo?.longitude
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8E2] text-xs font-medium text-[#263238] hover:bg-[#F5F8F5]"
                      >
                        Navigate
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  {(req.requestStatus === 'Accepted' || req.requestStatus === 'Ready for Pickup') && (
                    <div className="p-3.5 rounded-lg bg-[#F5F8F5] border border-[#E2E8E2] flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-[#263238]">
                        Issued Pickup Code:{' '}
                        <span className="font-mono font-bold text-[#1B5E20]">{req.pickupCode}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Enter 6-digit code"
                          value={codeInputs[req.requestId] || ''}
                          onChange={(e) =>
                            setCodeInputs((prev) => ({ ...prev, [req.requestId]: e.target.value }))
                          }
                          maxLength={6}
                          className="w-36 px-3 py-1.5 border border-[#E2E8E2] rounded-lg text-xs font-mono bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleVerifyPickup(req)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold hover:bg-[#154A19]"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Confirm Pickup
                        </button>
                      </div>
                    </div>
                  )}

                  {req.requestStatus === 'Collected' && (
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleComplete(req)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#43A047] text-white text-xs font-semibold hover:bg-[#388E3C]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark Distribution Completed
                      </button>
                    </div>
                  )}

                  {req.requestStatus === 'Completed' && (
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => setRatingTarget(req)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8E2] text-xs font-medium text-[#263238] hover:bg-[#F5F8F5]"
                      >
                        <Star className="w-3.5 h-3.5 text-amber-500" />
                        Rate Donor
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {ratingTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReview}
            className="bg-white border border-[#E2E8E2] rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-[#263238]">Rate Donor: {ratingTarget.donorName}</h3>
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Rating (1-5)</label>
              <select
                value={ratingScore}
                onChange={(e) => setRatingScore(Number(e.target.value))}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white"
              >
                <option value={5}>5 — Excellent food quality & coordination</option>
                <option value={4}>4 — Good and timely pickup</option>
                <option value={3}>3 — Average</option>
                <option value={2}>2 — Packaging or delay issues</option>
                <option value={1}>1 — Unsatisfactory</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Review Comment</label>
              <textarea
                required
                minLength={3}
                rows={3}
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
                placeholder="Share pickup punctuality, hygiene, and packaging notes..."
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRatingTarget(null)}
                className="px-4 py-2 rounded-lg border border-[#E2E8E2] text-xs font-medium text-[#546E7A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold"
              >
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
