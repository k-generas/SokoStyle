import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  LayoutTemplate,
  Monitor,
  Navigation,
  Palette,
  Plus,
  Save,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  applyWebsiteTemplateTokens,
  DEFAULT_SECTION_META,
  formatServicePrice,
  getButtonRadiusClass,
  getCardStyleClass,
  getFontClass,
  getWebsiteTemplateById,
  MANDATORY_STORE_PAGES,
  resolveWebsiteConfig,
  WEBSITE_TEMPLATES,
} from '../data/websiteDefaults';
import { updateBusinessIdentity } from '../lib/firestoreService';
import { syncPublicBusiness, toBusinessSlug } from '../lib/platformService';
import { canUseCustomFavicon } from '../lib/planLimits';
import { ImagePickerField } from './ImagePickerField';
import { DomainSharingPanel } from './DomainSharingPanel';
import type {
  BranchRecord,
  BusinessRecord,
  MemberRecord,
  ServiceRecord,
  StorefrontSettings,
  StorePageKey,
  WebsiteConfig,
  WebsiteSectionId,
  WebsiteTemplateId,
} from '../types/sokostyle';

interface WebsiteEditorViewProps {
  user: User;
  business: BusinessRecord;
  branches: BranchRecord[];
  services: ServiceRecord[];
  members: MemberRecord[];
  onRefresh: () => Promise<void>;
  isAdminOverride?: boolean;
}

type EditorTab = 'brand' | 'templates' | 'homepage' | 'navigation' | 'pages' | 'story' | 'visibility';
type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

const ALL_SECTION_IDS: WebsiteSectionId[] = [
  'hero',
  'intro',
  'services',
  'gallery',
  'products',
  'why_choose',
  'team',
  'offers',
  'reviews',
  'hours',
  'location',
  'cta_banner',
  'contact',
  'socials',
  'custom_info',
];

const ALL_PAGE_KEYS: StorePageKey[] = [
  'home',
  'services',
  'gallery',
  'products',
  'about',
  'team',
  'offers',
  'reviews',
  'contact',
];

export function WebsiteEditorView({
  user,
  business,
  branches,
  services,
  members,
  onRefresh,
  isAdminOverride = false,
}: WebsiteEditorViewProps) {
  const [editorTab, setEditorTab] = useState<EditorTab>('brand');
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const [showPreview, setShowPreview] = useState(true);

  const [draft, setDraft] = useState<WebsiteConfig>(() =>
    resolveWebsiteConfig(
      business.websiteDraft ?? business.websiteConfig,
      business.category,
      business.brandColor,
    ),
  );
  const [logoUrl, setLogoUrl] = useState(business.logoUrl ?? '');
  const [coverImageUrl, setCoverImageUrl] = useState(business.coverImageUrl ?? '');
  const [description, setDescription] = useState(business.description ?? '');
  const [announcement, setAnnouncement] = useState(business.announcement ?? '');
  const [bookingPolicy, setBookingPolicy] = useState(business.bookingPolicy ?? '');
  const [phone, setPhone] = useState(business.phone ?? '');
  const [whatsappPhone, setWhatsappPhone] = useState(business.whatsappPhone ?? '');
  const [email, setEmail] = useState(business.email ?? '');
  const [instagramUrl, setInstagramUrl] = useState(business.instagramUrl ?? '');
  const [facebookUrl, setFacebookUrl] = useState(business.facebookUrl ?? '');
  const [tiktokUrl, setTiktokUrl] = useState(business.tiktokUrl ?? '');
  const [sfSettings, setSfSettings] = useState<StorefrontSettings>({
    published: business.storefrontSettings?.published ?? true,
    marketplaceVisible: business.storefrontSettings?.marketplaceVisible ?? true,
    showPricesPublicly: business.storefrontSettings?.showPricesPublicly ?? true,
    showStaffPublicly: business.storefrontSettings?.showStaffPublicly ?? true,
    showGalleryPublicly: business.storefrontSettings?.showGalleryPublicly ?? true,
    showProductsPublicly: business.storefrontSettings?.showProductsPublicly ?? true,
    showReviewsPublicly: business.storefrontSettings?.showReviewsPublicly ?? true,
    showOffersPublicly: business.storefrontSettings?.showOffersPublicly ?? true,
    requireStaffSelection: business.storefrontSettings?.requireStaffSelection ?? false,
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [addSectionId, setAddSectionId] = useState<WebsiteSectionId>('intro');
  const [templateFilter, setTemplateFilter] = useState<'all' | 'business' | 'individual' | 'light' | 'dark'>('all');

  const publicSlug = toBusinessSlug(business.name, business.id);
  const isPublished = sfSettings.published !== false;
  const activeTemplateDef = getWebsiteTemplateById(draft.templateId);
  const previewIsDark = draft.themeMode === 'dark';
  const previewSurface = draft.surfaceColor || (previewIsDark ? '#18181b' : '#ffffff');
  const previewMuted = draft.mutedTextColor || (previewIsDark ? '#a1a1aa' : '#64748b');
  const previewAccent = draft.accentColor || '#006e51';
  const previewAccentText = draft.accentTextColor || '#ffffff';

  const handleApplyTemplate = (tplId: WebsiteTemplateId) => {
    const tpl = getWebsiteTemplateById(tplId);
    setDraft((prev) => applyWebsiteTemplateTokens(prev, tplId));
    setNotice(`Applied "${tpl.name}" template to draft. Click Publish live when ready — services, gallery, and bookings were not changed.`);
  };

  const buildContentPatch = () => ({
    logoUrl: logoUrl.trim(),
    coverImageUrl: coverImageUrl.trim(),
    brandColor: (draft.accentColor || '#006e51').trim().slice(0, 16),
    description: description.trim().slice(0, 600),
    announcement: announcement.trim().slice(0, 280),
    bookingPolicy: bookingPolicy.trim().slice(0, 500),
    phone: (phone.trim() || business.phone || '').slice(0, 40),
    whatsappPhone: whatsappPhone.trim().slice(0, 40),
    email: email.trim().slice(0, 160),
    instagramUrl: instagramUrl.trim().slice(0, 200),
    facebookUrl: facebookUrl.trim().slice(0, 200),
    tiktokUrl: tiktokUrl.trim().slice(0, 200),
  });

  const handleSaveDraft = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateBusinessIdentity(
        user,
        business,
        {
          ...buildContentPatch(),
          websiteDraft: draft,
          storefrontSettings: sfSettings,
        },
        isAdminOverride ? 'Super admin saved website editor draft.' : 'Saved website editor draft.',
      );
      await onRefresh();
      setNotice('Draft saved. Preview looks great? Click Publish to push changes live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const publishedConfig: WebsiteConfig = {
        ...draft,
        publishedAt: new Date().toISOString(),
      };
      const nextSettings: StorefrontSettings = {
        ...sfSettings,
        published: true,
      };
      const contentPatch = buildContentPatch();
      await updateBusinessIdentity(
        user,
        business,
        {
          ...contentPatch,
          websiteConfig: publishedConfig,
          websiteDraft: publishedConfig,
          brandColor: publishedConfig.accentColor,
          storefrontSettings: nextSettings,
        },
        isAdminOverride ? 'Super admin published website customization live.' : 'Published website customization live.',
      );
      await syncPublicBusiness(
        {
          ...business,
          ...contentPatch,
          websiteConfig: publishedConfig,
          brandColor: publishedConfig.accentColor,
          storefrontSettings: nextSettings,
        },
        branches,
        services,
        members,
      );
      setSfSettings(nextSettings);
      setDraft(publishedConfig);
      await onRefresh();
      setNotice(`Published live at /shops/${publicSlug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish website.');
    } finally {
      setSaving(false);
    }
  };

  const handleUnpublish = async () => {
    setSaving(true);
    setError(null);
    try {
      const nextSettings = {
        published: false,
        marketplaceVisible: business.storefrontSettings?.marketplaceVisible ?? true,
        showPricesPublicly: business.storefrontSettings?.showPricesPublicly ?? true,
        showStaffPublicly: business.storefrontSettings?.showStaffPublicly ?? true,
        showGalleryPublicly: business.storefrontSettings?.showGalleryPublicly ?? true,
        showProductsPublicly: business.storefrontSettings?.showProductsPublicly ?? true,
        showReviewsPublicly: business.storefrontSettings?.showReviewsPublicly ?? true,
        showOffersPublicly: business.storefrontSettings?.showOffersPublicly ?? true,
        requireStaffSelection: business.storefrontSettings?.requireStaffSelection ?? false,
      };
      await updateBusinessIdentity(
        user,
        business,
        { storefrontSettings: nextSettings },
        'Unpublished public website.',
      );
      await syncPublicBusiness(
        { ...business, storefrontSettings: nextSettings },
        branches,
        services,
        members,
      );
      await onRefresh();
      setNotice('Website unpublished. Only you can see drafts until you publish again.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to unpublish website.');
    } finally {
      setSaving(false);
    }
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= draft.sections.length) return;
    setDraft((prev) => {
      const list = [...prev.sections];
      const [item] = list.splice(idx, 1);
      list.splice(nextIdx, 0, item);
      return { ...prev, sections: list };
    });
  };

  const moveNav = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= draft.navigation.length) return;
    setDraft((prev) => {
      const list = [...prev.navigation];
      const [item] = list.splice(idx, 1);
      list.splice(nextIdx, 0, item);
      return { ...prev, navigation: list };
    });
  };

  const activeServices = services.filter((s) => s.status === 'active').slice(0, 3);
  const previewWidthClass =
    device === 'mobile' ? 'max-w-[375px]' : device === 'tablet' ? 'max-w-[680px]' : 'max-w-full';
  const btnRadius = getButtonRadiusClass(draft.buttonStyle);
  const cardCls = getCardStyleClass(draft.cardStyle);
  const headingFont = getFontClass(draft.fontPairing);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#006e51]">
            {isAdminOverride ? `Super Admin Website Builder · ${business.name}` : 'Storefront → Website Builder'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b1526] mt-0.5">
            {isAdminOverride ? `Customize ${business.name}` : 'Customize Your Salon Website'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Three-layer builder: design tokens, editorial content &amp; navigation, and live storefront visibility &amp; domains.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
          >
            {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showPreview ? 'Hide preview' : 'Show preview'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveDraft()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-[#0b1526] hover:bg-slate-50 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save draft
          </button>
          {isPublished && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleUnpublish()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
            >
              Unpublish
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handlePublish()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#006e51] hover:bg-[#005a42] text-white text-xs font-extrabold cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            {saving ? 'Publishing...' : 'Publish live'}
          </button>
        </div>
      </div>

      {error && <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">{error}</div>}
      {notice && (
        <div className="p-3.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-xs text-[#006e51] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {notice}
          </span>
          <a href={`/shops/${publicSlug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold underline shrink-0">
            Open live <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {/* Editor Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
        {(
          [
            { id: 'brand', label: 'Brand Identity', icon: Palette },
            { id: 'templates', label: 'Templates', icon: LayoutTemplate },
            { id: 'homepage', label: 'Homepage Sections', icon: LayoutTemplate },
            { id: 'navigation', label: 'Navigation', icon: Navigation },
            { id: 'pages', label: 'Page Headers', icon: Globe },
            { id: 'story', label: 'Story & Policies', icon: Globe },
            { id: 'visibility', label: 'Visibility & Domain', icon: ShieldCheck },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setEditorTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                editorTab === t.id
                  ? 'bg-[#0b1526] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className={`grid grid-cols-1 ${showPreview ? 'xl:grid-cols-12' : ''} gap-6`}>
        {/* Controls Column */}
        <div className={`${showPreview ? 'xl:col-span-5' : ''} bg-white border border-slate-200 rounded-2xl p-5 space-y-5`}>
          {editorTab === 'brand' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-xs font-extrabold text-[#0b1526]">Storefront Type</p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'business', label: 'Business / Salon', hint: 'Multi-staff & branches' },
                      { id: 'individual', label: 'Individual / Solo Pro', hint: 'Independent barber or stylist' },
                    ] as const
                  ).map((opt) => {
                    const active = (draft.audienceType ?? 'business') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, audienceType: opt.id }))}
                        className={`text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'border-[#006e51] bg-[#ecfdf5]/70 text-[#0b1526]'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
                        }`}
                      >
                        <p className="text-xs font-extrabold">{opt.label}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{opt.hint}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-bold text-slate-700">Website title</span>
                <input
                  type="text"
                  maxLength={100}
                  value={draft.websiteTitle ?? business.name}
                  onChange={(e) => setDraft({ ...draft, websiteTitle: e.target.value })}
                  className="mt-1 w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </label>
              <div className="space-y-3">
                <ImagePickerField
                  label="Salon logo"
                  value={logoUrl}
                  onChange={setLogoUrl}
                  preset="logo"
                  aspect="logo"
                  hint="Square logo from your phone or computer."
                />
                <div className="space-y-1.5">
                  <ImagePickerField
                    label="Browser tab icon (favicon)"
                    value={draft.faviconUrl ?? ''}
                    onChange={(next) => setDraft({ ...draft, faviconUrl: next })}
                    preset="favicon"
                    aspect="logo"
                    compact
                    hint={
                      canUseCustomFavicon(business.planId)
                        ? 'Shown in Chrome and other browser tabs. Leave blank to use your salon logo automatically.'
                        : 'Premium feature (Growth & Multi-Branch): free and Starter storefronts keep the SokoStyle browser tab icon.'
                    }
                  />
                  {!canUseCustomFavicon(business.planId) && (
                    <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                      Upgrade to Growth or Multi-Branch to show your business logo in browser tabs.
                    </p>
                  )}
                </div>
                <ImagePickerField
                  label="Hero cover photo"
                  value={coverImageUrl}
                  onChange={setCoverImageUrl}
                  preset="cover"
                  aspect="wide"
                  hint="Wide banner photo of your salon or best work."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    { key: 'accentColor', label: 'Accent color' },
                    { key: 'accentSecondaryColor', label: 'Gradient end color' },
                    { key: 'accentTextColor', label: 'Button text color' },
                    { key: 'primaryColor', label: 'Primary text' },
                    { key: 'secondaryColor', label: 'Tint banner' },
                    { key: 'bgColor', label: 'Page background' },
                    { key: 'surfaceColor', label: 'Card surface' },
                  ] as const
                ).map((c) => (
                  <label key={c.key} className="block">
                    <span className="text-xs font-bold text-slate-700">{c.label}</span>
                    <div className="mt-1 flex items-center gap-2">
                      <input
                        type="color"
                        value={
                          draft[c.key] ||
                          (c.key === 'accentSecondaryColor'
                            ? '#ea580c'
                            : c.key === 'accentTextColor' || c.key === 'surfaceColor'
                              ? '#ffffff'
                              : '#006e51')
                        }
                        onChange={(e) => setDraft({ ...draft, [c.key]: e.target.value })}
                        className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={draft[c.key] || ''}
                        placeholder={c.key === 'accentSecondaryColor' ? 'Optional' : ''}
                        onChange={(e) => setDraft({ ...draft, [c.key]: e.target.value })}
                        className="flex-1 min-w-0 px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-xl"
                      />
                    </div>
                  </label>
                ))}
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <p className="text-xs font-extrabold text-[#0b1526]">Layout &amp; Theme Mode</p>
                <div className="grid grid-cols-3 gap-2.5">
                  <label className="block">
                    <span className="text-[11px] font-bold text-slate-700">Theme mode</span>
                    <select
                      value={draft.themeMode ?? 'light'}
                      onChange={(e) => {
                        const mode = e.target.value === 'dark' ? 'dark' : 'light';
                        setDraft((prev) => ({
                          ...prev,
                          themeMode: mode,
                          bgColor: mode === 'dark' ? '#0c0c0e' : '#ffffff',
                          surfaceColor: mode === 'dark' ? '#18181b' : '#ffffff',
                          primaryColor: mode === 'dark' ? '#fafafa' : '#0b1526',
                          mutedTextColor: mode === 'dark' ? '#a1a1aa' : '#64748b',
                          secondaryColor: mode === 'dark' ? '#161618' : '#f8fafc',
                        }));
                      }}
                      className="mt-1 w-full px-2 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                    >
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-bold text-slate-700">Hero layout</span>
                    <select
                      value={draft.heroLayout ?? 'split'}
                      onChange={(e) =>
                        setDraft({ ...draft, heroLayout: e.target.value as WebsiteConfig['heroLayout'] })
                      }
                      className="mt-1 w-full px-2 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                    >
                      <option value="split">Split Collage</option>
                      <option value="card_sheet">Card Sheet</option>
                      <option value="full_cover">Full Cover</option>
                      <option value="centered_editorial">Centered</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-bold text-slate-700">Service menu</span>
                    <select
                      value={draft.serviceLayout ?? 'cards'}
                      onChange={(e) =>
                        setDraft({ ...draft, serviceLayout: e.target.value as WebsiteConfig['serviceLayout'] })
                      }
                      className="mt-1 w-full px-2 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                    >
                      <option value="cards">Photo Cards</option>
                      <option value="rows">Compact Rows</option>
                      <option value="toggle_list">Toggle List</option>
                    </select>
                  </label>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.quickActionsBar)}
                    onChange={(e) => setDraft({ ...draft, quickActionsBar: e.target.checked })}
                    className="accent-[#006e51]"
                  />
                  Show Quick Actions strip under hero (Call, WhatsApp, Directions, Share, QR)
                </label>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold text-[#0b1526]">Hero, Footer &amp; Showcase Polish</p>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        accentColor: prev.accentColor || '#e11d48',
                        accentSecondaryColor: prev.accentSecondaryColor || '#ea580c',
                        heroBadge: prev.heroBadge || `Top-rated ${business.category.replace(/_/g, ' ')}`,
                        heroTrustPills:
                          prev.heroTrustPills && prev.heroTrustPills.length > 0
                            ? prev.heroTrustPills
                            : ['Walk-ins welcome', 'MoMo accepted', 'Open 7 days'],
                        heroCollageEnabled: true,
                        homepageServicesCount: prev.homepageServicesCount || 10,
                        homepageProductsCount: prev.homepageProductsCount || 8,
                        footerTheme: 'dark',
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#0b1526] text-white text-[11px] font-bold cursor-pointer"
                  >
                    1-Click Polish
                  </button>
                </div>
                <label className="block">
                  <span className="text-[11px] font-bold text-slate-700">Hero badge pill</span>
                  <input
                    type="text"
                    value={draft.heroBadge ?? ''}
                    onChange={(e) => setDraft({ ...draft, heroBadge: e.target.value.slice(0, 80) })}
                    placeholder="e.g. Kigali's most-loved hair salon"
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-bold text-slate-700">Hero trust pills (comma-separated)</span>
                  <input
                    type="text"
                    value={(draft.heroTrustPills ?? []).join(', ')}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        heroTrustPills: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .slice(0, 4),
                      })
                    }
                    placeholder="Walk-ins welcome, MoMo accepted, Open 7 days"
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-bold text-slate-700">Social proof caption (optional)</span>
                  <input
                    type="text"
                    value={draft.socialProofLabel ?? ''}
                    onChange={(e) => setDraft({ ...draft, socialProofLabel: e.target.value.slice(0, 80) })}
                    placeholder="e.g. Loved by 320+ happy clients"
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[11px] font-bold text-slate-700">Home services count</span>
                    <input
                      type="number"
                      min={3}
                      max={30}
                      value={draft.homepageServicesCount ?? 10}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          homepageServicesCount: Math.max(3, Math.min(30, Number(e.target.value) || 10)),
                        })
                      }
                      className="mt-1 w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-xl bg-white"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-bold text-slate-700">Home products count</span>
                    <input
                      type="number"
                      min={3}
                      max={20}
                      value={draft.homepageProductsCount ?? 8}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          homepageProductsCount: Math.max(3, Math.min(20, Number(e.target.value) || 8)),
                        })
                      }
                      className="mt-1 w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-xl bg-white"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.heroCollageEnabled ?? true}
                      onChange={(e) => setDraft({ ...draft, heroCollageEnabled: e.target.checked })}
                    />
                    Hero multi-photo collage
                  </label>
                  <select
                    value={draft.footerTheme ?? 'dark'}
                    onChange={(e) =>
                      setDraft({ ...draft, footerTheme: e.target.value === 'light' ? 'light' : 'dark' })
                    }
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="dark">Dark footer</option>
                    <option value="light">Light footer</option>
                  </select>
                </div>
                <label className="block">
                  <span className="text-[11px] font-bold text-slate-700">Footer tagline</span>
                  <input
                    type="text"
                    value={draft.footerTagline ?? ''}
                    onChange={(e) => setDraft({ ...draft, footerTagline: e.target.value.slice(0, 180) })}
                    placeholder="Short salon description in footer..."
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="text-[11px] font-bold text-slate-700">Typography</span>
                  <select
                    value={draft.fontPairing ?? 'modern'}
                    onChange={(e) =>
                      setDraft({ ...draft, fontPairing: e.target.value as WebsiteConfig['fontPairing'] })
                    }
                    className="mt-1 w-full px-2 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="modern">Modern</option>
                    <option value="editorial">Editorial Serif</option>
                    <option value="bold">Bold Sans</option>
                    <option value="minimal">Minimal</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] font-bold text-slate-700">Buttons</span>
                  <select
                    value={draft.buttonStyle ?? 'pill'}
                    onChange={(e) =>
                      setDraft({ ...draft, buttonStyle: e.target.value as WebsiteConfig['buttonStyle'] })
                    }
                    className="mt-1 w-full px-2 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="pill">Pill</option>
                    <option value="rounded">Rounded</option>
                    <option value="sharp">Sharp</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-[11px] font-bold text-slate-700">Cards</span>
                  <select
                    value={draft.cardStyle ?? 'soft'}
                    onChange={(e) =>
                      setDraft({ ...draft, cardStyle: e.target.value as WebsiteConfig['cardStyle'] })
                    }
                    className="mt-1 w-full px-2 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="soft">Soft Shadow</option>
                    <option value="bordered">Bordered</option>
                    <option value="flat">Flat Editorial</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {editorTab === 'templates' && (() => {
            const visualTemplates = WEBSITE_TEMPLATES.filter((t) => Boolean(t.previewImage));
            const classicTemplates = WEBSITE_TEMPLATES.filter((t) => !t.previewImage);
            const filteredVisual = visualTemplates.filter((t) => {
              if (templateFilter === 'business') return t.audienceFit === 'business' || t.audienceFit === 'all';
              if (templateFilter === 'individual') return t.audienceFit === 'individual' || t.audienceFit === 'all';
              if (templateFilter === 'light') return t.themeMode === 'light';
              if (templateFilter === 'dark') return t.themeMode === 'dark';
              return true;
            });
            return (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Choose a storefront design template. Applying a template updates colors, typography, dark/light theme, hero layout, service menu style, and quick actions immediately — your real services, photos, staff, and bookings stay untouched.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'all', label: `All (${visualTemplates.length})` },
                        { id: 'business', label: 'For Businesses' },
                        { id: 'individual', label: 'For Individuals' },
                        { id: 'light', label: 'Light' },
                        { id: 'dark', label: 'Dark' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setTemplateFilter(f.id)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                          templateFilter === f.id
                            ? 'bg-[#0b1526] text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[680px] overflow-y-auto pr-1">
                  {filteredVisual.map((tpl) => {
                    const selected = draft.templateId === tpl.id;
                    return (
                      <div
                        key={tpl.id}
                        className={`rounded-2xl border overflow-hidden flex flex-col transition-all ${
                          selected
                            ? 'border-[#006e51] ring-2 ring-[#006e51]/20 bg-[#ecfdf5]/30'
                            : 'border-slate-200 bg-white hover:border-slate-400'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleApplyTemplate(tpl.id)}
                          className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 cursor-pointer group text-left"
                        >
                          <img
                            src={tpl.previewImage}
                            alt={`${tpl.name} storefront template preview`}
                            className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                          />
                          {selected && (
                            <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-md bg-[#006e51] text-white text-[10px] font-extrabold uppercase tracking-wide shadow">
                              Active
                            </span>
                          )}
                          <span
                            className={`absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${
                              tpl.themeMode === 'dark'
                                ? 'bg-black/80 text-white'
                                : 'bg-white/95 text-slate-800 border border-slate-200'
                            }`}
                          >
                            {tpl.themeMode} · {tpl.serviceLayout.replace('_', ' ')}
                          </span>
                        </button>
                        <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-extrabold text-[#0b1526] leading-snug">{tpl.name}</p>
                              <div className="flex items-center gap-1 shrink-0 pt-0.5">
                                {[tpl.bgColor, tpl.accentColor, tpl.primaryColor].map((hex, i) => (
                                  <span
                                    key={`${tpl.id}-${hex}-${i}`}
                                    className="w-4 h-4 rounded-full border border-slate-300"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                            </div>
                            <p className="text-[11px] font-bold text-[#006e51]">{tpl.bestForLabel}</p>
                            <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">{tpl.tagline}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleApplyTemplate(tpl.id)}
                            className={`w-full py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#006e51] text-white'
                                : 'bg-[#0b1526] hover:bg-slate-800 text-white'
                            }`}
                          >
                            {selected ? 'Applied to draft' : 'Apply template'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {classicTemplates.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 space-y-2.5">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Classic presets
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {classicTemplates.map((tpl) => {
                        const selected = draft.templateId === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => handleApplyTemplate(tpl.id)}
                            className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                              selected
                                ? 'border-[#006e51] bg-[#ecfdf5]/50'
                                : 'border-slate-200 hover:border-slate-400 bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-[#0b1526]">{tpl.name}</p>
                                <p className="text-[11px] text-slate-500 truncate">{tpl.tagline}</p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {[tpl.primaryColor, tpl.accentColor, tpl.secondaryColor].map((hex, i) => (
                                  <span
                                    key={`${tpl.id}-c-${i}`}
                                    className="w-4 h-4 rounded-full border border-slate-200"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {editorTab === 'homepage' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <select
                  value={addSectionId}
                  onChange={(e) => setAddSectionId(e.target.value as WebsiteSectionId)}
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  {ALL_SECTION_IDS.map((sid) => (
                    <option key={sid} value={sid}>{DEFAULT_SECTION_META[sid].label}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (draft.sections.some((s) => s.id === addSectionId) && addSectionId !== 'custom_info') {
                      setDraft((prev) => ({
                        ...prev,
                        sections: prev.sections.map((s) =>
                          s.id === addSectionId ? { ...s, enabled: true } : s,
                        ),
                      }));
                      return;
                    }
                    setDraft((prev) => ({
                      ...prev,
                      sections: [
                        ...prev.sections,
                        {
                          id: addSectionId,
                          enabled: true,
                          title: DEFAULT_SECTION_META[addSectionId].defaultTitle,
                          subtitle: DEFAULT_SECTION_META[addSectionId].defaultSubtitle,
                        },
                      ],
                    }));
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#0b1526] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add section
                </button>
              </div>

              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {draft.sections.map((sec, idx) => (
                  <div key={`${sec.id}-${idx}`} className="border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50/50">
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#0b1526] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sec.enabled}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              sections: prev.sections.map((s, i) =>
                                i === idx ? { ...s, enabled: e.target.checked } : s,
                              ),
                            }))
                          }
                          className="accent-[#006e51]"
                        />
                        {DEFAULT_SECTION_META[sec.id]?.label ?? sec.id}
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSection(idx, -1)}
                          className="p-1 rounded border border-slate-200 bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draft.sections.length - 1}
                          onClick={() => moveSection(idx, 1)}
                          className="p-1 rounded border border-slate-200 bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              sections: prev.sections.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    {sec.enabled && (
                      <div className="grid grid-cols-1 gap-2 pt-1">
                        <input
                          type="text"
                          placeholder={DEFAULT_SECTION_META[sec.id]?.defaultTitle || 'Section heading'}
                          value={sec.title ?? ''}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              sections: prev.sections.map((s, i) =>
                                i === idx ? { ...s, title: e.target.value } : s,
                              ),
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                        />
                        <input
                          type="text"
                          placeholder={DEFAULT_SECTION_META[sec.id]?.defaultSubtitle || 'Subtitle'}
                          value={sec.subtitle ?? ''}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              sections: prev.sections.map((s, i) =>
                                i === idx ? { ...s, subtitle: e.target.value } : s,
                              ),
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                        />
                        {sec.id === 'custom_info' && (
                          <textarea
                            rows={2}
                            placeholder="Custom content shown to customers..."
                            value={sec.body ?? ''}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                sections: prev.sections.map((s, i) =>
                                  i === idx ? { ...s, body: e.target.value } : s,
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                          />
                        )}
                        {sec.id === 'cta_banner' && (
                          <input
                            type="text"
                            placeholder="Button label (e.g. Book Now)"
                            value={draft.ctaBannerButtonLabel ?? ''}
                            onChange={(e) => setDraft({ ...draft, ctaBannerButtonLabel: e.target.value.slice(0, 40) })}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                          />
                        )}
                        {sec.id === 'why_choose' && (
                          <div className="space-y-1.5 pt-1">
                            <p className="text-[11px] font-bold text-slate-600">Feature cards (leave blank to use defaults)</p>
                            {(draft.whyChooseItems && draft.whyChooseItems.length > 0
                              ? draft.whyChooseItems
                              : [
                                  { icon: 'award', title: 'Experienced specialists', description: 'Consistent craftsmanship across every visit.' },
                                  { icon: 'wallet', title: 'Transparent prices', description: 'Clear prices before you sit in the chair.' },
                                  { icon: 'heart', title: 'Clean, welcoming space', description: 'Calm, hygienic studio where you feel valued.' },
                                  { icon: 'shield', title: 'Private & comfortable', description: 'Relaxed experience built around comfort.' },
                                  { icon: 'calendar', title: 'Easy online booking', description: 'Reserve your slot in seconds.' },
                                  { icon: 'sparkles', title: 'Salon-grade products', description: 'Trusted care products used & sold in-store.' },
                                ]
                            ).map((card, cardIdx, list) => (
                              <div key={cardIdx} className="grid grid-cols-12 gap-1.5 items-center">
                                <input
                                  type="text"
                                  value={card.title}
                                  placeholder="Title"
                                  onChange={(e) => {
                                    const next = list.map((it, i) => (i === cardIdx ? { ...it, title: e.target.value } : it));
                                    setDraft({ ...draft, whyChooseItems: next });
                                  }}
                                  className="col-span-5 px-2 py-1 text-[11px] bg-white border border-slate-200 rounded"
                                />
                                <input
                                  type="text"
                                  value={card.description}
                                  placeholder="Short description"
                                  onChange={(e) => {
                                    const next = list.map((it, i) => (i === cardIdx ? { ...it, description: e.target.value } : it));
                                    setDraft({ ...draft, whyChooseItems: next });
                                  }}
                                  className="col-span-7 px-2 py-1 text-[11px] bg-white border border-slate-200 rounded"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {editorTab === 'navigation' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                Mandatory pages (Home, Services, Contact) remain visible so visitors can always browse and book.
              </p>
              {draft.navigation.map((nav, idx) => {
                const locked = MANDATORY_STORE_PAGES.includes(nav.page);
                return (
                  <div
                    key={nav.page}
                    className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 bg-slate-50/60"
                  >
                    <input
                      type="checkbox"
                      checked={locked ? true : nav.visible}
                      disabled={locked}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          navigation: prev.navigation.map((n, i) =>
                            i === idx ? { ...n, visible: e.target.checked } : n,
                          ),
                        }))
                      }
                      className="accent-[#006e51]"
                    />
                    <input
                      type="text"
                      maxLength={24}
                      value={nav.label}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          navigation: prev.navigation.map((n, i) =>
                            i === idx ? { ...n, label: e.target.value } : n,
                          ),
                        }))
                      }
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg"
                    />
                    <span className="text-[10px] font-mono text-slate-400">/{nav.page === 'home' ? '' : nav.page}</span>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveNav(idx, -1)}
                      className="p-1 rounded border border-slate-200 bg-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.navigation.length - 1}
                      onClick={() => moveNav(idx, 1)}
                      className="p-1 rounded border border-slate-200 bg-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {editorTab === 'pages' && (
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              <p className="text-xs text-slate-500">
                Customize editorial page titles and subtitles. Real service prices, gallery photos, products, and reviews sync automatically.
              </p>
              {ALL_PAGE_KEYS.map((pk) => {
                const header = draft.pageHeaders?.[pk] ?? {};
                return (
                  <div key={pk} className="p-3 rounded-xl border border-slate-200 space-y-2">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-[#0b1526]">
                      {pk}
                    </p>
                    <input
                      type="text"
                      placeholder={`Custom ${pk} heading`}
                      value={header.title ?? ''}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          pageHeaders: {
                            ...prev.pageHeaders,
                            [pk]: { ...prev.pageHeaders?.[pk], title: e.target.value },
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder={`Custom ${pk} intro text`}
                      value={header.subtitle ?? ''}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          pageHeaders: {
                            ...prev.pageHeaders,
                            [pk]: { ...prev.pageHeaders?.[pk], subtitle: e.target.value },
                          },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {editorTab === 'story' && (
            <div className="space-y-4 max-h-[560px] overflow-y-auto pr-1">
              <p className="text-xs text-slate-500">
                Editorial content synced to your About, Contact, and Homepage views. Zero duplicate maintenance.
              </p>
              <label className="block">
                <span className="text-xs font-bold text-slate-700">About story / business description</span>
                <textarea
                  rows={4}
                  maxLength={600}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share your salon's story, experience, and signature care..."
                  className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Announcement banner (optional)</span>
                <input
                  type="text"
                  maxLength={280}
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  placeholder="e.g. Walk-ins welcome all weekend! Free consultation on braiding."
                  className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Booking &amp; cancellation policy</span>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={bookingPolicy}
                  onChange={(e) => setBookingPolicy(e.target.value)}
                  placeholder="e.g. Please arrive 10 minutes early. Free rescheduling up to 3 hours before."
                  className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Phone number</span>
                  <input
                    type="text"
                    maxLength={40}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">WhatsApp number</span>
                  <input
                    type="text"
                    maxLength={40}
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    placeholder="+250 788..."
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-xs font-bold text-slate-700">Public email</span>
                  <input
                    type="email"
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Instagram URL</span>
                  <input
                    type="url"
                    maxLength={200}
                    value={instagramUrl}
                    onChange={(e) => setInstagramUrl(e.target.value)}
                    placeholder="https://instagram.com/..."
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">TikTok URL</span>
                  <input
                    type="url"
                    maxLength={200}
                    value={tiktokUrl}
                    onChange={(e) => setTiktokUrl(e.target.value)}
                    placeholder="https://tiktok.com/@..."
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-xs font-bold text-slate-700">Facebook URL</span>
                  <input
                    type="url"
                    maxLength={200}
                    value={facebookUrl}
                    onChange={(e) => setFacebookUrl(e.target.value)}
                    placeholder="https://facebook.com/..."
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </label>
              </div>
            </div>
          )}

          {editorTab === 'visibility' && (
            <div className="space-y-5 max-h-[580px] overflow-y-auto pr-1">
              <div className="space-y-2.5">
                <p className="text-xs font-extrabold text-[#0b1526]">Website Features &amp; Visibility</p>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      { key: 'published', label: 'Website published live' },
                      { key: 'marketplaceVisible', label: 'Visible on SokoStyle marketplace' },
                      { key: 'showPricesPublicly', label: 'Show service prices publicly' },
                      { key: 'showStaffPublicly', label: 'Show team profiles publicly' },
                      { key: 'showGalleryPublicly', label: 'Show portfolio gallery publicly' },
                      { key: 'showProductsPublicly', label: 'Enable online shop & products page' },
                      { key: 'showReviewsPublicly', label: 'Show verified reviews publicly' },
                      { key: 'showOffersPublicly', label: 'Show promotions & offers page' },
                      { key: 'requireStaffSelection', label: 'Require customer to pick staff when booking' },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-xs font-semibold text-slate-800 cursor-pointer"
                    >
                      <span>{item.label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(sfSettings[item.key])}
                        onChange={(e) =>
                          setSfSettings((prev) => ({ ...prev, [item.key]: e.target.checked }))
                        }
                        className="accent-[#006e51] w-4 h-4"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <DomainSharingPanel
                  business={business}
                  onSaveFields={async (patch, auditSummary) => {
                    await updateBusinessIdentity(user, business, patch, auditSummary);
                    await syncPublicBusiness(
                      { ...business, ...patch },
                      branches,
                      services,
                      members,
                    );
                    await onRefresh();
                    setNotice('Domain & localization settings saved and synced.');
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Live Responsive Preview */}
        {showPreview && (
          <div className="xl:col-span-7 space-y-3">
            <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
              <span className="text-xs font-bold text-slate-600">Live Draft Preview</span>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'desktop', icon: Monitor, label: 'Desktop' },
                    { id: 'tablet', icon: Tablet, label: 'Tablet' },
                    { id: 'mobile', icon: Smartphone, label: 'Mobile' },
                  ] as const
                ).map((d) => {
                  const Icon = d.icon;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDevice(d.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        device === d.id
                          ? 'bg-[#0b1526] text-white'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-slate-100 border border-slate-200 rounded-2xl p-3 sm:p-5 overflow-x-auto flex justify-center">
              <div
                className={`w-full ${previewWidthClass} rounded-2xl overflow-hidden border shadow-lg transition-all ${
                  previewIsDark ? 'border-white/10' : 'border-slate-200'
                }`}
                style={{ backgroundColor: draft.bgColor || '#ffffff', color: draft.primaryColor || '#0b1526' }}
              >
                {/* Preview Header */}
                <div
                  className={`border-b px-4 py-3 flex items-center justify-between gap-3 ${
                    previewIsDark ? 'border-white/10' : 'border-slate-100'
                  }`}
                  style={{ backgroundColor: previewSurface }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {logoUrl ? (
                      <img src={logoUrl} alt="" className="w-8 h-8 rounded-full object-cover" />
                    ) : (
                      <div
                        className="w-8 h-8 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: previewAccent, color: previewAccentText }}
                      >
                        {business.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="block text-xs font-extrabold truncate">
                        {draft.websiteTitle || business.name}
                      </span>
                      {draft.audienceType === 'individual' && (
                        <span className="block text-[10px] font-semibold" style={{ color: previewMuted }}>
                          Independent Artist
                        </span>
                      )}
                    </div>
                  </div>
                  {device !== 'mobile' && (
                    <div className="flex items-center gap-3 text-[11px] font-semibold" style={{ color: previewMuted }}>
                      {draft.navigation
                        .filter((n) => n.visible)
                        .slice(0, 5)
                        .map((n) => (
                          <span key={n.page}>{n.label}</span>
                        ))}
                    </div>
                  )}
                  <span
                    className={`px-3 py-1.5 text-[11px] font-bold shrink-0 ${btnRadius}`}
                    style={{ backgroundColor: previewAccent, color: previewAccentText }}
                  >
                    Book Now
                  </span>
                </div>

                {/* Preview Sections */}
                <div className={previewIsDark ? 'divide-y divide-white/10' : 'divide-y divide-slate-100'}>
                  {draft.sections
                    .filter((s) => s.enabled)
                    .map((sec, idx) => (
                      <div
                        key={`${sec.id}-${idx}`}
                        className={sec.id === 'hero' && (draft.heroLayout === 'full_cover' || draft.heroLayout === 'card_sheet') ? '' : 'px-5 py-6'}
                        style={
                          sec.id === 'hero'
                            ? { backgroundColor: draft.secondaryColor || (previewIsDark ? '#161618' : '#fdf4ee') }
                            : undefined
                        }
                      >
                        {sec.id === 'hero' && (
                          draft.heroLayout === 'full_cover' ? (
                            <div>
                              <div className="relative h-44 overflow-hidden bg-slate-900">
                                {coverImageUrl && (
                                  <img src={coverImageUrl} alt="" className="w-full h-full object-cover" />
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex flex-col justify-end p-5 text-white">
                                  <h2 className={`${headingFont} text-2xl font-extrabold leading-tight`}>
                                    {sec.title || draft.websiteTitle || business.name}
                                  </h2>
                                  <p className="text-xs text-white/80 mt-1 line-clamp-2">
                                    {sec.subtitle || business.description || 'Transparent pricing and instant online booking.'}
                                  </p>
                                </div>
                              </div>
                              {draft.quickActionsBar && (
                                <div
                                  className="px-4 py-3 grid grid-cols-4 gap-2 text-center text-[10px] font-bold border-b"
                                  style={{
                                    backgroundColor: previewSurface,
                                    borderColor: previewIsDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.08)',
                                  }}
                                >
                                  {['Call', 'WhatsApp', 'Directions', 'Share'].map((act) => (
                                    <span key={act} className="flex flex-col items-center gap-1">
                                      <span
                                        className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[9px] font-extrabold"
                                        style={{ backgroundColor: `${previewAccent}22`, color: previewIsDark ? previewAccent : previewAccent }}
                                      >
                                        {act.slice(0, 1)}
                                      </span>
                                      <span style={{ color: previewMuted }}>{act}</span>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ) : draft.heroLayout === 'card_sheet' ? (
                            <div>
                              <div className="h-32 overflow-hidden bg-slate-900">
                                {coverImageUrl && (
                                  <img src={coverImageUrl} alt="" className="w-full h-full object-cover" />
                                )}
                              </div>
                              <div
                                className="-mt-6 relative rounded-t-3xl px-5 pt-5 pb-4 space-y-2.5"
                                style={{ backgroundColor: previewSurface }}
                              >
                                <div className="flex items-center gap-3">
                                  {logoUrl && (
                                    <img
                                      src={logoUrl}
                                      alt=""
                                      className="w-11 h-11 rounded-full object-cover border-2"
                                      style={{ borderColor: previewAccent }}
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <h2 className={`${headingFont} text-xl font-extrabold leading-tight truncate`}>
                                      {sec.title || draft.websiteTitle || business.name}
                                    </h2>
                                    <p className="text-[11px]" style={{ color: previewMuted }}>
                                      {draft.audienceType === 'individual' ? 'Independent Artist' : business.category.replace(/_/g, ' ')} · {branches[0]?.district || 'Kigali'}
                                    </p>
                                  </div>
                                </div>
                                <span
                                  className={`inline-block px-4 py-2 text-xs font-extrabold ${btnRadius}`}
                                  style={{ backgroundColor: previewAccent, color: previewAccentText }}
                                >
                                  Book an appointment
                                </span>
                                {draft.quickActionsBar && (
                                  <div className="grid grid-cols-4 gap-2 pt-2 text-center text-[10px] font-bold">
                                    {['Call', 'Message', 'Direction', 'Share'].map((act) => (
                                      <span
                                        key={act}
                                        className="py-2 rounded-xl"
                                        style={{
                                          backgroundColor: previewIsDark ? 'rgba(255,255,255,0.08)' : previewAccent,
                                          color: previewIsDark ? '#ffffff' : previewAccentText,
                                        }}
                                      >
                                        {act}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : draft.heroLayout === 'centered_editorial' ? (
                            <div className="text-center max-w-md mx-auto space-y-3 py-2">
                              {logoUrl && (
                                <img
                                  src={logoUrl}
                                  alt=""
                                  className="w-14 h-14 rounded-full object-cover mx-auto border-2"
                                  style={{ borderColor: previewAccent }}
                                />
                              )}
                              <h2 className={`${headingFont} text-2xl font-extrabold leading-tight`}>
                                {sec.title || draft.websiteTitle || business.name}
                              </h2>
                              <p className="text-xs" style={{ color: previewMuted }}>
                                {sec.subtitle || business.description || 'Signature beauty care and instant online booking.'}
                              </p>
                              <span
                                className={`inline-block px-5 py-2 text-xs font-extrabold ${btnRadius}`}
                                style={{ backgroundColor: previewAccent, color: previewAccentText }}
                              >
                                Book an appointment
                              </span>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                              <div className="space-y-2.5">
                                <h2 className={`${headingFont} text-2xl font-extrabold leading-tight`}>
                                  {sec.title || draft.websiteTitle || business.name}
                                </h2>
                                <p className="text-xs" style={{ color: previewMuted }}>
                                  {sec.subtitle || business.description || 'Transparent pricing and instant online booking.'}
                                </p>
                                <span
                                  className={`inline-block px-4 py-2 text-xs font-extrabold ${btnRadius}`}
                                  style={{ backgroundColor: previewAccent, color: previewAccentText }}
                                >
                                  Book an appointment
                                </span>
                              </div>
                              {coverImageUrl && (
                                <img
                                  src={coverImageUrl}
                                  alt=""
                                  className="w-full h-36 object-cover rounded-2xl"
                                />
                              )}
                            </div>
                          )
                        )}
                        {sec.id === 'services' && (
                          <div className="space-y-3">
                            <h3 className={`${headingFont} text-lg font-extrabold`}>
                              {sec.title || 'Our services'}
                            </h3>
                            {activeServices.length === 0 ? (
                              <p className="text-xs" style={{ color: previewMuted }}>
                                Add active services in Services management.
                              </p>
                            ) : draft.serviceLayout === 'toggle_list' ? (
                              <div
                                className="rounded-xl overflow-hidden border divide-y"
                                style={{
                                  backgroundColor: previewSurface,
                                  borderColor: previewIsDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)',
                                }}
                              >
                                {activeServices.map((s, si) => (
                                  <div key={s.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="text-xs font-extrabold truncate">{s.name}</p>
                                      <p className="text-[11px] font-mono tabular-nums" style={{ color: previewMuted }}>
                                        {formatServicePrice(s, business.currency)} · {s.durationMinutes} min
                                      </p>
                                    </div>
                                    <span
                                      className="w-9 h-5 rounded-full inline-flex items-center px-0.5 shrink-0"
                                      style={{
                                        backgroundColor: si === 0 ? previewAccent : previewIsDark ? '#27272a' : '#e2e8f0',
                                      }}
                                    >
                                      <span
                                        className={`w-4 h-4 rounded-full bg-white transition-transform ${
                                          si === 0 ? 'translate-x-4' : ''
                                        }`}
                                      />
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : draft.serviceLayout === 'rows' ? (
                              <div className="space-y-2">
                                {activeServices.map((s) => (
                                  <div
                                    key={s.id}
                                    className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-3"
                                    style={{
                                      backgroundColor: previewSurface,
                                      borderColor: previewIsDark ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.1)',
                                    }}
                                  >
                                    <div className="min-w-0">
                                      <p className="text-xs font-extrabold truncate">{s.name}</p>
                                      <p className="text-[11px]" style={{ color: previewMuted }}>
                                        {s.durationMinutes} min ·{' '}
                                        <span className="font-bold" style={{ color: previewAccent }}>
                                          {formatServicePrice(s, business.currency)}
                                        </span>
                                      </p>
                                    </div>
                                    <span
                                      className={`px-2.5 py-1 text-[10px] font-extrabold shrink-0 ${btnRadius}`}
                                      style={{ backgroundColor: previewAccent, color: previewAccentText }}
                                    >
                                      Book
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className={`grid ${device === 'mobile' ? 'grid-cols-1' : 'grid-cols-3'} gap-2.5`}>
                                {activeServices.map((s) => (
                                  <div
                                    key={s.id}
                                    className={`${previewIsDark ? 'border border-white/10 rounded-2xl' : cardCls} p-3 space-y-1`}
                                    style={{ backgroundColor: previewSurface }}
                                  >
                                    <p className="text-xs font-extrabold truncate">{s.name}</p>
                                    <p className="text-[11px] font-mono" style={{ color: previewMuted }}>
                                      {s.durationMinutes} min
                                    </p>
                                    <p
                                      className="text-xs font-extrabold tabular-nums"
                                      style={{ color: previewAccent }}
                                    >
                                      {formatServicePrice(s, business.currency)}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        {sec.id !== 'hero' && sec.id !== 'services' && (
                          <div className="space-y-1">
                            <h3 className={`${headingFont} text-base font-extrabold`}>
                              {sec.title || DEFAULT_SECTION_META[sec.id]?.defaultTitle}
                            </h3>
                            <p className="text-xs" style={{ color: previewMuted }}>
                              {sec.body || sec.subtitle || DEFAULT_SECTION_META[sec.id]?.defaultSubtitle}
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                </div>

                {device === 'mobile' && (
                  <div className={activeTemplateDef.floatingBottomDock ? 'px-3 pb-3 pt-1' : ''}>
                    <div
                      className={`px-2 py-2.5 grid grid-cols-5 gap-1 text-center text-[10px] font-bold ${
                        activeTemplateDef.floatingBottomDock
                          ? 'rounded-2xl bg-[#111317] text-slate-300 shadow-lg'
                          : previewIsDark
                            ? 'border-t border-white/10 bg-[#111113] text-slate-400'
                            : 'border-t border-slate-200 bg-white text-slate-500'
                      }`}
                    >
                      <span style={{ color: previewAccent }}>Home</span>
                      <span>Services</span>
                      <span>{sfSettings.showProductsPublicly ? 'Shop' : 'Gallery'}</span>
                      <span>Book</span>
                      <span>Contact</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
