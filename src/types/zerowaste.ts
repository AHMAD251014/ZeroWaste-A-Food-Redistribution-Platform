export type UserRole = 'donor' | 'ngo' | 'admin';

export type AccountStatus = 'active' | 'suspended';

export type NgoVerificationStatus = 'pending' | 'verified' | 'rejected';

export type FoodCategory =
  | 'Cooked Meals'
  | 'Bakery & Breads'
  | 'Fresh Produce'
  | 'Dairy & Chilled'
  | 'Dry Rations';

export type FoodType = 'Vegetarian' | 'Non-Vegetarian' | 'Mixed' | 'Bakery' | 'Dairy';

export type QuantityUnit = 'kg' | 'portions' | 'boxes' | 'packets';

export type DonationStatus =
  | 'Available'
  | 'Requested'
  | 'Accepted'
  | 'Ready for Pickup'
  | 'Collected'
  | 'Completed'
  | 'Rejected'
  | 'Expired'
  | 'Cancelled';

export type RequestStatus =
  | 'Requested'
  | 'Accepted'
  | 'Ready for Pickup'
  | 'Collected'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled';

export type ReportCategory =
  | 'Food Safety / Spoilage'
  | 'Expired Listing'
  | 'No-Show / Collection Issue'
  | 'Fraud / Misrepresentation'
  | 'General Feedback';

export type ReportStatus = 'Open' | 'Under Review' | 'Resolved' | 'Dismissed';

export type AiAdvisoryStatus =
  | 'Category Identified - Advisory Only'
  | 'Possible Spoilage Indicator'
  | 'Image Quality Insufficient'
  | 'Manual Inspection Required';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  role: UserRole;
  organizationType?: string;
  address?: string;
  area?: string;
  city?: string;
  accountStatus: AccountStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NgoProfile {
  ngoId: string;
  userId: string;
  organizationName: string;
  registrationNumber: string;
  contactPhone: string;
  contactEmail: string;
  documentSummary?: string;
  documentFileName?: string;
  address: string;
  area: string;
  latitude: number;
  longitude: number;
  serviceRadiusKm: number;
  verificationStatus: NgoVerificationStatus;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Donation {
  donationId: string;
  donorId: string;
  donorName: string;
  donorOrgType: string;
  foodName: string;
  description: string;
  category: FoodCategory;
  foodType: FoodType;
  imageUrl?: string;
  totalQuantity: number;
  availableQuantity: number;
  unit: QuantityUnit;
  allowPartial: boolean;
  preparationTime: string;
  expiryTime: string;
  pickupDeadline: string;
  storageRequirements?: string;
  allergens?: string;
  address: string;
  area: string;
  city: string;
  latitude: number;
  longitude: number;
  status: DonationStatus;
  aiVerificationSummary?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isSample?: boolean;
}

export interface FoodRequest {
  requestId: string;
  donationId: string;
  foodName: string;
  donorId: string;
  donorName: string;
  receiverId: string;
  receiverOrgName: string;
  requestedQuantity: number;
  approvedQuantity: number;
  unit: string;
  collectionNotes?: string;
  requestStatus: RequestStatus;
  pickupCode?: string;
  requestedAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  notificationId: string;
  userId: string;
  title: string;
  message: string;
  type: 'request' | 'status' | 'expiry' | 'verification' | 'announcement';
  isRead: boolean;
  targetView?: string;
  createdAt?: unknown;
}

export interface DonorReview {
  reviewId: string;
  donationId: string;
  donorId: string;
  receiverId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export interface IncidentReport {
  reportId: string;
  reportedBy: string;
  reporterName: string;
  reporterEmail?: string;
  category: ReportCategory;
  targetType: 'donation' | 'user' | 'platform';
  targetId?: string;
  targetLabel?: string;
  description: string;
  locationArea?: string;
  status: ReportStatus;
  adminResolution?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiVerificationRecord {
  verificationId: string;
  userId: string;
  donationTitle?: string;
  predictedCategory: string;
  spoilageIndicators: string;
  advisoryStatus: AiAdvisoryStatus;
  confidence: number;
  disclaimer: string;
  reviewStatus: 'Pending Review' | 'Reviewed by Admin';
  createdAt?: unknown;
}

export interface Announcement {
  announcementId: string;
  title: string;
  message: string;
  priority: 'Normal' | 'Urgent';
  createdBy: string;
  createdAt?: unknown;
}

export type AppView =
  | 'explore'
  | 'map'
  | 'donor'
  | 'ngo'
  | 'ai'
  | 'reports'
  | 'analytics'
  | 'admin'
  | 'notifications'
  | 'profile'
  | 'about';

export const FIELD_LIMITS = {
  fullName: 120,
  email: 180,
  phone: 40,
  organizationType: 80,
  organizationName: 150,
  registrationNumber: 80,
  address: 250,
  area: 100,
  city: 80,
  foodName: 140,
  description: 1000,
  storageRequirements: 200,
  allergens: 200,
  collectionNotes: 400,
  comment: 600,
  adminNotes: 500,
  imageUrl: 350000,
} as const;
