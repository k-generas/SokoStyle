import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_WEEKLY_HOURS,
  getRecommendedTemplate,
  getTemplateById,
} from '../data/templates';
import type {
  AppointmentRecord,
  AuditLogRecord,
  BranchConfigOverrides,
  BranchRecord,
  BranchStatus,
  BusinessCategory,
  BusinessCustomerRecord,
  BusinessRecord,
  BusinessRole,
  BusinessStatus,
  GalleryItemRecord,
  GalleryStatus,
  MemberRecord,
  OperationalConfig,
  OrderStatus,
  PaymentRecord,
  PermissionKey,
  ProductOrderRecord,
  ProductRecord,
  PublicReviewRecord,
  QueueTicketRecord,
  ResourceRecord,
  ResourceType,
  ServiceOption,
  ServicePricingModel,
  ServiceRecord,
  ServiceStatus,
  WebsiteConfig,
} from '../types/sokostyle';
import { syncPublicBusiness } from './platformService';
import { syncOwnerMembershipIndex } from './identityService';
import {
  loadBusinessCustomers,
  loadBusinessPayments,
  loadBusinessReviews,
} from './operationsService';

export class VersionConflictError extends Error {
  currentVersion: number;
  constructor(message: string, currentVersion: number) {
    super(message);
    this.name = 'VersionConflictError';
    this.currentVersion = currentVersion;
  }
}

export interface BusinessBundle {
  branches: BranchRecord[];
  services: ServiceRecord[];
  members: MemberRecord[];
  resourcesByBranch: Record<string, ResourceRecord[]>;
  auditLogs: AuditLogRecord[];
  queueTickets: QueueTicketRecord[];
  appointments: AppointmentRecord[];
  payments: PaymentRecord[];
  customers: BusinessCustomerRecord[];
  reviews: PublicReviewRecord[];
}

function makeSlugId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function actorName(user: User): string {
  return (user.displayName || user.email || 'Business Owner').slice(0, 120);
}

function stripLargeDataUrls(val: unknown): unknown {
  if (typeof val === 'string') {
    if (/^data:image\//i.test(val)) return '[uploaded image]';
    return val.length > 500 ? `${val.slice(0, 500)}…` : val;
  }
  if (Array.isArray(val)) return val.map(stripLargeDataUrls);
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = stripLargeDataUrls(v);
    }
    return out;
  }
  return val;
}

function sanitizeAuditPayload(obj: Record<string, unknown>): Record<string, unknown> {
  return stripLargeDataUrls(JSON.parse(JSON.stringify(obj))) as Record<string, unknown>;
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as { displayName?: string }) : null;
    const displayName = (
      user.displayName ||
      existing?.displayName ||
      user.email?.split('@')[0] ||
      'User'
    ).slice(0, 120);
    const email = (user.email || 'user@sokostyle.rw').slice(0, 160);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadOwnedBusinesses(uid: string): Promise<BusinessRecord[]> {
  const path = 'businesses';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(25));
    const snap = await getDocs(q);
    const rows: BusinessRecord[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BusinessRecord, 'id'>),
    }));
    rows.sort((a, b) => {
      const at = a.updatedAt?.toMillis?.() ?? 0;
      const bt = b.updatedAt?.toMillis?.() ?? 0;
      return bt - at;
    });
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadBusinessBundle(
  businessId: string,
  scopedBranchIds?: string[] | null,
): Promise<BusinessBundle> {
  const basePath = `businesses/${businessId}`;
  const hasEmptyScope = Boolean(scopedBranchIds && scopedBranchIds.length === 0);
  const limitedScope = scopedBranchIds && scopedBranchIds.length > 0 ? scopedBranchIds.slice(0, 30) : null;
  try {
    const [branchSnap, serviceSnap, memberSnap, auditSnap, queueSnap, apptSnap] = await Promise.all([
      getDocs(query(collection(db, basePath, 'branches'), limit(40))),
      getDocs(query(collection(db, basePath, 'services'), limit(100))),
      getDocs(query(collection(db, basePath, 'members'), limit(100))),
      getDocs(
        query(
          collection(db, basePath, 'auditLogs'),
          orderBy('createdAt', 'desc'),
          limit(60),
        ),
      ),
      hasEmptyScope
        ? Promise.resolve(null)
        : getDocs(
            limitedScope
              ? query(
                  collection(db, basePath, 'queueTickets'),
                  where('branchId', 'in', limitedScope),
                  limit(80),
                )
              : query(
                  collection(db, basePath, 'queueTickets'),
                  orderBy('createdAt', 'desc'),
                  limit(80),
                ),
          ),
      hasEmptyScope
        ? Promise.resolve(null)
        : getDocs(
            limitedScope
              ? query(
                  collection(db, basePath, 'appointments'),
                  where('branchId', 'in', limitedScope),
                  limit(80),
                )
              : query(
                  collection(db, basePath, 'appointments'),
                  orderBy('createdAt', 'desc'),
                  limit(80),
                ),
          ),
    ]);

    const branches: BranchRecord[] = branchSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BranchRecord, 'id'>),
    }));
    const services: ServiceRecord[] = serviceSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ServiceRecord, 'id'>),
    }));
    const members: MemberRecord[] = memberSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MemberRecord, 'id'>),
    }));
    const auditLogs: AuditLogRecord[] = auditSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AuditLogRecord, 'id'>),
    }));
    const queueTickets: QueueTicketRecord[] = queueSnap
      ? queueSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<QueueTicketRecord, 'id'>),
        }))
      : [];
    const appointments: AppointmentRecord[] = apptSnap
      ? apptSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppointmentRecord, 'id'>),
        }))
      : [];
    if (limitedScope) {
      queueTickets.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      appointments.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    }

    const resourcesByBranch: Record<string, ResourceRecord[]> = {};
    const [, payments, customers, reviews] = await Promise.all([
      Promise.all(
        branches.map(async (br) => {
          const resSnap = await getDocs(
            query(collection(db, basePath, 'branches', br.id, 'resources'), limit(60)),
          );
          resourcesByBranch[br.id] = resSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ResourceRecord, 'id'>),
          }));
        }),
      ),
      loadBusinessPayments(businessId, scopedBranchIds).catch(() => []),
      loadBusinessCustomers(businessId).catch(() => []),
      loadBusinessReviews(businessId).catch(() => []),
    ]);

    return {
      branches,
      services,
      members,
      resourcesByBranch,
      auditLogs,
      queueTickets,
      appointments,
      payments,
      customers,
      reviews,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, basePath);
  }
}

export async function createBusinessDraft(
  user: User,
  input: {
    name: string;
    category: BusinessCategory;
    businessSubcategory?: string;
    businessStructure?: NonNullable<BusinessRecord['businessStructure']>;
    offeringsMode?: NonNullable<BusinessRecord['offeringsMode']>;
    locationMeta?: NonNullable<BusinessRecord['locationMeta']>;
    phone: string;
    whatsappPhone?: string;
    email?: string;
    description?: string;
    website?: string;
    templateId?: string;
    onboardingStep?: number;
  },
): Promise<string> {
  const businessId = makeSlugId('biz');
  const template = input.templateId
    ? getTemplateById(input.templateId)
    : getRecommendedTemplate(input.category);

  const bizPath = `businesses/${businessId}`;
  try {
    // Step 1: Create root business doc first so downstream rules can resolve ownership via get()
    await setDoc(doc(db, 'businesses', businessId), {
      ownerId: user.uid,
      name: input.name.trim().slice(0, 120),
      category: input.category,
      ...(input.businessSubcategory?.trim()
        ? { businessSubcategory: input.businessSubcategory.trim().slice(0, 60) }
        : {}),
      ...(input.businessStructure ? { businessStructure: input.businessStructure } : {}),
      ...(input.offeringsMode ? { offeringsMode: input.offeringsMode } : {}),
      ...(input.locationMeta ? { locationMeta: input.locationMeta } : {}),
      status: 'setup' as BusinessStatus,
      description: (input.description ?? '').trim().slice(0, 600),
      phone: input.phone.trim().slice(0, 40),
      ...(input.whatsappPhone?.trim() ? { whatsappPhone: input.whatsappPhone.trim().slice(0, 40) } : {}),
      email: (input.email ?? user.email ?? '').trim().slice(0, 160),
      country: 'Rwanda',
      currency: 'RWF',
      timezone: 'Africa/Kigali',
      website: (input.website ?? '').trim().slice(0, 200),
      templateId: template.id,
      templateVersion: template.version,
      configVersion: 1,
      onboardingStep: input.onboardingStep ?? 2,
      onboardingCompleted: false,
      config: sanitizeAuditPayload(template.defaults as unknown as Record<string, unknown>),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Step 2: Create owner access grant, owner member record, and initial audit log atomically
    const batch = writeBatch(db);
    const ownerMemberId = makeSlugId('mem');
    const logId = makeSlugId('log');

    batch.set(doc(db, 'businesses', businessId, 'access', user.uid), {
      businessId,
      uid: user.uid,
      role: 'owner' as BusinessRole,
      permissions: [
        'view_business_profile',
        'edit_business_identity',
        'create_branch',
        'edit_branch_settings',
        'archive_branch',
        'manage_users',
        'assign_branch_staff',
        'change_template',
        'edit_branch_workflow',
        'manage_services',
        'view_config_history',
      ] as PermissionKey[],
      branchIds: [],
      status: 'active',
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'businesses', businessId, 'members', ownerMemberId), {
      businessId,
      name: actorName(user),
      email: (user.email ?? '').slice(0, 160),
      phone: input.phone.trim().slice(0, 40),
      role: 'owner' as BusinessRole,
      permissions: [],
      branchIds: [],
      serviceIds: [],
      status: 'active',
      linkedUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'businesses', businessId, 'auditLogs', logId), {
      businessId,
      scope: 'business',
      scopeId: businessId,
      scopeName: input.name.trim().slice(0, 120),
      version: 1,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: `Created business workspace using template "${template.name}".`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: {},
      newValues: {
        name: input.name.trim(),
        category: input.category,
        templateId: template.id,
        status: 'setup',
      },
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    await syncOwnerMembershipIndex(
      user.uid,
      { id: businessId, name: input.name.trim(), category: input.category },
      ownerMemberId,
    );
    return businessId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, bizPath);
  }
}

export async function updateBusinessIdentity(
  user: User,
  business: BusinessRecord,
  updates: Partial<{
    name: string;
    category: BusinessCategory;
    businessSubcategory: string;
    businessStructure: NonNullable<BusinessRecord['businessStructure']>;
    offeringsMode: NonNullable<BusinessRecord['offeringsMode']>;
    locationMeta: NonNullable<BusinessRecord['locationMeta']>;
    status: BusinessStatus;
    description: string;
    phone: string;
    whatsappPhone: string;
    email: string;
    country: string;
    currency: string;
    timezone: string;
    website: string;
    logoUrl: string;
    coverImageUrl: string;
    brandColor: string;
    customDomain: string;
    storefrontSlug: string;
    customDomainStatus: NonNullable<BusinessRecord['customDomainStatus']>;
    customDomainToken: string;
    preferredDomainMode: NonNullable<BusinessRecord['preferredDomainMode']>;
    publicLanguages: string[];
    instagramUrl: string;
    facebookUrl: string;
    tiktokUrl: string;
    announcement: string;
    bookingPolicy: string;
    galleryUrls: string[];
    galleryCategories: string[];
    serviceCategories: string[];
    storefrontSettings: NonNullable<BusinessRecord['storefrontSettings']>;
    websiteConfig: WebsiteConfig;
    websiteDraft: WebsiteConfig;
    hostSalonName: string;
    hostSalonSlug: string;
    chairRentalNote: string;
    onboardingStep: number;
    onboardingCompleted: boolean;
  }>,
  summary = 'Updated business identity.',
): Promise<void> {
  const path = `businesses/${business.id}`;
  const MAX_STRING_LEN: Record<string, number> = {
    name: 120,
    businessSubcategory: 60,
    planBillingNote: 300,
    description: 600,
    phone: 40,
    whatsappPhone: 40,
    email: 160,
    country: 80,
    currency: 10,
    timezone: 60,
    website: 200,
    logoUrl: 90000,
    coverImageUrl: 240000,
    brandColor: 16,
    customDomain: 160,
    storefrontSlug: 80,
    customDomainToken: 120,
    instagramUrl: 200,
    facebookUrl: 200,
    tiktokUrl: 200,
    announcement: 280,
    bookingPolicy: 500,
    hostSalonName: 120,
    hostSalonSlug: 100,
    chairRentalNote: 240,
  };
  try {
    const cleanPayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    const prevValues: Record<string, unknown> = {};
    const newValues: Record<string, unknown> = {};

    (Object.keys(updates) as Array<keyof typeof updates>).forEach((key) => {
      const val = updates[key];
      if (val === undefined) return;
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (key === 'logoUrl' && trimmed.length > 90000) {
          throw new Error('Your salon logo is too large. Please re-upload it using the photo picker so it can be auto-optimized.');
        }
        if (key === 'coverImageUrl' && trimmed.length > 240000) {
          throw new Error('Your hero cover photo is too large. Please re-upload it using the photo picker so it can be auto-optimized.');
        }
        const limit = MAX_STRING_LEN[key];
        cleanPayload[key] = limit ? trimmed.slice(0, limit) : trimmed;
      } else {
        cleanPayload[key] = val;
      }
      prevValues[key] = stripLargeDataUrls(business[key] ?? '');
      newValues[key] = stripLargeDataUrls(cleanPayload[key]);
    });

    // Update the business document directly so any secondary audit log failure cannot block publishing.
    await updateDoc(doc(db, 'businesses', business.id), cleanPayload);

    try {
      const logId = makeSlugId('log');
      await setDoc(doc(db, 'businesses', business.id, 'auditLogs', logId), {
        businessId: business.id,
        scope: 'business',
        scopeId: business.id,
        scopeName: (updates.name ?? business.name).slice(0, 120),
        version: business.configVersion,
        changedByUid: user.uid,
        changedByName: actorName(user),
        summary: summary.slice(0, 240),
        effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
        previousValues: sanitizeAuditPayload(prevValues),
        newValues: sanitizeAuditPayload(newValues),
        createdAt: serverTimestamp(),
      });
    } catch (auditErr) {
      console.warn('Business updated, but audit log write failed:', auditErr);
    }
  } catch (err) {
    if (err instanceof Error && (err.message.includes('logo is too large') || err.message.includes('cover photo is too large'))) {
      throw err;
    }
    const ALLOWED_EXISTING_KEYS = new Set([
      'id', 'ownerId', 'name', 'category', 'status', 'planId', 'planStatus', 'planBillingNote',
      'description', 'phone', 'whatsappPhone', 'email', 'country', 'currency', 'timezone', 'website',
      'logoUrl', 'coverImageUrl', 'brandColor', 'customDomain', 'storefrontSlug',
      'customDomainStatus', 'customDomainToken', 'preferredDomainMode', 'publicLanguages',
      'instagramUrl', 'facebookUrl', 'tiktokUrl', 'announcement', 'bookingPolicy',
      'galleryUrls', 'galleryCategories', 'serviceCategories', 'storefrontSettings',
      'websiteConfig', 'websiteDraft', 'hostSalonName', 'hostSalonSlug', 'chairRentalNote',
      'templateId', 'templateVersion', 'configVersion', 'onboardingStep',
      'onboardingCompleted', 'config', 'createdAt', 'updatedAt',
    ]);
    const extraKeys = Object.keys(business).filter((k) => !ALLOWED_EXISTING_KEYS.has(k));
    const updateKeys = Object.keys(updates).filter((k) => updates[k as keyof typeof updates] !== undefined);
    const diag = {
      businessId: business.id,
      isOwner: business.ownerId === user.uid,
      hasCreatedAt: Boolean(business.createdAt),
      updateKeys,
      extraKeys,
      logoLen: typeof updates.logoUrl === 'string' ? updates.logoUrl.length : undefined,
      coverLen: typeof updates.coverImageUrl === 'string' ? updates.coverImageUrl.length : undefined,
    };
    console.error('Business update diagnostic:', JSON.stringify(diag));
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateBusinessConfigTransactional(
  user: User,
  businessId: string,
  expectedVersion: number,
  nextConfig: OperationalConfig,
  options: {
    templateId?: string;
    templateVersion?: number;
    summary: string;
    effectiveAt?: string;
    scope?: 'business' | 'template';
    onboardingStep?: number;
    onboardingCompleted?: boolean;
    status?: BusinessStatus;
  },
): Promise<number> {
  const path = `businesses/${businessId}`;
  try {
    return await runTransaction(db, async (tx) => {
      const bizRef = doc(db, 'businesses', businessId);
      const snap = await tx.get(bizRef);
      if (!snap.exists()) {
        throw new Error('Business record not found.');
      }
      const current = snap.data() as Omit<BusinessRecord, 'id'>;
      if (current.configVersion !== expectedVersion) {
        throw new VersionConflictError(
          `Configuration was updated by another user (version ${current.configVersion}). Reload to merge your edits.`,
          current.configVersion,
        );
      }

      const nextVersion = current.configVersion + 1;
      const patch: Record<string, unknown> = {
        config: sanitizeAuditPayload(nextConfig as unknown as Record<string, unknown>),
        configVersion: nextVersion,
        updatedAt: serverTimestamp(),
      };
      if (options.templateId) patch.templateId = options.templateId;
      if (options.templateVersion) patch.templateVersion = options.templateVersion;
      if (options.onboardingStep !== undefined) patch.onboardingStep = options.onboardingStep;
      if (options.onboardingCompleted !== undefined) patch.onboardingCompleted = options.onboardingCompleted;
      if (options.status) patch.status = options.status;

      tx.update(bizRef, patch);

      const logRef = doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log'));
      tx.set(logRef, {
        businessId,
        scope: options.scope ?? 'business',
        scopeId: businessId,
        scopeName: current.name.slice(0, 120),
        version: nextVersion,
        changedByUid: user.uid,
        changedByName: actorName(user),
        summary: options.summary.slice(0, 240),
        effectiveAt:
          options.effectiveAt || new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
        previousValues: sanitizeAuditPayload({
          templateId: current.templateId,
          queue: current.config.queue,
          appointments: current.config.appointments,
          entryMethods: current.config.entryMethods,
          lockedKeys: current.config.lockedKeys ?? [],
        }),
        newValues: sanitizeAuditPayload({
          templateId: options.templateId ?? current.templateId,
          queue: nextConfig.queue,
          appointments: nextConfig.appointments,
          entryMethods: nextConfig.entryMethods,
          lockedKeys: nextConfig.lockedKeys ?? [],
        }),
        createdAt: serverTimestamp(),
      });

      return nextVersion;
    });
  } catch (err) {
    if (err instanceof VersionConflictError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createBranch(
  user: User,
  businessId: string,
  input: {
    code: string;
    name: string;
    district: string;
    address: string;
    phone: string;
    status: BranchStatus;
    copyDefaults: boolean;
    hours?: BranchRecord['hours'];
    configOverrides?: BranchConfigOverrides;
  },
): Promise<string> {
  const branchId = makeSlugId('br');
  const path = `businesses/${businessId}/branches/${branchId}`;
  try {
    const cleanCode = input.code
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '-')
      .slice(0, 24) || 'BR-01';

    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', businessId, 'branches', branchId), {
      businessId,
      code: cleanCode,
      name: input.name.trim().slice(0, 100),
      district: input.district.trim().slice(0, 80),
      address: input.address.trim().slice(0, 240),
      phone: input.phone.trim().slice(0, 40),
      status: input.status,
      copyDefaults: input.copyDefaults,
      configVersion: 1,
      hours: input.hours ?? DEFAULT_WEEKLY_HOURS,
      closures: [],
      configOverrides: sanitizeAuditPayload((input.configOverrides ?? {}) as Record<string, unknown>),
      serviceOverrides: {},
      displayPrefs: {
        showQueueDisplay: true,
        showEstimatedWait: true,
        language: 'en',
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
      businessId,
      scope: 'branch',
      scopeId: branchId,
      scopeName: input.name.trim().slice(0, 120),
      version: 1,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: `Created branch "${input.name.trim()}" (${cleanCode}).`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: {},
      newValues: {
        code: cleanCode,
        district: input.district,
        status: input.status,
        copyDefaults: input.copyDefaults,
      },
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return branchId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateBranchTransactional(
  user: User,
  businessId: string,
  branchId: string,
  expectedVersion: number,
  updates: Partial<{
    name: string;
    district: string;
    address: string;
    phone: string;
    mapEmbedUrl: string;
    status: BranchStatus;
    copyDefaults: boolean;
    hours: BranchRecord['hours'];
    closures: BranchRecord['closures'];
    configOverrides: BranchConfigOverrides;
    serviceOverrides: BranchRecord['serviceOverrides'];
    displayPrefs: BranchRecord['displayPrefs'];
  }>,
  summary: string,
): Promise<number> {
  const path = `businesses/${businessId}/branches/${branchId}`;
  try {
    return await runTransaction(db, async (tx) => {
      const ref = doc(db, 'businesses', businessId, 'branches', branchId);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw new Error('Branch not found.');
      const current = snap.data() as Omit<BranchRecord, 'id'>;
      if (current.configVersion !== expectedVersion) {
        throw new VersionConflictError(
          `Branch settings changed elsewhere (version ${current.configVersion}). Reload before saving.`,
          current.configVersion,
        );
      }

      const nextVersion = current.configVersion + 1;
      const patch: Record<string, unknown> = {
        configVersion: nextVersion,
        updatedAt: serverTimestamp(),
      };
      const prevVals: Record<string, unknown> = {};
      const nextVals: Record<string, unknown> = {};

      (Object.keys(updates) as Array<keyof typeof updates>).forEach((k) => {
        const val = updates[k];
        if (val === undefined) return;
        patch[k] = typeof val === 'string' ? val.trim() : sanitizeAuditPayload(val as unknown as Record<string, unknown>);
        prevVals[k] = current[k] ?? null;
        nextVals[k] = patch[k];
      });

      tx.update(ref, patch);

      tx.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
        businessId,
        scope: 'branch',
        scopeId: branchId,
        scopeName: (updates.name ?? current.name).slice(0, 120),
        version: nextVersion,
        changedByUid: user.uid,
        changedByName: actorName(user),
        summary: summary.slice(0, 240),
        effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
        previousValues: sanitizeAuditPayload(prevVals),
        newValues: sanitizeAuditPayload(nextVals),
        createdAt: serverTimestamp(),
      });

      return nextVersion;
    });
  } catch (err) {
    if (err instanceof VersionConflictError) throw err;
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function archiveBranch(
  user: User,
  businessId: string,
  branch: BranchRecord,
): Promise<void> {
  const path = `businesses/${businessId}/branches/${branch.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', businessId, 'branches', branch.id), {
      status: 'archived' as BranchStatus,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
      businessId,
      scope: 'branch',
      scopeId: branch.id,
      scopeName: branch.name.slice(0, 120),
      version: branch.configVersion,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: `Archived branch "${branch.name}" while preserving all historical records.`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { status: branch.status },
      newValues: { status: 'archived' },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createService(
  user: User,
  businessId: string,
  input: {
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
    status?: ServiceStatus;
  },
): Promise<string> {
  const serviceId = makeSlugId('svc');
  const path = `businesses/${businessId}/services/${serviceId}`;
  try {
    const batch = writeBatch(db);
    const model: ServicePricingModel = input.pricingModel ?? 'fixed';
    const basePrice = Math.max(0, Math.round(input.priceRwf));
    const maxPrice = input.priceMaxRwf ? Math.max(basePrice, Math.round(input.priceMaxRwf)) : undefined;
    batch.set(doc(db, 'businesses', businessId, 'services', serviceId), {
      businessId,
      name: input.name.trim().slice(0, 100),
      category: input.category.trim().slice(0, 60) || 'General',
      description: (input.description ?? '').trim().slice(0, 400),
      ...(input.imageUrl?.trim() ? { imageUrl: input.imageUrl.trim().slice(0, 180000) } : {}),
      ...(input.additionalImageUrls && input.additionalImageUrls.length > 0
        ? { additionalImageUrls: input.additionalImageUrls.slice(0, 8).map((u) => u.trim().slice(0, 400)) }
        : {}),
      durationMinutes: Math.max(5, Math.min(600, Math.round(input.durationMinutes))),
      bufferMinutes: Math.max(0, Math.min(120, Math.round(input.bufferMinutes))),
      priceRwf: basePrice,
      ...(maxPrice !== undefined ? { priceMaxRwf: maxPrice } : {}),
      pricingModel: model,
      ...(input.options && input.options.length > 0 ? { options: input.options.slice(0, 30) } : {}),
      ...(input.preparationNote?.trim() ? { preparationNote: input.preparationNote.trim().slice(0, 300) } : {}),
      ...(input.bookingPolicyNote?.trim() ? { bookingPolicyNote: input.bookingPolicyNote.trim().slice(0, 300) } : {}),
      ...(input.availableBranchIds && input.availableBranchIds.length > 0
        ? { availableBranchIds: input.availableBranchIds.slice(0, 30) }
        : {}),
      ...(input.availableStaffIds && input.availableStaffIds.length > 0
        ? { availableStaffIds: input.availableStaffIds.slice(0, 50) }
        : {}),
      sortOrder: Math.max(0, Math.min(10000, Math.round(input.sortOrder ?? 0))),
      ...(input.isPackage ? { isPackage: true } : {}),
      ...(input.includedServiceNames && input.includedServiceNames.length > 0
        ? { includedServiceNames: input.includedServiceNames.slice(0, 20) }
        : {}),
      requiresResource: input.requiresResource,
      resourceType: input.requiresResource ? input.resourceType : 'none',
      status: input.status ?? 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
      businessId,
      scope: 'service',
      scopeId: serviceId,
      scopeName: input.name.trim().slice(0, 120),
      version: 1,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: `Added service "${input.name.trim()}" (${basePrice.toLocaleString('en-US')} RWF · ${model} · ${input.durationMinutes}m).`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: {},
      newValues: {
        name: input.name.trim(),
        priceRwf: basePrice,
        pricingModel: model,
        durationMinutes: input.durationMinutes,
      },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return serviceId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateService(
  user: User,
  businessId: string,
  service: ServiceRecord,
  updates: Partial<{
    name: string;
    category: string;
    description: string;
    imageUrl: string;
    additionalImageUrls: string[];
    durationMinutes: number;
    bufferMinutes: number;
    priceRwf: number;
    priceMaxRwf: number;
    pricingModel: ServicePricingModel;
    options: ServiceOption[];
    preparationNote: string;
    bookingPolicyNote: string;
    availableBranchIds: string[];
    availableStaffIds: string[];
    sortOrder: number;
    isPackage: boolean;
    includedServiceNames: string[];
    requiresResource: boolean;
    resourceType: ResourceType;
    status: ServiceStatus;
  }>,
): Promise<void> {
  const path = `businesses/${businessId}/services/${service.id}`;
  try {
    const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    (Object.keys(updates) as Array<keyof typeof updates>).forEach((k) => {
      if (updates[k] !== undefined) patch[k] = updates[k];
    });
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', businessId, 'services', service.id), patch);
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
      businessId,
      scope: 'service',
      scopeId: service.id,
      scopeName: (updates.name ?? service.name).slice(0, 120),
      version: 1,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: updates.status === 'archived'
        ? `Archived service "${service.name}".`
        : `Updated service "${updates.name ?? service.name}".`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { priceRwf: service.priceRwf, status: service.status },
      newValues: sanitizeAuditPayload(updates as Record<string, unknown>),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadProducts(businessId: string): Promise<ProductRecord[]> {
  const path = `businesses/${businessId}/products`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ProductRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createProduct(
  user: User,
  businessId: string,
  input: {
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
  },
): Promise<string> {
  const productId = makeSlugId('prd');
  const path = `businesses/${businessId}/products/${productId}`;
  const cleanVariants = (input.variants ?? [])
    .map((v) => v.trim().slice(0, 32))
    .filter(Boolean)
    .slice(0, 20);
  const cleanCompare =
    input.compareAtPriceRwf && input.compareAtPriceRwf > 0
      ? Math.min(50000000, Math.round(input.compareAtPriceRwf))
      : undefined;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', businessId, 'products', productId), {
      businessId,
      name: input.name.trim().slice(0, 100),
      category: input.category.trim().slice(0, 60) || 'Hair care',
      description: (input.description ?? '').trim().slice(0, 300),
      ...(input.imageUrl?.trim() ? { imageUrl: input.imageUrl.trim().slice(0, 180000) } : {}),
      priceRwf: Math.max(0, Math.min(50000000, Math.round(input.priceRwf))),
      ...(cleanCompare !== undefined ? { compareAtPriceRwf: cleanCompare } : {}),
      ...(input.askPriceOnWhatsApp !== undefined
        ? { askPriceOnWhatsApp: Boolean(input.askPriceOnWhatsApp) }
        : {}),
      ...(input.variantLabel?.trim() ? { variantLabel: input.variantLabel.trim().slice(0, 40) } : {}),
      ...(cleanVariants.length > 0 ? { variants: cleanVariants } : {}),
      stockQty: Math.max(0, Math.round(input.stockQty)),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
      businessId,
      scope: 'service',
      scopeId: productId,
      scopeName: input.name.trim().slice(0, 120),
      version: 1,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: input.askPriceOnWhatsApp
        ? `Added retail product "${input.name.trim()}" (Ask price on WhatsApp).`
        : `Added retail product "${input.name.trim()}" (${input.priceRwf.toLocaleString('en-US')} RWF).`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: {},
      newValues: {
        name: input.name.trim(),
        priceRwf: input.priceRwf,
        stockQty: input.stockQty,
        ...(input.askPriceOnWhatsApp ? { askPriceOnWhatsApp: true } : {}),
      },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return productId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  user: User,
  businessId: string,
  product: ProductRecord,
  updates: Partial<{
    name: string;
    category: string;
    description: string;
    imageUrl: string;
    priceRwf: number;
    compareAtPriceRwf: number | null;
    askPriceOnWhatsApp: boolean;
    variantLabel: string;
    variants: string[];
    stockQty: number;
    status: 'active' | 'archived';
  }>,
): Promise<void> {
  const path = `businesses/${businessId}/products/${product.id}`;
  try {
    const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    (Object.keys(updates) as Array<keyof typeof updates>).forEach((k) => {
      if (updates[k] === undefined) return;
      if (k === 'variants' && Array.isArray(updates.variants)) {
        patch[k] = updates.variants.map((v) => v.trim().slice(0, 32)).filter(Boolean).slice(0, 20);
      } else if (k === 'variantLabel' && typeof updates.variantLabel === 'string') {
        patch[k] = updates.variantLabel.trim().slice(0, 40);
      } else if (k === 'compareAtPriceRwf') {
        patch[k] =
          updates.compareAtPriceRwf && updates.compareAtPriceRwf > 0
            ? Math.min(50000000, Math.round(updates.compareAtPriceRwf))
            : null;
      } else {
        patch[k] = updates[k];
      }
    });
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', businessId, 'products', product.id), patch);
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
      businessId,
      scope: 'service',
      scopeId: product.id,
      scopeName: (updates.name ?? product.name).slice(0, 120),
      version: 1,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: updates.status === 'archived'
        ? `Archived product "${product.name}".`
        : `Updated product "${updates.name ?? product.name}".`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { priceRwf: product.priceRwf, stockQty: product.stockQty, status: product.status },
      newValues: sanitizeAuditPayload(updates as Record<string, unknown>),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadGalleryItems(businessId: string): Promise<GalleryItemRecord[]> {
  const path = `businesses/${businessId}/gallery`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    const rows: GalleryItemRecord[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<GalleryItemRecord, 'id'>),
    }));
    rows.sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
    });
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createGalleryItem(
  user: User,
  businessId: string,
  input: {
    imageUrl: string;
    mediaType?: 'image' | 'video';
    videoUrl?: string;
    videoDurationSec?: number;
    title?: string;
    caption?: string;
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
    sortOrder?: number;
  },
): Promise<string> {
  const itemId = makeSlugId('gal');
  const path = `businesses/${businessId}/gallery/${itemId}`;
  try {
    const safeStatus: GalleryStatus =
      input.status === 'published' && !input.customerConsentConfirmed
        ? 'private'
        : input.status;
    const cleanVideoUrl = (input.videoUrl ?? '').trim().slice(0, 500);
    const mediaType: 'image' | 'video' =
      input.mediaType === 'video' && cleanVideoUrl ? 'video' : 'image';
    await setDoc(doc(db, 'businesses', businessId, 'gallery', itemId), {
      businessId,
      imageUrl: input.imageUrl.trim().slice(0, 180000),
      mediaType,
      ...(cleanVideoUrl ? { videoUrl: cleanVideoUrl } : {}),
      ...(input.videoDurationSec !== undefined
        ? { videoDurationSec: Math.max(0, Math.min(120, Math.round(input.videoDurationSec))) }
        : {}),
      ...(input.title?.trim() ? { title: input.title.trim().slice(0, 100) } : {}),
      ...(input.caption?.trim() ? { caption: input.caption.trim().slice(0, 300) } : {}),
      category: input.category.trim().slice(0, 60) || 'Featured Work',
      ...(input.serviceId ? { serviceId: input.serviceId.slice(0, 128) } : {}),
      ...(input.serviceName ? { serviceName: input.serviceName.slice(0, 100) } : {}),
      ...(input.staffId ? { staffId: input.staffId.slice(0, 128) } : {}),
      ...(input.staffName ? { staffName: input.staffName.slice(0, 120) } : {}),
      ...(input.branchId ? { branchId: input.branchId.slice(0, 128) } : {}),
      ...(input.branchName ? { branchName: input.branchName.slice(0, 100) } : {}),
      status: safeStatus,
      featured: Boolean(input.featured),
      customerConsentConfirmed: Boolean(input.customerConsentConfirmed),
      sortOrder: Math.max(0, Math.min(10000, Math.round(input.sortOrder ?? 0))),
      uploadedByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return itemId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateGalleryItem(
  businessId: string,
  item: GalleryItemRecord,
  updates: Partial<{
    imageUrl: string;
    mediaType: 'image' | 'video';
    videoUrl: string;
    videoDurationSec: number;
    title: string;
    caption: string;
    altText: string;
    suggestedFilename: string;
    category: string;
    serviceId: string;
    serviceName: string;
    staffId: string;
    staffName: string;
    branchId: string;
    branchName: string;
    status: GalleryStatus;
    featured: boolean;
    customerConsentConfirmed: boolean;
    sortOrder: number;
  }>,
): Promise<void> {
  const path = `businesses/${businessId}/gallery/${item.id}`;
  try {
    const nextConsent = updates.customerConsentConfirmed ?? item.customerConsentConfirmed;
    const nextStatus: GalleryStatus = updates.status ?? item.status;
    const safeStatus: GalleryStatus =
      nextStatus === 'published' && !nextConsent ? 'private' : nextStatus;
    const patch: Record<string, unknown> = {
      status: safeStatus,
      updatedAt: serverTimestamp(),
    };
    (Object.keys(updates) as Array<keyof typeof updates>).forEach((k) => {
      if (k === 'status') return;
      if (updates[k] === undefined) return;
      if (k === 'videoUrl') {
        patch[k] = String(updates[k] ?? '').trim().slice(0, 500);
      } else if (k === 'videoDurationSec') {
        patch[k] = Math.max(0, Math.min(120, Math.round(Number(updates[k]) || 0)));
      } else {
        patch[k] = updates[k];
      }
    });
    await updateDoc(doc(db, 'businesses', businessId, 'gallery', item.id), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteGalleryItem(businessId: string, itemId: string): Promise<void> {
  const path = `businesses/${businessId}/gallery/${itemId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'gallery', itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function loadProductOrders(businessId: string): Promise<ProductOrderRecord[]> {
  const path = `businesses/${businessId}/orders`;
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(100)),
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ProductOrderRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateProductOrderStatus(
  user: User,
  businessId: string,
  order: ProductOrderRecord,
  status: OrderStatus,
  notes?: string,
): Promise<{ deductedItems: number }> {
  const path = `businesses/${businessId}/orders/${order.id}`;
  const shouldAttemptDeduct =
    (status === 'confirmed' || status === 'ready' || status === 'completed') && !order.stockDeducted;
  try {
    let deductedItems = 0;
    await runTransaction(db, async (tx) => {
      const orderRef = doc(db, 'businesses', businessId, 'orders', order.id);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error('Order could not be found.');
      }
      const currentOrder = orderSnap.data() as Omit<ProductOrderRecord, 'id'>;
      const alreadyDeducted = Boolean(currentOrder.stockDeducted);
      const qtyByProduct = new Map<string, number>();

      if (shouldAttemptDeduct && !alreadyDeducted) {
        for (const item of currentOrder.items || []) {
          if (!item.productId || !Number.isFinite(item.qty) || item.qty <= 0) continue;
          qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + Math.floor(item.qty));
        }
      }

      // Firestore transactions require all reads before any writes
      const productUpdates: Array<{ ref: ReturnType<typeof doc>; nextStock: number; deducted: number }> = [];
      for (const [productId, orderedQty] of qtyByProduct.entries()) {
        const prodRef = doc(db, 'businesses', businessId, 'products', productId);
        const prodSnap = await tx.get(prodRef);
        if (!prodSnap.exists()) continue;
        const currentStock = Number(prodSnap.data().stockQty ?? 0);
        if (!Number.isFinite(currentStock)) continue;
        const nextStock = Math.max(0, Math.floor(currentStock) - orderedQty);
        productUpdates.push({ ref: prodRef, nextStock, deducted: orderedQty });
      }

      for (const upd of productUpdates) {
        tx.update(upd.ref, {
          stockQty: upd.nextStock,
          updatedAt: serverTimestamp(),
        });
        deductedItems += upd.deducted;
      }

      const markDeducted = shouldAttemptDeduct && !alreadyDeducted;
      tx.update(orderRef, {
        status,
        ...(notes !== undefined ? { notes: notes.trim().slice(0, 300) } : {}),
        ...(markDeducted ? { stockDeducted: true } : {}),
        updatedAt: serverTimestamp(),
      });

      const auditRef = doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log'));
      tx.set(auditRef, {
        businessId,
        scope: 'order',
        scopeId: order.id,
        scopeName: order.orderCode.slice(0, 120),
        version: 1,
        changedByUid: user.uid,
        changedByName: actorName(user),
        summary: `Order ${order.orderCode} status changed from ${currentOrder.status} to ${status}${
          deductedItems > 0 ? ` (deducted ${deductedItems} unit${deductedItems === 1 ? '' : 's'} from stock)` : ''
        }.`,
        effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
        previousValues: { status: currentOrder.status, stockDeducted: alreadyDeducted },
        newValues: { status, stockDeducted: alreadyDeducted || markDeducted },
        createdAt: serverTimestamp(),
      });
    });

    // Mirror status update to zero-PII public order tracking doc if it exists
    try {
      const pubRef = doc(db, 'publicOrders', order.orderCode);
      const pubSnap = await getDoc(pubRef);
      if (pubSnap.exists()) {
        await updateDoc(pubRef, {
          status,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Legacy orders created before publicOrders existed simply skip mirroring
    }
    return { deductedItems };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createMember(
  user: User,
  businessId: string,
  input: {
    name: string;
    email?: string;
    phone: string;
    role: BusinessRole;
    permissions: PermissionKey[];
    branchIds: string[];
    serviceIds: string[];
    status?: MemberRecord['status'];
    commissionRatePercent?: number;
    photoUrl?: string;
  },
): Promise<string> {
  const memberId = makeSlugId('mem');
  const path = `businesses/${businessId}/members/${memberId}`;
  try {
    const cleanPhotoUrl = (input.photoUrl ?? '').trim().slice(0, 120000);
    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', businessId, 'members', memberId), {
      businessId,
      name: input.name.trim().slice(0, 120),
      email: (input.email ?? '').trim().slice(0, 160),
      phone: input.phone.trim().slice(0, 40),
      role: input.role,
      permissions: input.permissions.slice(0, 20),
      branchIds: input.branchIds.slice(0, 20),
      serviceIds: input.serviceIds.slice(0, 50),
      status: input.status ?? 'active',
      commissionRatePercent: Math.max(0, Math.min(100, Math.round(input.commissionRatePercent ?? 0))),
      ...(cleanPhotoUrl ? { photoUrl: cleanPhotoUrl } : {}),
      linkedUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
      businessId,
      scope: 'member',
      scopeId: memberId,
      scopeName: input.name.trim().slice(0, 120),
      version: 1,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: `Added staff member "${input.name.trim()}" as ${input.role.replace('_', ' ')}.`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: {},
      newValues: { role: input.role, branchIds: input.branchIds },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return memberId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateMember(
  user: User,
  businessId: string,
  member: MemberRecord,
  updates: Partial<{
    name: string;
    email: string;
    phone: string;
    role: BusinessRole;
    permissions: PermissionKey[];
    branchIds: string[];
    serviceIds: string[];
    status: MemberRecord['status'];
    commissionRatePercent: number;
    photoUrl: string;
  }>,
  summary: string,
): Promise<void> {
  const path = `businesses/${businessId}/members/${member.id}`;
  try {
    const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    (Object.keys(updates) as Array<keyof typeof updates>).forEach((k) => {
      if (updates[k] === undefined) return;
      if (k === 'photoUrl') {
        patch[k] = String(updates[k] ?? '').trim().slice(0, 120000);
      } else {
        patch[k] = updates[k];
      }
    });
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', businessId, 'members', member.id), patch);
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
      businessId,
      scope: 'member',
      scopeId: member.id,
      scopeName: (updates.name ?? member.name).slice(0, 120),
      version: 1,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: summary.slice(0, 240),
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: {
        role: member.role,
        branchIds: member.branchIds,
        permissions: member.permissions,
        status: member.status,
      },
      newValues: sanitizeAuditPayload(updates as Record<string, unknown>),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createResource(
  user: User,
  businessId: string,
  branchId: string,
  input: {
    name: string;
    resourceType: Exclude<ResourceType, 'none'>;
    compatibleServiceIds: string[];
  },
): Promise<string> {
  const resourceId = makeSlugId('res');
  const path = `businesses/${businessId}/branches/${branchId}/resources/${resourceId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', businessId, 'branches', branchId, 'resources', resourceId), {
      businessId,
      branchId,
      name: input.name.trim().slice(0, 80),
      resourceType: input.resourceType,
      compatibleServiceIds: input.compatibleServiceIds.slice(0, 50),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
      businessId,
      scope: 'resource',
      scopeId: resourceId,
      scopeName: input.name.trim().slice(0, 120),
      version: 1,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: `Added ${input.resourceType} resource "${input.name.trim()}".`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: {},
      newValues: { resourceType: input.resourceType, compatibleServiceIds: input.compatibleServiceIds },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return resourceId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateResourceStatus(
  user: User,
  businessId: string,
  branchId: string,
  resource: ResourceRecord,
  status: ResourceRecord['status'],
): Promise<void> {
  const path = `businesses/${businessId}/branches/${branchId}/resources/${resource.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', businessId, 'branches', branchId, 'resources', resource.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
      businessId,
      scope: 'resource',
      scopeId: resource.id,
      scopeName: resource.name.slice(0, 120),
      version: 1,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: `Set resource "${resource.name}" status to ${status}.`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { status: resource.status },
      newValues: { status },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * Explicit user-triggered workspace seed matching the Kigali Beauty Group
 * multi-branch example from the architecture specification.
 */
export async function seedKigaliBeautyGroup(user: User): Promise<string> {
  const businessId = makeSlugId('biz_kbg');
  const template = getTemplateById('tpl_hair_salon_hybrid_v1');

  try {
    await setDoc(doc(db, 'businesses', businessId), {
      ownerId: user.uid,
      name: 'Kigali Beauty Group',
      category: 'hair_salon' as BusinessCategory,
      status: 'active' as BusinessStatus,
      description: 'Multi-branch hair styling, grooming, and beauty studio group across Kigali.',
      phone: '+250 788 410 220',
      email: (user.email ?? 'hello@kigalibeauty.rw').slice(0, 160),
      country: 'Rwanda',
      currency: 'RWF',
      timezone: 'Africa/Kigali',
      website: 'https://kigalibeauty.rw',
      templateId: template.id,
      templateVersion: template.version,
      configVersion: 2,
      onboardingStep: 8,
      onboardingCompleted: true,
      config: {
        ...template.defaults,
        lockedKeys: ['operations.paymentMethods', 'operations.receiptEnabled'],
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const batch = writeBatch(db);
    const brKimId = makeSlugId('br_kim');
    const brNyaId = makeSlugId('br_nya');
    const svc1 = makeSlugId('svc_cut');
    const svc2 = makeSlugId('svc_braid');
    const svc3 = makeSlugId('svc_blow');

    // Owner RBAC access grant
    batch.set(doc(db, 'businesses', businessId, 'access', user.uid), {
      businessId,
      uid: user.uid,
      role: 'owner' as BusinessRole,
      permissions: [
        'view_business_profile',
        'edit_business_identity',
        'create_branch',
        'edit_branch_settings',
        'archive_branch',
        'manage_users',
        'assign_branch_staff',
        'change_template',
        'edit_branch_workflow',
        'manage_services',
        'view_config_history',
      ] as PermissionKey[],
      branchIds: [brKimId, brNyaId],
      status: 'active',
      updatedAt: serverTimestamp(),
    });

    // Shared services
    batch.set(doc(db, 'businesses', businessId, 'services', svc1), {
      businessId,
      name: 'Precision Haircut & Wash',
      category: 'Styling',
      description: 'Wash, tailored cut, and finish.',
      durationMinutes: 40,
      bufferMinutes: 10,
      priceRwf: 8000,
      requiresResource: true,
      resourceType: 'chair',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'services', svc2), {
      businessId,
      name: 'Knotless Braids (Medium)',
      category: 'Braiding',
      description: 'Lightweight protective braids.',
      durationMinutes: 180,
      bufferMinutes: 20,
      priceRwf: 35000,
      requiresResource: true,
      resourceType: 'chair',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'services', svc3), {
      businessId,
      name: 'Deep Conditioning & Facial Steam',
      category: 'Treatment',
      description: 'Botanical mask with warm steam session.',
      durationMinutes: 60,
      bufferMinutes: 15,
      priceRwf: 22000,
      requiresResource: true,
      resourceType: 'room',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Branch A: Kimironko (Walk-ins, Shared queue)
    batch.set(doc(db, 'businesses', businessId, 'branches', brKimId), {
      businessId,
      code: 'KGL-KIM',
      name: 'Kimironko',
      district: 'Gasabo (Kigali)',
      address: 'KG 11 Ave, Near Kimironko Market',
      phone: '+250 788 410 221',
      status: 'active',
      copyDefaults: true,
      configVersion: 1,
      hours: DEFAULT_WEEKLY_HOURS,
      closures: [],
      configOverrides: {
        entryMethods: ['walk_in', 'staff_registration', 'qr_code'],
        queue: {
          enabled: true,
          organization: 'shared',
          allocation: 'fifo',
          assignmentControl: 'automatic',
        },
        appointments: { mode: 'disabled' },
      },
      serviceOverrides: {
        [svc1]: { enabled: true, priceRwfOverride: 6500 },
        [svc3]: { enabled: false, priceRwfOverride: null },
      },
      displayPrefs: { showQueueDisplay: true, showEstimatedWait: true, language: 'rw' },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Branch B: Nyarugenge (Appointments + walk-ins, Receptionist allocation)
    batch.set(doc(db, 'businesses', businessId, 'branches', brNyaId), {
      businessId,
      code: 'KGL-NYA',
      name: 'Nyarugenge',
      district: 'Nyarugenge (Kigali)',
      address: 'KN 4 Ave, Kigali Heights Plaza Floor 2',
      phone: '+250 788 410 222',
      status: 'active',
      copyDefaults: true,
      configVersion: 1,
      hours: DEFAULT_WEEKLY_HOURS,
      closures: [],
      configOverrides: {
        entryMethods: ['walk_in', 'public_booking_link', 'whatsapp_assisted', 'phone_registration'],
        queue: {
          enabled: true,
          organization: 'per_staff',
          allocation: 'manual',
          assignmentControl: 'receptionist',
        },
        appointments: { mode: 'hybrid', slotIntervalMinutes: 30 },
      },
      serviceOverrides: {
        [svc2]: { enabled: true, priceRwfOverride: 40000 },
      },
      displayPrefs: { showQueueDisplay: true, showEstimatedWait: true, language: 'en' },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Sample resources
    batch.set(doc(db, 'businesses', businessId, 'branches', brKimId, 'resources', makeSlugId('res')), {
      businessId,
      branchId: brKimId,
      name: 'Styling Chair 1-4',
      resourceType: 'chair',
      compatibleServiceIds: [svc1, svc2],
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'branches', brNyaId, 'resources', makeSlugId('res')), {
      businessId,
      branchId: brNyaId,
      name: 'Styling Chair Suite',
      resourceType: 'chair',
      compatibleServiceIds: [svc1, svc2],
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'branches', brNyaId, 'resources', makeSlugId('res')), {
      businessId,
      branchId: brNyaId,
      name: 'Treatment Room A',
      resourceType: 'room',
      compatibleServiceIds: [svc3],
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Sample staff (including cross-branch assignment!)
    batch.set(doc(db, 'businesses', businessId, 'members', makeSlugId('mem')), {
      businessId,
      name: actorName(user),
      email: (user.email ?? '').slice(0, 160),
      phone: '+250 788 410 220',
      role: 'owner',
      permissions: [],
      branchIds: [brKimId, brNyaId],
      serviceIds: [svc1, svc2, svc3],
      status: 'active',
      linkedUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'members', makeSlugId('mem')), {
      businessId,
      name: 'Aline Uwimana',
      email: 'aline@kigalibeauty.rw',
      phone: '+250 788 552 104',
      role: 'branch_manager',
      permissions: ['edit_branch_settings', 'edit_branch_workflow', 'assign_branch_staff', 'view_config_history'],
      branchIds: [brNyaId],
      serviceIds: [svc1, svc2, svc3],
      status: 'active',
      linkedUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'members', makeSlugId('mem')), {
      businessId,
      name: 'Jean Claude Habimana',
      email: 'jc@kigalibeauty.rw',
      phone: '+250 788 601 889',
      role: 'staff',
      permissions: ['view_business_profile'],
      branchIds: [brKimId, brNyaId],
      serviceIds: [svc1],
      status: 'active',
      linkedUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'members', makeSlugId('mem')), {
      businessId,
      name: 'Claudine Mukamana',
      email: 'claudine@kigalibeauty.rw',
      phone: '+250 788 712 403',
      role: 'receptionist',
      permissions: ['view_business_profile'],
      branchIds: [brNyaId],
      serviceIds: [],
      status: 'active',
      linkedUid: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Audit history
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
      businessId,
      scope: 'business',
      scopeId: businessId,
      scopeName: 'Kigali Beauty Group',
      version: 2,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: 'Locked payment methods and receipt preferences across all branches.',
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { lockedKeys: [] },
      newValues: { lockedKeys: ['operations.paymentMethods', 'operations.receiptEnabled'] },
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeSlugId('log')), {
      businessId,
      scope: 'branch',
      scopeId: brKimId,
      scopeName: 'Kimironko',
      version: 1,
      changedByUid: user.uid,
      changedByName: actorName(user),
      summary: 'Configured Kimironko as walk-in shared FIFO queue with local haircut price RWF 6,500.',
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { appointments: { mode: 'hybrid' } },
      newValues: { appointments: { mode: 'disabled' }, queue: { organization: 'shared', allocation: 'fifo' } },
      createdAt: serverTimestamp(),
    });

    // Sample live queue tickets & appointment so dashboards are populated
    const qt1Id = makeSlugId('qt');
    const qt2Id = makeSlugId('qt');
    const apt1Id = makeSlugId('apt');
    const todayStr = new Date().toISOString().slice(0, 10);

    batch.set(doc(db, 'businesses', businessId, 'queueTickets', qt1Id), {
      businessId,
      branchId: brKimId,
      branchName: 'Kimironko',
      ticketCode: 'SS-4K2M9Q',
      customerName: 'Patrick Ndayishimiye',
      customerPhone: '+250 788 301 445',
      customerUid: '',
      serviceId: svc1,
      serviceName: 'Precision Haircut & Wash',
      preferredStaffId: '',
      assignedStaffName: 'Jean Claude Habimana',
      entryMethod: 'walk_in',
      status: 'waiting',
      priceRwf: 6500,
      notes: 'Requested low fade.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'publicTickets', 'SS-4K2M9Q'), {
      ticketCode: 'SS-4K2M9Q',
      businessId,
      businessName: 'Kigali Beauty Group',
      branchName: 'Kimironko',
      serviceName: 'Precision Haircut & Wash',
      assignedStaffName: 'Jean Claude Habimana',
      status: 'waiting',
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'businesses', businessId, 'queueTickets', qt2Id), {
      businessId,
      branchId: brNyaId,
      branchName: 'Nyarugenge',
      ticketCode: 'SS-8R5T3P',
      customerName: 'Sandrine Iradukunda',
      customerPhone: '+250 788 922 110',
      customerUid: '',
      serviceId: svc2,
      serviceName: 'Knotless Braids (Medium)',
      preferredStaffId: '',
      assignedStaffName: 'Aline Uwimana',
      entryMethod: 'qr_code',
      status: 'in_service',
      priceRwf: 40000,
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'businesses', businessId, 'appointments', apt1Id), {
      businessId,
      branchId: brNyaId,
      branchName: 'Nyarugenge',
      bookingCode: 'BK-9N7W4K',
      customerName: 'Diane Uwase',
      customerPhone: '+250 788 640 992',
      customerUid: '',
      serviceId: svc3,
      serviceName: 'Deep Conditioning & Facial Steam',
      assignedStaffName: 'Aline Uwimana',
      scheduledDate: todayStr,
      scheduledTime: '14:30',
      durationMinutes: 60,
      priceRwf: 22000,
      status: 'confirmed',
      notes: 'Sensitive skin preference noted.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    // Publish non-PII public storefront for account-free customer discovery
    const loadedBiz = {
      id: businessId,
      ownerId: user.uid,
      name: 'Kigali Beauty Group',
      category: 'hair_salon' as BusinessCategory,
      status: 'active' as BusinessStatus,
      description: 'Multi-branch hair styling, grooming, and beauty studio group across Kigali.',
      phone: '+250 788 410 220',
      country: 'Rwanda',
      currency: 'RWF',
      timezone: 'Africa/Kigali',
      templateId: template.id,
      templateVersion: template.version,
      configVersion: 2,
      onboardingStep: 8,
      onboardingCompleted: true,
      config: {
        ...template.defaults,
        lockedKeys: ['operations.paymentMethods', 'operations.receiptEnabled'],
      },
    } as BusinessRecord;

    const bundle = await loadBusinessBundle(businessId);
    await syncPublicBusiness(loadedBiz, bundle.branches, bundle.services, bundle.members);
    await syncOwnerMembershipIndex(
      user.uid,
      { id: businessId, name: 'Kigali Beauty Group', category: 'hair_salon' },
      'owner',
    );
    return businessId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `businesses/${businessId}`);
  }
}
