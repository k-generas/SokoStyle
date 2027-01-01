import type { Timestamp } from 'firebase/firestore';

export type BusinessCategory =
  | 'barbershop'
  | 'hair_salon'
  | 'beauty_salon'
  | 'nail_studio'
  | 'spa'
  | 'other';

export type BusinessStructure = 'independent' | 'single_branch' | 'multi_branch';

export type OfferingsMode = 'services' | 'products' | 'both';

export interface BusinessLocationMeta {
  province?: string;
  district?: string;
  sector?: string;
  cell?: string;
  village?: string;
  landmark?: string;
}

export type BusinessStatus =
  | 'setup'
  | 'active'
  | 'temporarily_closed'
  | 'suspended'
  | 'archived';

export type BranchStatus =
  | 'draft'
  | 'active'
  | 'temporarily_closed'
  | 'suspended'
  | 'archived';

export type EntryMethod =
  | 'walk_in'
  | 'staff_registration'
  | 'qr_code'
  | 'public_booking_link'
  | 'phone_registration'
  | 'whatsapp_assisted';

export type QueueOrganization = 'shared' | 'per_staff' | 'per_service';
export type QueueAllocation = 'fifo' | 'next_available' | 'manual';
export type StaffPreference = 'no_preference' | 'customer_requests_staff';
export type AssignmentControl = 'automatic' | 'receptionist' | 'assigned_staff';
export type QueueVisibility = 'private' | 'public_position';
export type CustomerIdentification = 'name' | 'name_optional_phone' | 'anonymous_ticket';
export type SkipPolicy = 'skip' | 'hold' | 'requeue' | 'cancel';
export type QueueClosingPolicy = 'stop_new_finish_existing';

export type AppointmentMode = 'disabled' | 'appointments_only' | 'hybrid';

export type PaymentMethod =
  | 'mtn_momo'
  | 'airtel_money'
  | 'cash'
  | 'card'
  | 'bank_transfer';

export type ResourceType = 'none' | 'chair' | 'station' | 'room' | 'equipment';

export type BusinessRole =
  | 'owner'
  | 'business_manager'
  | 'branch_manager'
  | 'receptionist'
  | 'staff'
  | 'accountant';

export type PermissionKey =
  | 'view_business_profile'
  | 'edit_business_identity'
  | 'create_branch'
  | 'edit_branch_settings'
  | 'archive_branch'
  | 'manage_users'
  | 'assign_branch_staff'
  | 'change_template'
  | 'edit_branch_workflow'
  | 'manage_services'
  | 'view_config_history';

export type LockableConfigKey =
  | 'entryMethods'
  | 'queue.organization'
  | 'queue.allocation'
  | 'queue.assignmentControl'
  | 'queue.visibility'
  | 'queue.priorityEnabled'
  | 'appointments.mode'
  | 'appointments.slotIntervalMinutes'
  | 'appointments.confirmationRequired'
  | 'operations.paymentMethods'
  | 'operations.receiptEnabled';

export interface QueueConfig {
  enabled: boolean;
  organization: QueueOrganization;
  allocation: QueueAllocation;
  staffPreference: StaffPreference;
  assignmentControl: AssignmentControl;
  visibility: QueueVisibility;
  customerIdentification: CustomerIdentification;
  skipPolicy: SkipPolicy;
  closingPolicy: QueueClosingPolicy;
  priorityEnabled: boolean;
}

export interface AppointmentConfig {
  mode: AppointmentMode;
  slotIntervalMinutes: number;
  minAdvanceMinutes: number;
  maxAdvanceDays: number;
  cancellationHours: number;
  lateArrivalGraceMinutes: number;
  bufferMinutes: number;
  confirmationRequired: boolean;
  depositRequired: boolean;
  depositPercent: number;
  depositMode?: 'percent' | 'fixed';
  depositAmountRwf?: number;
  depositMomoNumber?: string;
  depositNote?: string;
  freeConsultationEnabled?: boolean;
  freeConsultationMinutes?: number;
}

export interface OperationsConfig {
  notificationsSms: boolean;
  notificationsWhatsapp: boolean;
  notificationsEmail: boolean;
  paymentMethods: PaymentMethod[];
  receiptEnabled: boolean;
  receiptFooter: string;
  breakWindowLabel: string;
  requireWorkstationForAssignedServices: boolean;
}

export interface OperationalConfig {
  entryMethods: EntryMethod[];
  queue: QueueConfig;
  appointments: AppointmentConfig;
  operations: OperationsConfig;
  lockedKeys: LockableConfigKey[];
}

export interface DayHours {
  open: string;
  close: string;
  closed: boolean;
}

export type WeeklyHours = Record<
  'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun',
  DayHours
>;

export interface BranchClosure {
  id: string;
  startsAt: string;
  endsAt: string;
  reason: string;
}

export interface BranchServiceOverride {
  enabled: boolean;
  priceRwfOverride: number | null;
}

export interface BranchConfigOverrides {
  entryMethods?: EntryMethod[];
  queue?: Partial<QueueConfig>;
  appointments?: Partial<AppointmentConfig>;
  operations?: Partial<OperationsConfig>;
}

export interface BranchDisplayPrefs {
  showQueueDisplay: boolean;
  showEstimatedWait: boolean;
  language: 'en' | 'rw' | 'fr';
}

export interface StorefrontSettings {
  published: boolean;
  marketplaceVisible: boolean;
  showPricesPublicly: boolean;
  showStaffPublicly: boolean;
  showGalleryPublicly: boolean;
  showProductsPublicly?: boolean;
  showReviewsPublicly: boolean;
  showOffersPublicly: boolean;
  requireStaffSelection: boolean;
}

export type WebsiteTemplateId =
  | 'glow_beauty'
  | 'salon_manifest'
  | 'sunset_beauty'
  | 'pro_barber_dark'
  | 'bond_navy'
  | 'viva_looks'
  | 'lotus_pink'
  | 'gold_atelier'
  | 'terracotta_care'
  | 'magenta_express'
  | 'urban_gold_dark'
  | 'lavender_studio'
  | 'modern_salon'
  | 'luxury_beauty'
  | 'barbershop'
  | 'nail_studio'
  | 'independent_stylist';

export type WebsiteSectionId =
  | 'hero'
  | 'intro'
  | 'services'
  | 'products'
  | 'gallery'
  | 'why_choose'
  | 'team'
  | 'reviews'
  | 'offers'
  | 'hours'
  | 'location'
  | 'contact'
  | 'socials'
  | 'cta_banner'
  | 'custom_info';

export type StorePageKey =
  | 'home'
  | 'services'
  | 'products'
  | 'gallery'
  | 'about'
  | 'team'
  | 'offers'
  | 'reviews'
  | 'contact';

export interface WebsiteSectionConfig {
  id: WebsiteSectionId;
  enabled: boolean;
  title?: string;
  subtitle?: string;
  body?: string;
  imageUrl?: string;
}

export interface WebsiteNavItemConfig {
  page: StorePageKey;
  label: string;
  visible: boolean;
}

export interface WebsiteConfig {
  templateId: WebsiteTemplateId;
  websiteTitle?: string;
  faviconUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  accentSecondaryColor?: string;
  accentTextColor?: string;
  bgColor?: string;
  surfaceColor?: string;
  mutedTextColor?: string;
  themeMode?: 'light' | 'dark';
  heroLayout?: 'split' | 'full_cover' | 'centered_editorial' | 'card_sheet';
  serviceLayout?: 'cards' | 'rows' | 'toggle_list';
  quickActionsBar?: boolean;
  audienceType?: 'business' | 'individual';
  fontPairing?: 'modern' | 'editorial' | 'minimal' | 'bold';
  buttonStyle?: 'pill' | 'rounded' | 'sharp';
  cardStyle?: 'soft' | 'bordered' | 'flat';
  heroBadge?: string;
  heroTrustPills?: string[];
  heroCollageEnabled?: boolean;
  socialProofLabel?: string;
  homepageServicesCount?: number;
  homepageProductsCount?: number;
  whyChooseTitle?: string;
  whyChooseSubtitle?: string;
  whyChooseItems?: Array<{ icon: string; title: string; description: string }>;
  ctaBannerTitle?: string;
  ctaBannerSubtitle?: string;
  ctaBannerButtonLabel?: string;
  footerTheme?: 'light' | 'dark';
  footerTagline?: string;
  sections: WebsiteSectionConfig[];
  navigation: WebsiteNavItemConfig[];
  pageHeaders?: Partial<Record<StorePageKey, { title?: string; subtitle?: string }>>;
  publishedAt?: string;
}

export type PlanId = 'free' | 'starter' | 'growth' | 'multi_branch';
export type PlanStatus = 'active' | 'trial' | 'pending_payment' | 'past_due';

export interface PublicOrderLookup {
  orderCode: string;
  businessId: string;
  businessName: string;
  businessPhone?: string;
  itemCount: number;
  itemsSummary: string;
  subtotalAmount: number;
  currency: string;
  fulfillmentType: 'pickup' | 'delivery';
  status: OrderStatus;
  updatedAt?: Timestamp | null;
}

export interface PlatformGlobalConfig {
  id: string;
  countryAvailability: Record<string, 'live' | 'beta' | 'coming_soon'>;
  enabledLanguages: string[];
  extraReservedSubdomains: string[];
  updatedByUid?: string;
  updatedAt?: Timestamp | null;
}

export interface BusinessRecord {
  id: string;
  ownerId: string;
  name: string;
  category: BusinessCategory;
  businessSubcategory?: string;
  businessStructure?: BusinessStructure;
  offeringsMode?: OfferingsMode;
  locationMeta?: BusinessLocationMeta;
  status: BusinessStatus;
  planId?: PlanId;
  planStatus?: PlanStatus;
  planBillingNote?: string;
  description?: string;
  phone: string;
  whatsappPhone?: string;
  email?: string;
  country: string;
  currency: string;
  timezone: string;
  website?: string;
  logoUrl?: string;
  coverImageUrl?: string;
  brandColor?: string;
  storefrontSlug?: string;
  customDomain?: string;
  customDomainStatus?: DomainConnectionStatus;
  customDomainToken?: string;
  preferredDomainMode?: 'platform' | 'subdomain' | 'custom';
  publicLanguages?: Array<'en' | 'rw' | 'fr' | 'sw'>;
  instagramUrl?: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  announcement?: string;
  bookingPolicy?: string;
  galleryUrls?: string[];
  galleryCategories?: string[];
  serviceCategories?: string[];
  storefrontSettings?: StorefrontSettings;
  websiteConfig?: WebsiteConfig;
  websiteDraft?: WebsiteConfig;
  hostSalonName?: string;
  hostSalonSlug?: string;
  chairRentalNote?: string;
  templateId: string;
  templateVersion: number;
  configVersion: number;
  onboardingStep: number;
  onboardingCompleted: boolean;
  config: OperationalConfig;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BranchRecord {
  id: string;
  businessId: string;
  code: string;
  name: string;
  district: string;
  address: string;
  phone: string;
  mapEmbedUrl?: string;
  status: BranchStatus;
  copyDefaults: boolean;
  configVersion: number;
  hours: WeeklyHours;
  closures: BranchClosure[];
  configOverrides: BranchConfigOverrides;
  serviceOverrides: Record<string, BranchServiceOverride>;
  displayPrefs: BranchDisplayPrefs;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type ServicePricingModel =
  | 'fixed'
  | 'starting_from'
  | 'range'
  | 'variable'
  | 'consultation'
  | 'custom_quote';

export type ServiceStatus =
  | 'active'
  | 'inactive'
  | 'draft'
  | 'unavailable'
  | 'archived';

export interface ServiceOption {
  id: string;
  group: string;
  label: string;
  priceDeltaRwf: number;
  durationDeltaMinutes: number;
}

export interface ServiceRecord {
  id: string;
  businessId: string;
  name: string;
  category: string;
  description?: string;
  imageUrl?: string;
  additionalImageUrls?: string[];
  durationMinutes: number;
  bufferMinutes: number;
  priceRwf: number;
  priceMaxRwf?: number;
  pricingModel?: ServicePricingModel;
  options?: ServiceOption[];
  preparationNote?: string;
  bookingPolicyNote?: string;
  availableBranchIds?: string[];
  availableStaffIds?: string[];
  sortOrder?: number;
  isPackage?: boolean;
  includedServiceNames?: string[];
  requiresResource: boolean;
  resourceType: ResourceType;
  status: ServiceStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ProductRecord {
  id: string;
  businessId: string;
  name: string;
  category: string;
  description?: string;
  imageUrl?: string;
  priceRwf: number;
  compareAtPriceRwf?: number;
  askPriceOnWhatsApp?: boolean;
  variantLabel?: string;
  variants?: string[];
  stockQty: number;
  status: 'active' | 'archived';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type GalleryStatus = 'draft' | 'pending_review' | 'published' | 'private';

export interface GalleryItemRecord {
  id: string;
  businessId: string;
  imageUrl: string;
  mediaType?: 'image' | 'video';
  videoUrl?: string;
  videoDurationSec?: number;
  title?: string;
  caption?: string;
  altText?: string;
  suggestedFilename?: string;
  category: string;
  serviceId?: string;
  serviceName?: string;
  staffId?: string;
  staffName?: string;
  branchId?: string;
  branchName?: string;
  status: GalleryStatus;
  featured: boolean;
  customerConsentConfirmed: boolean;
  sortOrder: number;
  uploadedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PublicGalleryItemSummary {
  id: string;
  imageUrl: string;
  mediaType?: 'image' | 'video';
  videoUrl?: string;
  videoDurationSec?: number;
  title?: string;
  caption?: string;
  altText?: string;
  suggestedFilename?: string;
  category: string;
  serviceId?: string;
  serviceName?: string;
  staffName?: string;
  branchId?: string;
  branchName?: string;
  featured: boolean;
  sortOrder: number;
  publishedAt?: string;
}

export type OrderStatus = 'pending' | 'confirmed' | 'ready' | 'completed' | 'cancelled';

export interface OrderItem {
  productId: string;
  name: string;
  unitPriceRwf: number;
  qty: number;
  lineTotalRwf: number;
}

export interface ProductOrderRecord {
  id: string;
  businessId: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerUid: string;
  items: OrderItem[];
  subtotalRwf: number;
  paymentMethod: PaymentMethod;
  fulfillmentType: 'pickup' | 'delivery';
  deliveryAddress?: string;
  notes?: string;
  status: OrderStatus;
  stockDeducted?: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type StaffAvailabilityStatus =
  | 'available'
  | 'serving'
  | 'on_break'
  | 'unavailable'
  | 'off_duty';

export interface MemberRecord {
  id: string;
  businessId: string;
  name: string;
  email?: string;
  phone: string;
  role: BusinessRole;
  permissions: PermissionKey[];
  branchIds: string[];
  serviceIds: string[];
  status: 'active' | 'invited' | 'inactive' | 'archived';
  availabilityStatus?: StaffAvailabilityStatus;
  commissionRatePercent?: number;
  photoUrl?: string;
  linkedUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ResourceRecord {
  id: string;
  businessId: string;
  branchId: string;
  name: string;
  resourceType: Exclude<ResourceType, 'none'>;
  compatibleServiceIds: string[];
  status: 'active' | 'maintenance' | 'archived';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AuditLogRecord {
  id: string;
  businessId: string;
  scope:
    | 'business'
    | 'branch'
    | 'template'
    | 'member'
    | 'service'
    | 'product'
    | 'gallery'
    | 'order'
    | 'website'
    | 'resource'
    | 'queue'
    | 'appointment'
    | 'payment'
    | 'customer'
    | 'review'
    | 'billing'
    | 'admin';
  scopeId: string;
  scopeName: string;
  version: number;
  changedByUid: string;
  changedByName: string;
  summary: string;
  effectiveAt: string;
  previousValues: Record<string, unknown>;
  newValues: Record<string, unknown>;
  createdAt?: Timestamp | null;
}

export type QueueTicketStatus =
  | 'waiting'
  | 'called'
  | 'in_service'
  | 'completed'
  | 'skipped'
  | 'left'
  | 'no_show'
  | 'cancelled';

export interface QueueTicketRecord {
  id: string;
  businessId: string;
  branchId: string;
  branchName: string;
  ticketCode: string;
  customerName: string;
  customerPhone: string;
  customerUid: string;
  serviceId: string;
  serviceName: string;
  preferredStaffId: string;
  assignedStaffId?: string;
  assignedStaffName: string;
  entryMethod: EntryMethod;
  status: QueueTicketStatus;
  priceRwf: number;
  notes?: string;
  calledAt?: string;
  startedAt?: string;
  completedAt?: string;
  paymentId?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PublicTicketLookup {
  ticketCode: string;
  businessId: string;
  businessName: string;
  branchName: string;
  serviceName: string;
  assignedStaffName: string;
  status: QueueTicketStatus;
  updatedAt?: Timestamp | null;
}

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'completed'
  | 'no_show'
  | 'cancelled';

export interface AppointmentRecord {
  id: string;
  businessId: string;
  branchId: string;
  branchName: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  customerUid: string;
  serviceId: string;
  serviceName: string;
  assignedStaffName: string;
  scheduledDate: string;
  scheduledTime: string;
  durationMinutes: number;
  priceRwf: number;
  status: AppointmentStatus;
  notes?: string;
  referencePhotos?: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PublicBookingLookup {
  bookingCode: string;
  businessId: string;
  businessName: string;
  branchId: string;
  branchName: string;
  serviceName: string;
  assignedStaffName: string;
  scheduledDate: string;
  scheduledTime: string;
  durationMinutes: number;
  status: AppointmentStatus;
  updatedAt?: Timestamp | null;
}

export interface PublicOfferRecord {
  id: string;
  businessId: string;
  ownerId: string;
  slug: string;
  businessName: string;
  district: string;
  title: string;
  discountLabel: string;
  description: string;
  promoCode: string;
  validUntil: string;
  status: 'active' | 'paused';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PublicBusinessBranchSummary {
  id: string;
  name: string;
  code: string;
  district: string;
  address: string;
  phone?: string;
  mapEmbedUrl?: string;
  status: BranchStatus;
  acceptsWalkIns: boolean;
  acceptsAppointments: boolean;
  slotIntervalMinutes?: number;
  hours?: WeeklyHours;
}

export interface PublicSlotLockRecord {
  id?: string;
  businessId: string;
  branchId: string;
  staffKey: string;
  scheduledDate: string;
  bucketTime: string;
  status: 'booked' | 'blocked';
  bookingCode: string;
  updatedAt?: Timestamp | null;
}

export interface PublicBusinessServiceSummary {
  id: string;
  name: string;
  category: string;
  description?: string;
  imageUrl?: string;
  additionalImageUrls?: string[];
  durationMinutes: number;
  priceRwf: number;
  priceMaxRwf?: number;
  pricingModel?: ServicePricingModel;
  options?: ServiceOption[];
  preparationNote?: string;
  bookingPolicyNote?: string;
  availableBranchIds?: string[];
  availableStaffIds?: string[];
  sortOrder?: number;
  isPackage?: boolean;
  includedServiceNames?: string[];
}

export interface PublicBusinessProductSummary {
  id: string;
  name: string;
  category: string;
  description?: string;
  imageUrl?: string;
  priceRwf: number;
  compareAtPriceRwf?: number;
  askPriceOnWhatsApp?: boolean;
  variantLabel?: string;
  variants?: string[];
  stockQty: number;
}

export interface PublicBusinessRecord {
  businessId: string;
  ownerId: string;
  slug: string;
  name: string;
  category: BusinessCategory;
  status: BusinessStatus;
  planId?: PlanId;
  description?: string;
  primaryDistrict: string;
  currency: string;
  acceptsWalkIns: boolean;
  acceptsAppointments: boolean;
  phone?: string;
  whatsappPhone?: string;
  email?: string;
  website?: string;
  logoUrl?: string;
  coverImageUrl?: string;
  brandColor?: string;
  countryCode?: string;
  storefrontSlug?: string;
  customDomain?: string;
  customDomainStatus?: DomainConnectionStatus;
  preferredDomainMode?: 'platform' | 'subdomain' | 'custom';
  publicLanguages?: Array<'en' | 'rw' | 'fr' | 'sw'>;
  instagramUrl?: string;
  facebookUrl?: string;
  tiktokUrl?: string;
  announcement?: string;
  bookingPolicy?: string;
  galleryUrls?: string[];
  galleryItems?: PublicGalleryItemSummary[];
  galleryCategories?: string[];
  serviceCategories?: string[];
  storefrontSettings?: StorefrontSettings;
  websiteConfig?: WebsiteConfig;
  depositPolicy?: {
    enabled: boolean;
    mode: 'percent' | 'fixed';
    amountRwf: number;
    percent: number;
    momoNumber?: string;
    note?: string;
    freeConsultationEnabled?: boolean;
    freeConsultationMinutes?: number;
  };
  seoMeta?: PublicSeoMeta;
  hostSalonName?: string;
  hostSalonSlug?: string;
  branches: PublicBusinessBranchSummary[];
  services: PublicBusinessServiceSummary[];
  products?: PublicBusinessProductSummary[];
  staffNames: string[];
  staffProfiles?: Array<{ id: string; name: string; role: BusinessRole; serviceIds: string[]; branchIds: string[]; photoUrl?: string }>;
  updatedAt?: Timestamp | null;
}

export interface SupportTicketRecord {
  id: string;
  requesterUid: string;
  requesterName: string;
  requesterType: 'business' | 'customer';
  businessId: string;
  subject: string;
  message: string;
  status: 'open' | 'in_review' | 'resolved' | 'closed';
  resolutionNote: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CustomerActivityRecord {
  id: string;
  userId: string;
  kind: 'queue' | 'booking' | 'order';
  businessId: string;
  businessName: string;
  branchName: string;
  code: string;
  serviceName: string;
  priceRwf: number;
  status: string;
  scheduledLabel: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface FavoriteBusinessRecord {
  userId: string;
  businessId: string;
  slug: string;
  name: string;
  category: BusinessCategory;
  district: string;
  createdAt?: Timestamp | null;
}

export interface BusinessTemplate {
  id: string;
  category: BusinessCategory;
  name: string;
  version: number;
  summary: string;
  imageUrl?: string;
  highlights: string[];
  defaults: OperationalConfig;
  starterServices: Array<{
    name: string;
    category: string;
    durationMinutes: number;
    bufferMinutes: number;
    priceRwf: number;
    requiresResource: boolean;
    resourceType: ResourceType;
  }>;
}

export type ConfigOrigin = 'platform' | 'template' | 'business' | 'branch';

export interface ValidationIssue {
  id: string;
  severity: 'error' | 'warning';
  scope: 'business' | 'branch' | 'service' | 'staff' | 'resource';
  scopeName: string;
  message: string;
  actionHint: string;
}

export interface UserMembershipRecord {
  userId: string;
  businessId: string;
  businessName: string;
  businessCategory: BusinessCategory;
  memberId: string;
  role: BusinessRole;
  permissions: PermissionKey[];
  branchIds: string[];
  status: 'active' | 'revoked';
  updatedAt?: Timestamp | null;
}

export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'revoked';

export interface InvitationRecord {
  id: string;
  businessId: string;
  businessName: string;
  businessCategory: BusinessCategory;
  memberId: string;
  invitedEmail: string;
  invitedName: string;
  role: BusinessRole;
  permissions: PermissionKey[];
  branchIds: string[];
  status: InvitationStatus;
  invitedByUid: string;
  invitedByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PlatformAuditLogRecord {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorName: string;
  action: string;
  targetType: 'business' | 'support_ticket' | 'platform_config' | 'review';
  targetId: string;
  targetName: string;
  reason: string;
  previousValues: Record<string, unknown>;
  newValues: Record<string, unknown>;
  createdAt?: Timestamp | null;
}

export type PaymentStatus = 'paid' | 'partial' | 'unpaid' | 'refunded';

export interface PaymentRecord {
  id: string;
  businessId: string;
  branchId: string;
  branchName: string;
  linkedKind: 'queue' | 'appointment' | 'direct';
  linkedId: string;
  linkedCode: string;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  staffName: string;
  amountChargedRwf: number;
  discountRwf: number;
  amountReceivedRwf: number;
  balanceRwf: number;
  tipRwf?: number;
  commissionRatePercent?: number;
  commissionRwf?: number;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  recordedByUid: string;
  recordedByName: string;
  notes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BusinessCustomerRecord {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  preferredStaffName: string;
  preferencesNote: string;
  visitsCount: number;
  totalSpentRwf: number;
  lastVisitLabel: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PublicReviewRecord {
  id: string;
  businessId: string;
  slug: string;
  branchName: string;
  serviceName: string;
  ticketCode: string;
  authorName: string;
  rating: number;
  comment: string;
  businessReply?: string;
  flagged?: boolean;
  flagReason?: string;
  moderationStatus?: 'visible' | 'hidden';
  verificationType?: 'verified_code' | 'phone' | 'open';
  phoneLast4?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type SubscriptionPlanId = 'free' | 'starter' | 'growth' | 'multi_branch' | 'enterprise';

export type ExpenseCategory =
  | 'rent'
  | 'utilities'
  | 'supplies'
  | 'salaries'
  | 'marketing'
  | 'maintenance'
  | 'transport'
  | 'other';

export interface ExpenseRecord {
  id: string;
  businessId: string;
  branchId?: string;
  branchName?: string;
  category: ExpenseCategory;
  description: string;
  amountRwf: number;
  paymentMethod: PaymentMethod;
  incurredDate: string; // YYYY-MM-DD
  recordedByUid: string;
  recordedByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SupplierRecord {
  id: string;
  businessId: string;
  name: string;
  contactName?: string;
  phone: string;
  email?: string;
  category: string;
  notes?: string;
  status: 'active' | 'archived';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type StockMovementType = 'in' | 'sale' | 'adjustment' | 'damaged';

export interface StockMovementRecord {
  id: string;
  businessId: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  qtyDelta: number;
  resultingQty: number;
  supplierName?: string;
  note?: string;
  recordedByUid: string;
  recordedByName: string;
  createdAt?: Timestamp | null;
}

export interface PosSaleItem {
  kind: 'service' | 'product';
  refId: string;
  name: string;
  unitPriceRwf: number;
  qty: number;
}

export interface PosSaleRecord {
  id: string;
  businessId: string;
  branchId: string;
  branchName: string;
  receiptCode: string;
  customerName: string;
  customerPhone: string;
  staffName: string;
  items: PosSaleItem[];
  subtotalRwf: number;
  discountRwf: number;
  totalRwf: number;
  paymentMethod: PaymentMethod;
  status: 'completed' | 'refunded';
  paymentId?: string;
  cashierUid: string;
  cashierName: string;
  notes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CommissionRuleRecord {
  id: string; // memberId or 'default'
  businessId: string;
  memberId: string;
  memberName: string;
  serviceRatePercent: number;
  productRatePercent: number;
  updatedAt?: Timestamp | null;
}

export interface MarketingCampaignRecord {
  id: string;
  businessId: string;
  title: string;
  channel: 'whatsapp' | 'announcement' | 'qr';
  audience: 'all' | 'returning' | 'inactive';
  message: string;
  discountCode?: string;
  status: 'draft' | 'active' | 'sent';
  recipientCount: number;
  createdByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

// =========================================================
// SokoStyle Search Intelligence (SEO) Types
// =========================================================

export type SeoLang = 'en' | 'rw' | 'fr';

export interface RwandaLocationProfile {
  country: 'Rwanda';
  province?: string;
  district: string;
  sector?: string;
  cell?: string;
  village?: string;
  neighborhood?: string;
  landmark?: string;
}

export interface SeoFaqItem {
  q: string;
  a: string;
}

export interface SeoLocalizedMeta {
  title?: string;
  description?: string;
}

export interface SeoRedirectRule {
  id: string;
  fromPath: string;
  toPath: string;
  statusCode: 301 | 302;
  reason?: string;
  active: boolean;
}

export interface PublicSeoMeta {
  title?: string;
  description?: string;
  canonicalDomain?: string;
  indexingEnabled?: boolean;
  defaultLang?: SeoLang;
  enabledLangs?: SeoLang[];
  location?: RwandaLocationProfile;
  multilingual?: Partial<Record<SeoLang, SeoLocalizedMeta>>;
  redirects?: SeoRedirectRule[];
  faqItems?: SeoFaqItem[];
  ogImageAlt?: string;
}

export interface SeoOpportunityDecision {
  key: string;
  status: 'approved' | 'rejected';
  editedTitle?: string;
  updatedAt: string;
}

export interface SeoSettingsRecord {
  businessId: string;
  canonicalDomain?: string;
  indexingEnabled: boolean;
  robotsAllowAll: boolean;
  defaultLang: SeoLang;
  enabledLangs: SeoLang[];
  metaTitle?: string;
  metaDescription?: string;
  ogImageAlt?: string;
  focusKeywords: string[];
  location?: RwandaLocationProfile;
  multilingual?: Partial<Record<SeoLang, SeoLocalizedMeta>>;
  faqItems?: SeoFaqItem[];
  redirects: SeoRedirectRule[];
  autoSyncEnabled: boolean;
  searchConsoleProperty?: string;
  searchConsoleConnected: boolean;
  opportunityDecisions?: Record<string, SeoOpportunityDecision>;
  updatedByUid: string;
  updatedAt?: Timestamp | null;
}

export type SeoIssueSeverity = 'critical' | 'warning' | 'info';
export type SeoIssueCategory =
  | 'technical'
  | 'content'
  | 'metadata'
  | 'image'
  | 'local'
  | 'schema'
  | 'links'
  | 'multilingual';

export interface SeoAuditIssue {
  id: string;
  severity: SeoIssueSeverity;
  category: SeoIssueCategory;
  detected: string;
  affectedPage: string;
  whyItMatters: string;
  recommendation: string;
  canAutomate: boolean;
  requiresApproval: boolean;
  autoFixAction?:
    | 'generate_metadata'
    | 'sync_location'
    | 'suggest_gallery_alt'
    | 'enable_indexing'
    | 'sync_public_storefront';
  verified: boolean;
}

export interface SeoAuditRunRecord {
  id: string;
  businessId: string;
  runByUid: string;
  runByName: string;
  status: 'completed' | 'failed';
  readinessPercent: number;
  criticalCount: number;
  warningCount: number;
  passedCount: number;
  sitemapUrlCount: number;
  brokenLinkCount: number;
  orphanPageCount: number;
  imageAltMissingCount: number;
  schemaValid: boolean;
  issues: SeoAuditIssue[];
  errorMessage?: string;
  createdAt?: Timestamp | null;
}

export interface SeoChangeLogRecord {
  id: string;
  businessId: string;
  scope:
    | 'metadata'
    | 'redirect'
    | 'robots'
    | 'image_alt'
    | 'content_draft'
    | 'local_seo'
    | 'multilingual'
    | 'rollback'
    | 'approval'
    | 'auto_setup';
  summary: string;
  affectedPage: string;
  previousSnapshot: Record<string, unknown>;
  newSnapshot: Record<string, unknown>;
  status: 'applied' | 'pending_approval' | 'rejected' | 'rolled_back';
  actorUid: string;
  actorName: string;
  createdAt?: Timestamp | null;
}

export type DomainConnectionStatus =
  | 'not_connected'
  | 'pending_verification'
  | 'verification_failed'
  | 'dns_required'
  | 'verifying'
  | 'connected'
  | 'ssl_pending'
  | 'active'
  | 'disconnected';

export type SeoEventType =
  | 'landing_view'
  | 'service_view'
  | 'product_view'
  | 'booking_start'
  | 'booking_complete'
  | 'order_complete'
  | 'enquiry_click';

export type SeoReferrerType =
  | 'organic_search'
  | 'direct'
  | 'social'
  | 'marketplace'
  | 'other';

export interface SeoEventRecord {
  id: string;
  businessId: string;
  eventType: SeoEventType;
  pagePath: string;
  referrerType: SeoReferrerType;
  referrerHost?: string;
  branchId?: string;
  itemId?: string;
  itemName?: string;
  revenueRwf?: number;
  sessionId: string;
  createdAt?: Timestamp | null;
}



