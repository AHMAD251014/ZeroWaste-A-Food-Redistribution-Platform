export type UserRole = 'donor' | 'ngo' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type NgoVerificationStatus = 'pending' | 'verified' | 'rejected';

export type FoodCategory =
  | 'Cooked Meals'
  | 'Bakery & Bread'
  | 'Fresh Produce'
  | 'Dairy & Packed'
  | 'Catering Surplus'
  | 'Groceries';

export type FoodType = 'Vegetarian' | 'Non-Vegetarian' | 'Vegan' | 'Dairy' | 'Bakery';
export type QuantityUnit = 'kg' | 'portions' | 'boxes' | 'packets';
export type FoodCondition = 'Freshly Prepared' | 'Same-Day Surplus' | 'Chilled' | 'Dry/Packaged';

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
  | 'Pending'
  | 'Accepted'
  | 'Ready for Pickup'
  | 'Collected'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled';

export type NotificationType = 'request' | 'status' | 'expiry' | 'verification' | 'announcement';

export interface UserPublicProfile {
  uid: string;
  fullName: string;
  role: UserRole;
  organizationType?: string;
  city?: string;
  profileImage?: string;
  accountStatus: AccountStatus;
  ratingAverage?: number;
  ratingCount?: number;
  createdAt: any;
  updatedAt: any;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone?: string;
  address?: string;
  updatedAt: any;
}

export interface NgoProfile {
  ngoId: string;
  userId: string;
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
  verificationStatus: NgoVerificationStatus;
  adminNote?: string;
  verifiedAt?: any;
  createdAt: any;
  updatedAt: any;
}

export interface FoodDonation {
  donationId: string;
  donorId: string;
  donorName: string;
  foodName: string;
  description: string;
  category: FoodCategory;
  foodType: FoodType;
  images: string[];
  totalQuantity: number;
  availableQuantity: number;
  estimatedKg?: number;
  unit: QuantityUnit;
  allowPartial: boolean;
  preparationDate: string;
  expiryDate: string;
  pickupDeadline: string;
  foodCondition: FoodCondition;
  storageRequirements?: string;
  allergens?: string;
  latitude: number;
  longitude: number;
  address: string;
  cityArea?: string;
  status: DonationStatus;
  aiAdvisoryLabel?: string;
  createdAt: any;
  updatedAt: any;
}

export interface DonationRequest {
  requestId: string;
  donationId: string;
  donorId: string;
  donorName: string;
  foodName: string;
  unit: QuantityUnit;
  receiverId: string;
  ngoName: string;
  requestedQuantity: number;
  approvedQuantity: number;
  collectionNotes?: string;
  requestStatus: RequestStatus;
  pickupCodeHash: string;
  pickupCodeDisplay?: string;
  requestedAt: any;
  updatedAt: any;
}

export interface NotificationItem {
  notificationId: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  targetView?: string;
  isRead: boolean;
  createdAt: any;
}

export interface DonorReview {
  reviewId: string;
  donationId: string;
  requestId: string;
  donorId: string;
  receiverId: string;
  ngoName: string;
  rating: number;
  comment: string;
  createdAt: any;
}

export interface AiVerificationLog {
  verificationId: string;
  donationId?: string;
  userId: string;
  foodNameHint?: string;
  predictedCategory: string;
  spoilageIndicators: string[];
  visualObservations?: string;
  confidence: number;
  reviewStatus:
    | 'Clear Visual Check (Advisory Only)'
    | 'Manual Inspection Recommended'
    | 'Image Quality Insufficient'
    | 'Admin Reviewed';
  createdAt: any;
}

export interface UserReport {
  reportId: string;
  reportedBy: string;
  reportedUserId?: string;
  donationId?: string;
  reason: string;
  status: 'Open' | 'Investigating' | 'Resolved' | 'Dismissed';
  createdAt: any;
  updatedAt: any;
}

export interface PlatformAnnouncement {
  announcementId: string;
  title: string;
  message: string;
  severity: 'info' | 'warning';
  createdBy: string;
  createdAt: any;
}

export const FOOD_CATEGORIES: FoodCategory[] = [
  'Cooked Meals',
  'Bakery & Bread',
  'Fresh Produce',
  'Dairy & Packed',
  'Catering Surplus',
  'Groceries',
];

export const FOOD_TYPES: FoodType[] = [
  'Vegetarian',
  'Non-Vegetarian',
  'Vegan',
  'Dairy',
  'Bakery',
];

export const QUANTITY_UNITS: QuantityUnit[] = ['kg', 'portions', 'boxes', 'packets'];

export const FOOD_CONDITIONS: FoodCondition[] = [
  'Freshly Prepared',
  'Same-Day Surplus',
  'Chilled',
  'Dry/Packaged',
];

export const DONOR_ORG_TYPES = [
  'Restaurant',
  'Wedding Hall / Banquet',
  'Bakery / Patisserie',
  'Supermarket / Grocer',
  'Hotel / Catering',
  'Individual Household',
];

export const BOOTSTRAP_ADMIN_EMAIL = 'ahmadmalikqqq380@gmail.com';
export const DEFAULT_CENTER = { lat: 24.8546, lng: 67.0011 }; // SMIU / Karachi center

export const GENERATED_FOOD_IMAGES: Record<FoodCategory, string> = {
  'Cooked Meals': '/src/assets/images/food_biryani_catering_1795889112396.jpg',
  'Catering Surplus': '/src/assets/images/food_biryani_catering_1795889112396.jpg',
  'Bakery & Bread': '/src/assets/images/food_artisan_bakery_1795889112782.jpg',
  'Fresh Produce': '/src/assets/images/food_fresh_produce_1795889112527.jpg',
  'Dairy & Packed': '/src/assets/images/food_dairy_packed_1795889113511.jpg',
  Groceries: '/src/assets/images/food_fresh_produce_1795889112527.jpg',
};
