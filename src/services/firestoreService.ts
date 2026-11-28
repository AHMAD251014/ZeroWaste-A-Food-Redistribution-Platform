import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  KARACHI_SAMPLE_ANNOUNCEMENTS,
  KARACHI_SAMPLE_NGOS,
  KARACHI_SAMPLE_REVIEWS,
  buildKarachiSampleDonations,
} from '../data/karachiLocations';
import {
  FIELD_LIMITS,
  type AiVerificationRecord,
  type Announcement,
  type AppNotification,
  type Donation,
  type DonorReview,
  type FoodRequest,
  type IncidentReport,
  type NgoProfile,
  type ReportStatus,
  type UserProfile,
  type UserRole,
} from '../types/zerowaste';
import { OperationType, db, handleFirestoreError } from './firebase';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function clamp(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

export async function ensureUserProfile(
  authUser: User,
  preferredRole: UserRole = 'donor'
): Promise<UserProfile> {
  const path = `users/${authUser.uid}`;
  try {
    const ref = doc(db, 'users', authUser.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const safeRole: UserRole = preferredRole === 'ngo' ? 'ngo' : 'donor';
    const profile: UserProfile = {
      uid: authUser.uid,
      fullName: clamp(authUser.displayName || authUser.email?.split('@')[0] || 'ZeroWaste Member', FIELD_LIMITS.fullName),
      email: clamp(authUser.email || '', FIELD_LIMITS.email),
      phone: '',
      role: safeRole,
      organizationType: safeRole === 'ngo' ? 'NGO / Welfare Trust' : 'Restaurant / Kitchen',
      address: 'Saddar Town, Karachi',
      area: 'Saddar',
      city: 'Karachi, Sindh, Pakistan',
      accountStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profile);
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Pick<UserProfile, 'fullName' | 'phone' | 'role' | 'organizationType' | 'address' | 'area' | 'city'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.fullName !== undefined) payload.fullName = clamp(updates.fullName, FIELD_LIMITS.fullName);
    if (updates.phone !== undefined) payload.phone = clamp(updates.phone, FIELD_LIMITS.phone);
    if (updates.role !== undefined && (updates.role === 'donor' || updates.role === 'ngo')) {
      payload.role = updates.role;
    }
    if (updates.organizationType !== undefined) {
      payload.organizationType = clamp(updates.organizationType, FIELD_LIMITS.organizationType);
    }
    if (updates.address !== undefined) payload.address = clamp(updates.address, FIELD_LIMITS.address);
    if (updates.area !== undefined) payload.area = clamp(updates.area, FIELD_LIMITS.area);
    if (updates.city !== undefined) payload.city = clamp(updates.city, FIELD_LIMITS.city);
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeDonations(cb: (items: Donation[]) => void): Unsubscribe {
  const q = query(collection(db, 'donations'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => d.data() as Donation));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'donations')
  );
}

export function subscribeVerifiedNgos(cb: (items: NgoProfile[]) => void): Unsubscribe {
  const q = query(collection(db, 'ngos'), where('verificationStatus', '==', 'verified'));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => d.data() as NgoProfile));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'ngos')
  );
}

export function subscribeAllNgosForAdmin(cb: (items: NgoProfile[]) => void): Unsubscribe {
  const q = query(collection(db, 'ngos'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => d.data() as NgoProfile));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'ngos')
  );
}

export function subscribeMyNgoProfile(uid: string, cb: (ngo: NgoProfile | null) => void): Unsubscribe {
  const ref = doc(db, 'ngos', uid);
  return onSnapshot(
    ref,
    (snap) => {
      cb(snap.exists() ? (snap.data() as NgoProfile) : null);
    },
    (error) => handleFirestoreError(error, OperationType.GET, `ngos/${uid}`)
  );
}

export function subscribeUserRequests(
  uid: string,
  roleField: 'donorId' | 'receiverId',
  cb: (items: FoodRequest[]) => void
): Unsubscribe {
  const q = query(collection(db, 'requests'), where(roleField, '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => d.data() as FoodRequest));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'requests')
  );
}

export function subscribeAllRequestsForAdmin(cb: (items: FoodRequest[]) => void): Unsubscribe {
  const q = query(collection(db, 'requests'), orderBy('requestedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as FoodRequest)),
    (error) => handleFirestoreError(error, OperationType.LIST, 'requests')
  );
}

export function subscribeUserNotifications(uid: string, cb: (items: AppNotification[]) => void): Unsubscribe {
  const q = query(collection(db, 'notifications'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as AppNotification);
      cb(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'notifications')
  );
}

export function subscribeReviews(cb: (items: DonorReview[]) => void): Unsubscribe {
  const q = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as DonorReview)),
    (error) => handleFirestoreError(error, OperationType.LIST, 'reviews')
  );
}

export function subscribeAnnouncements(cb: (items: Announcement[]) => void): Unsubscribe {
  const q = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as Announcement)),
    (error) => handleFirestoreError(error, OperationType.LIST, 'announcements')
  );
}

export function subscribeUserReports(uid: string, isAdmin: boolean, cb: (items: IncidentReport[]) => void): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'reports'), orderBy('createdAt', 'desc'))
    : query(collection(db, 'reports'), where('reportedBy', '==', uid));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as IncidentReport)),
    (error) => handleFirestoreError(error, OperationType.LIST, 'reports')
  );
}

export function subscribeAiLogs(uid: string, isAdmin: boolean, cb: (items: AiVerificationRecord[]) => void): Unsubscribe {
  const q = isAdmin
    ? query(collection(db, 'ai_verifications'), orderBy('createdAt', 'desc'))
    : query(collection(db, 'ai_verifications'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as AiVerificationRecord)),
    (error) => handleFirestoreError(error, OperationType.LIST, 'ai_verifications')
  );
}

export function subscribeAllUsersForAdmin(cb: (items: UserProfile[]) => void): Unsubscribe {
  const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => d.data() as UserProfile)),
    (error) => handleFirestoreError(error, OperationType.LIST, 'users')
  );
}

export async function createNotification(
  userId: string,
  title: string,
  message: string,
  type: AppNotification['type'],
  targetView = 'notifications'
): Promise<void> {
  const id = makeId('notif');
  const path = `notifications/${id}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      notificationId: id,
      userId,
      title: clamp(title, 140),
      message: clamp(message, 500),
      type,
      isRead: false,
      targetView: clamp(targetView, 60),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertNgoApplication(
  uid: string,
  data: Omit<NgoProfile, 'ngoId' | 'userId' | 'verificationStatus' | 'adminNotes' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `ngos/${uid}`;
  try {
    const ref = doc(db, 'ngos', uid);
    const snap = await getDoc(ref);
    const sanitized = {
      ngoId: uid,
      userId: uid,
      organizationName: clamp(data.organizationName, FIELD_LIMITS.organizationName),
      registrationNumber: clamp(data.registrationNumber, FIELD_LIMITS.registrationNumber),
      contactPhone: clamp(data.contactPhone, FIELD_LIMITS.phone),
      contactEmail: clamp(data.contactEmail, FIELD_LIMITS.email),
      documentSummary: clamp(data.documentSummary, 500),
      documentFileName: clamp(data.documentFileName, 150),
      address: clamp(data.address, FIELD_LIMITS.address),
      area: clamp(data.area, FIELD_LIMITS.area),
      latitude: Number(data.latitude),
      longitude: Number(data.longitude),
      serviceRadiusKm: Math.max(1, Math.min(100, Number(data.serviceRadiusKm) || 10)),
      verificationStatus: 'pending' as const,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        ...sanitized,
        adminNotes: '',
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, sanitized);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function reviewNgoApplication(
  ngoId: string,
  status: 'verified' | 'rejected',
  adminNotes: string
): Promise<void> {
  const path = `ngos/${ngoId}`;
  try {
    await updateDoc(doc(db, 'ngos', ngoId), {
      verificationStatus: status,
      adminNotes: clamp(adminNotes, FIELD_LIMITS.adminNotes),
      updatedAt: serverTimestamp(),
    });
    await createNotification(
      ngoId,
      status === 'verified' ? 'NGO Account Verified' : 'NGO Verification Update',
      status === 'verified'
        ? 'Your NGO credentials have been approved by ZeroWaste Admin. You can now claim surplus food donations.'
        : `Your NGO application requires updates: ${adminNotes || 'Please review your registration details.'}`,
      'verification',
      'ngo'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createDonation(
  donorId: string,
  input: Omit<Donation, 'donationId' | 'donorId' | 'availableQuantity' | 'status' | 'createdAt' | 'updatedAt' | 'isSample'>
): Promise<string> {
  const id = makeId('don');
  const path = `donations/${id}`;
  try {
    const total = Math.max(1, Number(input.totalQuantity) || 1);
    await setDoc(doc(db, 'donations', id), {
      donationId: id,
      donorId,
      donorName: clamp(input.donorName, FIELD_LIMITS.fullName),
      donorOrgType: clamp(input.donorOrgType, 60),
      foodName: clamp(input.foodName, FIELD_LIMITS.foodName),
      description: clamp(input.description, FIELD_LIMITS.description),
      category: input.category,
      foodType: input.foodType,
      imageUrl: clamp(input.imageUrl, FIELD_LIMITS.imageUrl),
      totalQuantity: total,
      availableQuantity: total,
      unit: input.unit,
      allowPartial: Boolean(input.allowPartial),
      preparationTime: input.preparationTime,
      expiryTime: input.expiryTime,
      pickupDeadline: input.pickupDeadline,
      storageRequirements: clamp(input.storageRequirements, FIELD_LIMITS.storageRequirements),
      allergens: clamp(input.allergens, FIELD_LIMITS.allergens),
      address: clamp(input.address, FIELD_LIMITS.address),
      area: clamp(input.area, FIELD_LIMITS.area),
      city: clamp(input.city || 'Karachi, Sindh, Pakistan', FIELD_LIMITS.city),
      latitude: Number(input.latitude),
      longitude: Number(input.longitude),
      status: 'Available',
      aiVerificationSummary: clamp(input.aiVerificationSummary, 600),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDonation(
  donationId: string,
  updates: Partial<Donation>
): Promise<void> {
  const path = `donations/${donationId}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.foodName !== undefined) payload.foodName = clamp(updates.foodName, FIELD_LIMITS.foodName);
    if (updates.description !== undefined) payload.description = clamp(updates.description, FIELD_LIMITS.description);
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.address !== undefined) payload.address = clamp(updates.address, FIELD_LIMITS.address);
    if (updates.area !== undefined) payload.area = clamp(updates.area, FIELD_LIMITS.area);
    if (updates.storageRequirements !== undefined) {
      payload.storageRequirements = clamp(updates.storageRequirements, FIELD_LIMITS.storageRequirements);
    }
    if (updates.allergens !== undefined) payload.allergens = clamp(updates.allergens, FIELD_LIMITS.allergens);
    if (updates.pickupDeadline !== undefined) payload.pickupDeadline = updates.pickupDeadline;
    if (updates.expiryTime !== undefined) payload.expiryTime = updates.expiryTime;
    await updateDoc(doc(db, 'donations', donationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDonation(donationId: string): Promise<void> {
  const path = `donations/${donationId}`;
  try {
    await deleteDoc(doc(db, 'donations', donationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitFoodRequest(params: {
  donation: Donation;
  receiverId: string;
  receiverOrgName: string;
  requestedQuantity: number;
  collectionNotes: string;
}): Promise<string> {
  const { donation, receiverId, receiverOrgName, requestedQuantity, collectionNotes } = params;
  const requestId = makeId('req');
  const donationRef = doc(db, 'donations', donation.donationId);
  const requestRef = doc(db, 'requests', requestId);

  try {
    await runTransaction(db, async (tx) => {
      const donSnap = await tx.get(donationRef);
      if (!donSnap.exists()) {
        throw new Error('This food donation listing no longer exists.');
      }
      const liveDon = donSnap.data() as Donation;
      const deadlineMs = Date.parse(liveDon.pickupDeadline || liveDon.expiryTime);
      if (!Number.isNaN(deadlineMs) && deadlineMs <= Date.now()) {
        throw new Error('This food listing has passed its safe pickup deadline.');
      }
      if (liveDon.status !== 'Available' && liveDon.status !== 'Requested') {
        throw new Error(`Listing is currently ${liveDon.status} and cannot be requested.`);
      }
      if (requestedQuantity <= 0 || requestedQuantity > liveDon.availableQuantity) {
        throw new Error(`Requested quantity exceeds remaining ${liveDon.availableQuantity} ${liveDon.unit}.`);
      }
      if (!liveDon.allowPartial && requestedQuantity < liveDon.availableQuantity) {
        throw new Error('Donor requires full-batch collection for this listing.');
      }

      const nextAvailable = Math.round((liveDon.availableQuantity - requestedQuantity) * 100) / 100;
      const nextStatus = nextAvailable === 0 ? 'Requested' : 'Available';

      tx.update(donationRef, {
        availableQuantity: nextAvailable,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });

      tx.set(requestRef, {
        requestId,
        donationId: liveDon.donationId,
        foodName: clamp(liveDon.foodName, FIELD_LIMITS.foodName),
        donorId: liveDon.donorId,
        donorName: clamp(liveDon.donorName, FIELD_LIMITS.fullName),
        receiverId,
        receiverOrgName: clamp(receiverOrgName, FIELD_LIMITS.organizationName),
        requestedQuantity,
        approvedQuantity: 0,
        unit: liveDon.unit,
        collectionNotes: clamp(collectionNotes, FIELD_LIMITS.collectionNotes),
        requestStatus: 'Requested',
        pickupCode: '',
        requestedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    await createNotification(
      donation.donorId,
      'New NGO Food Request',
      `${receiverOrgName} requested ${requestedQuantity} ${donation.unit} of "${donation.foodName}".`,
      'request',
      'donor'
    );

    return requestId;
  } catch (error) {
    if (
      error instanceof Error &&
      !error.message.toLowerCase().includes('permission') &&
      !error.message.toLowerCase().includes('missing or insufficient')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `requests/${requestId}`);
  }
}

export async function updateRequestStatusByDonor(
  reqItem: FoodRequest,
  nextStatus: 'Accepted' | 'Ready for Pickup' | 'Rejected'
): Promise<void> {
  const reqRef = doc(db, 'requests', reqItem.requestId);
  const donRef = doc(db, 'donations', reqItem.donationId);

  try {
    if (nextStatus === 'Rejected') {
      await runTransaction(db, async (tx) => {
        const donSnap = await tx.get(donRef);
        tx.update(reqRef, {
          requestStatus: 'Rejected',
          approvedQuantity: 0,
          updatedAt: serverTimestamp(),
        });
        if (donSnap.exists()) {
          const don = donSnap.data() as Donation;
          const restored = Math.min(don.totalQuantity, don.availableQuantity + reqItem.requestedQuantity);
          tx.update(donRef, {
            availableQuantity: restored,
            status: restored > 0 ? 'Available' : don.status,
            updatedAt: serverTimestamp(),
          });
        }
      });
      await createNotification(
        reqItem.receiverId,
        'Food Request Declined',
        `Your request for "${reqItem.foodName}" was declined by ${reqItem.donorName}.`,
        'status',
        'ngo'
      );
      return;
    }

    const pickupCode =
      reqItem.pickupCode && reqItem.pickupCode.length === 6
        ? reqItem.pickupCode
        : String(Math.floor(100000 + Math.random() * 900000));

    await updateDoc(reqRef, {
      requestStatus: nextStatus,
      approvedQuantity: reqItem.requestedQuantity,
      pickupCode,
      updatedAt: serverTimestamp(),
    });

    const donSnap = await getDoc(donRef);
    if (donSnap.exists() && (donSnap.data() as Donation).availableQuantity === 0) {
      await updateDoc(donRef, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    }

    await createNotification(
      reqItem.receiverId,
      nextStatus === 'Accepted' ? 'Request Accepted — Pickup Code Issued' : 'Food Ready for Pickup',
      nextStatus === 'Accepted'
        ? `${reqItem.donorName} accepted your request for "${reqItem.foodName}". Pickup Code: ${pickupCode}`
        : `"${reqItem.foodName}" is packed and ready for pickup at ${reqItem.donorName}. Code: ${pickupCode}`,
      'status',
      'ngo'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${reqItem.requestId}`);
  }
}

export async function confirmPickupByNgo(
  reqItem: FoodRequest,
  enteredCode: string
): Promise<void> {
  if (!reqItem.pickupCode || enteredCode.trim() !== reqItem.pickupCode.trim()) {
    throw new Error('Pickup verification code does not match the 6-digit code issued by the donor.');
  }
  const reqRef = doc(db, 'requests', reqItem.requestId);
  const donRef = doc(db, 'donations', reqItem.donationId);
  try {
    await updateDoc(reqRef, {
      requestStatus: 'Collected',
      updatedAt: serverTimestamp(),
    });
    const donSnap = await getDoc(donRef);
    if (donSnap.exists() && (donSnap.data() as Donation).availableQuantity === 0) {
      await updateDoc(donRef, {
        status: 'Collected',
        updatedAt: serverTimestamp(),
      });
    }
    await createNotification(
      reqItem.donorId,
      'Food Collected by NGO',
      `${reqItem.receiverOrgName} verified pickup code ${reqItem.pickupCode} and collected "${reqItem.foodName}".`,
      'status',
      'donor'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${reqItem.requestId}`);
  }
}

export async function markDistributionCompleted(reqItem: FoodRequest): Promise<void> {
  const reqRef = doc(db, 'requests', reqItem.requestId);
  const donRef = doc(db, 'donations', reqItem.donationId);
  try {
    await updateDoc(reqRef, {
      requestStatus: 'Completed',
      updatedAt: serverTimestamp(),
    });
    const donSnap = await getDoc(donRef);
    if (donSnap.exists() && (donSnap.data() as Donation).availableQuantity === 0) {
      await updateDoc(donRef, {
        status: 'Completed',
        updatedAt: serverTimestamp(),
      });
    }
    await createNotification(
      reqItem.donorId,
      'Distribution Completed',
      `${reqItem.receiverOrgName} completed community distribution for "${reqItem.foodName}".`,
      'status',
      'donor'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `requests/${reqItem.requestId}`);
  }
}

export async function submitDonorReview(params: {
  donationId: string;
  donorId: string;
  receiverId: string;
  reviewerName: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const id = makeId('rev');
  const path = `reviews/${id}`;
  try {
    await setDoc(doc(db, 'reviews', id), {
      reviewId: id,
      donationId: params.donationId,
      donorId: params.donorId,
      receiverId: params.receiverId,
      reviewerName: clamp(params.reviewerName, FIELD_LIMITS.fullName),
      rating: Math.max(1, Math.min(5, Math.round(params.rating))),
      comment: clamp(params.comment, FIELD_LIMITS.comment),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitIncidentReport(params: {
  reportedBy: string;
  reporterName: string;
  reporterEmail?: string;
  category: IncidentReport['category'];
  targetType: IncidentReport['targetType'];
  targetId?: string;
  targetLabel?: string;
  description: string;
  locationArea?: string;
}): Promise<string> {
  const id = makeId('rep');
  const path = `reports/${id}`;
  try {
    await setDoc(doc(db, 'reports', id), {
      reportId: id,
      reportedBy: params.reportedBy,
      reporterName: clamp(params.reporterName, FIELD_LIMITS.fullName),
      reporterEmail: clamp(params.reporterEmail, FIELD_LIMITS.email),
      category: params.category,
      targetType: params.targetType,
      targetId: clamp(params.targetId, 128),
      targetLabel: clamp(params.targetLabel, 160),
      description: clamp(params.description, FIELD_LIMITS.description),
      locationArea: clamp(params.locationArea, 120),
      status: 'Open',
      adminResolution: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateReportStatus(
  reportId: string,
  status: ReportStatus,
  adminResolution: string
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      adminResolution: clamp(adminResolution, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveAiVerificationLog(
  userId: string,
  record: Omit<AiVerificationRecord, 'verificationId' | 'userId' | 'reviewStatus' | 'createdAt'>
): Promise<void> {
  const id = makeId('aiv');
  const path = `ai_verifications/${id}`;
  try {
    await setDoc(doc(db, 'ai_verifications', id), {
      verificationId: id,
      userId,
      donationTitle: clamp(record.donationTitle, FIELD_LIMITS.foodName),
      predictedCategory: clamp(record.predictedCategory, 100),
      spoilageIndicators: clamp(record.spoilageIndicators, 500),
      advisoryStatus: record.advisoryStatus,
      confidence: Math.max(0, Math.min(100, Math.round(record.confidence))),
      disclaimer: clamp(record.disclaimer, 300),
      reviewStatus: 'Pending Review',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markAiVerificationReviewed(verificationId: string): Promise<void> {
  const path = `ai_verifications/${verificationId}`;
  try {
    await updateDoc(doc(db, 'ai_verifications', verificationId), {
      reviewStatus: 'Reviewed by Admin',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleUserAccountStatus(uid: string, status: 'active' | 'suspended'): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      accountStatus: status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAnnouncement(
  adminUid: string,
  title: string,
  message: string,
  priority: 'Normal' | 'Urgent'
): Promise<void> {
  const id = makeId('ann');
  const path = `announcements/${id}`;
  try {
    await setDoc(doc(db, 'announcements', id), {
      announcementId: id,
      title: clamp(title, 140),
      message: clamp(message, 600),
      priority,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedKarachiDemoData(adminUid: string): Promise<void> {
  const batch = writeBatch(db);
  const donations = buildKarachiSampleDonations();
  try {
    for (const don of donations) {
      const { isSample: _ignored, ...cleanDon } = don;
      batch.set(doc(db, 'donations', don.donationId), {
        ...cleanDon,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const ngo of KARACHI_SAMPLE_NGOS) {
      batch.set(doc(db, 'ngos', ngo.ngoId), {
        ...ngo,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const ann of KARACHI_SAMPLE_ANNOUNCEMENTS) {
      batch.set(doc(db, 'announcements', ann.announcementId), {
        ...ann,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
      });
    }
    for (const rev of KARACHI_SAMPLE_REVIEWS) {
      batch.set(doc(db, 'reviews', rev.reviewId), {
        ...rev,
        receiverId: adminUid,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed-karachi');
  }
}
