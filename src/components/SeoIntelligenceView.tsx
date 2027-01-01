import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileSearch,
  Globe,
  History,
  Image as ImageIcon,
  Languages,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatRwf } from '../data/templates';
import {
  findProvinceByDistrict,
  formatRwandaLocation,
  getDistrictEntry,
  RWANDA_GEO_HIERARCHY,
} from '../data/rwandaGeo';
import {
  loadGalleryItems,
  loadProducts,
  updateGalleryItem,
  type BusinessBundle,
} from '../lib/firestoreService';
import { toBusinessSlug } from '../lib/platformService';
import {
  buildAutoMetadata,
  buildImageSeoSuggestion,
  buildStructuredData,
  CATEGORY_SEO_LABEL,
  discoverSearchOpportunities,
  generateRobotsTxt,
  generateSitemapXml,
  getCanonicalOrigin,
  getStoreCanonicalUrl,
  normalizeDomain,
  runRealSeoAudit,
  validateStructuredData,
} from '../lib/seoEngine';
import {
  buildDefaultSeoSettings,
  loadSeoAuditHistory,
  loadSeoChanges,
  loadSeoEvents,
  loadSeoSettings,
  rollbackSeoChange,
  saveSeoAuditRun,
  saveSeoSettings,
} from '../lib/seoService';
import type {
  BusinessRecord,
  BusinessRole,
  GalleryItemRecord,
  ProductRecord,
  PublicBusinessRecord,
  SeoAuditIssue,
  SeoAuditRunRecord,
  SeoChangeLogRecord,
  SeoEventRecord,
  SeoLang,
  SeoRedirectRule,
  SeoSettingsRecord,
} from '../types/sokostyle';

interface SeoIntelligenceViewProps {
  user: User;
  business: BusinessRecord;
  bundle: BusinessBundle;
  activeRole: BusinessRole;
  onRefresh: () => Promise<void>;
}

type SeoTabId =
  | 'overview'
  | 'metadata'
  | 'local'
  | 'images'
  | 'content_ai'
  | 'technical'
  | 'opportunities'
  | 'analytics'
  | 'history';

const TABS: Array<{ id: SeoTabId; label: string; icon: typeof Search }> = [
  { id: 'overview', label: 'Overview & Audit', icon: FileSearch },
  { id: 'metadata', label: 'Meta & Languages', icon: Languages },
  { id: 'local', label: 'Local SEO', icon: MapPin },
  { id: 'images', label: 'Image SEO', icon: ImageIcon },
  { id: 'content_ai', label: 'Content AI', icon: Sparkles },
  { id: 'technical', label: 'Technical & Schema', icon: Code2 },
  { id: 'opportunities', label: 'Opportunities & GSC', icon: Search },
  { id: 'analytics', label: 'Search Analytics', icon: BarChart3 },
  { id: 'history', label: 'History & Rollback', icon: History },
];

const LANG_OPTIONS: Array<{ id: SeoLang; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'rw', label: 'Kinyarwanda' },
  { id: 'fr', label: 'Français' },
];

export function SeoIntelligenceView({
  user,
  business,
  bundle,
  activeRole,
  onRefresh,
}: SeoIntelligenceViewProps) {
  const [subTab, setSubTab] = useState<SeoTabId>('overview');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [gallery, setGallery] = useState<GalleryItemRecord[]>([]);
  const [settings, setSettings] = useState<SeoSettingsRecord>(() =>
    buildDefaultSeoSettings(business, bundle.branches, user.uid),
  );
  const [savedSnapshot, setSavedSnapshot] = useState<SeoSettingsRecord | null>(null);
  const [audits, setAudits] = useState<SeoAuditRunRecord[]>([]);
  const [changes, setChanges] = useState<SeoChangeLogRecord[]>([]);
  const [events, setEvents] = useState<SeoEventRecord[]>([]);

  // Redirect draft
  const [redFrom, setRedFrom] = useState('');
  const [redTo, setRedTo] = useState('/services');
  const [redCode, setRedCode] = useState<301 | 302>(301);

  // FAQ draft
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');

  // Image alt drafts keyed by gallery item id
  const [altDrafts, setAltDrafts] = useState<Record<string, { altText: string; suggestedFilename: string; caption: string }>>({});

  // Content AI assistant
  const [aiType, setAiType] = useState<'meta_tags' | 'business_intro' | 'service_description' | 'product_description' | 'staff_bio' | 'faqs' | 'article' | 'gallery_caption'>('meta_tags');
  const [aiLang, setAiLang] = useState<SeoLang>('en');
  const [aiItemName, setAiItemName] = useState('');
  const [aiFacts, setAiFacts] = useState('');
  const [aiDraft, setAiDraft] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  // Search Console setup state
  const [gscHealth, setGscHealth] = useState<{
    geminiConfigured: boolean;
    searchConsoleOAuthConfigured: boolean;
    ssrStatus: string;
  } | null>(null);

  const canEdit = activeRole === 'owner' || activeRole === 'business_manager';
  const slug = toBusinessSlug(business.name, business.id);
  const publicOrigin = getCanonicalOrigin(business, settings);
  const liveUrl = getStoreCanonicalUrl(slug, 'home', business, settings, settings.defaultLang);

  const reloadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [loadedSettings, loadedProducts, loadedGallery, loadedAudits, loadedChanges, loadedEvents] =
        await Promise.all([
          loadSeoSettings(business, bundle.branches),
          loadProducts(business.id).catch(() => []),
          loadGalleryItems(business.id).catch(() => []),
          loadSeoAuditHistory(business.id),
          loadSeoChanges(business.id),
          loadSeoEvents(business.id),
        ]);
      setSettings(loadedSettings);
      setSavedSnapshot(loadedSettings);
      setProducts(loadedProducts);
      setGallery(loadedGallery);
      setAudits(loadedAudits);
      setChanges(loadedChanges);
      setEvents(loadedEvents);

      const drafts: Record<string, { altText: string; suggestedFilename: string; caption: string }> = {};
      for (const item of loadedGallery) {
        const sug = buildImageSeoSuggestion(item, business.name, loadedSettings.location?.district || bundle.branches[0]?.district);
        drafts[item.id] = {
          altText: item.altText || sug.altText,
          suggestedFilename: item.suggestedFilename || sug.suggestedFilename,
          caption: item.caption || sug.caption,
        };
      }
      setAltDrafts(drafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load SEO settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reloadAll();
    fetch('/api/seo/health')
      .then((r) => r.json())
      .then((d: { geminiConfigured?: boolean; searchConsoleOAuthConfigured?: boolean; notes?: { ssrStatus?: string } }) => {
        setGscHealth({
          geminiConfigured: Boolean(d.geminiConfigured),
          searchConsoleOAuthConfigured: Boolean(d.searchConsoleOAuthConfigured),
          ssrStatus: d.notes?.ssrStatus || 'SPA with dynamic runtime metadata',
        });
      })
      .catch(() => setGscHealth(null));
  }, [business.id]);

  const liveAudit = useMemo(
    () =>
      runRealSeoAudit(
        business,
        bundle.branches,
        bundle.services,
        bundle.members,
        products,
        gallery,
        bundle.reviews,
        settings,
      ),
    [business, bundle.branches, bundle.services, bundle.members, products, gallery, bundle.reviews, settings],
  );

  const sitemapPreview = useMemo(
    () => generateSitemapXml(business, settings, products.some((p) => p.status === 'active')),
    [business, settings, products],
  );

  const robotsPreview = useMemo(
    () => generateRobotsTxt(publicOrigin, settings.indexingEnabled && settings.robotsAllowAll),
    [publicOrigin, settings.indexingEnabled, settings.robotsAllowAll],
  );

  const schemaPreview = useMemo(() => {
    const activeBranches = bundle.branches.filter((b) => b.status === 'active');
    const proxy: PublicBusinessRecord = {
      businessId: business.id,
      ownerId: business.ownerId,
      slug,
      name: business.name,
      category: business.category,
      status: business.status,
      description: settings.metaDescription || business.description,
      primaryDistrict: settings.location?.district || activeBranches[0]?.district || 'Gasabo (Kigali)',
      currency: business.currency || 'RWF',
      acceptsWalkIns: business.config.queue.enabled,
      acceptsAppointments: business.config.appointments.mode !== 'disabled',
      phone: business.phone,
      logoUrl: business.logoUrl,
      coverImageUrl: business.coverImageUrl,
      customDomain: settings.canonicalDomain || business.customDomain,
      instagramUrl: business.instagramUrl,
      facebookUrl: business.facebookUrl,
      tiktokUrl: business.tiktokUrl,
      branches: activeBranches.map((b) => ({
        id: b.id,
        name: b.name,
        code: b.code,
        district: b.district,
        address: b.address,
        phone: b.phone,
        status: b.status,
        acceptsWalkIns: business.config.queue.enabled,
        acceptsAppointments: business.config.appointments.mode !== 'disabled',
        hours: b.hours,
      })),
      services: bundle.services
        .filter((s) => s.status === 'active')
        .map((s) => ({
          id: s.id,
          name: s.name,
          category: s.category,
          description: s.description,
          durationMinutes: s.durationMinutes,
          priceRwf: s.priceRwf,
        })),
      products: products
        .filter((p) => p.status === 'active')
        .map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          description: p.description,
          priceRwf: p.priceRwf,
          stockQty: p.stockQty,
        })),
      staffNames: bundle.members.filter((m) => m.status === 'active').map((m) => m.name),
      storefrontSettings: business.storefrontSettings,
      seoMeta: {
        title: settings.metaTitle,
        description: settings.metaDescription,
        canonicalDomain: settings.canonicalDomain,
        indexingEnabled: settings.indexingEnabled,
        location: settings.location,
        faqItems: settings.faqItems,
      },
    };
    const jsonLd = buildStructuredData(proxy, { reviews: bundle.reviews });
    return { jsonLd, check: validateStructuredData(jsonLd) };
  }, [business, bundle, products, settings, slug]);

  const opportunities = useMemo(
    () => discoverSearchOpportunities(business, bundle.branches, bundle.services, products, settings),
    [business, bundle.branches, bundle.services, products, settings],
  );

  // Real session-attributed analytics
  const analyticsStats = useMemo(() => {
    const byReferrer: Record<string, number> = {};
    const landingViews = events.filter((e) => e.eventType === 'landing_view');
    const organicEvents = events.filter((e) => e.referrerType === 'organic_search');
    const organicLanding = organicEvents.filter((e) => e.eventType === 'landing_view').length;
    const organicServiceViews = organicEvents.filter((e) => e.eventType === 'service_view').length;
    const organicBookingStarts = organicEvents.filter((e) => e.eventType === 'booking_start').length;
    const organicBookings = organicEvents.filter((e) => e.eventType === 'booking_complete').length;
    const organicOrders = organicEvents.filter((e) => e.eventType === 'order_complete').length;
    const organicEnquiries = organicEvents.filter((e) => e.eventType === 'enquiry_click').length;
    const organicRevenueRwf = organicEvents
      .filter((e) => e.eventType === 'booking_complete' || e.eventType === 'order_complete')
      .reduce((sum, e) => sum + (e.revenueRwf || 0), 0);

    for (const ev of landingViews) {
      byReferrer[ev.referrerType] = (byReferrer[ev.referrerType] || 0) + 1;
    }

    const pageMap: Record<string, { views: number; bookingStarts: number; completions: number; revenue: number }> = {};
    for (const ev of events) {
      const p = ev.pagePath || '/';
      if (!pageMap[p]) pageMap[p] = { views: 0, bookingStarts: 0, completions: 0, revenue: 0 };
      if (ev.eventType === 'landing_view' || ev.eventType === 'service_view' || ev.eventType === 'product_view') {
        pageMap[p].views += 1;
      }
      if (ev.eventType === 'booking_start') pageMap[p].bookingStarts += 1;
      if (ev.eventType === 'booking_complete' || ev.eventType === 'order_complete') {
        pageMap[p].completions += 1;
        pageMap[p].revenue += ev.revenueRwf || 0;
      }
    }

    const topPages = Object.entries(pageMap)
      .sort((a, b) => b[1].views - a[1].views)
      .slice(0, 8);

    const conversionRate = organicLanding > 0 ? Math.round(((organicBookings + organicOrders) / organicLanding) * 100) : 0;

    return {
      totalEvents: events.length,
      totalLanding: landingViews.length,
      organicLanding,
      organicServiceViews,
      organicBookingStarts,
      organicBookings,
      organicOrders,
      organicEnquiries,
      organicRevenueRwf,
      conversionRate,
      byReferrer: Object.entries(byReferrer).sort((a, b) => b[1] - a[1]),
      topPages,
    };
  }, [events]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setError(null);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const handleSave = async (
    next: SeoSettingsRecord,
    scope: SeoChangeLogRecord['scope'],
    summary: string,
    affectedPage = `/shops/${slug}`,
  ) => {
    if (!canEdit) return;
    setSaving(true);
    setError(null);
    try {
      await saveSeoSettings(user, business, bundle.branches, bundle.services, bundle.members, next, {
        previous: savedSnapshot ?? undefined,
        scope,
        summary,
        affectedPage,
      });
      setSettings(next);
      setSavedSnapshot(next);
      const updatedChanges = await loadSeoChanges(business.id);
      setChanges(updatedChanges);
      flashNotice(summary);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save SEO changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleOneClickAutoOptimize = async () => {
    if (!canEdit) return;
    const primaryDistrict = settings.location?.district || bundle.branches[0]?.district || 'Gasabo (Kigali)';
    const enMeta = buildAutoMetadata(
      { name: business.name, category: business.category, description: business.description, primaryDistrict, services: bundle.services },
      settings,
      'en',
    );
    const rwMeta = buildAutoMetadata(
      { name: business.name, category: business.category, description: business.description, primaryDistrict, services: bundle.services },
      settings,
      'rw',
    );
    const frMeta = buildAutoMetadata(
      { name: business.name, category: business.category, description: business.description, primaryDistrict, services: bundle.services },
      settings,
      'fr',
    );

    const next: SeoSettingsRecord = {
      ...settings,
      metaTitle: settings.metaTitle?.trim() || enMeta.title,
      metaDescription: settings.metaDescription?.trim() || enMeta.description,
      indexingEnabled: true,
      robotsAllowAll: true,
      location: {
        country: 'Rwanda',
        province: settings.location?.province || findProvinceByDistrict(primaryDistrict),
        district: primaryDistrict,
        sector: settings.location?.sector || '',
        cell: settings.location?.cell || '',
        village: settings.location?.village || '',
        neighborhood: settings.location?.neighborhood || '',
        landmark: settings.location?.landmark || '',
      },
      multilingual: {
        en: { title: settings.multilingual?.en?.title || enMeta.title, description: settings.multilingual?.en?.description || enMeta.description },
        rw: { title: settings.multilingual?.rw?.title || rwMeta.title, description: settings.multilingual?.rw?.description || rwMeta.description },
        fr: { title: settings.multilingual?.fr?.title || frMeta.title, description: settings.multilingual?.fr?.description || frMeta.description },
      },
      ogImageAlt: settings.ogImageAlt?.trim() || `${business.name} — ${CATEGORY_SEO_LABEL[business.category]?.en ?? 'Salon'} in ${primaryDistrict.replace(/\(kigali\)/i, '').trim()}, Rwanda`,
    };

    await handleSave(next, 'auto_setup', 'Auto-optimized website titles, descriptions (EN/RW/FR), location & indexing.');

    // Also populate missing alt text on published gallery photos without overriding custom edits
    const missingAlt = gallery.filter((g) => !(g.altText ?? '').trim());
    for (const item of missingAlt.slice(0, 15)) {
      const sug = buildImageSeoSuggestion(item, business.name, primaryDistrict);
      await updateGalleryItem(business.id, item, {
        altText: sug.altText,
        suggestedFilename: sug.suggestedFilename,
      }).catch(() => {});
    }
    if (missingAlt.length > 0) {
      await reloadAll();
    }
  };

  const handleRunAudit = async () => {
    setAuditing(true);
    setError(null);
    try {
      await saveSeoAuditRun(user, business.id, liveAudit);
      setAudits(await loadSeoAuditHistory(business.id));
      flashNotice('SEO readiness audit saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save audit run.');
    } finally {
      setAuditing(false);
    }
  };

  const handleAutoFixIssue = async (issue: SeoAuditIssue) => {
    if (!canEdit || !issue.autoFixAction) return;
    if (issue.autoFixAction === 'generate_metadata') {
      const m = buildAutoMetadata(
        {
          name: business.name,
          category: business.category,
          description: business.description,
          primaryDistrict: settings.location?.district || bundle.branches[0]?.district,
          services: bundle.services,
        },
        settings,
        settings.defaultLang,
      );
      await handleSave({ ...settings, metaTitle: m.title, metaDescription: m.description }, 'metadata', `Auto-generated title & description for ${business.name}.`);
    } else if (issue.autoFixAction === 'sync_location') {
      setSubTab('local');
    } else if (issue.autoFixAction === 'enable_indexing') {
      await handleSave({ ...settings, indexingEnabled: true, robotsAllowAll: true }, 'robots', 'Enabled search engine indexing.');
    } else if (issue.autoFixAction === 'suggest_gallery_alt') {
      setSubTab('images');
    }
  };

  const handleSaveGallerySeo = async (item: GalleryItemRecord) => {
    const draft = altDrafts[item.id];
    if (!draft) return;
    setSaving(true);
    try {
      await updateGalleryItem(business.id, item, {
        altText: draft.altText.trim().slice(0, 220),
        suggestedFilename: draft.suggestedFilename.trim().slice(0, 120),
        caption: draft.caption.trim().slice(0, 300),
      });
      flashNotice('Saved image SEO details.');
      await reloadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update image SEO.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAiDraft = async () => {
    setAiLoading(true);
    setError(null);
    setAiDraft('');
    try {
      const locText = formatRwandaLocation(settings.location || { country: 'Rwanda', district: bundle.branches[0]?.district || 'Kigali' });
      const autoFacts = [
        `Real services: ${bundle.services.filter((s) => s.status === 'active').slice(0, 8).map((s) => `${s.name} (${formatRwf(s.priceRwf)}, ${s.durationMinutes} min)`).join('; ')}`,
        bundle.branches[0]?.address ? `Address: ${bundle.branches[0].address}` : '',
        business.phone ? `Phone: ${business.phone}` : '',
        business.description ? `Current description: ${business.description}` : '',
        aiFacts.trim(),
      ]
        .filter(Boolean)
        .join('\n');

      const res = await fetch('/api/seo/content-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentType: aiType,
          lang: aiLang,
          businessName: business.name,
          category: CATEGORY_SEO_LABEL[business.category]?.en ?? 'Salon',
          locationText: locText,
          itemName: aiItemName.trim(),
          realFacts: autoFacts,
        }),
      });
      const data = (await res.json()) as { draft?: string; error?: string };
      if (!res.ok || !data.draft) {
        throw new Error(data.error || 'Could not generate draft.');
      }
      setAiDraft(data.draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Content assistant is currently unavailable.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyAiMeta = async () => {
    if (!aiDraft.trim() || !canEdit) return;
    const titleMatch = aiDraft.match(/^Title:\s*(.+)$/im);
    const descMatch = aiDraft.match(/^Description:\s*(.+)$/im);
    const nextTitle = titleMatch ? titleMatch[1].trim().slice(0, 60) : settings.metaTitle;
    const nextDesc = descMatch ? descMatch[1].trim().slice(0, 160) : settings.metaDescription;
    const nextMulti = {
      ...(settings.multilingual ?? {}),
      [aiLang]: { title: nextTitle, description: nextDesc },
    };
    await handleSave(
      {
        ...settings,
        ...(aiLang === settings.defaultLang ? { metaTitle: nextTitle, metaDescription: nextDesc } : {}),
        multilingual: nextMulti,
      },
      'content_draft',
      `Approved & applied AI ${aiLang.toUpperCase()} metadata draft.`,
    );
  };

  const handleAddRedirect = () => {
    if (!redFrom.startsWith('/') || !redTo.startsWith('/')) {
      setError('Both From and To paths must start with "/".');
      return;
    }
    const rule: SeoRedirectRule = {
      id: `red_${Date.now().toString(36)}`,
      fromPath: redFrom.trim().slice(0, 160),
      toPath: redTo.trim().slice(0, 160),
      statusCode: redCode,
      active: true,
    };
    const next = { ...settings, redirects: [...settings.redirects.slice(0, 29), rule] };
    setSettings(next);
    setRedFrom('');
    void handleSave(next, 'redirect', `Added ${redCode} redirect ${rule.fromPath} → ${rule.toPath}`, rule.fromPath);
  };

  const handleRemoveRedirect = (id: string) => {
    const next = { ...settings, redirects: settings.redirects.filter((r) => r.id !== id) };
    setSettings(next);
    void handleSave(next, 'redirect', 'Removed redirect rule.');
  };

  const handleAddFaq = () => {
    if (!faqQ.trim() || !faqA.trim()) return;
    const next = {
      ...settings,
      faqItems: [...(settings.faqItems ?? []).slice(0, 19), { q: faqQ.trim().slice(0, 200), a: faqA.trim().slice(0, 400) }],
    };
    setSettings(next);
    setFaqQ('');
    setFaqA('');
    void handleSave(next, 'content_draft', 'Added FAQ item to website structured data.');
  };

  const handleOpportunityDecision = (key: string, status: 'approved' | 'rejected') => {
    const next: SeoSettingsRecord = {
      ...settings,
      opportunityDecisions: {
        ...(settings.opportunityDecisions ?? {}),
        [key]: { key, status, updatedAt: new Date().toISOString().slice(0, 10) },
      },
    };
    setSettings(next);
    void handleSave(next, 'approval', `Marked search opportunity as ${status}.`);
  };

  const handleRollback = async (change: SeoChangeLogRecord) => {
    if (!canEdit) return;
    setSaving(true);
    try {
      const restored = await rollbackSeoChange(
        user,
        business,
        bundle.branches,
        bundle.services,
        bundle.members,
        change,
        settings,
      );
      setSettings(restored);
      setSavedSnapshot(restored);
      setChanges(await loadSeoChanges(business.id));
      flashNotice('Previous SEO settings restored.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to roll back change.');
    } finally {
      setSaving(false);
    }
  };

  const downloadFile = (filename: string, content: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const districtEntry = getDistrictEntry(settings.location?.district || bundle.branches[0]?.district || '');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-[11px] font-bold text-[#006e51]">
              <Search className="w-3 h-3" /> Search Intelligence
            </span>
            <span className="text-xs font-medium text-slate-500">
              {settings.indexingEnabled ? 'Indexing enabled' : 'Noindex (hidden)'} · {publicOrigin.replace(/^https?:\/\//, '')}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0b1526]">
            Help customers find {business.name} online
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Simple search setup for your salon website in Rwanda — real metadata, local visibility, image descriptions, sitemaps, and search-to-booking tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={liveUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-[#006e51] hover:text-[#006e51]"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open Website
          </a>
          <button
            type="button"
            onClick={() => void handleRunAudit()}
            disabled={auditing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:border-[#0b1526] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${auditing ? 'animate-spin' : ''}`} />
            {auditing ? 'Auditing…' : 'Run Audit'}
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => void handleOneClickAutoOptimize()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#006e51] hover:bg-[#005a42] text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              {saving ? 'Optimizing…' : 'Auto-optimize my website'}
            </button>
          )}
        </div>
      </div>

      {/* Plain-English Auto-SEO Status Banner */}
      <div
        className={`rounded-2xl border px-4 py-3 flex items-start gap-2.5 text-xs ${
          settings.indexingEnabled
            ? 'bg-[#ecfdf5] border-[#a7f3d0] text-[#006e51]'
            : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}
      >
        {settings.indexingEnabled ? (
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        )}
        <p className="leading-relaxed">
          {settings.indexingEnabled ? (
            <>
              <strong>Auto-SEO Active:</strong> Your storefront is automatically formatted for Google, Bing, and browser previews. Changes can take 24–48 hours to update on search engines.
            </>
          ) : (
            <>
              <strong>Search indexing is paused:</strong> Your storefront is currently hidden from search engines. Turn indexing on in <strong>Meta &amp; Languages</strong> when you&apos;re ready to be discovered.
            </>
          )}
        </p>
      </div>

      {/* Notices */}
      {notice && (
        <div className="p-3.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-xs font-semibold text-[#006e51] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 border-b border-slate-200">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-t-xl text-xs font-bold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-[#006e51] text-[#006e51] bg-[#ecfdf5]/60'
                  : 'border-transparent text-slate-600 hover:text-[#0b1526]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="p-10 text-center text-sm text-slate-500">Loading Search Intelligence…</div>
      ) : (
        <>
          {/* 1. OVERVIEW & AUDIT */}
          {subTab === 'overview' && (
            <div className="space-y-6">
              {/* Simple readiness banner */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="md:col-span-2 flex flex-col justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#006e51]" />
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Internal SEO Readiness Check (not a Google ranking score)
                    </span>
                  </div>
                  <div className="flex items-baseline gap-3">
                    <span className="font-display text-4xl font-extrabold text-[#0b1526] tabular-nums">
                      {liveAudit.readinessPercent}%
                    </span>
                    <span className="text-xs text-slate-500">
                      {liveAudit.passedCount} passed · {liveAudit.criticalCount} critical · {liveAudit.warningCount} warnings
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden max-w-md">
                    <div
                      className="h-full bg-[#006e51] rounded-full transition-all"
                      style={{ width: `${liveAudit.readinessPercent}%` }}
                    />
                  </div>
                </div>
                <div className="border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-4">
                  <p className="text-[11px] font-bold text-slate-400 uppercase">Sitemap URLs</p>
                  <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1 tabular-nums">
                    {liveAudit.sitemapUrlCount}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {settings.indexingEnabled ? 'Public pages eligible' : 'Blocked by noindex'}
                  </p>
                </div>
                <div className="border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-4">
                  <p className="text-[11px] font-bold text-slate-400 uppercase">Schema &amp; Images</p>
                  <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1">
                    {liveAudit.schemaValid ? 'Valid' : 'Needs fix'}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                    {liveAudit.imageAltMissingCount} missing alt · {liveAudit.orphanPageCount} unlinked
                  </p>
                </div>
              </div>

              {/* Actionable 7-field issue cards */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                    Actionable Recommendations ({liveAudit.issues.length})
                  </h2>
                  <span className="text-[11px] text-slate-500">Checked against live business data</span>
                </div>
                {liveAudit.issues.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-sm font-semibold text-[#006e51] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    Everything in our internal readiness checklist is complete.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {liveAudit.issues.map((issue) => (
                      <div
                        key={issue.id}
                        className={`rounded-xl border p-4 space-y-2 ${
                          issue.severity === 'critical'
                            ? 'bg-rose-50/60 border-rose-200'
                            : issue.severity === 'warning'
                              ? 'bg-amber-50/60 border-amber-200'
                              : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-white border border-black/10 text-slate-700 mr-2">
                              {issue.severity} · {issue.category}
                            </span>
                            <span className="text-sm font-extrabold text-[#0b1526]">{issue.detected}</span>
                          </div>
                          {canEdit && issue.autoFixAction && (
                            <button
                              type="button"
                              onClick={() => void handleAutoFixIssue(issue)}
                              className="px-3 py-1.5 rounded-lg bg-[#0b1526] text-white text-[11px] font-bold hover:bg-slate-800 cursor-pointer shrink-0"
                            >
                              {issue.canAutomate ? 'Fix now' : 'Open section'}
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-slate-700">
                          <strong>Why it matters:</strong> {issue.whyItMatters}
                        </p>
                        <p className="text-xs text-slate-700">
                          <strong>Recommended fix:</strong> {issue.recommendation}
                        </p>
                        <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 pt-1">
                          <span>Page: <code className="font-mono">{issue.affectedPage}</code></span>
                          <span>Automatable: <strong>{issue.canAutomate ? 'Yes' : 'No'}</strong></span>
                          <span>Owner approval: <strong>{issue.requiresApproval ? 'Required' : 'Low-risk'}</strong></span>
                          <span>Verified: <strong>{issue.verified ? 'Yes' : 'Pending'}</strong></span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent audit history */}
              {audits.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
                  <h3 className="font-display text-sm font-extrabold text-[#0b1526]">Saved Audit Runs</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="py-2 pr-4 font-semibold">Run by</th>
                          <th className="py-2 pr-4 font-semibold">Readiness</th>
                          <th className="py-2 pr-4 font-semibold">Critical / Warn</th>
                          <th className="py-2 pr-4 font-semibold">Sitemap URLs</th>
                          <th className="py-2 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {audits.slice(0, 6).map((a) => (
                          <tr key={a.id} className="border-b border-slate-100 last:border-b-0">
                            <td className="py-2 pr-4 font-medium">{a.runByName}</td>
                            <td className="py-2 pr-4 font-mono tabular-nums">{a.readinessPercent}%</td>
                            <td className="py-2 pr-4 tabular-nums">{a.criticalCount} / {a.warningCount}</td>
                            <td className="py-2 pr-4 tabular-nums">{a.sitemapUrlCount}</td>
                            <td className="py-2 capitalize">{a.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. METADATA & MULTILINGUAL */}
          {subTab === 'metadata' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                  Website Title, Description &amp; Domain
                </h2>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Homepage Title ({(settings.metaTitle ?? '').length}/60)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={settings.metaTitle ?? ''}
                    onChange={(e) => setSettings({ ...settings, metaTitle: e.target.value })}
                    placeholder={buildAutoMetadata({ name: business.name, category: business.category, primaryDistrict: settings.location?.district }, settings).title}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Homepage Description ({(settings.metaDescription ?? '').length}/160)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={200}
                    value={settings.metaDescription ?? ''}
                    onChange={(e) => setSettings({ ...settings, metaDescription: e.target.value })}
                    placeholder={buildAutoMetadata({ name: business.name, category: business.category, primaryDistrict: settings.location?.district, services: bundle.services }, settings).description}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Canonical Custom Domain (optional)</label>
                  <input
                    type="text"
                    value={settings.canonicalDomain ?? ''}
                    onChange={(e) => setSettings({ ...settings, canonicalDomain: normalizeDomain(e.target.value) })}
                    placeholder="e.g. mysalon.rw (leave empty to use SokoStyle link)"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl"
                  />
                </div>
                <div className="flex flex-wrap gap-4 text-xs">
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.indexingEnabled}
                      onChange={(e) => setSettings({ ...settings, indexingEnabled: e.target.checked })}
                      className="accent-[#006e51]"
                    />
                    Allow Google indexing
                  </label>
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.autoSyncEnabled}
                      onChange={(e) => setSettings({ ...settings, autoSyncEnabled: e.target.checked })}
                      className="accent-[#006e51]"
                    />
                    Auto-sync SEO on service updates
                  </label>
                </div>

                {/* Live Search Snippet Preview */}
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Preview (illustrative snippet)</p>
                  <p className="text-[11px] text-emerald-700 truncate">{liveUrl}</p>
                  <p className="text-sm font-bold text-blue-800 leading-snug">
                    {settings.metaTitle?.trim() || buildAutoMetadata({ name: business.name, category: business.category, primaryDistrict: settings.location?.district }, settings).title}
                  </p>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {settings.metaDescription?.trim() || buildAutoMetadata({ name: business.name, category: business.category, primaryDistrict: settings.location?.district, services: bundle.services }, settings).description}
                  </p>
                </div>

                {canEdit && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave(settings, 'metadata', 'Updated homepage SEO metadata & canonical domain.')}
                    className="px-4 py-2.5 rounded-xl bg-[#0b1526] text-white text-xs font-extrabold hover:bg-slate-800 cursor-pointer"
                  >
                    {saving ? 'Saving…' : 'Save metadata'}
                  </button>
                )}
              </div>

              {/* Multilingual EN/RW/FR */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                  Multilingual SEO (English · Kinyarwanda · Français)
                </h2>
                <p className="text-xs text-slate-500">
                  Translations are saved for owner review before publishing. Enable only the languages you maintain accurately.
                </p>
                <div className="flex flex-wrap gap-3">
                  {LANG_OPTIONS.map((l) => {
                    const checked = settings.enabledLangs.includes(l.id);
                    return (
                      <label key={l.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const nextLangs = checked
                              ? settings.enabledLangs.filter((x) => x !== l.id)
                              : [...settings.enabledLangs, l.id];
                            setSettings({ ...settings, enabledLangs: nextLangs.length > 0 ? nextLangs : ['en'] });
                          }}
                          className="accent-[#006e51]"
                        />
                        {l.label}
                      </label>
                    );
                  })}
                </div>
                {LANG_OPTIONS.filter((l) => settings.enabledLangs.includes(l.id)).map((l) => {
                  const cur = settings.multilingual?.[l.id] ?? {};
                  return (
                    <div key={l.id} className="p-3 rounded-xl border border-slate-200 space-y-2">
                      <p className="text-xs font-extrabold text-[#0b1526]">{l.label} ({l.id.toUpperCase()})</p>
                      <input
                        type="text"
                        maxLength={80}
                        value={cur.title ?? ''}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            multilingual: {
                              ...(settings.multilingual ?? {}),
                              [l.id]: { ...cur, title: e.target.value },
                            },
                          })
                        }
                        placeholder={buildAutoMetadata({ name: business.name, category: business.category, primaryDistrict: settings.location?.district }, settings, l.id).title}
                        className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                      <textarea
                        rows={2}
                        maxLength={180}
                        value={cur.description ?? ''}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            multilingual: {
                              ...(settings.multilingual ?? {}),
                              [l.id]: { ...cur, description: e.target.value },
                            },
                          })
                        }
                        placeholder={buildAutoMetadata({ name: business.name, category: business.category, primaryDistrict: settings.location?.district, services: bundle.services }, settings, l.id).description}
                        className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                    </div>
                  );
                })}
                {canEdit && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave(settings, 'multilingual', 'Updated multilingual EN/RW/FR SEO metadata.')}
                    className="px-4 py-2.5 rounded-xl bg-[#006e51] text-white text-xs font-extrabold hover:bg-[#005a42] cursor-pointer"
                  >
                    Save languages &amp; hreflang
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 3. LOCAL SEO (RWANDA HIERARCHY) */}
          {subTab === 'local' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5 max-w-3xl">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                  Rwanda Local Search Hierarchy
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter only your real salon location. SokoStyle never creates fake branch pages or duplicate neighborhood spam.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Country</label>
                  <input type="text" value="Rwanda" readOnly className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Province</label>
                  <select
                    value={settings.location?.province || 'Kigali City'}
                    onChange={(e) => {
                      const prov = RWANDA_GEO_HIERARCHY.find((p) => p.name === e.target.value);
                      const firstDist = prov?.districts[0]?.legacyLabel || prov?.districts[0]?.name || 'Gasabo (Kigali)';
                      setSettings({
                        ...settings,
                        location: {
                          ...(settings.location ?? { country: 'Rwanda', district: firstDist }),
                          country: 'Rwanda',
                          province: e.target.value,
                          district: firstDist,
                          sector: '',
                        },
                      });
                    }}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  >
                    {RWANDA_GEO_HIERARCHY.map((p) => (
                      <option key={p.name} value={p.name}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">District</label>
                  <select
                    value={settings.location?.district || 'Gasabo (Kigali)'}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        location: {
                          ...(settings.location ?? { country: 'Rwanda', district: e.target.value }),
                          country: 'Rwanda',
                          province: findProvinceByDistrict(e.target.value),
                          district: e.target.value,
                          sector: '',
                        },
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  >
                    {RWANDA_GEO_HIERARCHY.flatMap((p) =>
                      p.districts.map((d) => (
                        <option key={d.name} value={d.legacyLabel || d.name}>
                          {d.name} ({p.name})
                        </option>
                      )),
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Sector</label>
                  <input
                    list="rwanda-sector-list"
                    value={settings.location?.sector ?? ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        location: { ...(settings.location ?? { country: 'Rwanda', district: 'Gasabo (Kigali)' }), country: 'Rwanda', sector: e.target.value },
                      })
                    }
                    placeholder="e.g. Kimironko, Remera, Muhoza"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                  <datalist id="rwanda-sector-list">
                    {(districtEntry?.sectors ?? []).map((s) => <option key={s} value={s} />)}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Cell (optional)</label>
                  <input
                    type="text"
                    value={settings.location?.cell ?? ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        location: { ...(settings.location ?? { country: 'Rwanda', district: 'Gasabo (Kigali)' }), country: 'Rwanda', cell: e.target.value },
                      })
                    }
                    placeholder="e.g. Kibagabaga"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Village (optional)</label>
                  <input
                    type="text"
                    value={settings.location?.village ?? ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        location: { ...(settings.location ?? { country: 'Rwanda', district: 'Gasabo (Kigali)' }), country: 'Rwanda', village: e.target.value },
                      })
                    }
                    placeholder="e.g. Nyagatovu"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Neighborhood (optional)</label>
                  <input
                    list="rwanda-hood-list"
                    value={settings.location?.neighborhood ?? ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        location: { ...(settings.location ?? { country: 'Rwanda', district: 'Gasabo (Kigali)' }), country: 'Rwanda', neighborhood: e.target.value },
                      })
                    }
                    placeholder="e.g. Nyarutarama, Kiyovu"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                  <datalist id="rwanda-hood-list">
                    {(districtEntry?.neighborhoods ?? []).map((n) => <option key={n} value={n} />)}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nearby Landmark (optional)</label>
                  <input
                    type="text"
                    value={settings.location?.landmark ?? ''}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        location: { ...(settings.location ?? { country: 'Rwanda', district: 'Gasabo (Kigali)' }), country: 'Rwanda', landmark: e.target.value },
                      })
                    }
                    placeholder="e.g. Opposite Kimironko Market"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <strong>Formatted public location:</strong> {formatRwandaLocation(settings.location)}
              </div>
              {canEdit && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave(settings, 'local_seo', `Updated Rwanda local SEO location (${formatRwandaLocation(settings.location)}).`)}
                  className="px-4 py-2.5 rounded-xl bg-[#006e51] text-white text-xs font-extrabold hover:bg-[#005a42] cursor-pointer"
                >
                  Save local SEO location
                </button>
              )}
            </div>
          )}

          {/* 4. VISUAL / IMAGE SEO */}
          {subTab === 'images' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#0b1526]">Visual &amp; Gallery Image SEO</h2>
                <p className="text-xs text-slate-500">
                  Suggestions use only real linked services, staff, and titles — never guessing hairstyles automatically. Only consented published photos appear publicly.
                </p>
              </div>
              {gallery.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No gallery photos uploaded yet. Upload photos from your phone in Gallery Manager.</p>
              ) : (
                <div className="space-y-3">
                  {gallery.map((item) => {
                    const draft = altDrafts[item.id] ?? { altText: '', suggestedFilename: '', caption: '' };
                    return (
                      <div key={item.id} className="border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row gap-4">
                        <img
                          src={item.imageUrl}
                          alt={draft.altText || item.title || item.category}
                          loading="lazy"
                          className="w-24 h-24 rounded-lg object-cover bg-slate-100 shrink-0"
                        />
                        <div className="flex-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-bold text-[#0b1526]">{item.title || item.category}</span>
                            <span className={`px-2 py-0.5 rounded-full font-bold uppercase ${item.status === 'published' && item.customerConsentConfirmed ? 'bg-[#ecfdf5] text-[#006e51]' : 'bg-slate-100 text-slate-600'}`}>
                              {item.status}
                            </span>
                            {!item.customerConsentConfirmed && (
                              <span className="text-rose-600 font-semibold">Consent not confirmed (hidden)</span>
                            )}
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={draft.altText}
                              onChange={(e) => setAltDrafts({ ...altDrafts, [item.id]: { ...draft, altText: e.target.value } })}
                              placeholder="Alt text (accessibility & search)"
                              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                            <input
                              type="text"
                              value={draft.suggestedFilename}
                              onChange={(e) => setAltDrafts({ ...altDrafts, [item.id]: { ...draft, suggestedFilename: e.target.value } })}
                              placeholder="suggested-filename.webp"
                              className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                            />
                          </div>
                          <input
                            type="text"
                            value={draft.caption}
                            onChange={(e) => setAltDrafts({ ...altDrafts, [item.id]: { ...draft, caption: e.target.value } })}
                            placeholder="Caption"
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                          {canEdit && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleSaveGallerySeo(item)}
                              className="px-3 py-1 rounded-lg bg-[#0b1526] text-white text-[11px] font-bold hover:bg-slate-800 cursor-pointer"
                            >
                              Save image SEO
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5. CONTENT AI ASSISTANT */}
          {subTab === 'content_ai' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div>
                  <h2 className="font-display text-base font-extrabold text-[#0b1526]">Factual Content Assistant (EN / RW / FR)</h2>
                  <p className="text-xs text-slate-500">
                    Uses your real SokoStyle prices, location, and services. Never invents reviews, awards, or fake claims. Owner review is required before publishing.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <select value={aiType} onChange={(e) => setAiType(e.target.value as typeof aiType)} className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white">
                    <option value="meta_tags">Meta Title &amp; Description</option>
                    <option value="business_intro">Business Introduction</option>
                    <option value="service_description">Service Description</option>
                    <option value="product_description">Product Description</option>
                    <option value="staff_bio">Professional Bio</option>
                    <option value="faqs">Customer FAQs (3 Q&amp;As)</option>
                    <option value="gallery_caption">Gallery Caption</option>
                    <option value="article">Educational Hair/Care Tip</option>
                  </select>
                  <select value={aiLang} onChange={(e) => setAiLang(e.target.value as SeoLang)} className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white">
                    <option value="en">English</option>
                    <option value="rw">Kinyarwanda</option>
                    <option value="fr">Français</option>
                  </select>
                </div>
                <input
                  type="text"
                  value={aiItemName}
                  onChange={(e) => setAiItemName(e.target.value)}
                  placeholder="Optional service, product, or staff name"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
                <textarea
                  rows={3}
                  value={aiFacts}
                  onChange={(e) => setAiFacts(e.target.value)}
                  placeholder="Any extra verified facts (e.g. walk-ins welcome, uses natural oils, near Kimironko market)"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleGenerateAiDraft()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#006e51] text-white text-xs font-extrabold hover:bg-[#005a42] disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {aiLoading ? 'Drafting…' : 'Generate Draft'}
                </button>
                {aiDraft && (
                  <div className="space-y-2 pt-2">
                    <label className="block text-[11px] font-bold text-slate-500 uppercase">Draft (review &amp; edit before applying)</label>
                    <textarea
                      rows={6}
                      value={aiDraft}
                      onChange={(e) => setAiDraft(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#006e51]/40 bg-[#ecfdf5]/30 rounded-xl font-sans"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void navigator.clipboard.writeText(aiDraft).then(() => flashNotice('Draft copied.'))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                      {aiType === 'meta_tags' && canEdit && (
                        <button
                          type="button"
                          onClick={() => void handleApplyAiMeta()}
                          className="px-3 py-1.5 rounded-lg bg-[#0b1526] text-white text-xs font-bold cursor-pointer"
                        >
                          Approve &amp; apply to {aiLang.toUpperCase()} meta
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Manual FAQ Builder */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h2 className="font-display text-base font-extrabold text-[#0b1526]">Website FAQs (Schema.org FAQPage)</h2>
                <p className="text-xs text-slate-500">Add real answers to customer questions about pricing, walk-ins, and location.</p>
                <div className="space-y-2">
                  <input type="text" value={faqQ} onChange={(e) => setFaqQ(e.target.value)} placeholder="Question (e.g. Do you accept walk-ins?)" className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl" />
                  <textarea rows={2} value={faqA} onChange={(e) => setFaqA(e.target.value)} placeholder="Accurate answer" className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl" />
                  {canEdit && (
                    <button type="button" onClick={handleAddFaq} className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#0b1526] text-white text-xs font-bold cursor-pointer">
                      <Plus className="w-3.5 h-3.5" /> Add FAQ
                    </button>
                  )}
                </div>
                <div className="space-y-2 pt-2">
                  {(settings.faqItems ?? []).map((item, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-[#0b1526]">{item.q}</p>
                        <p className="text-slate-600 mt-0.5">{item.a}</p>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...settings, faqItems: (settings.faqItems ?? []).filter((_, i) => i !== idx) };
                            setSettings(next);
                            void handleSave(next, 'content_draft', 'Removed FAQ item.');
                          }}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 6. TECHNICAL, SITEMAP, ROBOTS, SCHEMA, REDIRECTS */}
          {subTab === 'technical' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-extrabold text-[#0b1526]">Dynamic XML Sitemap ({sitemapPreview.urls.length} URLs)</h2>
                  <button
                    type="button"
                    onClick={() => downloadFile(`sitemap-${slug}.xml`, sitemapPreview.xml, 'application/xml')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    <Download className="w-3 h-3" /> Download
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-slate-950 text-emerald-300 text-[11px] font-mono overflow-x-auto max-h-56">{sitemapPreview.xml}</pre>
                <p className="text-[11px] text-slate-500">Private routes (/admin, /dashboard, /account, /login) and booking codes are strictly excluded.</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-extrabold text-[#0b1526]">robots.txt</h2>
                  <button
                    type="button"
                    onClick={() => void navigator.clipboard.writeText(robotsPreview).then(() => flashNotice('robots.txt copied.'))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-slate-950 text-slate-200 text-[11px] font-mono overflow-x-auto max-h-40">{robotsPreview}</pre>
                <div className="pt-2 space-y-2">
                  <p className="text-xs font-bold text-[#0b1526]">URL Redirects (301 / 302)</p>
                  <div className="flex gap-2">
                    <input type="text" value={redFrom} onChange={(e) => setRedFrom(e.target.value)} placeholder="/old-page" className="flex-1 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg" />
                    <input type="text" value={redTo} onChange={(e) => setRedTo(e.target.value)} placeholder="/services" className="flex-1 px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg" />
                    <select value={redCode} onChange={(e) => setRedCode(Number(e.target.value) as 301 | 302)} className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                      <option value={301}>301</option>
                      <option value={302}>302</option>
                    </select>
                    {canEdit && (
                      <button type="button" onClick={handleAddRedirect} className="px-3 py-1.5 rounded-lg bg-[#0b1526] text-white text-xs font-bold cursor-pointer">
                        Add
                      </button>
                    )}
                  </div>
                  {settings.redirects.map((r) => (
                    <div key={r.id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-slate-50 border border-slate-200 font-mono">
                      <span>{r.statusCode}: {r.fromPath} → {r.toPath}</span>
                      {canEdit && (
                        <button type="button" onClick={() => handleRemoveRedirect(r.id)} className="text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-extrabold text-[#0b1526]">Schema.org JSON-LD Preview &amp; Validation</h2>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${schemaPreview.check.valid ? 'bg-[#ecfdf5] text-[#006e51]' : 'bg-amber-50 text-amber-800'}`}>
                    {schemaPreview.check.valid ? 'Valid graph' : 'Warnings'}
                  </span>
                </div>
                {schemaPreview.check.warnings.length > 0 && (
                  <ul className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1">
                    {schemaPreview.check.warnings.map((w, i) => <li key={i}>• {w}</li>)}
                  </ul>
                )}
                <pre className="p-3 rounded-xl bg-slate-950 text-sky-300 text-[11px] font-mono overflow-x-auto max-h-64">
                  {JSON.stringify(schemaPreview.jsonLd, null, 2)}
                </pre>
              </div>
            </div>
          )}

          {/* 7. SEARCH OPPORTUNITIES & GOOGLE SEARCH CONSOLE */}
          {subTab === 'opportunities' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <h2 className="font-display text-base font-extrabold text-[#0b1526]">Search Opportunities (Real Business Data)</h2>
                <p className="text-xs text-slate-500">
                  No fabricated search volumes or ranking promises. Opportunities come strictly from your real services, products, and Rwanda location.
                </p>
                <div className="space-y-2.5">
                  {opportunities.map((opp) => {
                    const decision = settings.opportunityDecisions?.[opp.key]?.status;
                    return (
                      <div key={opp.key} className="p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#0b1526]">“{opp.queryIdea}”</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">{opp.sourceLabel}</span>
                        </div>
                        <p className="text-xs text-slate-600">{opp.reason} {opp.suggestedAction}</p>
                        <div className="flex items-center justify-between pt-1">
                          <code className="text-[11px] text-slate-400">{opp.targetPage}</code>
                          {canEdit && (
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleOpportunityDecision(opp.key, 'approved')}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${decision === 'approved' ? 'bg-[#006e51] text-white' : 'bg-slate-100 text-slate-700'}`}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpportunityDecision(opp.key, 'rejected')}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${decision === 'rejected' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                              >
                                Dismiss
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Honest Google Search Console Integration Card */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#006e51]" />
                  <h2 className="font-display text-base font-extrabold text-[#0b1526]">Google Search Console Integration</h2>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
                  <p className="font-bold">Status: {gscHealth?.searchConsoleOAuthConfigured ? 'OAuth configured (ready to connect)' : 'Blocked — credentials & domain verification required'}</p>
                  <p>
                    SokoStyle never fabricates Google impressions, clicks, CTR, or rankings. Live Search Console data requires verified property ownership and a Google OAuth client with <code className="font-mono">webmasters.readonly</code> scope.
                  </p>
                </div>
                <ol className="text-xs text-slate-700 space-y-2 list-decimal pl-4">
                  <li>Connect your salon domain (e.g. <code className="font-mono">mysalon.rw</code>) or verify your SokoStyle link.</li>
                  <li>Add the property in Google Search Console and verify via DNS TXT record or HTML tag.</li>
                  <li>Submit your sitemap URL: <code className="font-mono">{publicOrigin}/sitemap.xml</code>.</li>
                  <li>Once Google OAuth credentials are attached by your administrator, query data appears here automatically.</li>
                </ol>
                <div className="space-y-2 pt-2">
                  <label className="block text-xs font-bold text-slate-700">Your verified Search Console property URL (record only)</label>
                  <input
                    type="text"
                    value={settings.searchConsoleProperty ?? ''}
                    onChange={(e) => setSettings({ ...settings, searchConsoleProperty: e.target.value })}
                    placeholder="sc-domain:mysalon.rw or https://mysalon.rw/"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl"
                  />
                  {canEdit && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSave(settings, 'metadata', 'Saved Search Console property reference.')}
                      className="px-4 py-2 rounded-xl bg-[#0b1526] text-white text-xs font-bold cursor-pointer"
                    >
                      Save property reference
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 8. SEARCH-TO-REVENUE ANALYTICS */}
          {subTab === 'analytics' && (
            <div className="space-y-6">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <strong>Source: SokoStyle Analytics (session-attributed, non-PII).</strong> Organic attribution uses first-touch referrer for that single browser session only — future unrelated visits are never mislabeled as organic.
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="text-[11px] font-bold uppercase text-slate-500">Organic Landings</p>
                  <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1 tabular-nums">{analyticsStats.organicLanding}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">of {analyticsStats.totalLanding} total visits</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="text-[11px] font-bold uppercase text-slate-500">Booking Starts</p>
                  <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1 tabular-nums">{analyticsStats.organicBookingStarts}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{analyticsStats.organicEnquiries} WhatsApp enquiries</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="text-[11px] font-bold uppercase text-slate-500">Organic Conversions</p>
                  <p className="font-display text-2xl font-extrabold text-[#006e51] mt-1 tabular-nums">
                    {analyticsStats.organicBookings + analyticsStats.organicOrders}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{analyticsStats.conversionRate}% conversion rate</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <p className="text-[11px] font-bold uppercase text-slate-500">Attributed Revenue</p>
                  <p className="font-display text-2xl font-extrabold text-[#006e51] mt-1 tabular-nums">
                    {formatRwf(analyticsStats.organicRevenueRwf)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Same-session bookings &amp; orders</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h2 className="font-display text-base font-extrabold text-[#0b1526]">Traffic Sources (Observed)</h2>
                  {analyticsStats.byReferrer.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">No storefront visits recorded yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {analyticsStats.byReferrer.map(([src, count]) => {
                        const pct = analyticsStats.totalLanding > 0 ? Math.round((count / analyticsStats.totalLanding) * 100) : 0;
                        return (
                          <div key={src} className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold capitalize">
                              <span>{src.replace('_', ' ')}</span>
                              <span className="font-mono tabular-nums">{count} ({pct}%)</span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div className="h-full bg-[#006e51] rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <h2 className="font-display text-base font-extrabold text-[#0b1526]">Top Landing Pages</h2>
                  {analyticsStats.topPages.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4">No page performance data recorded yet.</p>
                  ) : (
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="py-2 pr-3 font-semibold">Page</th>
                          <th className="py-2 pr-3 font-semibold">Views</th>
                          <th className="py-2 pr-3 font-semibold">Conv.</th>
                          <th className="py-2 font-semibold">Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analyticsStats.topPages.map(([p, stats]) => (
                          <tr key={p} className="border-b border-slate-100 last:border-b-0">
                            <td className="py-2 pr-3 font-mono truncate max-w-[160px]">{p}</td>
                            <td className="py-2 pr-3 tabular-nums">{stats.views}</td>
                            <td className="py-2 pr-3 tabular-nums">{stats.completions}</td>
                            <td className="py-2 font-mono tabular-nums">{formatRwf(stats.revenue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 9. CHANGE HISTORY & ROLLBACK */}
          {subTab === 'history' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-base font-extrabold text-[#0b1526]">SEO Change History &amp; Rollback</h2>
              {changes.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">No SEO changes recorded yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {changes.map((chg) => (
                    <div key={chg.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">{chg.scope}</span>
                          <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${chg.status === 'rolled_back' ? 'bg-amber-50 text-amber-800' : 'bg-[#ecfdf5] text-[#006e51]'}`}>
                            {chg.status.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-[#0b1526] mt-1">{chg.summary}</p>
                        <p className="text-[11px] text-slate-500">
                          {chg.actorName} · {chg.affectedPage}
                        </p>
                      </div>
                      {canEdit && chg.status === 'applied' && chg.scope !== 'rollback' && Object.keys(chg.previousSnapshot ?? {}).length > 0 && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleRollback(chg)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold hover:bg-amber-100 shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Roll back
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
