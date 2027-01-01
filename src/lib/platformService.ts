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
import { resolveEffectiveConfig } from './configEngine';
import { writePlatformAuditLog } from './identityService';
import {
  getSlotBuckets,
  makeSlotLockId,
  normalizeStaffKey,
} from './dateUtils';
import type {
  AppointmentRecord,
  AppointmentStatus,
  BranchRecord,
  BusinessRecord,
  BusinessStatus,
  CustomerActivityRecord,
  EntryMethod,
  FavoriteBusinessRecord,
  GalleryItemRecord,
  MemberRecord,
  OrderItem,
  PaymentMethod,
  PlanId,
  PlanStatus,
  PlatformGlobalConfig,
  ProductRecord,
  PublicBookingLookup,
  PublicBusinessRecord,
  PublicGalleryItemSummary,
  PublicOfferRecord,
  PublicOrderLookup,
  PublicSlotLockRecord,
  PublicTicketLookup,
  QueueTicketRecord,
  QueueTicketStatus,
  ServiceRecord,
  SupportTicketRecord,
} from '../types/sokostyle';

export const PLATFORM_ADMIN_EMAIL = 'generaskagiraneza9@gmail.com';

export function isVerifiedPlatformAdmin(user: User | null): boolean {
  return Boolean(user && user.emailVerified && user.email === PLATFORM_ADMIN_EMAIL);
}

function makeCode(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${out}`;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`.slice(0, 64);
}

export function toBusinessSlug(name: string, businessId: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const suffix = businessId.slice(-6).replace(/[^a-zA-Z0-9]/g, '');
  return `${base || 'studio'}-${suffix}`;
}

export async function syncPublicBusiness(
  business: BusinessRecord,
  branches: BranchRecord[],
  services: ServiceRecord[],
  members: MemberRecord[],
  products?: ProductRecord[],
  galleryItems?: GalleryItemRecord[],
): Promise<string> {
  const slug = toBusinessSlug(business.name, business.id);
  const path = `publicBusinesses/${slug}`;
  try {
    const activeBranches = branches.filter((b) => b.status !== 'archived');
    const primaryDistrict = activeBranches[0]?.district ?? 'Gasabo (Kigali)';
    const acceptsWalkIns = business.config.queue.enabled;
    const acceptsAppointments = business.config.appointments.mode !== 'disabled';

    const published = business.storefrontSettings?.published !== false;
    const effectiveStatus: BusinessStatus = published ? business.status : 'setup';

    let resolvedProducts = products;
    if (!resolvedProducts) {
      try {
        const prodSnap = await getDocs(query(collection(db, `businesses/${business.id}/products`), limit(80)));
        resolvedProducts = prodSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ProductRecord, 'id'>),
        }));
      } catch {
        resolvedProducts = [];
      }
    }

    let resolvedGallery = galleryItems;
    if (!resolvedGallery) {
      try {
        const galSnap = await getDocs(query(collection(db, `businesses/${business.id}/gallery`), limit(80)));
        resolvedGallery = galSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GalleryItemRecord, 'id'>),
        }));
      } catch {
        resolvedGallery = [];
      }
    }

    // Strictly enforce customer privacy: ONLY published + customerConsentConfirmed items reach publicBusinesses!
    const consentedGallery = resolvedGallery
      .filter((g) => g.status === 'published' && g.customerConsentConfirmed === true)
      .sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return a.sortOrder - b.sortOrder;
      })
      .slice(0, 40)
      .map((g) => ({
        id: g.id,
        imageUrl: g.imageUrl.slice(0, 180000),
        ...(g.mediaType ? { mediaType: g.mediaType } : {}),
        ...(g.videoUrl ? { videoUrl: g.videoUrl.slice(0, 500) } : {}),
        ...(g.videoDurationSec !== undefined
          ? { videoDurationSec: Math.max(0, Math.min(120, Math.round(g.videoDurationSec))) }
          : {}),
        ...(g.title ? { title: g.title.slice(0, 100) } : {}),
        ...(g.caption ? { caption: g.caption.slice(0, 300) } : {}),
        ...(g.altText ? { altText: g.altText.slice(0, 220) } : {}),
        ...(g.suggestedFilename ? { suggestedFilename: g.suggestedFilename.slice(0, 120) } : {}),
        category: g.category.slice(0, 60),
        ...(g.serviceId ? { serviceId: g.serviceId.slice(0, 128) } : {}),
        ...(g.serviceName ? { serviceName: g.serviceName.slice(0, 100) } : {}),
        ...(g.staffName ? { staffName: g.staffName.slice(0, 120) } : {}),
        ...(g.branchId ? { branchId: g.branchId.slice(0, 128) } : {}),
        ...(g.branchName ? { branchName: g.branchName.slice(0, 100) } : {}),
        featured: Boolean(g.featured),
        sortOrder: g.sortOrder ?? 0,
        publishedAt: g.updatedAt?.toDate?.()?.toISOString().slice(0, 10) ?? new Date().toISOString().slice(0, 10),
      }));

    // Keep total embedded image data safely under Firestore's 1 MiB per-document limit.
    let embeddedBudget = 760_000;
    const takeImage = (raw: string | undefined, maxLen: number): string | undefined => {
      if (!raw) return undefined;
      const trimmed = raw.trim().slice(0, maxLen);
      if (!trimmed) return undefined;
      const isData = /^data:image\//i.test(trimmed);
      if (!isData) return trimmed;
      if (trimmed.length > embeddedBudget) return undefined;
      embeddedBudget -= trimmed.length;
      return trimmed;
    };

    const safeLogo = takeImage(business.logoUrl, 85000);
    const safeCover = takeImage(business.coverImageUrl, 230000);

    const normalizedDomain = (business.customDomain ?? '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/.*$/, '')
      .slice(0, 160);

    const activeStaff = members
      .filter((m) => m.status === 'active' && (m.role === 'staff' || m.role === 'branch_manager' || m.role === 'owner'))
      .slice(0, 50);

    const activeServices = services
      .filter((s) => s.status === 'active')
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .slice(0, 80);

    const safeServices = activeServices.map((s) => {
      const img = takeImage(s.imageUrl, 180000);
      return {
        id: s.id,
        name: s.name,
        category: s.category,
        ...(s.description ? { description: s.description.slice(0, 400) } : {}),
        ...(img ? { imageUrl: img } : {}),
        ...(s.additionalImageUrls && s.additionalImageUrls.length > 0
          ? { additionalImageUrls: s.additionalImageUrls.slice(0, 8) }
          : {}),
        durationMinutes: s.durationMinutes,
        priceRwf: s.priceRwf,
        ...(s.priceMaxRwf !== undefined ? { priceMaxRwf: s.priceMaxRwf } : {}),
        ...(s.pricingModel ? { pricingModel: s.pricingModel } : {}),
        ...(s.options && s.options.length > 0 ? { options: s.options.slice(0, 30) } : {}),
        ...(s.preparationNote ? { preparationNote: s.preparationNote.slice(0, 300) } : {}),
        ...(s.bookingPolicyNote ? { bookingPolicyNote: s.bookingPolicyNote.slice(0, 300) } : {}),
        ...(s.availableBranchIds && s.availableBranchIds.length > 0
          ? { availableBranchIds: s.availableBranchIds.slice(0, 30) }
          : {}),
        ...(s.availableStaffIds && s.availableStaffIds.length > 0
          ? { availableStaffIds: s.availableStaffIds.slice(0, 50) }
          : {}),
        ...(s.sortOrder !== undefined ? { sortOrder: s.sortOrder } : {}),
        ...(s.isPackage ? { isPackage: true } : {}),
        ...(s.includedServiceNames && s.includedServiceNames.length > 0
          ? { includedServiceNames: s.includedServiceNames.slice(0, 20) }
          : {}),
      };
    });

    const safeProducts = resolvedProducts
      .filter((p) => p.status === 'active')
      .slice(0, 80)
      .map((p) => {
        const img = takeImage(p.imageUrl, 180000);
        return {
          id: p.id,
          name: p.name,
          category: p.category,
          ...(p.description ? { description: p.description.slice(0, 300) } : {}),
          ...(img ? { imageUrl: img } : {}),
          priceRwf: p.priceRwf,
          ...(p.compareAtPriceRwf && p.compareAtPriceRwf > p.priceRwf
            ? { compareAtPriceRwf: p.compareAtPriceRwf }
            : {}),
          ...(p.askPriceOnWhatsApp ? { askPriceOnWhatsApp: true } : {}),
          ...(p.variantLabel?.trim() ? { variantLabel: p.variantLabel.trim().slice(0, 40) } : {}),
          ...(Array.isArray(p.variants) && p.variants.length > 0
            ? { variants: p.variants.slice(0, 20) }
            : {}),
          stockQty: p.stockQty,
        };
      });

    // Keep lightweight inline gallery previews for cards; full gallery lives in publicBusinesses/{slug}/gallery.
    const inlineGalleryItems = consentedGallery
      .slice(0, 8)
      .map((g) => {
        const img = takeImage(g.imageUrl, 180000);
        return img ? { ...g, imageUrl: img } : null;
      })
      .filter((g): g is NonNullable<typeof g> => g !== null);

    const safeGalleryUrls = (business.galleryUrls ?? [])
      .slice(0, 12)
      .map((u) => takeImage(u, 150000))
      .filter((u): u is string => Boolean(u));

    let preservedSeoMeta: PublicBusinessRecord['seoMeta'] | undefined;
    try {
      const existingPub = await getDoc(doc(db, 'publicBusinesses', slug));
      if (existingPub.exists()) {
        preservedSeoMeta = (existingPub.data() as PublicBusinessRecord).seoMeta;
      }
    } catch {
      preservedSeoMeta = undefined;
    }

    await setDoc(doc(db, 'publicBusinesses', slug), {
      businessId: business.id,
      ownerId: business.ownerId,
      slug,
      name: business.name.slice(0, 120),
      category: business.category,
      status: effectiveStatus,
      planId: business.planId ?? 'free',
      description: (business.description ?? '').slice(0, 600),
      primaryDistrict,
      countryCode: (() => {
        const raw = (business.country || 'RW').trim().toUpperCase();
        if (raw === 'SOUTH AFRICA' || raw === 'ZA') return 'ZA';
        if (raw === 'KENYA' || raw === 'KE') return 'KE';
        if (raw === 'UGANDA' || raw === 'UG') return 'UG';
        if (raw === 'RWANDA' || raw === 'RW') return 'RW';
        return raw.slice(0, 2) || 'RW';
      })(),
      currency: business.currency || 'RWF',
      acceptsWalkIns,
      acceptsAppointments,
      ...(business.phone ? { phone: business.phone.slice(0, 40) } : {}),
      ...(business.whatsappPhone ? { whatsappPhone: business.whatsappPhone.slice(0, 40) } : {}),
      ...(business.email ? { email: business.email.slice(0, 160) } : {}),
      ...(business.website ? { website: business.website.slice(0, 200) } : {}),
      ...(safeLogo ? { logoUrl: safeLogo } : {}),
      ...(safeCover ? { coverImageUrl: safeCover } : {}),
      ...(business.brandColor ? { brandColor: business.brandColor.slice(0, 16) } : {}),
      ...(business.storefrontSlug ? { storefrontSlug: business.storefrontSlug.slice(0, 64) } : {}),
      ...(normalizedDomain ? { customDomain: normalizedDomain } : {}),
      ...(business.customDomainStatus ? { customDomainStatus: business.customDomainStatus } : {}),
      ...(business.preferredDomainMode ? { preferredDomainMode: business.preferredDomainMode } : {}),
      ...(business.publicLanguages && business.publicLanguages.length > 0
        ? { publicLanguages: business.publicLanguages.slice(0, 6) }
        : {}),
      ...(business.instagramUrl ? { instagramUrl: business.instagramUrl.slice(0, 200) } : {}),
      ...(business.facebookUrl ? { facebookUrl: business.facebookUrl.slice(0, 200) } : {}),
      ...(business.tiktokUrl ? { tiktokUrl: business.tiktokUrl.slice(0, 200) } : {}),
      ...(business.announcement ? { announcement: business.announcement.slice(0, 280) } : {}),
      ...(business.bookingPolicy ? { bookingPolicy: business.bookingPolicy.slice(0, 500) } : {}),
      ...(safeGalleryUrls.length > 0 ? { galleryUrls: safeGalleryUrls } : {}),
      galleryItems: inlineGalleryItems,
      ...(business.galleryCategories && business.galleryCategories.length > 0
        ? { galleryCategories: business.galleryCategories.slice(0, 30) }
        : {}),
      ...(business.serviceCategories && business.serviceCategories.length > 0
        ? { serviceCategories: business.serviceCategories.slice(0, 30) }
        : {}),
      ...(business.storefrontSettings ? { storefrontSettings: business.storefrontSettings } : {}),
      ...(business.websiteConfig ? { websiteConfig: business.websiteConfig } : {}),
      depositPolicy: {
        enabled: Boolean(business.config?.appointments?.depositRequired),
        mode: business.config?.appointments?.depositMode === 'fixed' ? 'fixed' : 'percent',
        amountRwf: Math.max(0, Math.round(business.config?.appointments?.depositAmountRwf ?? 0)),
        percent: Math.max(0, Math.min(100, Math.round(business.config?.appointments?.depositPercent ?? 20))),
        ...(business.config?.appointments?.depositMomoNumber?.trim()
          ? { momoNumber: business.config.appointments.depositMomoNumber.trim().slice(0, 40) }
          : {}),
        ...(business.config?.appointments?.depositNote?.trim()
          ? { note: business.config.appointments.depositNote.trim().slice(0, 240) }
          : {}),
        freeConsultationEnabled: Boolean(business.config?.appointments?.freeConsultationEnabled ?? true),
        freeConsultationMinutes: Math.max(5, Math.min(60, Math.round(business.config?.appointments?.freeConsultationMinutes ?? 15))),
      },
      ...(preservedSeoMeta ? { seoMeta: preservedSeoMeta } : {}),
      ...(business.hostSalonName ? { hostSalonName: business.hostSalonName.slice(0, 120) } : {}),
      ...(business.hostSalonSlug ? { hostSalonSlug: business.hostSalonSlug.slice(0, 100) } : {}),
      branches: activeBranches.slice(0, 30).map((b) => {
        const eff = resolveEffectiveConfig(business, b).effective;
        return {
          id: b.id,
          name: b.name,
          code: b.code,
          district: b.district,
          address: b.address,
          ...(b.phone ? { phone: b.phone.slice(0, 40) } : {}),
          ...(b.mapEmbedUrl ? { mapEmbedUrl: b.mapEmbedUrl.slice(0, 600) } : {}),
          status: b.status,
          acceptsWalkIns: eff.queue.enabled,
          acceptsAppointments: eff.appointments.mode !== 'disabled',
          slotIntervalMinutes: eff.appointments.slotIntervalMinutes || 30,
          hours: b.hours,
        };
      }),
      services: safeServices,
      products: safeProducts,
      staffNames: activeStaff.map((m) => m.name),
      staffProfiles: activeStaff.map((m) => {
        const photo = takeImage(m.photoUrl, 120000);
        return {
          id: m.id,
          name: m.name,
          role: m.role,
          serviceIds: (m.serviceIds ?? []).slice(0, 50),
          branchIds: (m.branchIds ?? []).slice(0, 20),
          ...(photo ? { photoUrl: photo } : {}),
        };
      }),
      updatedAt: serverTimestamp(),
    });

    // Mirror full crisp consented gallery into publicBusinesses/{slug}/gallery so
    // salons can upload unlimited photos from phones/computers without hitting 1 MiB limits.
    try {
      const pubGalCol = collection(db, 'publicBusinesses', slug, 'gallery');
      const existingPubGal = await getDocs(query(pubGalCol, limit(100)));
      const nextIds = new Set(consentedGallery.map((g) => g.id));
      const batch = writeBatch(db);
      for (const oldDoc of existingPubGal.docs) {
        if (!nextIds.has(oldDoc.id)) {
          batch.delete(oldDoc.ref);
        }
      }
      for (const g of consentedGallery) {
        batch.set(doc(pubGalCol, g.id), {
          id: g.id,
          businessId: business.id,
          ownerId: business.ownerId,
          imageUrl: g.imageUrl,
          ...(g.mediaType ? { mediaType: g.mediaType } : {}),
          ...(g.videoUrl ? { videoUrl: g.videoUrl } : {}),
          ...(g.videoDurationSec !== undefined ? { videoDurationSec: g.videoDurationSec } : {}),
          ...(g.title ? { title: g.title } : {}),
          ...(g.caption ? { caption: g.caption } : {}),
          ...(g.altText ? { altText: g.altText } : {}),
          ...(g.suggestedFilename ? { suggestedFilename: g.suggestedFilename } : {}),
          category: g.category,
          ...(g.serviceId ? { serviceId: g.serviceId } : {}),
          ...(g.serviceName ? { serviceName: g.serviceName } : {}),
          ...(g.staffName ? { staffName: g.staffName } : {}),
          ...(g.branchId ? { branchId: g.branchId } : {}),
          ...(g.branchName ? { branchName: g.branchName } : {}),
          featured: g.featured,
          sortOrder: g.sortOrder,
          publishedAt: g.publishedAt,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch {
      // Non-fatal fallback: inlineGalleryItems remain available on the main public business doc.
    }

    return slug;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadPublicGalleryForSlug(slug: string): Promise<PublicGalleryItemSummary[]> {
  try {
    const snap = await getDocs(query(collection(db, 'publicBusinesses', slug, 'gallery'), limit(60)));
    const rows: PublicGalleryItemSummary[] = snap.docs.map((d) => {
      const data = d.data() as PublicGalleryItemSummary;
      return {
        id: d.id,
        imageUrl: data.imageUrl,
        ...(data.mediaType ? { mediaType: data.mediaType } : {}),
        ...(data.videoUrl ? { videoUrl: data.videoUrl } : {}),
        ...(data.videoDurationSec !== undefined ? { videoDurationSec: data.videoDurationSec } : {}),
        ...(data.title ? { title: data.title } : {}),
        ...(data.caption ? { caption: data.caption } : {}),
        ...(data.altText ? { altText: data.altText } : {}),
        ...(data.suggestedFilename ? { suggestedFilename: data.suggestedFilename } : {}),
        category: data.category || 'Portfolio',
        ...(data.serviceId ? { serviceId: data.serviceId } : {}),
        ...(data.serviceName ? { serviceName: data.serviceName } : {}),
        ...(data.staffName ? { staffName: data.staffName } : {}),
        ...(data.branchId ? { branchId: data.branchId } : {}),
        ...(data.branchName ? { branchName: data.branchName } : {}),
        featured: Boolean(data.featured),
        sortOrder: data.sortOrder ?? 0,
        ...(data.publishedAt ? { publishedAt: data.publishedAt } : {}),
      };
    });
    rows.sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    });
    return rows;
  } catch {
    return [];
  }
}

export async function createProductOrder(
  businessId: string,
  input: {
    businessName?: string;
    businessPhone?: string;
    currency?: string;
    customerName: string;
    customerPhone: string;
    customerUid?: string;
    items: OrderItem[];
    paymentMethod: PaymentMethod;
    fulfillmentType: 'pickup' | 'delivery';
    deliveryAddress?: string;
    notes?: string;
  },
): Promise<{ orderId: string; orderCode: string; subtotalRwf: number }> {
  const orderId = makeId('ord');
  const orderCode = makeCode('OR');
  const path = `businesses/${businessId}/orders/${orderId}`;
  const cleanItems = input.items
    .filter((i) => i.qty > 0)
    .slice(0, 30)
    .map((i) => {
      const unit = Math.max(0, Math.round(i.unitPriceRwf));
      const qty = Math.max(1, Math.min(99, Math.round(i.qty)));
      return {
        productId: i.productId.slice(0, 128),
        name: i.name.slice(0, 120),
        unitPriceRwf: unit,
        qty,
        lineTotalRwf: unit * qty,
      };
    });
  const subtotalRwf = cleanItems.reduce((sum, i) => sum + i.lineTotalRwf, 0);
  const itemCount = cleanItems.reduce((sum, i) => sum + i.qty, 0);
  const itemsSummary = cleanItems
    .map((i) => `${i.qty}x ${i.name}`)
    .join(', ')
    .slice(0, 300);
  const bizName = (input.businessName || 'SokoStyle Store').trim().slice(0, 120);
  const bizPhone = (input.businessPhone || '').trim().slice(0, 40);
  const currency = (input.currency || 'RWF').trim().toUpperCase().slice(0, 10);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', businessId, 'orders', orderId), {
      businessId,
      orderCode,
      customerName: input.customerName.trim().slice(0, 120) || 'Guest Customer',
      customerPhone: input.customerPhone.trim().slice(0, 40),
      customerUid: input.customerUid ?? '',
      items: cleanItems,
      subtotalRwf,
      paymentMethod: input.paymentMethod,
      fulfillmentType: input.fulfillmentType,
      ...(input.deliveryAddress?.trim()
        ? { deliveryAddress: input.deliveryAddress.trim().slice(0, 240) }
        : {}),
      ...(input.notes?.trim() ? { notes: input.notes.trim().slice(0, 300) } : {}),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Zero-PII public order tracking doc (no customer name, phone, address, or email)
    batch.set(doc(db, 'publicOrders', orderCode), {
      orderCode,
      businessId,
      businessName: bizName,
      ...(bizPhone ? { businessPhone: bizPhone } : {}),
      itemCount: Math.max(1, Math.min(500, itemCount)),
      itemsSummary: itemsSummary || 'Product order',
      subtotalAmount: Math.max(0, Math.round(subtotalRwf)),
      currency: currency.length >= 3 ? currency : 'RWF',
      fulfillmentType: input.fulfillmentType,
      status: 'pending',
      updatedAt: serverTimestamp(),
    });

    if (input.customerUid) {
      batch.set(doc(db, 'users', input.customerUid, 'activity', orderId), {
        userId: input.customerUid,
        kind: 'order',
        businessId,
        businessName: bizName,
        branchName: input.fulfillmentType === 'delivery' ? 'Delivery' : 'Pickup',
        code: orderCode,
        serviceName: (itemsSummary || 'Product order').slice(0, 100),
        priceRwf: Math.max(0, Math.round(subtotalRwf)),
        status: 'pending',
        scheduledLabel: input.fulfillmentType === 'delivery' ? 'Delivery order' : 'In-store pickup',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { orderId, orderCode, subtotalRwf };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function lookupPublicOrder(orderCode: string): Promise<PublicOrderLookup | null> {
  const clean = orderCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (clean.length < 4) return null;
  const path = `publicOrders/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'publicOrders', clean));
    return snap.exists() ? (snap.data() as PublicOrderLookup) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function loadPublicBusinesses(includeInactive = false): Promise<PublicBusinessRecord[]> {
  const path = 'publicBusinesses';
  try {
    const q = includeInactive
      ? query(collection(db, path), limit(60))
      : query(collection(db, path), where('status', '==', 'active'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PublicBusinessRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadPublicBusinessBySlug(slug: string): Promise<PublicBusinessRecord | null> {
  const clean = slug.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!clean) return null;
  const path = `publicBusinesses/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'publicBusinesses', clean));
    return snap.exists() ? (snap.data() as PublicBusinessRecord) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function loadPublicBusinessByCustomDomain(
  hostname: string,
): Promise<PublicBusinessRecord | null> {
  const clean = hostname
    .trim()
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/:\d+$/, '');
  if (!clean) return null;
  const path = 'publicBusinesses';
  try {
    const q = query(
      collection(db, path),
      where('customDomain', '==', clean),
      where('status', '==', 'active'),
      limit(1),
    );
    const snap = await getDocs(q);
    return snap.empty ? null : (snap.docs[0].data() as PublicBusinessRecord);
  } catch {
    return null;
  }
}

export async function loadPublicBusinessBySubdomainOrSlug(
  rawSlug: string,
): Promise<PublicBusinessRecord | null> {
  const clean = rawSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 64);
  if (!clean) return null;
  // 1) Try custom storefrontSlug first (e.g. "kigali-cuts" for kigali-cuts.sokostyle.com)
  try {
    const q = query(
      collection(db, 'publicBusinesses'),
      where('storefrontSlug', '==', clean),
      where('status', '==', 'active'),
      limit(1),
    );
    const snap = await getDocs(q);
    if (!snap.empty) return snap.docs[0].data() as PublicBusinessRecord;
  } catch {
    // Fall through to document ID lookup
  }
  // 2) Fall back to canonical slug document ID
  return loadPublicBusinessBySlug(clean);
}

export async function checkSlugAvailability(
  slug: string,
  excludeBusinessId: string,
): Promise<{ available: boolean; reason?: string }> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return { available: false, reason: 'Please enter a valid slug.' };
  try {
    // Check live admin-configured reserved subdomains from platformConfig/global
    try {
      const globalCfgSnap = await getDoc(doc(db, 'platformConfig', 'global'));
      if (globalCfgSnap.exists()) {
        const extra = (globalCfgSnap.data() as { extraReservedSubdomains?: string[] }).extraReservedSubdomains ?? [];
        if (extra.map((s) => s.trim().toLowerCase()).includes(clean)) {
          return { available: false, reason: `"${clean}" is reserved by SokoStyle platform administrators.` };
        }
      }
    } catch {
      // Non-fatal fallback
    }
    const q = query(
      collection(db, 'publicBusinesses'),
      where('storefrontSlug', '==', clean),
      limit(2),
    );
    const snap = await getDocs(q);
    const conflict = snap.docs.find((d) => (d.data() as PublicBusinessRecord).businessId !== excludeBusinessId);
    if (conflict) {
      return { available: false, reason: 'This storefront subdomain is already taken by another business.' };
    }
    const directDoc = await getDoc(doc(db, 'publicBusinesses', clean));
    if (directDoc.exists() && (directDoc.data() as PublicBusinessRecord).businessId !== excludeBusinessId) {
      return { available: false, reason: 'This slug conflicts with an existing business link.' };
    }
    return { available: true };
  } catch {
    return { available: false, reason: 'Could not verify availability right now. Please try again.' };
  }
}

export async function checkCustomDomainAvailability(
  hostname: string,
  excludeBusinessId: string,
): Promise<{ available: boolean; reason?: string }> {
  const clean = hostname.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
  if (!clean) return { available: false, reason: 'Please enter a valid domain name.' };
  try {
    const q = query(
      collection(db, 'publicBusinesses'),
      where('customDomain', '==', clean),
      limit(2),
    );
    const snap = await getDocs(q);
    const conflict = snap.docs.find((d) => (d.data() as PublicBusinessRecord).businessId !== excludeBusinessId);
    if (conflict) {
      return { available: false, reason: 'This domain is already claimed by another SokoStyle business.' };
    }
    return { available: true };
  } catch {
    return { available: false, reason: 'Unable to check domain ownership right now.' };
  }
}

export function generateDomainVerificationToken(businessId: string): string {
  const safeId = businessId.replace(/[^a-zA-Z0-9]/g, '').slice(-8).toLowerCase();
  const rand = Math.random().toString(36).slice(2, 10);
  return `sokostyle-verify=${safeId}-${rand}`;
}

export async function loadQueueTickets(businessId: string): Promise<QueueTicketRecord[]> {
  const path = `businesses/${businessId}/queueTickets`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<QueueTicketRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createQueueTicket(
  input: {
    businessId: string;
    businessName: string;
    branchId: string;
    branchName: string;
    customerName: string;
    customerPhone: string;
    customerUid?: string;
    serviceId: string;
    serviceName: string;
    preferredStaffId?: string;
    assignedStaffName?: string;
    entryMethod: EntryMethod;
    priceRwf: number;
    notes?: string;
  },
  user: User | null,
): Promise<{ id: string; ticketCode: string }> {
  const id = makeId('qt');
  const ticketCode = makeCode('SS');
  const path = `businesses/${input.businessId}/queueTickets/${id}`;
  try {
    const assignedName = (input.assignedStaffName || 'Next available').slice(0, 120);
    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', input.businessId, 'queueTickets', id), {
      businessId: input.businessId,
      branchId: input.branchId,
      branchName: input.branchName.slice(0, 100),
      ticketCode,
      customerName: input.customerName.trim().slice(0, 100) || 'Guest',
      customerPhone: input.customerPhone.trim().slice(0, 40),
      customerUid: user?.uid ?? input.customerUid ?? '',
      serviceId: input.serviceId,
      serviceName: input.serviceName.slice(0, 100),
      preferredStaffId: input.preferredStaffId ?? '',
      assignedStaffName: assignedName,
      entryMethod: input.entryMethod,
      status: 'waiting' as QueueTicketStatus,
      priceRwf: Math.max(0, Math.round(input.priceRwf)),
      notes: (input.notes ?? '').trim().slice(0, 240),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Non-PII public lookup doc keyed by unguessable random ticket code
    batch.set(doc(db, 'publicTickets', ticketCode), {
      ticketCode,
      businessId: input.businessId,
      businessName: input.businessName.slice(0, 120),
      branchName: input.branchName.slice(0, 100),
      serviceName: input.serviceName.slice(0, 100),
      assignedStaffName: assignedName,
      status: 'waiting' as QueueTicketStatus,
      updatedAt: serverTimestamp(),
    });

    // Signed-in customer activity mirror
    if (user) {
      batch.set(doc(db, 'users', user.uid, 'activity', id), {
        userId: user.uid,
        kind: 'queue',
        businessId: input.businessId,
        businessName: input.businessName.slice(0, 120),
        branchName: input.branchName.slice(0, 100),
        code: ticketCode,
        serviceName: input.serviceName.slice(0, 100),
        priceRwf: Math.max(0, Math.round(input.priceRwf)),
        status: 'waiting',
        scheduledLabel: 'Walk-in queue',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { id, ticketCode };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateQueueTicketStatus(
  user: User,
  businessId: string,
  ticket: QueueTicketRecord,
  status: QueueTicketStatus,
  assignedStaffName?: string,
): Promise<void> {
  const path = `businesses/${businessId}/queueTickets/${ticket.id}`;
  try {
    const nextStaff = (assignedStaffName ?? ticket.assignedStaffName).slice(0, 120);
    const nowIso = new Date().toISOString();
    const lifecyclePatch: Record<string, unknown> = {};
    if (status === 'called') lifecyclePatch.calledAt = nowIso;
    if (status === 'in_service') lifecyclePatch.startedAt = nowIso;
    if (status === 'completed') lifecyclePatch.completedAt = nowIso;

    const pubTicketRef = doc(db, 'publicTickets', ticket.ticketCode);
    const pubTicketSnap = await getDoc(pubTicketRef);
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', businessId, 'queueTickets', ticket.id), {
      status,
      assignedStaffName: nextStaff,
      ...lifecyclePatch,
      updatedAt: serverTimestamp(),
    });
    if (pubTicketSnap.exists()) {
      batch.update(pubTicketRef, {
        status,
        assignedStaffName: nextStaff,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeId('log')), {
      businessId,
      scope: 'queue',
      scopeId: ticket.id,
      scopeName: ticket.ticketCode,
      version: 1,
      changedByUid: user.uid,
      changedByName: (user.displayName || user.email || 'Staff').slice(0, 120),
      summary: `Queue ticket ${ticket.ticketCode} moved to ${status.replace('_', ' ')}${assignedStaffName ? ` (${nextStaff})` : ''}.`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { status: ticket.status, assignedStaffName: ticket.assignedStaffName },
      newValues: { status, assignedStaffName: nextStaff },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function lookupPublicTicket(ticketCode: string): Promise<PublicTicketLookup | null> {
  const clean = ticketCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (clean.length < 4) return null;
  const path = `publicTickets/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'publicTickets', clean));
    return snap.exists() ? (snap.data() as PublicTicketLookup) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function loadAppointments(businessId: string): Promise<AppointmentRecord[]> {
  const path = `businesses/${businessId}/appointments`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AppointmentRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadPublicSlotLocks(
  businessId: string,
  branchId: string,
  scheduledDate: string,
): Promise<PublicSlotLockRecord[]> {
  const path = 'publicSlotLocks';
  try {
    const q = query(
      collection(db, path),
      where('businessId', '==', businessId),
      where('branchId', '==', branchId),
      where('scheduledDate', '==', scheduledDate),
      limit(120),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PublicSlotLockRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createAppointment(
  input: {
    businessId: string;
    businessName: string;
    branchId: string;
    branchName: string;
    customerName: string;
    customerPhone: string;
    serviceId: string;
    serviceName: string;
    assignedStaffName?: string;
    scheduledDate: string;
    scheduledTime: string;
    durationMinutes: number;
    priceRwf: number;
    notes?: string;
    referencePhotos?: string[];
  },
  user: User | null,
): Promise<{ id: string; bookingCode: string }> {
  const id = makeId('apt');
  const bookingCode = makeCode('BK');
  const path = `businesses/${input.businessId}/appointments/${id}`;
  const cleanStaffName = (input.assignedStaffName || 'Assigned on arrival').trim().slice(0, 120);
  const lowerStaff = cleanStaffName.toLowerCase();
  const shouldLockStaff =
    Boolean(lowerStaff) &&
    lowerStaff !== 'assigned on arrival' &&
    lowerStaff !== 'next available' &&
    lowerStaff !== 'any';
  const staffKey = normalizeStaffKey(cleanStaffName);
  const buckets = shouldLockStaff
    ? getSlotBuckets(input.scheduledTime, input.durationMinutes || 30)
    : [];

  try {
    await runTransaction(db, async (tx) => {
      if (buckets.length > 0) {
        const lockRefs = buckets.map((bucketTime) =>
          doc(
            db,
            'publicSlotLocks',
            makeSlotLockId(input.businessId, input.branchId, cleanStaffName, input.scheduledDate, bucketTime),
          ),
        );
        const lockSnaps = await Promise.all(lockRefs.map((ref) => tx.get(ref)));
        const conflictSnap = lockSnaps.find((s) => s.exists());
        if (conflictSnap) {
          const data = conflictSnap.data() as PublicSlotLockRecord;
          throw new Error(
            data.status === 'blocked'
              ? `${cleanStaffName} is blocked off at ${input.scheduledTime} on ${input.scheduledDate}. Please choose another slot.`
              : `${cleanStaffName} is already booked at ${input.scheduledTime} on ${input.scheduledDate}. Please choose another slot or staff member.`,
          );
        }

        lockRefs.forEach((ref, idx) => {
          tx.set(ref, {
            businessId: input.businessId,
            branchId: input.branchId,
            staffKey,
            scheduledDate: input.scheduledDate,
            bucketTime: buckets[idx],
            status: 'booked',
            bookingCode: 'booked_slot',
            updatedAt: serverTimestamp(),
          });
        });
      }

      tx.set(doc(db, 'businesses', input.businessId, 'appointments', id), {
        businessId: input.businessId,
        branchId: input.branchId,
        branchName: input.branchName.slice(0, 100),
        bookingCode,
        customerName: input.customerName.trim().slice(0, 100),
        customerPhone: input.customerPhone.trim().slice(0, 40),
        customerUid: user?.uid ?? '',
        serviceId: input.serviceId,
        serviceName: input.serviceName.slice(0, 100),
        assignedStaffName: cleanStaffName,
        scheduledDate: input.scheduledDate,
        scheduledTime: input.scheduledTime,
        durationMinutes: Math.max(5, Math.min(600, Math.round(input.durationMinutes || 30))),
        priceRwf: Math.max(0, Math.round(input.priceRwf)),
        status: 'pending' as AppointmentStatus,
        notes: (input.notes ?? '').trim().slice(0, 240),
        ...(input.referencePhotos && input.referencePhotos.length > 0
          ? {
              referencePhotos: input.referencePhotos
                .filter((u) => typeof u === 'string' && u.length > 0 && u.length <= 130_000)
                .slice(0, 5),
            }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Zero-PII public lookup doc keyed by unguessable BK-... code (no customer name/phone)
      tx.set(doc(db, 'publicBookings', bookingCode), {
        bookingCode,
        businessId: input.businessId,
        businessName: input.businessName.slice(0, 120),
        branchId: input.branchId,
        branchName: input.branchName.slice(0, 100),
        serviceName: input.serviceName.slice(0, 100),
        assignedStaffName: cleanStaffName,
        scheduledDate: input.scheduledDate,
        scheduledTime: input.scheduledTime,
        durationMinutes: Math.max(5, Math.min(600, Math.round(input.durationMinutes || 30))),
        status: 'pending' as AppointmentStatus,
        updatedAt: serverTimestamp(),
      });

      if (user) {
        tx.set(doc(db, 'users', user.uid, 'activity', id), {
          userId: user.uid,
          kind: 'booking',
          businessId: input.businessId,
          businessName: input.businessName.slice(0, 120),
          branchName: input.branchName.slice(0, 100),
          code: bookingCode,
          serviceName: input.serviceName.slice(0, 100),
          priceRwf: Math.max(0, Math.round(input.priceRwf)),
          status: 'pending',
          scheduledLabel: `${input.scheduledDate} · ${input.scheduledTime}`,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    });

    return { id, bookingCode };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('already booked') || err.message.includes('is blocked off'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function createQuickBlock(
  user: User,
  input: {
    businessId: string;
    branchId: string;
    branchName: string;
    staffName: string;
    scheduledDate: string;
    scheduledTime: string;
    durationMinutes: number;
    reason?: string;
  },
): Promise<{ id: string; bookingCode: string }> {
  const id = makeId('blk');
  const bookingCode = makeCode('BLK');
  const path = `businesses/${input.businessId}/appointments/${id}`;
  const cleanStaffName = input.staffName.trim().slice(0, 120);
  const staffKey = normalizeStaffKey(cleanStaffName);
  const duration = Math.max(15, Math.min(480, Math.round(input.durationMinutes || 30)));
  const buckets = getSlotBuckets(input.scheduledTime, duration);
  const reason = (input.reason ?? 'Offline phone booking / Quick-Block').trim().slice(0, 240);

  try {
    await runTransaction(db, async (tx) => {
      const lockRefs = buckets.map((bucketTime) =>
        doc(
          db,
          'publicSlotLocks',
          makeSlotLockId(input.businessId, input.branchId, cleanStaffName, input.scheduledDate, bucketTime),
        ),
      );
      const lockSnaps = await Promise.all(lockRefs.map((ref) => tx.get(ref)));
      const conflictSnap = lockSnaps.find((s) => s.exists());
      if (conflictSnap) {
        throw new Error(
          `${cleanStaffName} already has a booking or block overlapping ${input.scheduledTime} on ${input.scheduledDate}.`,
        );
      }

      lockRefs.forEach((ref, idx) => {
        tx.set(ref, {
          businessId: input.businessId,
          branchId: input.branchId,
          staffKey,
          scheduledDate: input.scheduledDate,
          bucketTime: buckets[idx],
          status: 'blocked',
          bookingCode: 'blocked_slot',
          updatedAt: serverTimestamp(),
        });
      });

      tx.set(doc(db, 'businesses', input.businessId, 'appointments', id), {
        businessId: input.businessId,
        branchId: input.branchId,
        branchName: input.branchName.slice(0, 100),
        bookingCode,
        customerName: 'Quick-Block (offline)',
        customerPhone: '',
        customerUid: user.uid,
        serviceId: 'quick_block',
        serviceName: reason.slice(0, 100) || 'Offline slot block',
        assignedStaffName: cleanStaffName,
        scheduledDate: input.scheduledDate,
        scheduledTime: input.scheduledTime,
        durationMinutes: duration,
        priceRwf: 0,
        status: 'confirmed' as AppointmentStatus,
        notes: reason,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'businesses', input.businessId, 'auditLogs', makeId('log')), {
        businessId: input.businessId,
        scope: 'appointment',
        scopeId: id,
        scopeName: bookingCode,
        version: 1,
        changedByUid: user.uid,
        changedByName: (user.displayName || user.email || 'Staff').slice(0, 120),
        summary: `Quick-Block created for ${cleanStaffName} on ${input.scheduledDate} at ${input.scheduledTime} (${duration}m).`,
        effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
        previousValues: {},
        newValues: { staffName: cleanStaffName, scheduledDate: input.scheduledDate, scheduledTime: input.scheduledTime, durationMinutes: duration },
        createdAt: serverTimestamp(),
      });
    });

    return { id, bookingCode };
  } catch (err) {
    if (err instanceof Error && err.message.includes('already has a booking or block')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateAppointmentStatus(
  user: User,
  businessId: string,
  apt: AppointmentRecord,
  status: AppointmentStatus,
): Promise<void> {
  const path = `businesses/${businessId}/appointments/${apt.id}`;
  try {
    const pubBookingRef = doc(db, 'publicBookings', apt.bookingCode);
    const pubBookingSnap = apt.serviceId !== 'quick_block' ? await getDoc(pubBookingRef) : null;
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', businessId, 'appointments', apt.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (pubBookingSnap && pubBookingSnap.exists()) {
      batch.update(pubBookingRef, {
        status,
        updatedAt: serverTimestamp(),
      });
    }
    if (status === 'cancelled' || status === 'no_show') {
      const lowerStaff = (apt.assignedStaffName || '').trim().toLowerCase();
      if (lowerStaff && lowerStaff !== 'assigned on arrival' && lowerStaff !== 'next available') {
        const buckets = getSlotBuckets(apt.scheduledTime, apt.durationMinutes || 30);
        buckets.forEach((bucketTime) => {
          const lockId = makeSlotLockId(
            businessId,
            apt.branchId,
            apt.assignedStaffName,
            apt.scheduledDate,
            bucketTime,
          );
          batch.delete(doc(db, 'publicSlotLocks', lockId));
        });
      }
    }
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeId('log')), {
      businessId,
      scope: 'appointment',
      scopeId: apt.id,
      scopeName: apt.bookingCode,
      version: 1,
      changedByUid: user.uid,
      changedByName: (user.displayName || user.email || 'Staff').slice(0, 120),
      summary: `Appointment ${apt.bookingCode} updated to ${status.replace('_', ' ')}.`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { status: apt.status },
      newValues: { status },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadCustomerFavorites(uid: string): Promise<FavoriteBusinessRecord[]> {
  const path = `users/${uid}/favorites`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => d.data() as FavoriteBusinessRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function toggleFavoriteBusiness(
  uid: string,
  biz: PublicBusinessRecord,
  isCurrentlyFavorite: boolean,
): Promise<void> {
  const path = `users/${uid}/favorites/${biz.businessId}`;
  try {
    const ref = doc(db, 'users', uid, 'favorites', biz.businessId);
    if (isCurrentlyFavorite) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        userId: uid,
        businessId: biz.businessId,
        slug: biz.slug,
        name: biz.name,
        category: biz.category,
        district: biz.primaryDistrict,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadCustomerActivity(uid: string): Promise<CustomerActivityRecord[]> {
  const path = `users/${uid}/activity`;
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc'), limit(50)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CustomerActivityRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createSupportTicket(
  user: User,
  input: {
    requesterType: 'business' | 'customer';
    businessId?: string;
    subject: string;
    message: string;
  },
): Promise<string> {
  const id = makeId('sup');
  const path = `supportTickets/${id}`;
  try {
    await setDoc(doc(db, 'supportTickets', id), {
      requesterUid: user.uid,
      requesterName: (user.displayName || user.email || 'User').slice(0, 120),
      requesterType: input.requesterType,
      businessId: input.businessId ?? '',
      subject: input.subject.trim().slice(0, 140),
      message: input.message.trim().slice(0, 800),
      status: 'open',
      resolutionNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function loadSupportTickets(user: User, asAdmin: boolean): Promise<SupportTicketRecord[]> {
  const path = 'supportTickets';
  try {
    const q = asAdmin
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(60))
      : query(collection(db, path), where('requesterUid', '==', user.uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SupportTicketRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateSupportTicketStatus(
  adminUser: User,
  ticket: SupportTicketRecord,
  status: SupportTicketRecord['status'],
  resolutionNote: string,
): Promise<void> {
  const path = `supportTickets/${ticket.id}`;
  try {
    const note = resolutionNote.trim().slice(0, 500);
    await updateDoc(doc(db, 'supportTickets', ticket.id), {
      status,
      resolutionNote: note,
      updatedAt: serverTimestamp(),
    });
    await writePlatformAuditLog(adminUser, {
      action: `support_ticket_${status}`,
      targetType: 'support_ticket',
      targetId: ticket.id,
      targetName: ticket.subject,
      reason: note || `Status updated to ${status}`,
      previousValues: { status: ticket.status },
      newValues: { status, resolutionNote: note },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadAllBusinessesForAdmin(): Promise<BusinessRecord[]> {
  const path = 'businesses';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BusinessRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function adminUpdateBusinessStatus(
  adminUser: User,
  business: BusinessRecord,
  nextStatus: BusinessStatus,
  reason: string,
): Promise<void> {
  const path = `businesses/${business.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', business.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    const slug = toBusinessSlug(business.name, business.id);
    const pubRef = doc(db, 'publicBusinesses', slug);
    const pubSnap = await getDoc(pubRef);
    if (pubSnap.exists()) {
      batch.update(pubRef, { status: nextStatus, updatedAt: serverTimestamp() });
    }
    batch.set(doc(db, 'businesses', business.id, 'auditLogs', makeId('log')), {
      businessId: business.id,
      scope: 'admin',
      scopeId: business.id,
      scopeName: business.name.slice(0, 120),
      version: business.configVersion,
      changedByUid: adminUser.uid,
      changedByName: `${adminUser.displayName || 'Admin'} (Platform Admin)`.slice(0, 120),
      summary: `Platform status changed to ${nextStatus.replace('_', ' ')}: ${reason.trim()}`.slice(0, 240),
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { status: business.status },
      newValues: { status: nextStatus, reason: reason.trim() },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    await writePlatformAuditLog(adminUser, {
      action: `business_status_${nextStatus}`,
      targetType: 'business',
      targetId: business.id,
      targetName: business.name,
      reason: reason.trim(),
      previousValues: { status: business.status },
      newValues: { status: nextStatus },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function lookupPublicBooking(bookingCode: string): Promise<PublicBookingLookup | null> {
  const clean = bookingCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (clean.length < 4) return null;
  const path = `publicBookings/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'publicBookings', clean));
    return snap.exists() ? (snap.data() as PublicBookingLookup) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function cancelOwnAppointment(
  user: User,
  item: { id: string; businessId: string; code: string },
): Promise<void> {
  const path = `businesses/${item.businessId}/appointments/${item.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', item.businessId, 'appointments', item.id), {
      status: 'cancelled' as AppointmentStatus,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', user.uid, 'activity', item.id), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadPublicOffers(): Promise<PublicOfferRecord[]> {
  const path = 'publicOffers';
  try {
    const q = query(collection(db, path), where('status', '==', 'active'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PublicOfferRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadPublicOffersForBusiness(businessId: string): Promise<PublicOfferRecord[]> {
  const path = 'publicOffers';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'active'),
      where('businessId', '==', businessId),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PublicOfferRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadBusinessOffers(businessId: string, ownerId: string): Promise<PublicOfferRecord[]> {
  const path = 'publicOffers';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', ownerId),
      where('businessId', '==', businessId),
      limit(40),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PublicOfferRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createPublicOffer(
  business: BusinessRecord,
  district: string,
  input: {
    title: string;
    discountLabel: string;
    description: string;
    promoCode: string;
    validUntil: string;
  },
): Promise<string> {
  const id = makeId('ofr');
  const path = `publicOffers/${id}`;
  try {
    const slug = toBusinessSlug(business.name, business.id);
    await setDoc(doc(db, 'publicOffers', id), {
      businessId: business.id,
      ownerId: business.ownerId,
      slug,
      businessName: business.name.slice(0, 120),
      district: (district || 'Kigali').slice(0, 80),
      title: input.title.trim().slice(0, 100),
      discountLabel: input.discountLabel.trim().slice(0, 32),
      description: input.description.trim().slice(0, 300),
      promoCode: input.promoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24),
      validUntil: input.validUntil.trim().slice(0, 20),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updatePublicOfferStatus(
  offerId: string,
  status: 'active' | 'paused',
): Promise<void> {
  const path = `publicOffers/${offerId}`;
  try {
    await updateDoc(doc(db, 'publicOffers', offerId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePublicOffer(offerId: string): Promise<void> {
  const path = `publicOffers/${offerId}`;
  try {
    await deleteDoc(doc(db, 'publicOffers', offerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export interface AdminUserRecord {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  status?: string;
  createdAt?: { toDate?: () => Date; toMillis?: () => number } | null;
  updatedAt?: { toDate?: () => Date; toMillis?: () => number } | null;
}

export async function loadAllUsersForAdmin(): Promise<AdminUserRecord[]> {
  const path = 'users';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs.map((d) => ({
      uid: d.id,
      ...(d.data() as Omit<AdminUserRecord, 'uid'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadAllPublicOrdersForAdmin(): Promise<PublicOrderLookup[]> {
  const path = 'publicOrders';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs.map((d) => d.data() as PublicOrderLookup);
  } catch {
    return [];
  }
}

export async function adminUpdateBusinessPlan(
  adminUser: User,
  business: BusinessRecord,
  planId: PlanId,
  planStatus: PlanStatus,
  planBillingNote: string,
): Promise<void> {
  const path = `businesses/${business.id}`;
  try {
    const cleanNote = planBillingNote.trim().slice(0, 240);
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', business.id), {
      planId,
      planStatus,
      planBillingNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', business.id, 'auditLogs', makeId('log')), {
      businessId: business.id,
      scope: 'billing',
      scopeId: business.id,
      scopeName: business.name.slice(0, 120),
      version: business.configVersion,
      changedByUid: adminUser.uid,
      changedByName: `${adminUser.displayName || 'Admin'} (Platform Admin)`.slice(0, 120),
      summary: `Subscription plan set to ${planId} (${planStatus}).${cleanNote ? ` ${cleanNote}` : ''}`.slice(0, 240),
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: {
        planId: business.planId ?? 'free',
        planStatus: business.planStatus ?? 'active',
      },
      newValues: {
        planId,
        planStatus,
        planBillingNote: cleanNote,
      },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    try {
      const pubSlug = business.storefrontSlug || toBusinessSlug(business.name, business.id);
      const pubRef = doc(db, 'publicBusinesses', pubSlug);
      const pubSnap = await getDoc(pubRef);
      if (pubSnap.exists()) {
        await updateDoc(pubRef, { planId, updatedAt: serverTimestamp() });
      }
    } catch {
      // Public projection will pick up planId on next storefront sync.
    }
    await writePlatformAuditLog(adminUser, {
      action: 'business_plan_updated',
      targetType: 'business',
      targetId: business.id,
      targetName: business.name,
      reason: cleanNote || `Updated plan to ${planId} (${planStatus})`,
      previousValues: { planId: business.planId ?? 'free', planStatus: business.planStatus ?? 'active' },
      newValues: { planId, planStatus, planBillingNote: cleanNote },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadPlatformGlobalConfig(): Promise<PlatformGlobalConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'platformConfig', 'global'));
    if (!snap.exists()) return null;
    return {
      id: snap.id,
      ...(snap.data() as Omit<PlatformGlobalConfig, 'id'>),
    };
  } catch {
    return null;
  }
}

export async function savePlatformGlobalConfig(
  adminUser: User,
  config: Omit<PlatformGlobalConfig, 'id' | 'updatedAt' | 'updatedByUid'>,
): Promise<void> {
  const path = 'platformConfig/global';
  try {
    const payload = {
      countryAvailability: config.countryAvailability,
      enabledLanguages: config.enabledLanguages.slice(0, 12),
      extraReservedSubdomains: config.extraReservedSubdomains
        .map((s) => s.trim().toLowerCase().replace(/[^a-z0-9-]/g, ''))
        .filter(Boolean)
        .slice(0, 100),
      updatedByUid: adminUser.uid,
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'platformConfig', 'global'), payload, { merge: true });
    await writePlatformAuditLog(adminUser, {
      action: 'platform_global_config_updated',
      targetType: 'platform_config',
      targetId: 'global',
      targetName: 'Global Domains & Countries',
      reason: 'Updated global country availability, enabled languages, or reserved subdomains',
      previousValues: {},
      newValues: {
        countryAvailability: payload.countryAvailability,
        enabledLanguages: payload.enabledLanguages,
        reservedCount: payload.extraReservedSubdomains.length,
      },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
