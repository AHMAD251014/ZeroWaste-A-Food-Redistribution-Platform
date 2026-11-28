import React, { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Clock,
  Edit3,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_CENTER,
  DonationRequest,
  DonorReview,
  FOOD_CATEGORIES,
  FOOD_CONDITIONS,
  FOOD_TYPES,
  FoodCategory,
  FoodCondition,
  FoodDonation,
  FoodType,
  GENERATED_FOOD_IMAGES,
  QUANTITY_UNITS,
  QuantityUnit,
  UserPublicProfile,
} from '../types/zerowaste';
import {
  cancelFoodDonation,
  createFoodDonation,
  donorHandleRequestTransaction,
  saveAiVerificationLog,
  seedKarachiPilotData,
  updateFoodDonation,
} from '../services/firestoreService';
import {
  compressImageToDataUrl,
  estimateKg,
  getExpiryInfo,
} from '../utils/helpers';
import { LocationPickerMap } from './MapsView';

interface DonorDashboardProps {
  currentUser: UserPublicProfile;
  donations: FoodDonation[];
  requests: DonationRequest[];
  reviews: DonorReview[];
  onOpenNewDonation: () => void;
  onEditDonation: (donation: FoodDonation) => void;
}

export function DonorDashboardView({
  currentUser,
  donations,
  requests,
  reviews,
  onOpenNewDonation,
  onEditDonation,
}: DonorDashboardProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const myDonations = donations.filter((d) => d.donorId === currentUser.uid);
  const myRequests = requests.filter((r) => r.donorId === currentUser.uid);
  const myReviews = reviews.filter((r) => r.donorId === currentUser.uid);

  const pendingReqs = myRequests.filter((r) => r.requestStatus === 'Pending');
  const acceptedCount = myRequests.filter((r) =>
    ['Accepted', 'Ready for Pickup', 'Collected'].includes(r.requestStatus)
  ).length;
  const completedCount = myDonations.filter((d) =>
    ['Completed', 'Collected'].includes(d.status)
  ).length;
  const estimatedSavedKg = myDonations
    .filter((d) => ['Completed', 'Collected', 'Accepted', 'Ready for Pickup'].includes(d.status))
    .reduce((acc, d) => acc + (d.estimatedKg ?? estimateKg(d.totalQuantity, d.unit)), 0);

  const avgRating =
    myReviews.length > 0
      ? (myReviews.reduce((s, r) => s + r.rating, 0) / myReviews.length).toFixed(1)
      : '—';

  const handleRequestAction = async (
    req: DonationRequest,
    action: 'accept' | 'reject' | 'ready' | 'complete'
  ) => {
    setBusyId(req.requestId);
    setFeedback(null);
    try {
      await donorHandleRequestTransaction({ request: req, action });
      setFeedback({
        type: 'ok',
        text: `Request for "${req.foodName}" updated.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update request.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSeedPilot = async () => {
    setSeeding(true);
    setFeedback(null);
    try {
      await seedKarachiPilotData(currentUser);
      setFeedback({
        type: 'ok',
        text: '4 Karachi pilot surplus donations added to your active listings.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load sample data.',
      });
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#263238]">Donor Workspace</h1>
          <p className="text-sm text-[#546E7A] mt-0.5">
            {currentUser.fullName} · {currentUser.organizationType || 'Food Donor'} ·{' '}
            {currentUser.city || 'Karachi'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {myDonations.length === 0 && (
            <button
              type="button"
              onClick={handleSeedPilot}
              disabled={seeding}
              className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#DCE5DC] bg-white text-[#263238] hover:bg-[#F5F8F5] transition-colors whitespace-nowrap"
            >
              {seeding ? 'Loading Pilot Data...' : 'Load Karachi Pilot Donations'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNewDonation}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Post Surplus Food
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Donations', value: myDonations.length },
          { label: 'Pending Requests', value: pendingReqs.length },
          { label: 'Accepted / Ready', value: acceptedCount },
          { label: 'Completed', value: completedCount },
          { label: 'Est. Food Saved', value: `${estimatedSavedKg.toFixed(1)} kg` },
          { label: 'Donor Rating', value: avgRating },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white border border-[#DCE5DC] rounded-xl p-4"
          >
            <p className="text-xs text-[#546E7A]">{kpi.label}</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#263238] mt-1">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Incoming NGO Requests */}
      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-base font-semibold text-[#263238]">
            NGO Collection Requests ({myRequests.length})
          </h2>
        </div>

        {myRequests.length === 0 ? (
          <p className="text-sm text-[#546E7A]">
            No NGO requests received yet. Active listings appear immediately to verified NGOs nearby.
          </p>
        ) : (
          <div className="divide-y divide-[#DCE5DC]">
            {myRequests.map((req) => (
              <div
                key={req.requestId}
                className="py-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-[240px]">
                  <p className="text-sm font-semibold text-[#263238]">
                    {req.foodName}
                  </p>
                  <p className="text-xs text-[#546E7A] tabular-nums">
                    {req.ngoName} · Requested {req.requestedQuantity} {req.unit} · Status:{' '}
                    <span className="font-semibold text-[#263238]">
                      {req.requestStatus}
                    </span>
                  </p>
                  {req.collectionNotes && (
                    <p className="text-xs text-[#546E7A]">Note: {req.collectionNotes}</p>
                  )}
                  {['Accepted', 'Ready for Pickup'].includes(req.requestStatus) &&
                    req.pickupCodeDisplay && (
                      <p className="text-xs font-mono text-[#1B5E20]">
                        Handover Code: <span className="font-bold">{req.pickupCodeDisplay}</span>
                      </p>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {req.requestStatus === 'Pending' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === req.requestId}
                        onClick={() => handleRequestAction(req, 'accept')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27]"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Accept
                      </button>
                      <button
                        type="button"
                        disabled={busyId === req.requestId}
                        onClick={() => handleRequestAction(req, 'reject')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DCE5DC] text-[#263238] hover:bg-red-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    </>
                  )}
                  {req.requestStatus === 'Accepted' && (
                    <button
                      type="button"
                      disabled={busyId === req.requestId}
                      onClick={() => handleRequestAction(req, 'ready')}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#43A047] text-white hover:bg-[#1B5E20]"
                    >
                      Mark Ready for Pickup
                    </button>
                  )}
                  {['Ready for Pickup', 'Collected'].includes(req.requestStatus) && (
                    <button
                      type="button"
                      disabled={busyId === req.requestId}
                      onClick={() => handleRequestAction(req, 'complete')}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#1B5E20] text-[#1B5E20] hover:bg-[#F5F8F5]"
                    >
                      Mark Completed
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active & Recent Donations Table */}
      <div className="bg-white border border-[#DCE5DC] rounded-xl p-6">
        <h2 className="text-base font-semibold text-[#263238] mb-4">
          Your Food Donation Listings
        </h2>
        {myDonations.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-[#546E7A] mb-3">
              You have not posted any surplus food batches yet.
            </p>
            <button
              type="button"
              onClick={onOpenNewDonation}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27]"
            >
              Create First Food Donation
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#DCE5DC] text-xs text-[#546E7A]">
                  <th className="py-2.5 pr-4 font-medium">Food Batch</th>
                  <th className="py-2.5 pr-4 font-medium">Category</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Available</th>
                  <th className="py-2.5 pr-4 font-medium">Deadline</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5DC] text-sm">
                {myDonations.map((d) => {
                  const exp = getExpiryInfo(d.pickupDeadline);
                  const locked = ['Completed', 'Expired', 'Cancelled'].includes(d.status);
                  return (
                    <tr key={d.donationId} className="hover:bg-[#F5F8F5]">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#263238]">{d.foodName}</p>
                        <p className="text-xs text-[#546E7A] truncate max-w-[240px]">
                          {d.cityArea || d.address}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#546E7A]">
                        {d.category} · {d.foodType}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono tabular-nums text-xs text-[#263238]">
                        {d.availableQuantity}/{d.totalQuantity} {d.unit}
                      </td>
                      <td className="py-3 pr-4 text-xs tabular-nums">
                        <span
                          className={
                            exp.isExpired
                              ? 'text-red-700 font-medium'
                              : exp.isUrgent2h
                              ? 'text-amber-700 font-medium'
                              : 'text-[#546E7A]'
                          }
                        >
                          {exp.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-xs font-medium text-[#263238]">
                        {d.status}
                      </td>
                      <td className="py-3 text-right">
                        {!locked && (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onEditDonation(d)}
                              title="Edit donation"
                              className="p-1.5 rounded-md border border-[#DCE5DC] text-[#263238] hover:bg-white"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => cancelFoodDonation(d.donationId)}
                              title="Cancel donation"
                              className="p-1.5 rounded-md border border-[#DCE5DC] text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

interface DonationFormViewProps {
  currentUser: UserPublicProfile;
  mapsApiKey: string;
  editingDonation: FoodDonation | null;
  onDone: () => void;
  onCancel: () => void;
}

export function DonationFormView({
  currentUser,
  mapsApiKey,
  editingDonation,
  onDone,
  onCancel,
}: DonationFormViewProps) {
  const defaultDeadline = new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 16);
  const defaultExpiry = new Date(Date.now() + 12 * 3600 * 1000).toISOString().slice(0, 16);
  const defaultPrep = new Date(Date.now() - 1 * 3600 * 1000).toISOString().slice(0, 16);

  const [foodName, setFoodName] = useState(editingDonation?.foodName || '');
  const [description, setDescription] = useState(editingDonation?.description || '');
  const [category, setCategory] = useState<FoodCategory>(
    editingDonation?.category || 'Cooked Meals'
  );
  const [foodType, setFoodType] = useState<FoodType>(
    editingDonation?.foodType || 'Vegetarian'
  );
  const [quantity, setQuantity] = useState<number>(editingDonation?.totalQuantity || 20);
  const [unit, setUnit] = useState<QuantityUnit>(editingDonation?.unit || 'portions');
  const [allowPartial, setAllowPartial] = useState<boolean>(
    editingDonation?.allowPartial ?? true
  );
  const [preparationDate, setPreparationDate] = useState(
    editingDonation?.preparationDate?.slice(0, 16) || defaultPrep
  );
  const [expiryDate, setExpiryDate] = useState(
    editingDonation?.expiryDate?.slice(0, 16) || defaultExpiry
  );
  const [pickupDeadline, setPickupDeadline] = useState(
    editingDonation?.pickupDeadline?.slice(0, 16) || defaultDeadline
  );
  const [foodCondition, setFoodCondition] = useState<FoodCondition>(
    editingDonation?.foodCondition || 'Freshly Prepared'
  );
  const [storageRequirements, setStorageRequirements] = useState(
    editingDonation?.storageRequirements || 'Insulated food-grade container'
  );
  const [allergens, setAllergens] = useState(editingDonation?.allergens || 'None declared');
  const [address, setAddress] = useState(
    editingDonation?.address || 'Aiwan-e-Tijarat Road, Saddar, Karachi'
  );
  const [cityArea, setCityArea] = useState(editingDonation?.cityArea || 'Saddar Town');
  const [latitude, setLatitude] = useState(editingDonation?.latitude || DEFAULT_CENTER.lat);
  const [longitude, setLongitude] = useState(editingDonation?.longitude || DEFAULT_CENTER.lng);
  const [images, setImages] = useState<string[]>(
    editingDonation?.images || [GENERATED_FOOD_IMAGES['Cooked Meals']]
  );
  const [aiAdvisory, setAiAdvisory] = useState(editingDonation?.aiAdvisoryLabel || '');
  const [aiRunning, setAiRunning] = useState(false);
  const [aiMessage, setAiMessage] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleUploadImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    if (files.length === 0) return;
    try {
      const compressed = await Promise.all(
        files.map((f) => compressImageToDataUrl(f, 640, 0.72))
      );
      setImages(compressed);
    } catch {
      setError('Failed to process uploaded food image.');
    }
  };

  const handleRunInlineAiCheck = async () => {
    const firstImg = images[0];
    if (!firstImg) return;
    setAiRunning(true);
    setAiMessage('');
    try {
      let base64Payload = firstImg;
      if (!firstImg.startsWith('data:')) {
        const res = await fetch(firstImg);
        const blob = await res.blob();
        const file = new File([blob], 'food.jpg', { type: blob.type || 'image/jpeg' });
        base64Payload = await compressImageToDataUrl(file, 640, 0.75);
      }
      const resp = await fetch('/api/ai/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64Payload,
          mimeType: 'image/jpeg',
          foodNameHint: foodName || category,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'AI inspection failed');
      setAiAdvisory(data.reviewStatus);
      setAiMessage(
        `${data.predictedCategory} (${Math.round(data.confidence)}% confidence) — ${data.reviewStatus}. ${data.visualObservations}`
      );
      await saveAiVerificationLog({
        donationId: editingDonation?.donationId,
        userId: currentUser.uid,
        foodNameHint: foodName || category,
        predictedCategory: data.predictedCategory,
        spoilageIndicators: data.spoilageIndicators || ['None visibly detected'],
        visualObservations: data.visualObservations,
        confidence: Number(data.confidence) || 0,
        reviewStatus: data.reviewStatus,
      });
    } catch (err) {
      setAiMessage(
        err instanceof Error ? err.message : 'Unable to run AI visual inspection.'
      );
    } finally {
      setAiRunning(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (foodName.trim().length < 2) {
      setError('Food name must be at least 2 characters.');
      return;
    }
    if (new Date(pickupDeadline).getTime() <= Date.now()) {
      setError('Pickup deadline must be in the future.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        foodName: foodName.trim(),
        description: description.trim(),
        category,
        foodType,
        images,
        totalQuantity: Number(quantity),
        unit,
        allowPartial,
        preparationDate: new Date(preparationDate).toISOString(),
        expiryDate: new Date(expiryDate).toISOString(),
        pickupDeadline: new Date(pickupDeadline).toISOString(),
        foodCondition,
        storageRequirements,
        allergens,
        latitude,
        longitude,
        address,
        cityArea,
        aiAdvisoryLabel: aiAdvisory,
      };
      if (editingDonation) {
        await updateFoodDonation(editingDonation.donationId, {
          ...payload,
          availableQuantity: Math.min(
            Number(quantity),
            editingDonation.availableQuantity
          ),
        });
      } else {
        await createFoodDonation(currentUser, payload);
      }
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save donation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-[#DCE5DC] rounded-xl p-6 max-w-4xl">
      <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#DCE5DC]">
        <div>
          <h1 className="text-xl font-bold text-[#263238]">
            {editingDonation ? 'Edit Food Donation' : 'Post Surplus Food Donation'}
          </h1>
          <p className="text-xs text-[#546E7A] mt-0.5">
            Complete safety details, collection deadline, and pickup pin for verified NGOs.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DCE5DC] text-[#546E7A] hover:text-[#263238]"
        >
          Cancel
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 pt-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Food Title</span>
            <input
              type="text"
              required
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
              placeholder="e.g., Freshly Prepared Chicken Biryani Trays"
              className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#263238]">Category</span>
              <select
                value={category}
                onChange={(e) => {
                  const next = e.target.value as FoodCategory;
                  setCategory(next);
                  if (images[0]?.startsWith('/src/assets/')) {
                    setImages([GENERATED_FOOD_IMAGES[next]]);
                  }
                }}
                className="mt-1.5 w-full px-3 py-2 text-sm border border-[#DCE5DC] rounded-lg bg-white"
              >
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#263238]">Dietary Type</span>
              <select
                value={foodType}
                onChange={(e) => setFoodType(e.target.value as FoodType)}
                className="mt-1.5 w-full px-3 py-2 text-sm border border-[#DCE5DC] rounded-lg bg-white"
              >
                {FOOD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-[#263238]">Description & Packaging</span>
          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe food preparation, packaging hygiene, and serving notes..."
            className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Quantity</span>
            <input
              type="number"
              min={1}
              max={100000}
              required
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="mt-1.5 w-full px-3.5 py-2 text-sm font-mono border border-[#DCE5DC] rounded-lg"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Unit</span>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as QuantityUnit)}
              className="mt-1.5 w-full px-3 py-2 text-sm border border-[#DCE5DC] rounded-lg bg-white"
            >
              {QUANTITY_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Food Condition</span>
            <select
              value={foodCondition}
              onChange={(e) => setFoodCondition(e.target.value as FoodCondition)}
              className="mt-1.5 w-full px-3 py-2 text-sm border border-[#DCE5DC] rounded-lg bg-white"
            >
              {FOOD_CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="inline-flex items-center gap-2.5 text-sm text-[#263238] cursor-pointer">
          <input
            type="checkbox"
            checked={allowPartial}
            onChange={(e) => setAllowPartial(e.target.checked)}
            className="rounded border-[#DCE5DC] text-[#1B5E20]"
          />
          <span>Allow partial quantity requests by multiple verified NGOs</span>
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Preparation Time</span>
            <input
              type="datetime-local"
              required
              value={preparationDate}
              onChange={(e) => setPreparationDate(e.target.value)}
              className="mt-1.5 w-full px-3 py-2 text-xs font-mono border border-[#DCE5DC] rounded-lg"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Pickup Deadline</span>
            <input
              type="datetime-local"
              required
              value={pickupDeadline}
              onChange={(e) => setPickupDeadline(e.target.value)}
              className="mt-1.5 w-full px-3 py-2 text-xs font-mono border border-[#DCE5DC] rounded-lg"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Food Expiry Time</span>
            <input
              type="datetime-local"
              required
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="mt-1.5 w-full px-3 py-2 text-xs font-mono border border-[#DCE5DC] rounded-lg"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Storage Requirements</span>
            <input
              type="text"
              value={storageRequirements}
              onChange={(e) => setStorageRequirements(e.target.value)}
              className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#263238]">Allergen Information</span>
            <input
              type="text"
              value={allergens}
              onChange={(e) => setAllergens(e.target.value)}
              placeholder="e.g., Nuts, Dairy, Wheat gluten"
              className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
            />
          </label>
        </div>

        {/* Food Photos & Inline AI Visual Screening */}
        <div className="p-4 rounded-xl border border-[#DCE5DC] bg-[#F5F8F5] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#1B5E20]" />
              <span className="text-xs font-semibold text-[#263238]">
                Food Images & Advisory AI Screening
              </span>
            </div>
            <div className="flex items-center gap-2">
              <label className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DCE5DC] bg-white text-[#263238] cursor-pointer hover:bg-[#F5F8F5]">
                Upload Photos (Max 3)
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUploadImages}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={handleRunInlineAiCheck}
                disabled={aiRunning}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#263238] text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {aiRunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                Run AI Photo Check
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {images.map((src, i) => (
              <img
                key={i}
                src={src}
                alt={`Donation preview ${i + 1}`}
                referrerPolicy="no-referrer"
                className="w-28 h-20 object-cover rounded-lg border border-[#DCE5DC]"
              />
            ))}
          </div>

          {aiMessage && (
            <p className="text-xs text-[#263238] bg-white border border-[#DCE5DC] rounded-lg px-3 py-2">
              {aiMessage} (Advisory only — does not substitute physical inspection.)
            </p>
          )}
        </div>

        {/* Pickup Location */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block md:col-span-2">
              <span className="text-xs font-medium text-[#263238]">Pickup Address</span>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#263238]">Neighborhood / Area</span>
              <input
                type="text"
                value={cityArea}
                onChange={(e) => setCityArea(e.target.value)}
                className="mt-1.5 w-full px-3.5 py-2 text-sm border border-[#DCE5DC] rounded-lg"
              />
            </label>
          </div>
          <LocationPickerMap
            mapsApiKey={mapsApiKey}
            latitude={latitude}
            longitude={longitude}
            address={address}
            onChange={(newLat, newLng, newAddr) => {
              setLatitude(newLat);
              setLongitude(newLng);
              if (newAddr) setAddress(newAddr);
            }}
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#DCE5DC]">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-[#DCE5DC] text-[#263238]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-lg bg-[#1B5E20] text-white hover:bg-[#226B27] disabled:opacity-60"
          >
            <Clock className="w-3.5 h-3.5" />
            {saving
              ? 'Publishing...'
              : editingDonation
              ? 'Save Donation Updates'
              : 'Publish Food Donation'}
          </button>
        </div>
      </form>
    </div>
  );
}
