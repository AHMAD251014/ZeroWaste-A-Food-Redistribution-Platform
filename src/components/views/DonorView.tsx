import { useMemo, useState } from 'react';
import { Check, Clock, Plus, Sparkles, Trash2, Upload, XCircle } from 'lucide-react';
import type {
  Donation,
  FoodCategory,
  FoodRequest,
  FoodType,
  QuantityUnit,
  UserProfile,
} from '../../types/zerowaste';
import { KARACHI_HUBS } from '../../data/karachiLocations';
import { KarachiMap } from '../KarachiMap';
import {
  compressImageToDataUrl,
  estimateKgEquivalent,
  getEffectiveDonationStatus,
  getExpiryCountdown,
} from '../../utils/formatters';
import {
  createDonation,
  deleteDonation,
  updateDonation,
  updateRequestStatusByDonor,
} from '../../services/firestoreService';

interface DonorViewProps {
  currentUser: UserProfile | null;
  donations: Donation[];
  incomingRequests: FoodRequest[];
  onRequireSignIn: () => void;
}

export function DonorView({
  currentUser,
  donations,
  incomingRequests,
  onRequireSignIn,
}: DonorViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [aiChecking, setAiChecking] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form fields
  const [foodName, setFoodName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<FoodCategory>('Cooked Meals');
  const [foodType, setFoodType] = useState<FoodType>('Mixed');
  const [totalQuantity, setTotalQuantity] = useState<number>(20);
  const [unit, setUnit] = useState<QuantityUnit>('portions');
  const [allowPartial, setAllowPartial] = useState(true);
  const [hoursUntilPickup, setHoursUntilPickup] = useState(4);
  const [hoursUntilExpiry, setHoursUntilExpiry] = useState(6);
  const [storageRequirements, setStorageRequirements] = useState('Sealed food-grade containers');
  const [allergens, setAllergens] = useState('None');
  const [selectedHubId, setSelectedHubId] = useState(KARACHI_HUBS[0].id);
  const [address, setAddress] = useState(KARACHI_HUBS[0].address);
  const [area, setArea] = useState(KARACHI_HUBS[0].area);
  const [latitude, setLatitude] = useState(KARACHI_HUBS[0].latitude);
  const [longitude, setLongitude] = useState(KARACHI_HUBS[0].longitude);
  const [imageUrl, setImageUrl] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [imageMime, setImageMime] = useState('');
  const [aiAdvisory, setAiAdvisory] = useState('');

  const myDonations = useMemo(
    () => (currentUser ? donations.filter((d) => d.donorId === currentUser.uid) : []),
    [donations, currentUser]
  );

  const stats = useMemo(() => {
    const completed = myDonations.filter((d) => d.status === 'Completed' || d.status === 'Collected');
    const pendingReqs = incomingRequests.filter((r) => r.requestStatus === 'Requested');
    const acceptedReqs = incomingRequests.filter(
      (r) => r.requestStatus === 'Accepted' || r.requestStatus === 'Ready for Pickup'
    );
    const kgSaved = completed.reduce(
      (sum, d) => sum + estimateKgEquivalent(d.totalQuantity, d.unit),
      0
    );
    return {
      totalDonations: myDonations.length,
      pendingRequests: pendingReqs.length,
      acceptedDonations: acceptedReqs.length,
      completedDonations: completed.length,
      estimatedKgSaved: Math.round(kgSaved * 10) / 10,
    };
  }, [myDonations, incomingRequests]);

  if (!currentUser) {
    return (
      <div className="bg-white border border-[#E2E8E2] rounded-xl p-10 text-center space-y-4">
        <h2 className="text-xl font-semibold text-[#263238]">Donor Workspace</h2>
        <p className="text-sm text-[#546E7A] max-w-md mx-auto">
          Sign in with Google to publish surplus food donations across Karachi, manage NGO pickup requests, and track your food rescue history.
        </p>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="px-5 py-2.5 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19] transition-colors"
        >
          Sign in to Donate Food
        </button>
      </div>
    );
  }

  const handleHubChange = (hubId: string) => {
    setSelectedHubId(hubId);
    const hub = KARACHI_HUBS.find((h) => h.id === hubId);
    if (hub) {
      setAddress(hub.address);
      setArea(hub.area);
      setLatitude(hub.latitude);
      setLongitude(hub.longitude);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageUrl(compressed.dataUrl);
      setImageBase64(compressed.base64);
      setImageMime(compressed.mimeType);
      setAiAdvisory('');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to process uploaded image.',
      });
    }
  };

  const handleRunAiPrecheck = async () => {
    if (!imageBase64 || !imageMime) return;
    setAiChecking(true);
    setFeedback(null);
    try {
      const resp = await fetch('/api/ai/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, mimeType: imageMime, foodTitle: foodName }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'AI advisory check failed.');
      }
      setAiAdvisory(`${data.advisoryStatus} (${data.confidence}% confidence): ${data.spoilageIndicators}`);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'AI inspection request failed.',
      });
    } finally {
      setAiChecking(false);
    }
  };

  const handleCreateDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const now = Date.now();
      await createDonation(currentUser.uid, {
        donorName: currentUser.fullName,
        donorOrgType: currentUser.organizationType || 'Restaurant',
        foodName,
        description,
        category,
        foodType,
        imageUrl,
        totalQuantity,
        unit,
        allowPartial,
        preparationTime: new Date(now).toISOString(),
        pickupDeadline: new Date(now + hoursUntilPickup * 3600 * 1000).toISOString(),
        expiryTime: new Date(now + hoursUntilExpiry * 3600 * 1000).toISOString(),
        storageRequirements,
        allergens,
        address,
        area,
        city: 'Karachi, Sindh, Pakistan',
        latitude,
        longitude,
        aiVerificationSummary: aiAdvisory,
      });
      setFoodName('');
      setDescription('');
      setImageUrl('');
      setImageBase64('');
      setAiAdvisory('');
      setShowForm(false);
      setFeedback({ type: 'ok', text: 'Food donation published live to Karachi NGOs.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to publish food donation.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestAction = async (
    reqItem: FoodRequest,
    action: 'Accepted' | 'Ready for Pickup' | 'Rejected'
  ) => {
    setFeedback(null);
    try {
      await updateRequestStatusByDonor(reqItem, action);
      setFeedback({ type: 'ok', text: `Request marked as ${action}.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not update request status.',
      });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#263238]">Donor Hub</h2>
          <p className="text-sm text-[#546E7A]">
            Publish surplus food in Karachi, issue 6-digit pickup codes, and track completed rescues.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19] transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'Close Form' : 'Post Food Donation'}
        </button>
      </div>

      {/* Donor KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-4">
          <div className="text-xs text-[#546E7A]">Total Donations</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#263238] mt-1">
            {stats.totalDonations}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-4">
          <div className="text-xs text-[#546E7A]">Pending Requests</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
            {stats.pendingRequests}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-4">
          <div className="text-xs text-[#546E7A]">Accepted / Ready</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#1B5E20] mt-1">
            {stats.acceptedDonations}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-4">
          <div className="text-xs text-[#546E7A]">Completed</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#263238] mt-1">
            {stats.completedDonations}
          </div>
        </div>
        <div className="bg-white border border-[#E2E8E2] rounded-xl p-4 col-span-2 lg:col-span-1">
          <div className="text-xs text-[#546E7A]">Est. Food Saved</div>
          <div className="text-xl font-bold font-mono tabular-nums text-[#1B5E20] mt-1">
            {stats.estimatedKgSaved} kg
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

      {/* Add Donation Form */}
      {showForm && (
        <form
          onSubmit={handleCreateDonation}
          className="bg-white border border-[#E2E8E2] rounded-xl p-6 space-y-6"
        >
          <div className="border-b border-[#E2E8E2] pb-3">
            <h3 className="text-lg font-semibold text-[#263238]">New Surplus Food Listing</h3>
            <p className="text-xs text-[#546E7A]">
              Provide accurate preparation, expiry, and Karachi pickup pin details.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Food Title</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={140}
                placeholder="e.g., Chicken Biryani Trays or Fresh Bakery Buns"
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm focus:outline-none focus:border-[#1B5E20]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#546E7A] mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FoodCategory)}
                  className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white focus:outline-none focus:border-[#1B5E20]"
                >
                  <option value="Cooked Meals">Cooked Meals</option>
                  <option value="Bakery & Breads">Bakery & Breads</option>
                  <option value="Fresh Produce">Fresh Produce</option>
                  <option value="Dairy & Chilled">Dairy & Chilled</option>
                  <option value="Dry Rations">Dry Rations</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#546E7A] mb-1">Food Type</label>
                <select
                  value={foodType}
                  onChange={(e) => setFoodType(e.target.value as FoodType)}
                  className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white focus:outline-none focus:border-[#1B5E20]"
                >
                  <option value="Mixed">Mixed</option>
                  <option value="Vegetarian">Vegetarian</option>
                  <option value="Non-Vegetarian">Non-Vegetarian</option>
                  <option value="Bakery">Bakery</option>
                  <option value="Dairy">Dairy</option>
                </select>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Description</label>
              <textarea
                required
                minLength={5}
                maxLength={1000}
                rows={2}
                placeholder="Describe packaging, freshness, and preparation time..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm focus:outline-none focus:border-[#1B5E20]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#546E7A] mb-1">Quantity</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={50000}
                  value={totalQuantity}
                  onChange={(e) => setTotalQuantity(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm font-mono tabular-nums focus:outline-none focus:border-[#1B5E20]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#546E7A] mb-1">Unit</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as QuantityUnit)}
                  className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white focus:outline-none focus:border-[#1B5E20]"
                >
                  <option value="portions">portions</option>
                  <option value="kg">kg</option>
                  <option value="boxes">boxes</option>
                  <option value="packets">packets</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#546E7A] mb-1">
                  Pickup Window (hours)
                </label>
                <input
                  type="number"
                  min={1}
                  max={72}
                  value={hoursUntilPickup}
                  onChange={(e) => setHoursUntilPickup(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#546E7A] mb-1">
                  Safe Expiry (hours)
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={hoursUntilExpiry}
                  onChange={(e) => setHoursUntilExpiry(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Storage Requirements</label>
              <input
                type="text"
                maxLength={200}
                value={storageRequirements}
                onChange={(e) => setStorageRequirements(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#546E7A] mb-1">Allergens</label>
              <input
                type="text"
                maxLength={200}
                value={allergens}
                onChange={(e) => setAllergens(e.target.value)}
                className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
              />
            </div>
          </div>

          {/* Photo upload & optional AI check */}
          <div className="space-y-3 pt-2 border-t border-[#E2E8E2]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#263238]">Food Photograph (Optional)</div>
                <div className="text-xs text-[#546E7A]">
                  Compressed automatically and eligible for Gemini AI visual inspection advisory.
                </div>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8E2] text-xs font-medium text-[#263238] hover:bg-[#F5F8F5] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Photo
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
                {imageBase64 && (
                  <button
                    type="button"
                    disabled={aiChecking}
                    onClick={handleRunAiPrecheck}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#263238] text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-60"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {aiChecking ? 'Inspecting...' : 'Run AI Advisory Check'}
                  </button>
                )}
              </div>
            </div>
            {imageUrl && (
              <div className="flex flex-col sm:flex-row items-start gap-4">
                <img
                  src={imageUrl}
                  alt="Uploaded surplus preview"
                  className="w-36 h-24 object-cover rounded-lg border border-[#E2E8E2]"
                />
                {aiAdvisory && (
                  <div className="text-xs text-[#263238] bg-[#F5F8F5] border border-[#E2E8E2] rounded-lg p-3">
                    <span className="font-semibold">AI Advisory:</span> {aiAdvisory}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Karachi Pickup Location Picker */}
          <div className="space-y-3 pt-2 border-t border-[#E2E8E2]">
            <div className="grid md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#546E7A] mb-1">
                  Karachi Neighborhood Preset
                </label>
                <select
                  value={selectedHubId}
                  onChange={(e) => handleHubChange(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm bg-white"
                >
                  {KARACHI_HUBS.map((hub) => (
                    <option key={hub.id} value={hub.id}>
                      {hub.area} — {hub.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#546E7A] mb-1">Area</label>
                <input
                  type="text"
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E2E8E2] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#546E7A] mb-1">Pickup Address</label>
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
              heightClass="h-[260px]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E2E8E2]">
            <label className="inline-flex items-center gap-2 text-xs text-[#263238] cursor-pointer">
              <input
                type="checkbox"
                checked={allowPartial}
                onChange={(e) => setAllowPartial(e.target.checked)}
                className="rounded border-[#E2E8E2] text-[#1B5E20]"
              />
              Allow partial quantity claims by multiple verified NGOs
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[#1B5E20] text-white text-sm font-semibold hover:bg-[#154A19] disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Publishing...' : 'Publish Donation'}
            </button>
          </div>
        </form>
      )}

      {/* Incoming NGO Requests */}
      <section className="bg-white border border-[#E2E8E2] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8E2]">
          <h3 className="text-base font-semibold text-[#263238]">Incoming NGO Collection Requests</h3>
        </div>
        {incomingRequests.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#546E7A]">
            No NGO requests yet. Verified Karachi NGOs will appear here once they request your active listings.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8E2]">
            {incomingRequests.map((req) => (
              <div
                key={req.requestId}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="text-xs text-[#546E7A]">
                    {req.requestStatus} · Requested {req.requestedQuantity} {req.unit}
                    {req.pickupCode ? ` · Pickup Code: ${req.pickupCode}` : ''}
                  </div>
                  <div className="text-sm font-semibold text-[#263238]">
                    {req.receiverOrgName} — {req.foodName}
                  </div>
                  {req.collectionNotes && (
                    <div className="text-xs text-[#546E7A]">Note: {req.collectionNotes}</div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {req.requestStatus === 'Requested' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRequestAction(req, 'Accepted')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1B5E20] text-white text-xs font-semibold hover:bg-[#154A19]"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Accept & Issue Code
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRequestAction(req, 'Rejected')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8E2] text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </>
                  )}
                  {req.requestStatus === 'Accepted' && (
                    <button
                      type="button"
                      onClick={() => handleRequestAction(req, 'Ready for Pickup')}
                      className="px-3.5 py-1.5 rounded-lg bg-[#43A047] text-white text-xs font-semibold hover:bg-[#388E3C]"
                    >
                      Mark Ready for Pickup
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* My Donations Table */}
      <section className="bg-white border border-[#E2E8E2] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8E2]">
          <h3 className="text-base font-semibold text-[#263238]">Your Posted Donations</h3>
        </div>
        {myDonations.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#546E7A]">
            You haven&apos;t posted any food donations yet. Click &ldquo;Post Food Donation&rdquo; above to share surplus food.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5F8F5] text-xs text-[#546E7A] border-b border-[#E2E8E2]">
                <tr>
                  <th className="py-3 px-4 font-medium">Food Listing</th>
                  <th className="py-3 px-4 font-medium">Area</th>
                  <th className="py-3 px-4 font-medium text-right">Remaining</th>
                  <th className="py-3 px-4 font-medium">Deadline</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E2]">
                {myDonations.map((d) => {
                  const st = getEffectiveDonationStatus(d);
                  const cd = getExpiryCountdown(d.pickupDeadline);
                  return (
                    <tr key={d.donationId} className="hover:bg-[#F5F8F5]/60">
                      <td className="py-3 px-4 font-medium text-[#263238]">{d.foodName}</td>
                      <td className="py-3 px-4 text-[#546E7A]">{d.area}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {d.availableQuantity}/{d.totalQuantity} {d.unit}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#546E7A]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {cd.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-[#263238]">{st}</td>
                      <td className="py-3 px-4 text-right space-x-2">
                        {st === 'Available' && (
                          <button
                            type="button"
                            onClick={() => updateDonation(d.donationId, { status: 'Cancelled' })}
                            className="text-xs text-[#546E7A] hover:text-[#263238]"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteDonation(d.donationId)}
                          aria-label={`Delete ${d.foodName}`}
                          className="inline-flex items-center text-xs text-red-700 hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
