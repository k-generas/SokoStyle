import { useEffect, useRef, useState } from 'react';
import { Lock, RefreshCw, Save, Check, AlertTriangle, Copy, ExternalLink, Plus, Trash2, Upload, Loader2, Link2 } from 'lucide-react';
import { toBusinessSlug } from '../lib/platformService';
import { compressImageFiles } from '../lib/imageUpload';
import { ImagePickerField } from './ImagePickerField';
import { DomainSharingPanel } from './DomainSharingPanel';
import type { User } from 'firebase/auth';
import {
  BUSINESS_CATEGORIES,
  BUSINESS_TEMPLATES,
  ENTRY_METHOD_META,
  getTemplateById,
  LOCKABLE_KEYS_META,
  PAYMENT_METHOD_META,
} from '../data/templates';
import { computeTemplateDiff, resolveEffectiveConfig } from '../lib/configEngine';
import {
  updateBusinessConfigTransactional,
  updateBusinessIdentity,
  VersionConflictError,
} from '../lib/firestoreService';
import type {
  AppointmentMode,
  AssignmentControl,
  BusinessCategory,
  BusinessRecord,
  BusinessStatus,
  BusinessStructure,
  OfferingsMode,
  CustomerIdentification,
  EntryMethod,
  LockableConfigKey,
  OperationalConfig,
  PaymentMethod,
  QueueAllocation,
  QueueOrganization,
  QueueVisibility,
  SkipPolicy,
  StaffPreference,
  StorefrontSettings,
} from '../types/sokostyle';

const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  published: true,
  marketplaceVisible: true,
  showPricesPublicly: true,
  showStaffPublicly: true,
  showGalleryPublicly: true,
  showProductsPublicly: true,
  showReviewsPublicly: true,
  showOffersPublicly: true,
  requireStaffSelection: false,
};

interface OperationsViewProps {
  user: User;
  business: BusinessRecord;
  onRefresh: () => Promise<void>;
  initialTab?: SectionTab;
}

type SectionTab = 'identity' | 'storefront' | 'entry' | 'queue' | 'appointments' | 'operations' | 'templates';

export function OperationsView({ user, business, onRefresh, initialTab }: OperationsViewProps) {
  const [tab, setTab] = useState<SectionTab>(initialTab ?? 'entry');
  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [conflictVersion, setConflictVersion] = useState<number | null>(null);

  // Identity state
  const [bizName, setBizName] = useState(business.name);
  const [bizCategory, setBizCategory] = useState<BusinessCategory>(business.category);
  const [bizStructure, setBizStructure] = useState<BusinessStructure>(
    business.businessStructure ?? 'single_branch',
  );
  const [bizOfferings, setBizOfferings] = useState<OfferingsMode>(
    business.offeringsMode ?? 'both',
  );
  const [bizStatus, setBizStatus] = useState<BusinessStatus>(business.status);
  const [bizPhone, setBizPhone] = useState(business.phone);
  const [bizEmail, setBizEmail] = useState(business.email ?? '');
  const [bizDesc, setBizDesc] = useState(business.description ?? '');
  const [bizWebsite, setBizWebsite] = useState(business.website ?? '');
  const [hostSalonName, setHostSalonName] = useState(business.hostSalonName ?? '');
  const [hostSalonSlug, setHostSalonSlug] = useState(business.hostSalonSlug ?? '');
  const [chairRentalNote, setChairRentalNote] = useState(business.chairRentalNote ?? '');

  // Storefront profile & visibility state
  const [whatsappPhone, setWhatsappPhone] = useState(business.whatsappPhone ?? '');
  const [logoUrl, setLogoUrl] = useState(business.logoUrl ?? '');
  const [coverImageUrl, setCoverImageUrl] = useState(business.coverImageUrl ?? '');
  const [brandColor, setBrandColor] = useState(business.brandColor ?? '#006e51');
  const [customDomain, setCustomDomain] = useState(business.customDomain ?? '');
  const [instagramUrl, setInstagramUrl] = useState(business.instagramUrl ?? '');
  const [facebookUrl, setFacebookUrl] = useState(business.facebookUrl ?? '');
  const [tiktokUrl, setTiktokUrl] = useState(business.tiktokUrl ?? '');
  const [announcement, setAnnouncement] = useState(business.announcement ?? '');
  const [bookingPolicy, setBookingPolicy] = useState(business.bookingPolicy ?? '');
  const [galleryUrls, setGalleryUrls] = useState<string[]>(business.galleryUrls ?? []);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [showGalleryLink, setShowGalleryLink] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const galleryFileRef = useRef<HTMLInputElement | null>(null);
  const [sfSettings, setSfSettings] = useState<StorefrontSettings>({
    ...DEFAULT_STOREFRONT_SETTINGS,
    ...(business.storefrontSettings ?? {}),
  });
  const [copiedStoreUrl, setCopiedStoreUrl] = useState(false);

  // Operational config state
  const [draft, setDraft] = useState<OperationalConfig>(
    JSON.parse(JSON.stringify(business.config)) as OperationalConfig,
  );
  const [effectiveAt, setEffectiveAt] = useState('Immediate');
  const [changeNote, setChangeNote] = useState('');

  // Template preview state
  const [candidateTplId, setCandidateTplId] = useState(business.templateId);
  const [preserveCustom, setPreserveCustom] = useState(true);

  useEffect(() => {
    setBizName(business.name);
    setBizCategory(business.category);
    setBizStructure(business.businessStructure ?? 'single_branch');
    setBizOfferings(business.offeringsMode ?? 'both');
    setBizStatus(business.status);
    setBizPhone(business.phone);
    setBizEmail(business.email ?? '');
    setBizDesc(business.description ?? '');
    setBizWebsite(business.website ?? '');
    setHostSalonName(business.hostSalonName ?? '');
    setHostSalonSlug(business.hostSalonSlug ?? '');
    setChairRentalNote(business.chairRentalNote ?? '');
    setWhatsappPhone(business.whatsappPhone ?? '');
    setLogoUrl(business.logoUrl ?? '');
    setCoverImageUrl(business.coverImageUrl ?? '');
    setBrandColor(business.brandColor ?? '#006e51');
    setCustomDomain(business.customDomain ?? '');
    setInstagramUrl(business.instagramUrl ?? '');
    setFacebookUrl(business.facebookUrl ?? '');
    setTiktokUrl(business.tiktokUrl ?? '');
    setAnnouncement(business.announcement ?? '');
    setBookingPolicy(business.bookingPolicy ?? '');
    setGalleryUrls(business.galleryUrls ?? []);
    setSfSettings({
      ...DEFAULT_STOREFRONT_SETTINGS,
      ...(business.storefrontSettings ?? {}),
    });
    setDraft(JSON.parse(JSON.stringify(business.config)) as OperationalConfig);
    setCandidateTplId(business.templateId);
  }, [business.id, business.configVersion, business.templateId, business.status]);

  const { origins } = resolveEffectiveConfig(business);

  const originLabel = (key: string) => {
    const o = origins[key] ?? 'platform';
    if (o === 'business') return 'Customized by business';
    if (o === 'template') return 'From template';
    return 'Platform default';
  };

  const showToast = (msg: string) => {
    setNotice(msg);
    setError(null);
    setConflictVersion(null);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const handleSaveIdentity = async () => {
    setSaving(true);
    setError(null);
    try {
      await updateBusinessIdentity(
        user,
        business,
        {
          name: bizName,
          category: bizCategory,
          businessStructure: bizStructure,
          offeringsMode: bizOfferings,
          status: bizStatus,
          phone: bizPhone,
          email: bizEmail,
          description: bizDesc,
          website: bizWebsite,
          hostSalonName,
          hostSalonSlug: hostSalonSlug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, ''),
          chairRentalNote,
        },
        bizCategory !== business.category
          ? `Changed business category to ${bizCategory.replace('_', ' ')} (records preserved).`
          : 'Updated business identity.',
      );
      await onRefresh();
      showToast('Business identity saved and audited.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save identity.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStorefront = async () => {
    setSaving(true);
    setError(null);
    try {
      await updateBusinessIdentity(
        user,
        business,
        {
          whatsappPhone,
          logoUrl,
          coverImageUrl,
          brandColor: /^#[0-9a-fA-F]{6}$/.test(brandColor.trim()) ? brandColor.trim() : '#006e51',
          customDomain: customDomain
            .trim()
            .toLowerCase()
            .replace(/^https?:\/\//, '')
            .replace(/^www\./, '')
            .replace(/\/.*$/, '')
            .slice(0, 160),
          instagramUrl,
          facebookUrl,
          tiktokUrl,
          announcement,
          bookingPolicy,
          galleryUrls: galleryUrls.map((u) => u.trim()).filter(Boolean).slice(0, 12),
          storefrontSettings: sfSettings,
        },
        'Updated storefront profile, media, and visibility settings.',
      );
      await onRefresh();
      showToast('Storefront updated and synced live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save storefront settings.');
    } finally {
      setSaving(false);
    }
  };

  const storefrontSlug = toBusinessSlug(business.name, business.id);
  const storefrontUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/shops/${storefrontSlug}`
      : `https://sokostyle.vercel.app/shops/${storefrontSlug}`;

  const handleSaveConfig = async () => {
    if (draft.queue.enabled && draft.entryMethods.length === 0) {
      setError('Walk-in queue requires at least one customer entry method.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const nextVersion = await updateBusinessConfigTransactional(
        user,
        business.id,
        business.configVersion,
        draft,
        {
          summary: changeNote.trim() || `Updated ${tab} operational settings.`,
          effectiveAt: effectiveAt === 'Immediate' ? undefined : effectiveAt,
        },
      );
      setChangeNote('');
      await onRefresh();
      showToast(`Saved as configuration version v${nextVersion}.`);
    } catch (err) {
      if (err instanceof VersionConflictError) {
        setConflictVersion(err.currentVersion);
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to save configuration.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSwitchTemplate = async () => {
    const nextTpl = getTemplateById(candidateTplId);
    const currentTpl = getTemplateById(business.templateId);
    if (nextTpl.id === currentTpl.id) return;

    setSaving(true);
    setError(null);
    try {
      const nextConfig: OperationalConfig = preserveCustom
        ? {
            entryMethods:
              JSON.stringify(business.config.entryMethods) === JSON.stringify(currentTpl.defaults.entryMethods)
                ? nextTpl.defaults.entryMethods
                : business.config.entryMethods,
            queue:
              JSON.stringify(business.config.queue) === JSON.stringify(currentTpl.defaults.queue)
                ? nextTpl.defaults.queue
                : business.config.queue,
            appointments:
              JSON.stringify(business.config.appointments) === JSON.stringify(currentTpl.defaults.appointments)
                ? nextTpl.defaults.appointments
                : business.config.appointments,
            operations:
              JSON.stringify(business.config.operations) === JSON.stringify(currentTpl.defaults.operations)
                ? nextTpl.defaults.operations
                : business.config.operations,
            lockedKeys: business.config.lockedKeys ?? [],
          }
        : {
            ...nextTpl.defaults,
            lockedKeys: business.config.lockedKeys ?? [],
          };

      const nextVersion = await updateBusinessConfigTransactional(
        user,
        business.id,
        business.configVersion,
        nextConfig,
        {
          templateId: nextTpl.id,
          templateVersion: nextTpl.version,
          scope: 'template',
          summary: preserveCustom
            ? `Switched template to "${nextTpl.name}" (preserved customized rules).`
            : `Reset settings to template "${nextTpl.name}".`,
        },
      );
      setDraft(JSON.parse(JSON.stringify(nextConfig)) as OperationalConfig);
      await onRefresh();
      showToast(`Template updated to "${nextTpl.name}" (v${nextVersion}).`);
    } catch (err) {
      if (err instanceof VersionConflictError) {
        setConflictVersion(err.currentVersion);
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to switch template.');
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleEntry = (method: EntryMethod) => {
    setDraft((prev) => ({
      ...prev,
      entryMethods: prev.entryMethods.includes(method)
        ? prev.entryMethods.filter((m) => m !== method)
        : [...prev.entryMethods, method],
    }));
  };

  const togglePayment = (method: PaymentMethod) => {
    setDraft((prev) => ({
      ...prev,
      operations: {
        ...prev.operations,
        paymentMethods: prev.operations.paymentMethods.includes(method)
          ? prev.operations.paymentMethods.filter((p) => p !== method)
          : [...prev.operations.paymentMethods, method],
      },
    }));
  };

  const toggleLock = (key: LockableConfigKey) => {
    setDraft((prev) => {
      const locks = prev.lockedKeys ?? [];
      const next = locks.includes(key) ? locks.filter((l) => l !== key) : [...locks, key];
      return { ...prev, lockedKeys: next };
    });
  };

  const candidateTemplate = getTemplateById(candidateTplId);
  const templateDiffs = computeTemplateDiff(business.config, candidateTemplate.defaults);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-neutral-500 font-mono tabular-nums">
            Version v{business.configVersion} · Template: {getTemplateById(business.templateId).name}
          </p>
          <h2 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">
            Operational Configuration
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-200/70 rounded-lg">
          {(
            [
              { id: 'identity', label: 'Identity' },
              { id: 'storefront', label: 'Storefront' },
              { id: 'entry', label: 'Entry' },
              { id: 'queue', label: 'Queue' },
              { id: 'appointments', label: 'Appointments' },
              { id: 'operations', label: 'Operations' },
              { id: 'templates', label: 'Templates' },
            ] as Array<{ id: SectionTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-white text-neutral-950 shadow-sm'
                  : 'text-neutral-600 hover:text-neutral-950'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-start justify-between gap-4 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
          {conflictVersion !== null && (
            <button
              type="button"
              onClick={async () => {
                await onRefresh();
                setConflictVersion(null);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-white border border-red-300 rounded-md hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload latest
            </button>
          )}
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900">
          {notice}
        </div>
      )}

      <div className="bg-white border border-neutral-200 rounded-xl p-6 lg:p-8">
        {tab === 'identity' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-neutral-950">
                A. Business identity &amp; lifecycle
              </h3>
              <p className="text-sm text-neutral-500 mt-1">
                Changing the business name updates identity without altering historical branch or service records.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Business name</span>
                <input
                  type="text"
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Category</span>
                <select
                  value={bizCategory}
                  onChange={(e) => setBizCategory(e.target.value as BusinessCategory)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  {BUSINESS_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Business structure</span>
                <select
                  value={bizStructure}
                  onChange={(e) => setBizStructure(e.target.value as BusinessStructure)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="independent">Independent professional (solo)</option>
                  <option value="single_branch">Single-location business</option>
                  <option value="multi_branch">Multiple-branch business</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Enabled offerings / modules</span>
                <select
                  value={bizOfferings}
                  onChange={(e) => setBizOfferings(e.target.value as OfferingsMode)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="services">Services only (booking &amp; queue)</option>
                  <option value="products">Physical products only (WhatsApp shop)</option>
                  <option value="both">Both services &amp; products</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Business status</span>
                <select
                  value={bizStatus}
                  onChange={(e) => setBizStatus(e.target.value as BusinessStatus)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="setup">Setup (Draft)</option>
                  <option value="active">Active</option>
                  <option value="temporarily_closed">Temporarily closed</option>
                  <option value="suspended">Suspended</option>
                  <option value="archived">Archived</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Contact phone</span>
                <input
                  type="tel"
                  value={bizPhone}
                  onChange={(e) => setBizPhone(e.target.value)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Email</span>
                <input
                  type="email"
                  value={bizEmail}
                  onChange={(e) => setBizEmail(e.target.value)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Website / Social</span>
                <input
                  type="text"
                  value={bizWebsite}
                  onChange={(e) => setBizWebsite(e.target.value)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-xs font-medium text-neutral-700">Description</span>
                <textarea
                  rows={2}
                  value={bizDesc}
                  onChange={(e) => setBizDesc(e.target.value)}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg"
                />
              </label>

              <div className="md:col-span-2 pt-3 border-t border-neutral-200 space-y-3">
                <div>
                  <p className="text-xs font-semibold text-neutral-900">
                    Independent Artist / Shared Host Salon (optional)
                  </p>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    Renting a chair inside another salon? Link the host location below while keeping your own independent calendar, storefront, and payments.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-700">Host salon name</span>
                    <input
                      type="text"
                      maxLength={120}
                      value={hostSalonName}
                      onChange={(e) => setHostSalonName(e.target.value)}
                      placeholder="e.g. Kigali Beauty Group"
                      className="mt-1 w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-700">Host salon slug</span>
                    <input
                      type="text"
                      maxLength={100}
                      value={hostSalonSlug}
                      onChange={(e) => setHostSalonSlug(e.target.value)}
                      placeholder="e.g. kigali-beauty-group"
                      className="mt-1 w-full px-3.5 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                    />
                  </label>
                  <label className="block md:col-span-2">
                    <span className="text-xs font-medium text-neutral-700">Private chair-rental note (internal only)</span>
                    <input
                      type="text"
                      maxLength={240}
                      value={chairRentalNote}
                      onChange={(e) => setChairRentalNote(e.target.value)}
                      placeholder="e.g. Chair #4 · 80,000 RWF/month due on the 1st"
                      className="mt-1 w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-200 flex items-center justify-between">
              <span className="text-xs text-neutral-500">
                {business.country} · {business.currency} · {business.timezone}
              </span>
              <button
                type="button"
                onClick={handleSaveIdentity}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save identity'}
              </button>
            </div>
          </div>
        )}

        {tab === 'storefront' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-200">
              <div>
                <h3 className="font-display text-lg font-semibold text-neutral-950">
                  Public storefront &amp; customer experience
                </h3>
                <p className="text-xs text-neutral-500 mt-1 font-mono break-all">
                  {storefrontUrl}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(storefrontUrl);
                      setCopiedStoreUrl(true);
                      window.setTimeout(() => setCopiedStoreUrl(false), 2000);
                    } catch {
                      setCopiedStoreUrl(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold border border-neutral-300 rounded-lg bg-white hover:bg-neutral-50 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedStoreUrl ? 'Copied' : 'Copy link'}
                </button>
                <a
                  href={`/shops/${storefrontSlug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#006e51] border border-[#a7f3d0] bg-[#ecfdf5] rounded-lg hover:bg-emerald-100"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Preview
                </a>
              </div>
            </div>

            {/* Direct Website Page Links */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-neutral-500 font-semibold">Direct pages:</span>
              {(['services', 'products', 'gallery', 'team', 'offers', 'reviews', 'contact'] as const).map((sub) => (
                <a
                  key={sub}
                  href={`/shops/${storefrontSlug}/${sub}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2.5 py-1 rounded-md bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-mono text-[11px] font-semibold"
                >
                  /{sub}
                </a>
              ))}
            </div>

            {/* Domain, Slug, Custom DNS Verification & Multi-Country Localization */}
            <DomainSharingPanel
              business={business}
              onSaveFields={async (patch, auditSummary) => {
                await updateBusinessIdentity(user, business, patch, auditSummary);
                if (patch.customDomain !== undefined) {
                  setCustomDomain(patch.customDomain);
                }
                await onRefresh();
                showToast('Domain and sharing settings updated.');
              }}
            />

            {/* Brand Accent Color Picker */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-neutral-900">
                Website accent color
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                {[
                  { hex: '#006e51', label: 'Emerald' },
                  { hex: '#e11d48', label: 'Rose' },
                  { hex: '#702b50', label: 'Plum' },
                  { hex: '#b45309', label: 'Gold' },
                  { hex: '#0b1526', label: 'Midnight' },
                ].map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => setBrandColor(preset.hex)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      brandColor.toLowerCase() === preset.hex
                        ? 'border-neutral-900 bg-neutral-100 text-neutral-950'
                        : 'border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/10"
                      style={{ backgroundColor: preset.hex }}
                    />
                    {preset.label}
                  </button>
                ))}
                <label className="inline-flex items-center gap-2 text-xs text-neutral-600">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(brandColor) ? brandColor : '#006e51'}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="w-8 h-8 rounded cursor-pointer border border-neutral-200"
                    aria-label="Custom brand color"
                  />
                  <span className="font-mono text-[11px]">{brandColor}</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">WhatsApp number</span>
                <input
                  type="tel"
                  maxLength={40}
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="+250 788 000 000"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Instagram URL</span>
                <input
                  type="url"
                  maxLength={200}
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  placeholder="https://instagram.com/yourstudio"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Facebook URL</span>
                <input
                  type="url"
                  maxLength={200}
                  value={facebookUrl}
                  onChange={(e) => setFacebookUrl(e.target.value)}
                  placeholder="https://facebook.com/yourstudio"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">TikTok URL</span>
                <input
                  type="url"
                  maxLength={200}
                  value={tiktokUrl}
                  onChange={(e) => setTiktokUrl(e.target.value)}
                  placeholder="https://tiktok.com/@yourstudio"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg"
                />
              </label>

              <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <ImagePickerField
                  label="Salon logo"
                  value={logoUrl}
                  onChange={setLogoUrl}
                  preset="logo"
                  aspect="logo"
                  hint="Pick your logo straight from your phone or computer."
                />
                <ImagePickerField
                  label="Cover photo"
                  value={coverImageUrl}
                  onChange={setCoverImageUrl}
                  preset="cover"
                  aspect="wide"
                  hint="Wide banner photo shown on your salon website."
                />
              </div>

              <label className="block md:col-span-2">
                <span className="text-xs font-medium text-neutral-700">Live announcement / closure notice</span>
                <input
                  type="text"
                  maxLength={280}
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  placeholder="e.g. Closed Friday morning for Umuganda — reopening at 11:30 AM."
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-xs font-medium text-neutral-700">Booking &amp; cancellation policy</span>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={bookingPolicy}
                  onChange={(e) => setBookingPolicy(e.target.value)}
                  placeholder="e.g. Please arrive 10 minutes before your slot. Cancel at least 2 hours in advance."
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg"
                />
              </label>
            </div>

            {/* Gallery Photos */}
            <div className="pt-4 border-t border-neutral-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-neutral-900">
                    Quick portfolio photos ({galleryUrls.length}/12)
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    Upload photos of your work, interior, or team straight from your phone or computer. (For categories &amp; consent tracking, use the Gallery tab.)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGalleryLink((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#006e51] cursor-pointer"
                >
                  <Link2 className="w-3 h-3" />
                  {showGalleryLink ? 'Hide link' : 'Use link'}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={uploadingGallery || galleryUrls.length >= 12}
                  onClick={() => galleryFileRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#0b1526] rounded-xl hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  {uploadingGallery ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {uploadingGallery ? 'Optimizing…' : 'Upload photos from device'}
                </button>
                <input
                  ref={galleryFileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = e.target.files;
                    if (!files || files.length === 0) return;
                    const remaining = Math.max(0, 12 - galleryUrls.length);
                    if (remaining === 0) return;
                    setUploadingGallery(true);
                    void compressImageFiles(files, 'service', remaining)
                      .then(({ images, errors }) => {
                        if (images.length > 0) {
                          setGalleryUrls((prev) => [...prev, ...images].slice(0, 12));
                        }
                        if (errors.length > 0) setError(errors[0]);
                      })
                      .finally(() => {
                        setUploadingGallery(false);
                        if (galleryFileRef.current) galleryFileRef.current.value = '';
                      });
                  }}
                />
              </div>
              {showGalleryLink && (
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newGalleryUrl}
                    onChange={(e) => setNewGalleryUrl(e.target.value)}
                    placeholder="Optional: paste https:// image link"
                    className="flex-1 px-3.5 py-2 text-xs font-mono border border-neutral-300 rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={!newGalleryUrl.trim() || galleryUrls.length >= 12}
                    onClick={() => {
                      const clean = newGalleryUrl.trim();
                      if (!clean || galleryUrls.length >= 12) return;
                      setGalleryUrls((prev) => [...prev, clean.slice(0, 400)]);
                      setNewGalleryUrl('');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0b1526] rounded-lg hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              )}
              {galleryUrls.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {galleryUrls.map((url, idx) => (
                    <div key={`${url}-${idx}`} className="relative rounded-xl overflow-hidden border border-neutral-200 aspect-square bg-neutral-100">
                      <img src={url} alt={`Gallery ${idx + 1}`} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setGalleryUrls((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1.5 right-1.5 p-1.5 rounded-lg bg-black/70 text-white hover:bg-red-600 cursor-pointer"
                        aria-label="Remove photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Visibility & Experience Toggles */}
            <div className="pt-4 border-t border-neutral-200 space-y-3">
              <p className="text-xs font-semibold text-neutral-900">
                Storefront visibility &amp; customer rules
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-neutral-800">
                {(
                  [
                    ['published', 'Publish storefront publicly'],
                    ['marketplaceVisible', 'Show in SokoStyle Discover directory'],
                    ['showPricesPublicly', 'Display RWF service prices publicly'],
                    ['showStaffPublicly', 'Show Team / professionals tab'],
                    ['showGalleryPublicly', 'Show Our work / Gallery page'],
                    ['showProductsPublicly', 'Show Retail Products shop (/products)'],
                    ['showReviewsPublicly', 'Show verified customer reviews'],
                    ['showOffersPublicly', 'Show active offers & promotions'],
                    ['requireStaffSelection', 'Require customer to pick a professional'],
                  ] as Array<[keyof StorefrontSettings, string]>
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2.5 p-3 rounded-xl border border-neutral-200 bg-neutral-50/50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={key === 'showProductsPublicly' ? sfSettings[key] !== false : Boolean(sfSettings[key])}
                      onChange={(e) =>
                        setSfSettings((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                    />
                    <span className="text-xs font-medium">{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-200 flex justify-end">
              <button
                type="button"
                onClick={() => void handleSaveStorefront()}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#006e51] rounded-lg hover:bg-[#005841] disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save & sync storefront'}
              </button>
            </div>
          </div>
        )}

        {tab === 'entry' && (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-neutral-950">
                  C. Customer entry configuration
                </h3>
                <p className="text-sm text-neutral-500 mt-1">
                  Enable one or multiple channels simultaneously. Origin: <span className="text-neutral-800 font-medium">{originLabel('entryMethods')}</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleLock('entryMethods')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                  draft.lockedKeys.includes('entryMethods')
                    ? 'border-neutral-950 bg-neutral-950 text-white'
                    : 'border-neutral-300 text-neutral-700 hover:border-neutral-500'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                {draft.lockedKeys.includes('entryMethods') ? 'Locked for branches' : 'Allow branch override'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {ENTRY_METHOD_META.map((em) => {
                const active = draft.entryMethods.includes(em.id);
                return (
                  <button
                    key={em.id}
                    type="button"
                    onClick={() => toggleEntry(em.id)}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0f766e] bg-teal-50/40'
                        : 'border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-neutral-950">{em.label}</span>
                      {active && <Check className="w-4 h-4 text-[#0f766e]" />}
                    </div>
                    <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">{em.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'queue' && (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-neutral-950">
                  D. Queue configuration
                </h3>
                <p className="text-sm text-neutral-500 mt-1">
                  Default fairness policy for walk-in customers across staff. Active tickets are never rewritten when rules change.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-sm font-medium text-neutral-800 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={draft.queue.enabled}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, queue: { ...p.queue, enabled: e.target.checked } }))
                  }
                />
                Queue enabled
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Queue organization</span>
                <span className="block text-[11px] text-neutral-400">{originLabel('queue.organization')}</span>
                <select
                  value={draft.queue.organization}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      queue: { ...p.queue, organization: e.target.value as QueueOrganization },
                    }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="shared">Shared queue</option>
                  <option value="per_staff">Per staff member</option>
                  <option value="per_service">Per service</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Allocation method</span>
                <span className="block text-[11px] text-neutral-400">{originLabel('queue.allocation')}</span>
                <select
                  value={draft.queue.allocation}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      queue: { ...p.queue, allocation: e.target.value as QueueAllocation },
                    }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="fifo">First-come-first-served</option>
                  <option value="next_available">Next available staff</option>
                  <option value="manual">Manual allocation</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Staff preference</span>
                <span className="block text-[11px] text-neutral-400">{originLabel('queue.staffPreference')}</span>
                <select
                  value={draft.queue.staffPreference}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      queue: { ...p.queue, staffPreference: e.target.value as StaffPreference },
                    }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="no_preference">No preference</option>
                  <option value="customer_requests_staff">Customer may request staff</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Assignment control</span>
                <span className="block text-[11px] text-neutral-400">{originLabel('queue.assignmentControl')}</span>
                <select
                  value={draft.queue.assignmentControl}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      queue: { ...p.queue, assignmentControl: e.target.value as AssignmentControl },
                    }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="automatic">Automatic</option>
                  <option value="receptionist">Receptionist</option>
                  <option value="assigned_staff">Assigned staff</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Queue visibility</span>
                <span className="block text-[11px] text-neutral-400">{originLabel('queue.visibility')}</span>
                <select
                  value={draft.queue.visibility}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      queue: { ...p.queue, visibility: e.target.value as QueueVisibility },
                    }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="public_position">Public position display</option>
                  <option value="private">Private</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Customer identification</span>
                <span className="block text-[11px] text-neutral-400">{originLabel('queue.customerIdentification')}</span>
                <select
                  value={draft.queue.customerIdentification}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      queue: { ...p.queue, customerIdentification: e.target.value as CustomerIdentification },
                    }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="name">Customer name</option>
                  <option value="name_optional_phone">Name + optional phone</option>
                  <option value="anonymous_ticket">Anonymous ticket</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Skip policy</span>
                <select
                  value={draft.queue.skipPolicy}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      queue: { ...p.queue, skipPolicy: e.target.value as SkipPolicy },
                    }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="requeue">Requeue after grace turn</option>
                  <option value="hold">Hold on standby</option>
                  <option value="skip">Skip</option>
                  <option value="cancel">Cancel ticket</option>
                </select>
              </label>

              <label className="flex items-center gap-2.5 pt-6 text-sm text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.queue.priorityEnabled}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      queue: { ...p.queue, priorityEnabled: e.target.checked },
                    }))
                  }
                />
                Enable priority handling rules
              </label>
            </div>
          </div>
        )}

        {tab === 'appointments' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-neutral-950">
                E. Appointment configuration
              </h3>
              <p className="text-sm text-neutral-500 mt-1">
                Control whether branches accept scheduled bookings, walk-ins, or both together.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Appointment mode</span>
                <select
                  value={draft.appointments.mode}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      appointments: { ...p.appointments, mode: e.target.value as AppointmentMode },
                    }))
                  }
                  className="mt-1.5 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="disabled">Disabled (walk-ins only)</option>
                  <option value="appointments_only">Appointments only</option>
                  <option value="hybrid">Appointments and walk-ins together</option>
                </select>
              </label>

              {draft.appointments.mode !== 'disabled' && (
                <>
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-700">Slot interval (min)</span>
                    <input
                      type="number"
                      min={10}
                      max={120}
                      step={5}
                      value={draft.appointments.slotIntervalMinutes}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          appointments: { ...p.appointments, slotIntervalMinutes: Number(e.target.value) || 30 },
                        }))
                      }
                      className="mt-1.5 w-full px-3 py-2 text-sm font-mono tabular-nums border border-neutral-300 rounded-lg"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-700">Min advance notice (min)</span>
                    <input
                      type="number"
                      min={0}
                      max={10080}
                      value={draft.appointments.minAdvanceMinutes}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          appointments: { ...p.appointments, minAdvanceMinutes: Number(e.target.value) || 0 },
                        }))
                      }
                      className="mt-1.5 w-full px-3 py-2 text-sm font-mono tabular-nums border border-neutral-300 rounded-lg"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-700">Max advance horizon (days)</span>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={draft.appointments.maxAdvanceDays}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          appointments: { ...p.appointments, maxAdvanceDays: Number(e.target.value) || 30 },
                        }))
                      }
                      className="mt-1.5 w-full px-3 py-2 text-sm font-mono tabular-nums border border-neutral-300 rounded-lg"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-700">Cancellation cutoff (hours)</span>
                    <input
                      type="number"
                      min={0}
                      max={72}
                      value={draft.appointments.cancellationHours}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          appointments: { ...p.appointments, cancellationHours: Number(e.target.value) || 0 },
                        }))
                      }
                      className="mt-1.5 w-full px-3 py-2 text-sm font-mono tabular-nums border border-neutral-300 rounded-lg"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-700">Late arrival grace (min)</span>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={draft.appointments.lateArrivalGraceMinutes}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          appointments: { ...p.appointments, lateArrivalGraceMinutes: Number(e.target.value) || 15 },
                        }))
                      }
                      className="mt-1.5 w-full px-3 py-2 text-sm font-mono tabular-nums border border-neutral-300 rounded-lg"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-sm text-neutral-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.appointments.confirmationRequired}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          appointments: { ...p.appointments, confirmationRequired: e.target.checked },
                        }))
                      }
                    />
                    Require booking confirmation
                  </label>
                  <div className="space-y-3 pt-2 border-t border-neutral-200">
                    <label className="flex items-center gap-2 text-sm font-medium text-neutral-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.appointments.depositRequired}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            appointments: { ...p.appointments, depositRequired: e.target.checked },
                          }))
                        }
                      />
                      Require booking deposit (shown on /booking summary)
                    </label>
                    {draft.appointments.depositRequired && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-6">
                        <label className="block">
                          <span className="text-xs font-medium text-neutral-600">Deposit type</span>
                          <select
                            value={draft.appointments.depositMode ?? 'percent'}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                appointments: {
                                  ...p.appointments,
                                  depositMode: e.target.value === 'fixed' ? 'fixed' : 'percent',
                                },
                              }))
                            }
                            className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
                          >
                            <option value="percent">Percentage of service (%)</option>
                            <option value="fixed">Fixed amount ({business.currency || 'RWF'})</option>
                          </select>
                        </label>
                        {(draft.appointments.depositMode ?? 'percent') === 'fixed' ? (
                          <label className="block">
                            <span className="text-xs font-medium text-neutral-600">Fixed deposit ({business.currency || 'RWF'})</span>
                            <input
                              type="number"
                              min={0}
                              value={draft.appointments.depositAmountRwf ?? 10000}
                              onChange={(e) =>
                                setDraft((p) => ({
                                  ...p,
                                  appointments: {
                                    ...p.appointments,
                                    depositAmountRwf: Math.max(0, Number(e.target.value) || 0),
                                  },
                                }))
                              }
                              className="mt-1 w-full px-3 py-2 text-xs font-mono border border-neutral-300 rounded-lg bg-white"
                            />
                          </label>
                        ) : (
                          <label className="block">
                            <span className="text-xs font-medium text-neutral-600">Deposit percent (%)</span>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={draft.appointments.depositPercent}
                              onChange={(e) =>
                                setDraft((p) => ({
                                  ...p,
                                  appointments: {
                                    ...p.appointments,
                                    depositPercent: Math.max(1, Math.min(100, Number(e.target.value) || 20)),
                                  },
                                }))
                              }
                              className="mt-1 w-full px-3 py-2 text-xs font-mono border border-neutral-300 rounded-lg bg-white"
                            />
                          </label>
                        )}
                        <label className="block">
                          <span className="text-xs font-medium text-neutral-600">MoMo / Airtel pay number or code</span>
                          <input
                            type="text"
                            value={draft.appointments.depositMomoNumber ?? ''}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                appointments: { ...p.appointments, depositMomoNumber: e.target.value.slice(0, 40) },
                              }))
                            }
                            placeholder="e.g. *182*8*1*123456# or 0788..."
                            className="mt-1 w-full px-3 py-2 text-xs font-mono border border-neutral-300 rounded-lg bg-white"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-medium text-neutral-600">Deposit note for clients</span>
                          <input
                            type="text"
                            value={draft.appointments.depositNote ?? ''}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                appointments: { ...p.appointments, depositNote: e.target.value.slice(0, 240) },
                              }))
                            }
                            placeholder="Applied toward your service total at the salon."
                            className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
                          />
                        </label>
                        <p className="sm:col-span-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                          Automated USSD payment prompts activate once a payment gateway API (MTN MoMo / Paypack / Flutterwave) is connected. Until then, clients see your MoMo number and send proof directly on WhatsApp.
                        </p>
                      </div>
                    )}
                    <label className="flex items-center gap-2 text-sm text-neutral-700 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={draft.appointments.freeConsultationEnabled ?? true}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            appointments: { ...p.appointments, freeConsultationEnabled: e.target.checked },
                          }))
                        }
                      />
                      Show &ldquo;Book a free consultation&rdquo; shortcut on /booking ({draft.appointments.freeConsultationMinutes ?? 15} min)
                    </label>
                    {(draft.appointments.freeConsultationEnabled ?? true) && (
                      <label className="block pl-6 max-w-[180px]">
                        <span className="text-xs font-medium text-neutral-600">Consultation duration (min)</span>
                        <input
                          type="number"
                          min={5}
                          max={60}
                          value={draft.appointments.freeConsultationMinutes ?? 15}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              appointments: {
                                ...p.appointments,
                                freeConsultationMinutes: Math.max(5, Math.min(60, Number(e.target.value) || 15)),
                              },
                            }))
                          }
                          className="mt-1 w-full px-3 py-1.5 text-xs font-mono border border-neutral-300 rounded-lg bg-white"
                        />
                      </label>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {tab === 'operations' && (
          <div className="space-y-8">
            <div>
              <h3 className="font-display text-lg font-semibold text-neutral-950">
                F. Operational settings &amp; mandatory branch locks
              </h3>
              <p className="text-sm text-neutral-500 mt-1">
                Configure accepted payment methods, notifications, receipts, and lock mandatory company-wide policies so branches cannot override them.
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-neutral-700 mb-3">Accepted payment methods (RWF)</p>
              <div className="flex flex-wrap gap-2.5">
                {PAYMENT_METHOD_META.map((pm) => {
                  const active = draft.operations.paymentMethods.includes(pm.id);
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => togglePayment(pm.id)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0f766e] bg-teal-50 text-teal-900'
                          : 'border-neutral-200 text-neutral-600 hover:border-neutral-400'
                      }`}
                    >
                      {pm.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-neutral-200">
              <div className="space-y-3">
                <p className="text-xs font-medium text-neutral-700">Customer notifications</p>
                <label className="flex items-center gap-2 text-sm text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.operations.notificationsSms}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        operations: { ...p.operations, notificationsSms: e.target.checked },
                      }))
                    }
                  />
                  SMS reminders &amp; queue updates
                </label>
                <label className="flex items-center gap-2 text-sm text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.operations.notificationsWhatsapp}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        operations: { ...p.operations, notificationsWhatsapp: e.target.checked },
                      }))
                    }
                  />
                  WhatsApp notifications
                </label>
                <label className="flex items-center gap-2 text-sm text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.operations.receiptEnabled}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        operations: { ...p.operations, receiptEnabled: e.target.checked },
                      }))
                    }
                  />
                  Digital receipts enabled
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Receipt footer message</span>
                <textarea
                  rows={3}
                  value={draft.operations.receiptFooter}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      operations: { ...p.operations, receiptFooter: e.target.value },
                    }))
                  }
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg"
                />
              </label>
            </div>

            <div className="pt-6 border-t border-neutral-200">
              <div className="flex items-center gap-2 mb-1">
                <Lock className="w-4 h-4 text-neutral-800" />
                <p className="text-sm font-semibold text-neutral-950">Mandatory business-level locks</p>
              </div>
              <p className="text-xs text-neutral-500 mb-4">
                Locked settings are enforced across all branches. Branch managers cannot override locked items.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {LOCKABLE_KEYS_META.map((item) => {
                  const locked = draft.lockedKeys.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleLock(item.key)}
                      className={`text-left px-3.5 py-2.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                        locked
                          ? 'border-neutral-950 bg-neutral-950 text-white'
                          : 'border-neutral-200 text-neutral-700 hover:border-neutral-400'
                      }`}
                    >
                      <span className="font-medium block">{item.label}</span>
                      <span className={`text-[11px] ${locked ? 'text-neutral-300' : 'text-neutral-400'}`}>
                        {locked ? 'Locked for all branches' : 'Branch override permitted'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'templates' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-neutral-950">
                Operational template switcher
              </h3>
              <p className="text-sm text-neutral-500 mt-1">
                Preview differences before switching. Your customized business rules are preserved separately from template defaults.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BUSINESS_TEMPLATES.map((tpl) => {
                const isSelected = candidateTplId === tpl.id;
                const isCurrent = business.templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setCandidateTplId(tpl.id)}
                    className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#0f766e] bg-teal-50/40'
                        : 'border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-semibold text-sm text-neutral-950">{tpl.name}</span>
                      {isCurrent && <span className="text-xs font-medium text-[#0f766e]">Current</span>}
                    </div>
                    <p className="text-xs text-neutral-600 mt-1">{tpl.summary}</p>
                  </button>
                );
              })}
            </div>

            {candidateTplId !== business.templateId && (
              <div className="p-5 rounded-xl bg-[#f6f7f8] border border-neutral-200 space-y-4">
                <p className="text-sm font-semibold text-neutral-950">
                  Preview differences vs. {candidateTemplate.name}
                </p>
                {templateDiffs.length === 0 ? (
                  <p className="text-xs text-neutral-600">No configuration differences detected.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="border-b border-neutral-300 text-neutral-500">
                          <th className="py-2 pr-4 font-medium">Setting</th>
                          <th className="py-2 pr-4 font-medium">Current</th>
                          <th className="py-2 font-medium">Template default</th>
                        </tr>
                      </thead>
                      <tbody>
                        {templateDiffs.map((d) => (
                          <tr key={d.field} className="border-b border-neutral-200/70">
                            <td className="py-2 pr-4 font-medium text-neutral-800">{d.field}</td>
                            <td className="py-2 pr-4 text-neutral-600">{d.currentValue}</td>
                            <td className="py-2 text-[#0f766e] font-medium">{d.templateValue}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preserveCustom}
                    onChange={(e) => setPreserveCustom(e.target.checked)}
                  />
                  Preserve my existing customized settings (only update uncustomized groups)
                </label>

                <button
                  type="button"
                  onClick={handleSwitchTemplate}
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Applying...' : `Switch to ${candidateTemplate.name}`}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Shared save bar for versioned operational tabs */}
        {tab !== 'identity' && tab !== 'templates' && (
          <div className="mt-8 pt-6 border-t border-neutral-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-xl">
              <label className="block">
                <span className="text-xs text-neutral-500">Audit note (optional)</span>
                <input
                  type="text"
                  value={changeNote}
                  onChange={(e) => setChangeNote(e.target.value)}
                  placeholder="Why are you changing this rule?"
                  className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs text-neutral-500">Effective time</span>
                <select
                  value={effectiveAt}
                  onChange={(e) => setEffectiveAt(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="Immediate">Immediate (protect active tickets)</option>
                  <option value="Next opening (08:00 CAT)">Next opening (08:00 CAT)</option>
                  <option value="Start of next week">Start of next week</option>
                </select>
              </label>
            </div>

            <button
              type="button"
              onClick={handleSaveConfig}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : `Save v${business.configVersion + 1}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
