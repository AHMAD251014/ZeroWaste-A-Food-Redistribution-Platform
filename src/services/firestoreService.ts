import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  AiVerificationLog,
  DonationRequest,
  FoodDonation,
  GENERATED_FOOD_IMAGES,
  NgoProfile,
  NotificationType,
  PlatformAnnouncement,
  RequestStatus,
  UserPrivateInfo,
  UserPublicProfile,
  UserRole,
} from '../types/zerowaste';
import { estimateKg, generatePickupCode, hashPickupCode, makeId } from '../utils/helpers';

export async function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  targetView?: string;
}) {
  const notificationId = makeId('ntf');
  const path = `notifications/${notificationId}`;
  try {
    await setDoc(doc(db, 'notifications', notificationId), {
      notificationId,
      userId: params.userId,
      title: params.title.slice(0, 120),
      message: params.message.slice(0, 400),
      type: params.type,
      targetView: (params.targetView || 'notifications').slice(0, 60),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(notificationId: string) {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveUserProfileAndPrivateInfo(params: {
  uid: string;
  fullName: string;
  role: UserRole;
  organizationType?: string;
  city?: string;
  profileImage?: string;
  email: string;
  phone?: string;
  address?: string;
  isNew: boolean;
}) {
  const userRef = doc(db, 'users', params.uid);
  const privateRef = doc(db, 'users', params.uid, 'private', 'info');
  try {
    if (params.isNew) {
      const safeRole: UserRole = params.role === 'ngo' ? 'ngo' : 'donor';
      const payload: Record<string, any> = {
        uid: params.uid,
        fullName: params.fullName.trim().slice(0, 100),
        role: safeRole,
        organizationType: (params.organizationType || '').slice(0, 60),
        city: (params.city || 'Karachi').slice(0, 80),
        accountStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.profileImage) {
        payload.profileImage = params.profileImage.slice(0, 120000);
      }
      await setDoc(userRef, payload);
      await setDoc(privateRef, {
        uid: params.uid,
        email: params.email.slice(0, 160),
        phone: (params.phone || '').slice(0, 32),
        address: (params.address || '').slice(0, 240),
        updatedAt: serverTimestamp(),
      });
    } else {
      const updatePayload: Record<string, any> = {
        fullName: params.fullName.trim().slice(0, 100),
        organizationType: (params.organizationType || '').slice(0, 60),
        city: (params.city || 'Karachi').slice(0, 80),
        updatedAt: serverTimestamp(),
      };
      if (params.profileImage !== undefined) {
        updatePayload.profileImage = params.profileImage.slice(0, 120000);
      }
      await updateDoc(userRef, updatePayload);
      const privSnap = await getDoc(privateRef);
      if (privSnap.exists()) {
        await updateDoc(privateRef, {
          email: params.email.slice(0, 160),
          phone: (params.phone || '').slice(0, 32),
          address: (params.address || '').slice(0, 240),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(privateRef, {
          uid: params.uid,
          email: params.email.slice(0, 160),
          phone: (params.phone || '').slice(0, 32),
          address: (params.address || '').slice(0, 240),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function getUserPrivateInfo(uid: string): Promise<UserPrivateInfo | null> {
  const path = `users/${uid}/private/info`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    return snap.exists() ? (snap.data() as UserPrivateInfo) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function submitNgoApplication(params: {
  uid: string;
  organizationName: string;
  registrationNumber: string;
  documentName?: string;
  documentDataUrl?: string;
  contactPerson?: string;
  contactPhone?: string;
  contactEmail?: string;
  address: string;
  latitude: number;
  longitude: number;
  serviceRadiusKm: number;
  existing?: NgoProfile | null;
}) {
  const ngoId = params.uid;
  const ngoRef = doc(db, 'ngos', ngoId);
  const path = `ngos/${ngoId}`;
  try {
    if (params.existing) {
      await updateDoc(ngoRef, {
        organizationName: params.organizationName.trim().slice(0, 120),
        registrationNumber: params.registrationNumber.trim().slice(0, 64),
        documentName: (params.documentName || params.existing.documentName || '').slice(0, 160),
        documentDataUrl: (params.documentDataUrl || params.existing.documentDataUrl || '').slice(0, 180000),
        contactPerson: (params.contactPerson || '').slice(0, 100),
        contactPhone: (params.contactPhone || '').slice(0, 32),
        contactEmail: (params.contactEmail || '').slice(0, 160),
        address: params.address.trim().slice(0, 240),
        latitude: Number(params.latitude),
        longitude: Number(params.longitude),
        serviceRadiusKm: Number(params.serviceRadiusKm),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ngoRef, {
        ngoId,
        userId: params.uid,
        organizationName: params.organizationName.trim().slice(0, 120),
        registrationNumber: params.registrationNumber.trim().slice(0, 64),
        documentName: (params.documentName || 'NGO_Registration_Certificate.pdf').slice(0, 160),
        documentDataUrl: (params.documentDataUrl || '').slice(0, 180000),
        contactPerson: (params.contactPerson || '').slice(0, 100),
        contactPhone: (params.contactPhone || '').slice(0, 32),
        contactEmail: (params.contactEmail || '').slice(0, 160),
        address: params.address.trim().slice(0, 240),
        latitude: Number(params.latitude),
        longitude: Number(params.longitude),
        serviceRadiusKm: Number(params.serviceRadiusKm),
        verificationStatus: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function adminVerifyNgo(
  ngo: NgoProfile,
  decision: 'verified' | 'rejected',
  adminNote: string
) {
  const path = `ngos/${ngo.ngoId}`;
  try {
    await updateDoc(doc(db, 'ngos', ngo.ngoId), {
      verificationStatus: decision,
      adminNote: adminNote.slice(0, 300),
      verifiedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      userId: ngo.userId,
      title: decision === 'verified' ? 'NGO Account Verified' : 'NGO Verification Update',
      message:
        decision === 'verified'
          ? `${ngo.organizationName} has been verified. You can now request surplus food donations.`
          : `${ngo.organizationName} verification was rejected: ${adminNote || 'Please review submitted documents.'}`,
      type: 'verification',
      targetView: 'ngo-status',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createFoodDonation(
  donor: UserPublicProfile,
  input: Omit<
    FoodDonation,
    'donationId' | 'donorId' | 'donorName' | 'availableQuantity' | 'estimatedKg' | 'status' | 'createdAt' | 'updatedAt'
  >
): Promise<string> {
  const donationId = makeId('don');
  const path = `donations/${donationId}`;
  const cleanImages =
    input.images && input.images.length > 0
      ? input.images.slice(0, 4).map((s) => s.slice(0, 160000))
      : [GENERATED_FOOD_IMAGES[input.category]];

  try {
    await setDoc(doc(db, 'donations', donationId), {
      donationId,
      donorId: donor.uid,
      donorName: donor.fullName.slice(0, 120),
      foodName: input.foodName.trim().slice(0, 120),
      description: input.description.trim().slice(0, 800),
      category: input.category,
      foodType: input.foodType,
      images: cleanImages,
      totalQuantity: Number(input.totalQuantity),
      availableQuantity: Number(input.totalQuantity),
      estimatedKg: estimateKg(Number(input.totalQuantity), input.unit),
      unit: input.unit,
      allowPartial: Boolean(input.allowPartial),
      preparationDate: input.preparationDate.slice(0, 40),
      expiryDate: input.expiryDate.slice(0, 40),
      pickupDeadline: input.pickupDeadline.slice(0, 40),
      foodCondition: input.foodCondition,
      storageRequirements: (input.storageRequirements || '').slice(0, 160),
      allergens: (input.allergens || '').slice(0, 200),
      latitude: Number(input.latitude),
      longitude: Number(input.longitude),
      address: input.address.trim().slice(0, 240),
      cityArea: (input.cityArea || 'Karachi').slice(0, 80),
      status: 'Available',
      aiAdvisoryLabel: (input.aiAdvisoryLabel || '').slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return donationId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateFoodDonation(
  donationId: string,
  updates: Partial<FoodDonation>
) {
  const path = `donations/${donationId}`;
  try {
    const clean: Record<string, any> = {
      ...updates,
      updatedAt: serverTimestamp(),
    };
    if (updates.totalQuantity !== undefined && updates.unit) {
      clean.estimatedKg = estimateKg(Number(updates.totalQuantity), updates.unit);
    }
    await updateDoc(doc(db, 'donations', donationId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function cancelFoodDonation(donationId: string) {
  const path = `donations/${donationId}`;
  try {
    await updateDoc(doc(db, 'donations', donationId), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitFoodRequestTransaction(params: {
  donation: FoodDonation;
  ngo: NgoProfile;
  requestedQuantity: number;
  collectionNotes: string;
}): Promise<{ requestId: string; pickupCode: string }> {
  const requestId = makeId('req');
  const pickupCode = generatePickupCode();
  const pickupCodeHash = await hashPickupCode(pickupCode);
  const donationRef = doc(db, 'donations', params.donation.donationId);
  const requestRef = doc(db, 'requests', requestId);

  try {
    // Check duplicate active requests by same NGO for this donation
    const existingQ = query(
      collection(db, 'requests'),
      where('receiverId', '==', params.ngo.userId),
      where('donationId', '==', params.donation.donationId)
    );
    const existingSnap = await getDocs(existingQ);
    const hasActive = existingSnap.docs.some((d) => {
      const st = d.data().requestStatus as RequestStatus;
      return !['Rejected', 'Cancelled', 'Completed'].includes(st);
    });
    if (hasActive) {
      throw new Error('You already have an active request for this donation listing.');
    }

    await runTransaction(db, async (tx) => {
      const freshSnap = await tx.get(donationRef);
      if (!freshSnap.exists()) {
        throw new Error('Donation listing no longer exists.');
      }
      const fresh = freshSnap.data() as FoodDonation;
      if (new Date(fresh.pickupDeadline).getTime() <= Date.now()) {
        throw new Error('This donation has passed its pickup deadline.');
      }
      if (!['Available', 'Requested'].includes(fresh.status)) {
        throw new Error(`Donation is currently ${fresh.status} and cannot accept new requests.`);
      }
      if (params.requestedQuantity <= 0 || params.requestedQuantity > fresh.availableQuantity) {
        throw new Error(`Requested quantity exceeds available amount (${fresh.availableQuantity} ${fresh.unit}).`);
      }
      if (!fresh.allowPartial && params.requestedQuantity !== fresh.availableQuantity) {
        throw new Error('This donor requires full quantity pickup (partial requests disabled).');
      }

      tx.set(requestRef, {
        requestId,
        donationId: fresh.donationId,
        donorId: fresh.donorId,
        donorName: fresh.donorName,
        foodName: fresh.foodName,
        unit: fresh.unit,
        receiverId: params.ngo.userId,
        ngoName: params.ngo.organizationName,
        requestedQuantity: Number(params.requestedQuantity),
        approvedQuantity: 0,
        collectionNotes: params.collectionNotes.trim().slice(0, 300),
        requestStatus: 'Pending',
        pickupCodeHash,
        pickupCodeDisplay: pickupCode,
        requestedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (fresh.status === 'Available') {
        tx.update(donationRef, {
          status: 'Requested',
          updatedAt: serverTimestamp(),
        });
      }
    });

    await createNotification({
      userId: params.donation.donorId,
      title: 'New NGO Collection Request',
      message: `${params.ngo.organizationName} requested ${params.requestedQuantity} ${params.donation.unit} of "${params.donation.foodName}".`,
      type: 'request',
      targetView: 'requests',
    });

    return { requestId, pickupCode };
  } catch (err) {
    if (err instanceof Error && !err.message.toLowerCase().includes('permission')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `requests/${requestId}`);
  }
}

export async function donorHandleRequestTransaction(params: {
  request: DonationRequest;
  action: 'accept' | 'reject' | 'ready' | 'complete';
}) {
  const reqRef = doc(db, 'requests', params.request.requestId);
  const donRef = doc(db, 'donations', params.request.donationId);

  try {
    await runTransaction(db, async (tx) => {
      const reqSnap = await tx.get(reqRef);
      const donSnap = await tx.get(donRef);
      if (!reqSnap.exists() || !donSnap.exists()) {
        throw new Error('Request or donation record not found.');
      }
      const reqData = reqSnap.data() as DonationRequest;
      const donData = donSnap.data() as FoodDonation;

      if (params.action === 'accept') {
        if (reqData.requestedQuantity > donData.availableQuantity) {
          throw new Error(
            `Insufficient remaining quantity (${donData.availableQuantity} ${donData.unit} left).`
          );
        }
        const remaining = donData.availableQuantity - reqData.requestedQuantity;
        tx.update(reqRef, {
          requestStatus: 'Accepted',
          approvedQuantity: reqData.requestedQuantity,
          updatedAt: serverTimestamp(),
        });
        tx.update(donRef, {
          availableQuantity: remaining,
          status: remaining === 0 ? 'Accepted' : 'Available',
          updatedAt: serverTimestamp(),
        });
      } else if (params.action === 'reject') {
        tx.update(reqRef, {
          requestStatus: 'Rejected',
          approvedQuantity: 0,
          updatedAt: serverTimestamp(),
        });
        if (donData.status === 'Requested' && donData.availableQuantity > 0) {
          tx.update(donRef, {
            status: 'Available',
            updatedAt: serverTimestamp(),
          });
        }
      } else if (params.action === 'ready') {
        tx.update(reqRef, {
          requestStatus: 'Ready for Pickup',
          updatedAt: serverTimestamp(),
        });
        if (donData.availableQuantity === 0) {
          tx.update(donRef, {
            status: 'Ready for Pickup',
            updatedAt: serverTimestamp(),
          });
        }
      } else if (params.action === 'complete') {
        tx.update(reqRef, {
          requestStatus: 'Completed',
          updatedAt: serverTimestamp(),
        });
        if (donData.availableQuantity === 0) {
          tx.update(donRef, {
            status: 'Completed',
            updatedAt: serverTimestamp(),
          });
        }
      }
    });

    const msgMap: Record<typeof params.action, { title: string; msg: string }> = {
      accept: {
        title: 'Food Request Accepted',
        msg: `${params.request.donorName} accepted your request for "${params.request.foodName}".`,
      },
      reject: {
        title: 'Food Request Declined',
        msg: `${params.request.donorName} could not fulfill your request for "${params.request.foodName}".`,
      },
      ready: {
        title: 'Food Ready for Pickup',
        msg: `"${params.request.foodName}" is packed and ready for collection. Use your 6-digit pickup code on arrival.`,
      },
      complete: {
        title: 'Donation Marked Completed',
        msg: `Redistribution of "${params.request.foodName}" is marked completed. Thank you!`,
      },
    };

    await createNotification({
      userId: params.request.receiverId,
      title: msgMap[params.action].title,
      message: msgMap[params.action].msg,
      type: 'status',
      targetView: 'requests',
    });
  } catch (err) {
    if (err instanceof Error && !err.message.toLowerCase().includes('permission')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `requests/${params.request.requestId}`);
  }
}

export async function ngoConfirmCollectionTransaction(params: {
  request: DonationRequest;
  enteredCode: string;
  markCompleted?: boolean;
}) {
  const hashed = await hashPickupCode(params.enteredCode);
  if (hashed !== params.request.pickupCodeHash) {
    throw new Error('Invalid 6-digit pickup verification code.');
  }

  const reqRef = doc(db, 'requests', params.request.requestId);
  const donRef = doc(db, 'donations', params.request.donationId);
  const nextStatus: RequestStatus = params.markCompleted ? 'Completed' : 'Collected';

  try {
    await runTransaction(db, async (tx) => {
      const donSnap = await tx.get(donRef);
      tx.update(reqRef, {
        requestStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      if (donSnap.exists()) {
        const donData = donSnap.data() as FoodDonation;
        if (donData.availableQuantity === 0) {
          tx.update(donRef, {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
        }
      }
    });

    await createNotification({
      userId: params.request.donorId,
      title: nextStatus === 'Completed' ? 'Distribution Completed' : 'Pickup Confirmed',
      message: `${params.request.ngoName} confirmed collection of "${params.request.foodName}" using the pickup verification code.`,
      type: 'status',
      targetView: 'requests',
    });
  } catch (err) {
    if (err instanceof Error && !err.message.toLowerCase().includes('permission')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `requests/${params.request.requestId}`);
  }
}

export async function submitDonorReview(params: {
  donationId: string;
  requestId: string;
  donorId: string;
  receiverId: string;
  ngoName: string;
  rating: number;
  comment: string;
}) {
  const reviewId = makeId('rev');
  try {
    await setDoc(doc(db, 'reviews', reviewId), {
      reviewId,
      donationId: params.donationId,
      requestId: params.requestId,
      donorId: params.donorId,
      receiverId: params.receiverId,
      ngoName: params.ngoName.slice(0, 120),
      rating: Math.max(1, Math.min(5, Math.round(params.rating))),
      comment: params.comment.trim().slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reviews/${reviewId}`);
  }
}

export async function saveAiVerificationLog(
  log: Omit<AiVerificationLog, 'verificationId' | 'createdAt'>
): Promise<string> {
  const verificationId = makeId('aiv');
  try {
    await setDoc(doc(db, 'ai_verifications', verificationId), {
      ...log,
      verificationId,
      createdAt: serverTimestamp(),
    });
    return verificationId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `ai_verifications/${verificationId}`);
  }
}

export async function submitUserReport(params: {
  reportedBy: string;
  reportedUserId?: string;
  donationId?: string;
  reason: string;
}) {
  const reportId = makeId('rep');
  try {
    await setDoc(doc(db, 'reports', reportId), {
      reportId,
      reportedBy: params.reportedBy,
      reportedUserId: (params.reportedUserId || '').slice(0, 128),
      donationId: (params.donationId || '').slice(0, 128),
      reason: params.reason.trim().slice(0, 500),
      status: 'Open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
  }
}

export async function adminSetUserStatus(uid: string, accountStatus: 'active' | 'suspended') {
  try {
    await updateDoc(doc(db, 'users', uid), {
      accountStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminUpdateReportStatus(
  reportId: string,
  status: 'Open' | 'Investigating' | 'Resolved' | 'Dismissed'
) {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function adminMarkDonationExpiredOrRemove(
  donationId: string,
  action: 'expire' | 'delete'
) {
  try {
    if (action === 'delete') {
      await deleteDoc(doc(db, 'donations', donationId));
    } else {
      await updateDoc(doc(db, 'donations', donationId), {
        status: 'Expired',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `donations/${donationId}`);
  }
}

export async function adminPostAnnouncement(
  createdBy: string,
  title: string,
  message: string,
  severity: 'info' | 'warning'
) {
  const announcementId = makeId('ann');
  try {
    await setDoc(doc(db, 'announcements', announcementId), {
      announcementId,
      title: title.trim().slice(0, 120),
      message: message.trim().slice(0, 500),
      severity,
      createdBy,
      createdAt: serverTimestamp(),
    } satisfies Omit<PlatformAnnouncement, 'createdAt'> & { createdAt: any });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `announcements/${announcementId}`);
  }
}

export async function markExpiredDonationsBatch(donations: FoodDonation[], currentUserUid: string, isAdmin: boolean) {
  const now = Date.now();
  const expiredOnes = donations.filter(
    (d) =>
      ['Available', 'Requested'].includes(d.status) &&
      new Date(d.pickupDeadline).getTime() <= now &&
      (isAdmin || d.donorId === currentUserUid)
  );
  if (expiredOnes.length === 0) return;

  const batch = writeBatch(db);
  for (const d of expiredOnes.slice(0, 20)) {
    batch.update(doc(db, 'donations', d.donationId), {
      status: 'Expired',
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    console.warn('Expiry sweep skipped due to permission/network state:', err);
  }
}

export async function seedKarachiPilotData(donor: UserPublicProfile) {
  const now = Date.now();
  const hoursFromNow = (h: number) => new Date(now + h * 3600 * 1000).toISOString();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

  const samples: Array<
    Omit<FoodDonation, 'donationId' | 'donorId' | 'donorName' | 'createdAt' | 'updatedAt'>
  > = [
    {
      foodName: 'Saffron Chicken Biryani Trays',
      description:
        'Unopened stainless catering trays from an afternoon corporate luncheon near I.I. Chundrigar Road. Packed warm in food-grade foil pans.',
      category: 'Catering Surplus',
      foodType: 'Non-Vegetarian',
      images: ['/src/assets/images/food_biryani_catering_1795889112396.jpg'],
      totalQuantity: 45,
      availableQuantity: 45,
      estimatedKg: 20.3,
      unit: 'portions',
      allowPartial: true,
      preparationDate: hoursAgo(2),
      expiryDate: hoursFromNow(8),
      pickupDeadline: hoursFromNow(5),
      foodCondition: 'Freshly Prepared',
      storageRequirements: 'Keep warm above 60°C or refrigerate within 2 hours',
      allergens: 'Dairy (yogurt marinade), spices',
      latitude: 24.8546,
      longitude: 67.0011,
      address: 'Aiwan-e-Tijarat Road, near SMIU Campus, Saddar Town, Karachi',
      cityArea: 'Saddar / I.I. Chundrigar',
      status: 'Available',
      aiAdvisoryLabel: 'Clear Visual Check (Advisory Only)',
    },
    {
      foodName: 'Artisan Sourdough & Naan Crates',
      description:
        'Same-day baked loaves, whole-wheat flatbreads, and croissants surplus from closing hour at Clifton Block 4 bakery.',
      category: 'Bakery & Bread',
      foodType: 'Bakery',
      images: ['/src/assets/images/food_artisan_bakery_1795889112782.jpg'],
      totalQuantity: 18,
      availableQuantity: 18,
      estimatedKg: 18,
      unit: 'kg',
      allowPartial: true,
      preparationDate: hoursAgo(5),
      expiryDate: hoursFromNow(36),
      pickupDeadline: hoursFromNow(10),
      foodCondition: 'Same-Day Surplus',
      storageRequirements: 'Dry ventilated crates at room temperature',
      allergens: 'Wheat gluten, sesame, butter',
      latitude: 24.8138,
      longitude: 67.0299,
      address: 'Marine Promenade, Clifton Block 4, Karachi',
      cityArea: 'Clifton Block 4',
      status: 'Available',
      aiAdvisoryLabel: 'Clear Visual Check (Advisory Only)',
    },
    {
      foodName: 'Surplus Tomatoes, Spinach & Mangoes',
      description:
        'Fresh Grade-B supermarket produce crates sorted this morning: vine tomatoes, spinach bunches, bell peppers, and Sindhri mangoes.',
      category: 'Fresh Produce',
      foodType: 'Vegan',
      images: ['/src/assets/images/food_fresh_produce_1795889112527.jpg'],
      totalQuantity: 12,
      availableQuantity: 12,
      estimatedKg: 26.4,
      unit: 'boxes',
      allowPartial: true,
      preparationDate: hoursAgo(4),
      expiryDate: hoursFromNow(48),
      pickupDeadline: hoursFromNow(1.5),
      foodCondition: 'Dry/Packaged',
      storageRequirements: 'Cool shaded transport; wash before preparation',
      allergens: 'None',
      latitude: 24.918,
      longitude: 67.0971,
      address: 'Main Rashid Minhas Road, Gulshan-e-Iqbal Block 13, Karachi',
      cityArea: 'Gulshan-e-Iqbal',
      status: 'Available',
      aiAdvisoryLabel: 'Clear Visual Check (Advisory Only)',
    },
    {
      foodName: 'Chilled Dairy & Sealed Lunch Boxes',
      description:
        'Sealed vegetarian meal bowls and chilled pasteurized milk and yogurt bottles with intact factory seals.',
      category: 'Dairy & Packed',
      foodType: 'Dairy',
      images: ['/src/assets/images/food_dairy_packed_1795889113511.jpg'],
      totalQuantity: 30,
      availableQuantity: 30,
      estimatedKg: 18,
      unit: 'packets',
      allowPartial: false,
      preparationDate: hoursAgo(3),
      expiryDate: hoursFromNow(14),
      pickupDeadline: hoursFromNow(4),
      foodCondition: 'Chilled',
      storageRequirements: 'Insulated cooler box (4°C)',
      allergens: 'Milk / Dairy',
      latitude: 24.8719,
      longitude: 67.0598,
      address: 'Tariq Road Commercial Area, PECHS Block 2, Karachi',
      cityArea: 'PECHS / Tariq Road',
      status: 'Available',
      aiAdvisoryLabel: 'Clear Visual Check (Advisory Only)',
    },
  ];

  const batch = writeBatch(db);
  for (const item of samples) {
    const donationId = makeId('don');
    batch.set(doc(db, 'donations', donationId), {
      ...item,
      donationId,
      donorId: donor.uid,
      donorName: donor.fullName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'donations/seed');
  }
}
