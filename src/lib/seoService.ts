import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { findProvinceByDistrict } from '../data/rwandaGeo';
import { syncPublicBusiness } from './platformService';
import type {
  BranchRecord,
  BusinessRecord,
  MemberRecord,
  PublicSeoMeta,
  SeoAuditRunRecord,
  SeoChangeLogRecord,
  SeoEventRecord,
  SeoSettingsRecord,
  ServiceRecord,
} from '../types/sokostyle';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`.slice(0, 64);
}

export function buildDefaultSeoSettings(
  business: BusinessRecord,
  branches: BranchRecord[],
  uid = '',
): SeoSettingsRecord {
  const primaryDistrict = branches[0]?.district || 'Gasabo (Kigali)';
  return {
    businessId: business.id,
    canonicalDomain: business.customDomain || '',
    indexingEnabled: business.storefrontSettings?.published !== false,
    robotsAllowAll: true,
    defaultLang: 'en',
    enabledLangs: ['en', 'rw', 'fr'],
    metaTitle: '',
    metaDescription: '',
    ogImageAlt: `${business.name} storefront banner`,
    focusKeywords: [],
    location: {
      country: 'Rwanda',
      province: findProvinceByDistrict(primaryDistrict),
      district: primaryDistrict,
      sector: '',
      cell: '',
      village: '',
      neighborhood: '',
      landmark: '',
    },
    multilingual: {},
    faqItems: [],
    redirects: [],
    autoSyncEnabled: true,
    searchConsoleProperty: '',
    searchConsoleConnected: false,
    opportunityDecisions: {},
    updatedByUid: uid,
  };
}

export async function loadSeoSettings(
  business: BusinessRecord,
  branches: BranchRecord[],
): Promise<SeoSettingsRecord> {
  const path = `businesses/${business.id}/seo/settings`;
  try {
    const snap = await getDoc(doc(db, 'businesses', business.id, 'seo', 'settings'));
    if (!snap.exists()) return buildDefaultSeoSettings(business, branches);
    const data = snap.data() as Partial<SeoSettingsRecord>;
    const defaults = buildDefaultSeoSettings(business, branches);
    return {
      ...defaults,
      ...data,
      businessId: business.id,
      enabledLangs: Array.isArray(data.enabledLangs) && data.enabledLangs.length > 0 ? data.enabledLangs : defaults.enabledLangs,
      focusKeywords: Array.isArray(data.focusKeywords) ? data.focusKeywords : [],
      redirects: Array.isArray(data.redirects) ? data.redirects : [],
      faqItems: Array.isArray(data.faqItems) ? data.faqItems : [],
    };
  } catch {
    return buildDefaultSeoSettings(business, branches);
  }
}

export function toPublicSeoMeta(settings: SeoSettingsRecord): PublicSeoMeta {
  return {
    ...(settings.metaTitle?.trim() ? { title: settings.metaTitle.trim().slice(0, 120) } : {}),
    ...(settings.metaDescription?.trim() ? { description: settings.metaDescription.trim().slice(0, 320) } : {}),
    ...(settings.canonicalDomain?.trim() ? { canonicalDomain: settings.canonicalDomain.trim().slice(0, 160) } : {}),
    indexingEnabled: settings.indexingEnabled,
    defaultLang: settings.defaultLang,
    enabledLangs: settings.enabledLangs.slice(0, 5),
    ...(settings.location ? { location: settings.location } : {}),
    ...(settings.multilingual ? { multilingual: settings.multilingual } : {}),
    ...(settings.redirects.length > 0 ? { redirects: settings.redirects.slice(0, 30) } : {}),
    ...(settings.faqItems && settings.faqItems.length > 0 ? { faqItems: settings.faqItems.slice(0, 20) } : {}),
    ...(settings.ogImageAlt?.trim() ? { ogImageAlt: settings.ogImageAlt.trim().slice(0, 200) } : {}),
  };
}

export async function saveSeoSettings(
  user: User,
  business: BusinessRecord,
  branches: BranchRecord[],
  services: ServiceRecord[],
  members: MemberRecord[],
  next: SeoSettingsRecord,
  options: {
    previous?: SeoSettingsRecord;
    scope: SeoChangeLogRecord['scope'];
    summary: string;
    affectedPage?: string;
    syncStorefront?: boolean;
  },
): Promise<void> {
  const path = `businesses/${business.id}/seo/settings`;
  try {
    const cleanPayload: Record<string, unknown> = {
      businessId: business.id,
      indexingEnabled: Boolean(next.indexingEnabled),
      robotsAllowAll: Boolean(next.robotsAllowAll),
      defaultLang: next.defaultLang,
      enabledLangs: next.enabledLangs.slice(0, 5),
      focusKeywords: next.focusKeywords.map((k) => k.trim().slice(0, 60)).filter(Boolean).slice(0, 20),
      redirects: next.redirects.slice(0, 30),
      autoSyncEnabled: Boolean(next.autoSyncEnabled),
      searchConsoleConnected: Boolean(next.searchConsoleConnected),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
      ...(next.canonicalDomain?.trim() ? { canonicalDomain: next.canonicalDomain.trim().slice(0, 160) } : {}),
      ...(next.metaTitle?.trim() ? { metaTitle: next.metaTitle.trim().slice(0, 120) } : {}),
      ...(next.metaDescription?.trim() ? { metaDescription: next.metaDescription.trim().slice(0, 320) } : {}),
      ...(next.ogImageAlt?.trim() ? { ogImageAlt: next.ogImageAlt.trim().slice(0, 200) } : {}),
      ...(next.location ? { location: next.location } : {}),
      ...(next.multilingual ? { multilingual: next.multilingual } : {}),
      ...(next.faqItems ? { faqItems: next.faqItems.slice(0, 20) } : {}),
      ...(next.searchConsoleProperty?.trim()
        ? { searchConsoleProperty: next.searchConsoleProperty.trim().slice(0, 200) }
        : {}),
      ...(next.opportunityDecisions ? { opportunityDecisions: next.opportunityDecisions } : {}),
    };

    await setDoc(doc(db, 'businesses', business.id, 'seo', 'settings'), cleanPayload);

    // Append change log for owner audit & rollback
    const changeId = makeId('seochg');
    const prevSnapshot: Record<string, unknown> = options.previous
      ? {
          metaTitle: options.previous.metaTitle ?? '',
          metaDescription: options.previous.metaDescription ?? '',
          indexingEnabled: options.previous.indexingEnabled,
          canonicalDomain: options.previous.canonicalDomain ?? '',
          location: options.previous.location ?? null,
          defaultLang: options.previous.defaultLang,
          enabledLangs: options.previous.enabledLangs,
          redirects: options.previous.redirects,
        }
      : {};
    const newSnapshot: Record<string, unknown> = {
      metaTitle: next.metaTitle ?? '',
      metaDescription: next.metaDescription ?? '',
      indexingEnabled: next.indexingEnabled,
      canonicalDomain: next.canonicalDomain ?? '',
      location: next.location ?? null,
      defaultLang: next.defaultLang,
      enabledLangs: next.enabledLangs,
      redirects: next.redirects,
    };

    await setDoc(doc(db, 'businesses', business.id, 'seoChanges', changeId), {
      businessId: business.id,
      scope: options.scope,
      summary: options.summary.slice(0, 240),
      affectedPage: (options.affectedPage || '/').slice(0, 200),
      previousSnapshot: prevSnapshot,
      newSnapshot,
      status: 'applied',
      actorUid: user.uid,
      actorName: (user.displayName || user.email || 'Owner').slice(0, 120),
      createdAt: serverTimestamp(),
    });

    // Optionally sync non-PII public seoMeta directly onto publicBusinesses/{slug}
    if (options.syncStorefront !== false) {
      await syncPublicBusiness(business, branches, services, members).catch(() => {});
      const slug = `${business.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48) || 'studio'}-${business.id.slice(-6).replace(/[^a-zA-Z0-9]/g, '')}`;
      await updateDoc(doc(db, 'publicBusinesses', slug), {
        seoMeta: toPublicSeoMeta(next),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadSeoAuditHistory(businessId: string): Promise<SeoAuditRunRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'businesses', businessId, 'seoAudits'), orderBy('createdAt', 'desc'), limit(20)),
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SeoAuditRunRecord, 'id'>),
    }));
  } catch {
    return [];
  }
}

export async function saveSeoAuditRun(
  user: User,
  businessId: string,
  run: Omit<SeoAuditRunRecord, 'id' | 'businessId' | 'runByUid' | 'runByName' | 'createdAt'>,
): Promise<string> {
  const id = makeId('seoaud');
  const path = `businesses/${businessId}/seoAudits/${id}`;
  try {
    await setDoc(doc(db, 'businesses', businessId, 'seoAudits', id), {
      businessId,
      runByUid: user.uid,
      runByName: (user.displayName || user.email || 'Owner').slice(0, 120),
      ...run,
      issues: run.issues.slice(0, 40),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function loadSeoChanges(businessId: string): Promise<SeoChangeLogRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'businesses', businessId, 'seoChanges'), orderBy('createdAt', 'desc'), limit(40)),
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SeoChangeLogRecord, 'id'>),
    }));
  } catch {
    return [];
  }
}

export async function rollbackSeoChange(
  user: User,
  business: BusinessRecord,
  branches: BranchRecord[],
  services: ServiceRecord[],
  members: MemberRecord[],
  change: SeoChangeLogRecord,
  current: SeoSettingsRecord,
): Promise<SeoSettingsRecord> {
  const prev = change.previousSnapshot ?? {};
  const restored: SeoSettingsRecord = {
    ...current,
    ...(typeof prev.metaTitle === 'string' ? { metaTitle: prev.metaTitle } : {}),
    ...(typeof prev.metaDescription === 'string' ? { metaDescription: prev.metaDescription } : {}),
    ...(typeof prev.indexingEnabled === 'boolean' ? { indexingEnabled: prev.indexingEnabled } : {}),
    ...(typeof prev.canonicalDomain === 'string' ? { canonicalDomain: prev.canonicalDomain } : {}),
    ...(prev.location && typeof prev.location === 'object'
      ? { location: prev.location as SeoSettingsRecord['location'] }
      : {}),
    ...(prev.defaultLang === 'en' || prev.defaultLang === 'rw' || prev.defaultLang === 'fr'
      ? { defaultLang: prev.defaultLang }
      : {}),
    ...(Array.isArray(prev.enabledLangs) ? { enabledLangs: prev.enabledLangs as SeoSettingsRecord['enabledLangs'] } : {}),
    ...(Array.isArray(prev.redirects) ? { redirects: prev.redirects as SeoSettingsRecord['redirects'] } : {}),
  };

  await saveSeoSettings(user, business, branches, services, members, restored, {
    previous: current,
    scope: 'rollback',
    summary: `Rolled back: ${change.summary}`,
    affectedPage: change.affectedPage,
  });

  await updateDoc(doc(db, 'businesses', business.id, 'seoChanges', change.id), {
    status: 'rolled_back',
  }).catch(() => {});

  return restored;
}

export async function loadSeoEvents(businessId: string): Promise<SeoEventRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'businesses', businessId, 'seoEvents'), orderBy('createdAt', 'desc'), limit(200)),
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<SeoEventRecord, 'id'>),
    }));
  } catch {
    return [];
  }
}
