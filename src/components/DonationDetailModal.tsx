import { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  ExternalLink,
  Flag,
  MapPin,
  ShieldCheck,
  Star,
  Utensils,
  X,
} from 'lucide-react';
import type { Donation, DonorReview, NgoProfile, UserProfile } from '../types/zerowaste';
import { buildGoogleMapsDirectionsUrl, calculateDistanceKm } from '../utils/geo';
import { getEffectiveDonationStatus, getExpiryCountdown } from '../utils/formatters';

interface DonationDetailModalProps {
  donation: Donation | null;
  onClose: () => void;
  currentUser: UserProfile | null;
  myNgo: NgoProfile | null;
  userLocation: { latitude: number; longitude: number };
  reviews: DonorReview[];
  onSubmitRequest: (donation: Donation, qty: number, notes: string) => Promise<void>;
  onOpenReport: (donation: Donation) => void;
  onRequireSignIn: () => void;
  onGoToNgoSetup: () => void;
}

export function DonationDetailModal({
  donation,
  onClose,
  currentUser,
  myNgo,
  userLocation,
  reviews,
  onSubmitRequest,
  onOpenReport,
  onRequireSignIn,
  onGoToNgoSetup,
}: DonationDetailModalProps) {
  const [requestedQty, setRequestedQty] = useState<number>(donation?.availableQuantity || 1);
  const [collectionNotes, setCollectionNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!donation) return null;

  const effectiveStatus = getEffectiveDonationStatus(donation);
  const countdown = getExpiryCountdown(donation.pickupDeadline || donation.expiryTime);
  const distanceKm = calculateDistanceKm(
    userLocation.latitude,
    userLocation.longitude,
    donation.latitude,
    donation.longitude
  );
  const donorReviews = reviews.filter((r) => r.donorId === donation.donorId);
  const avgRating =
    donorReviews.length > 0
      ? (donorReviews.reduce((acc, r) => acc + r.rating, 0) / donorReviews.length).toFixed(1)
      : null;

  const isOwnDonation = currentUser?.uid === donation.donorId;
  const isVerifiedNgo = myNgo?.verificationStatus === 'verified';
  const canRequest =
    !donation.isSample &&
    effectiveStatus !== 'Expired' &&
    donation.availableQuantity > 0 &&
    !isOwnDonation &&
    isVerifiedNgo;

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const qty = donation.allowPartial ? requestedQty : donation.availableQuantity;
      await onSubmitRequest(donation, qty, collectionNotes);
      setFeedback({ type: 'ok', text: 'Request sent to donor. Track approval and pickup code in NGO Hub.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not submit request.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-[#E2E8E2] rounded-xl max-w-2xl w-full overflow-hidden shadow-xl my-8">
        <div className="relative h-56 bg-[#EEF3EE]">
          {donation.imageUrl ? (
            <img
              src={donation.imageUrl}
              alt={donation.foodName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-[#546E7A] gap-2">
              <Utensils className="w-8 h-8" />
              <span className="text-xs font-medium">{donation.category}</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="absolute top-3 right-3 p-2 rounded-lg bg-white/95 text-[#263238] hover:bg-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-4 left-5 right-5 text-white">
            <div className="text-xs text-white/85">
              {donation.category} · {donation.foodType} · {effectiveStatus}
            </div>
            <h2 className="text-xl font-bold mt-0.5">{donation.foodName}</h2>
            <p className="text-xs text-white/90 mt-0.5">
              {donation.donorName} ({donation.donorOrgType})
              {avgRating ? ` · ${avgRating} / 5.0 (${donorReviews.length} reviews)` : ''}
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5 max-h-[68vh] overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-[#E2E8E2] text-sm">
            <div>
              <div className="text-xs text-[#546E7A]">Remaining</div>
              <div className="font-semibold text-[#263238] font-mono tabular-nums mt-0.5">
                {donation.availableQuantity} / {donation.totalQuantity} {donation.unit}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#546E7A]">Pickup Window</div>
              <div
                className={`font-semibold font-mono tabular-nums mt-0.5 flex items-center gap-1 ${
                  countdown.urgency === 'expired'
                    ? 'text-red-700'
                    : countdown.urgency === 'urgent'
                    ? 'text-amber-700'
                    : 'text-[#1B5E20]'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                {countdown.label}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#546E7A]">Distance</div>
              <div className="font-semibold text-[#263238] font-mono tabular-nums mt-0.5">
                {distanceKm} km
              </div>
            </div>
            <div>
              <div className="text-xs text-[#546E7A]">Allocation</div>
              <div className="font-semibold text-[#263238] mt-0.5">
                {donation.allowPartial ? 'Partial allowed' : 'Full batch only'}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#263238]">Description & Handling</h3>
            <p className="text-sm text-[#546E7A] leading-relaxed">{donation.description}</p>
            <div className="grid sm:grid-cols-2 gap-3 pt-2 text-xs text-[#546E7A]">
              <div>
                <span className="font-semibold text-[#263238]">Storage:</span>{' '}
                {donation.storageRequirements || 'Standard hygienic container'}
              </div>
              <div>
                <span className="font-semibold text-[#263238]">Allergens:</span>{' '}
                {donation.allergens || 'None specified'}
              </div>
            </div>
          </div>

          {donation.aiVerificationSummary && (
            <div className="p-3.5 rounded-lg bg-[#F5F8F5] border border-[#E2E8E2] text-xs space-y-1">
              <div className="font-semibold text-[#263238] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#1B5E20]" />
                AI Image Advisory Note
              </div>
              <p className="text-[#546E7A]">{donation.aiVerificationSummary}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-[#F5F8F5] border border-[#E2E8E2]">
            <div className="text-xs space-y-0.5">
              <div className="font-semibold text-[#263238] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#1B5E20]" />
                {donation.area}, {donation.city}
              </div>
              <div className="text-[#546E7A]">{donation.address}</div>
            </div>
            <a
              href={buildGoogleMapsDirectionsUrl(
                donation.latitude,
                donation.longitude,
                userLocation.latitude,
                userLocation.longitude
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8E2] bg-white text-xs font-medium text-[#263238] hover:bg-[#EEF3EE] transition-colors whitespace-nowrap"
            >
              Directions
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Request workflow section */}
          {donation.isSample ? (
            <div className="p-4 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900 space-y-1">
              <div className="font-semibold">Karachi Showcase Sample Listing</div>
              <p>
                This is a preloaded Karachi demonstration listing. Sign in as an Admin to publish sample listings to Firestore or post your own live surplus donation.
              </p>
            </div>
          ) : !currentUser ? (
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg border border-[#E2E8E2] bg-[#F5F8F5]">
              <span className="text-xs text-[#546E7A]">
                Sign in with a Verified NGO account to request collection of this surplus food.
              </span>
              <button
                type="button"
                onClick={onRequireSignIn}
                className="px-4 py-2 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold hover:bg-[#154A19] transition-colors whitespace-nowrap"
              >
                Sign in to Request
              </button>
            </div>
          ) : isOwnDonation ? (
            <div className="p-3.5 rounded-lg border border-[#E2E8E2] bg-[#F5F8F5] text-xs text-[#546E7A]">
              You created this listing. Manage incoming NGO requests from your Donor Hub.
            </div>
          ) : !isVerifiedNgo ? (
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900">
              <span>
                Only verified NGOs can claim food donations. Current NGO status:{' '}
                <strong>{myNgo ? myNgo.verificationStatus : 'Not Registered'}</strong>.
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToNgoSetup();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-amber-800 text-white font-medium hover:bg-amber-900 transition-colors whitespace-nowrap"
              >
                {myNgo ? 'View NGO Status' : 'Register NGO'}
              </button>
            </div>
          ) : effectiveStatus === 'Expired' || donation.availableQuantity <= 0 ? (
            <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>This donation is no longer available for collection requests.</span>
            </div>
          ) : (
            <form onSubmit={handleRequestSubmit} className="space-y-3 pt-2 border-t border-[#E2E8E2]">
              <h4 className="text-sm font-semibold text-[#263238]">Request Food Collection</h4>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#546E7A] mb-1">
                    Requested Quantity ({donation.unit})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={donation.availableQuantity}
                    disabled={!donation.allowPartial}
                    value={donation.allowPartial ? requestedQty : donation.availableQuantity}
                    onChange={(e) => setRequestedQty(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8E2] text-sm font-mono tabular-nums focus:outline-none focus:border-[#1B5E20]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#546E7A] mb-1">
                    Pickup ETA & Vehicle Info
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Van arriving in 35 mins with thermal boxes"
                    value={collectionNotes}
                    onChange={(e) => setCollectionNotes(e.target.value)}
                    maxLength={350}
                    className="w-full px-3 py-2 rounded-lg border border-[#E2E8E2] text-sm focus:outline-none focus:border-[#1B5E20]"
                  />
                </div>
              </div>

              {feedback && (
                <div
                  className={`p-3 rounded-lg text-xs ${
                    feedback.type === 'ok'
                      ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                      : 'bg-red-50 text-red-800 border border-red-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenReport(donation);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#546E7A] hover:text-red-700 transition-colors"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Report safety or listing issue
                </button>
                <button
                  type="submit"
                  disabled={submitting || !canRequest}
                  className="px-4 py-2 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19] disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Submitting...' : 'Submit Food Request'}
                </button>
              </div>
            </form>
          )}

          {(!currentUser || donation.isSample || !canRequest) && (
            <div className="flex items-center justify-between pt-2 border-t border-[#E2E8E2]">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReport(donation);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#546E7A] hover:text-red-700 transition-colors"
              >
                <Flag className="w-3.5 h-3.5" />
                Report issue with this listing
              </button>
              {donorReviews.length > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-[#546E7A]">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  {avgRating} donor rating
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
