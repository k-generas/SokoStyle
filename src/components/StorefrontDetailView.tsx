import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Film,
  Heart,
  Home,
  Image as ImageIcon,
  Instagram,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Megaphone,
  MessageCircle,
  Minus,
  Navigation,
  Phone,
  Play,
  Plus,
  QrCode,
  Scissors,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Ticket,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { User } from 'firebase/auth';
import { formatCurrencyAmount, getCountryConfig } from '../lib/countriesConfig';
import { buildWhatsAppUrl } from '../lib/integrations';
import { compressImageFiles } from '../lib/imageUpload';
import {
  generateAvailableSlots,
  getKigaliTodayKey,
  getSlotBuckets,
  getWeekdayKey,
  normalizeStaffKey,
} from '../lib/dateUtils';
import {
  createProductOrder,
  loadPublicGalleryForSlug,
  loadPublicOffersForBusiness,
  lookupPublicBooking,
  lookupPublicOrder,
  lookupPublicTicket,
} from '../lib/platformService';
import { MobileBottomNav, type MobileNavItem } from './MobileBottomNav';
import {
  DEFAULT_CATEGORY_HIGHLIGHTS,
  DEFAULT_WHY_CHOOSE_ITEMS,
  formatServicePrice,
  getButtonRadiusClass,
  getCardStyleClass,
  getFontClass,
  getSafeMapEmbedUrl,
  getWebsiteTemplateById,
  MANDATORY_STORE_PAGES,
  resolveWebsiteConfig,
} from '../data/websiteDefaults';
import { flagPublicReview, submitPublicReview, submitVerifiedReview } from '../lib/operationsService';
import { REVIEW_MESSAGE_TEMPLATES } from '../lib/reviewLinks';
import { useLanguage } from '../lib/i18n';
import { applyHeadSeo, trackSeoEvent } from '../lib/seoHead';
import {
  buildAutoMetadata,
  buildStructuredData,
  getStoreCanonicalUrl,
} from '../lib/seoEngine';
import type {
  PaymentMethod,
  PublicBusinessProductSummary,
  PublicBusinessRecord,
  PublicBusinessServiceSummary,
  PublicGalleryItemSummary,
  PublicOfferRecord,
  PublicReviewRecord,
  PublicSlotLockRecord,
  WeeklyHours,
} from '../types/sokostyle';

export type StoreTab = 'home' | 'services' | 'products' | 'gallery' | 'about' | 'team' | 'offers' | 'reviews' | 'contact' | 'booking';

interface StorefrontDetailViewProps {
  user: User | null;
  business: PublicBusinessRecord;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onBack?: () => void;
  standalone?: boolean;
  isCustomDomain?: boolean;
  initialSubpage?: StoreTab;
  onSubpageChange?: (subpage: StoreTab) => void;
  selectedBranchId: string;
  onChangeBranch: (branchId: string) => void;
  selectedServiceIds: string[];
  onToggleService: (serviceId: string) => void;
  preferredStaff: string;
  onChangeStaff: (name: string) => void;
  custName: string;
  onChangeCustName: (val: string) => void;
  custPhone: string;
  onChangeCustPhone: (val: string) => void;
  bookingDate: string;
  onChangeBookingDate: (val: string) => void;
  bookingTime: string;
  onChangeBookingTime: (val: string) => void;
  bookingNotes?: string;
  onChangeBookingNotes?: (val: string) => void;
  referencePhotos?: string[];
  onChangeReferencePhotos?: (urls: string[]) => void;
  consultationMode?: boolean;
  onChangeConsultationMode?: (val: boolean) => void;
  slotLocks: PublicSlotLockRecord[];
  slotsLoading: boolean;
  flowMode: 'queue' | 'book';
  onChangeFlowMode: (mode: 'queue' | 'book') => void;
  submitting: boolean;
  createdCode: { kind: 'queue' | 'book'; code: string; bizName: string } | null;
  onSubmit: () => void;
  onTrackCode: (code: string) => void;
  storeReviews: PublicReviewRecord[];
  onReviewFlagged: (reviewId: string) => void;
  onReviewCreated?: (review: PublicReviewRecord) => void;
}

const DAY_LABELS: Array<{ key: keyof WeeklyHours; label: string }> = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
];

function cleanWhatsAppDigits(raw?: string): string {
  const digits = (raw ?? '').replace(/[^\d]/g, '');
  if (digits.startsWith('07') && digits.length === 10) return `250${digits.slice(1)}`;
  return digits;
}

function formatDurationLabel(mins: number): string {
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h} ${h === 1 ? 'hour' : 'hours'}`;
  }
  return `${mins} min`;
}

export function StorefrontDetailView({
  user,
  business,
  isFavorite,
  onToggleFavorite,
  onBack,
  standalone = false,
  isCustomDomain = false,
  initialSubpage = 'home',
  onSubpageChange,
  selectedBranchId,
  onChangeBranch,
  selectedServiceIds,
  onToggleService,
  preferredStaff,
  onChangeStaff,
  custName,
  onChangeCustName,
  custPhone,
  onChangeCustPhone,
  bookingDate,
  onChangeBookingDate,
  bookingTime,
  onChangeBookingTime,
  bookingNotes = '',
  onChangeBookingNotes,
  referencePhotos = [],
  onChangeReferencePhotos,
  consultationMode = false,
  onChangeConsultationMode,
  slotLocks,
  slotsLoading,
  flowMode,
  onChangeFlowMode,
  submitting,
  createdCode,
  onSubmit,
  onTrackCode,
  storeReviews,
  onReviewFlagged,
  onReviewCreated,
}: StorefrontDetailViewProps) {
  const { t } = useLanguage();
  void t;
  const [storeTab, setStoreTab] = useState<StoreTab>(initialSubpage);
  const [serviceCatFilter, setServiceCatFilter] = useState<string>('all');
  const [bookingCatFilter, setBookingCatFilter] = useState<string>('all');
  const [productCatFilter, setProductCatFilter] = useState<string>('all');
  const [productSearch, setProductSearch] = useState<string>('');
  const [productSort, setProductSort] = useState<'featured' | 'price_asc' | 'price_desc' | 'sale'>('featured');
  const [productViewMode, setProductViewMode] = useState<'grid' | 'list'>('grid');
  const [savedProductIds, setSavedProductIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(`soko_saved_products_${business.businessId}`);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const [selectedProductDetail, setSelectedProductDetail] = useState<PublicBusinessProductSummary | null>(null);
  const [selectedProductVariant, setSelectedProductVariant] = useState<string>('');
  const [galleryCatFilter, setGalleryCatFilter] = useState<string>('all');
  const [remoteGallery, setRemoteGallery] = useState<PublicGalleryItemSummary[]>([]);
  const [offers, setOffers] = useState<PublicOfferRecord[]>([]);
  const [qrOpen, setQrOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [bookingDrawerOpen, setBookingDrawerOpen] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartName, setCartName] = useState(custName);
  const [cartPhone, setCartPhone] = useState(custPhone);
  const [cartNote, setCartNote] = useState('');
  const [cartFulfillment, setCartFulfillment] = useState<'pickup' | 'delivery'>('pickup');
  const [cartAddress, setCartAddress] = useState('');
  const [cartPayment, setCartPayment] = useState<PaymentMethod>('mtn_momo');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderConfirmation, setOrderConfirmation] = useState<{
    orderCode: string;
    subtotalRwf: number;
    summaryLines: string[];
  } | null>(null);
  const [msgName, setMsgName] = useState(custName);
  const [msgPhone, setMsgPhone] = useState(custPhone);
  const [msgBody, setMsgBody] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPromo, setCopiedPromo] = useState<string | null>(null);
  const [copiedMomo, setCopiedMomo] = useState(false);
  const [refUploading, setRefUploading] = useState(false);
  const [refError, setRefError] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [selectedServiceDetail, setSelectedServiceDetail] = useState<PublicBusinessServiceSummary | null>(null);
  const [selectedProName, setSelectedProName] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const [localCreatedReviews, setLocalCreatedReviews] = useState<PublicReviewRecord[]>([]);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewMode, setReviewMode] = useState<'quick' | 'code'>('quick');
  const [reviewCodeInput, setReviewCodeInput] = useState('');
  const [reviewPhoneInput, setReviewPhoneInput] = useState(custPhone || '');
  const [reviewServiceName, setReviewServiceName] = useState('');
  const [reviewVerifying, setReviewVerifying] = useState(false);
  const [reviewVerifyError, setReviewVerifyError] = useState<string | null>(null);
  const [verifiedVisit, setVerifiedVisit] = useState<{
    code: string;
    branchName: string;
    serviceName: string;
    kind: 'ticket' | 'booking' | 'order';
  } | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewAuthor, setReviewAuthor] = useState(custName || '');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewSubmitError, setReviewSubmitError] = useState<string | null>(null);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [reviewSubmittedKind, setReviewSubmittedKind] = useState<'verified_code' | 'phone' | 'open'>('open');

  const displayedReviews = useMemo(() => {
    const merged = [...localCreatedReviews, ...storeReviews];
    const seen = new Set<string>();
    return merged.filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [localCreatedReviews, storeReviews]);

  const verifyReviewCode = async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (clean.length < 4) {
      setReviewVerifyError('Enter a valid visit code (e.g. SS-XXXXXX, BK-XXXXXX, or OR-XXXXXX).');
      setVerifiedVisit(null);
      return;
    }
    setReviewVerifying(true);
    setReviewVerifyError(null);
    setReviewSubmitError(null);
    setVerifiedVisit(null);
    setReviewSubmitted(false);
    try {
      const order: Array<'booking' | 'order' | 'ticket'> = clean.startsWith('BK-')
        ? ['booking', 'ticket', 'order']
        : clean.startsWith('OR-')
          ? ['order', 'ticket', 'booking']
          : ['ticket', 'booking', 'order'];

      let matched: {
        kind: 'ticket' | 'booking' | 'order';
        businessId: string;
        status: string;
        branchName: string;
        serviceName: string;
        code: string;
      } | null = null;

      for (const kind of order) {
        if (kind === 'ticket') {
          const t = await lookupPublicTicket(clean);
          if (t) {
            matched = {
              kind: 'ticket',
              businessId: t.businessId,
              status: t.status,
              branchName: t.branchName || 'Main Branch',
              serviceName: t.serviceName || 'Salon visit',
              code: t.ticketCode,
            };
            break;
          }
        } else if (kind === 'booking') {
          const b = await lookupPublicBooking(clean);
          if (b) {
            matched = {
              kind: 'booking',
              businessId: b.businessId,
              status: b.status,
              branchName: b.branchName || 'Main Branch',
              serviceName: b.serviceName || 'Booked service',
              code: b.bookingCode,
            };
            break;
          }
        } else {
          const o = await lookupPublicOrder(clean);
          if (o) {
            matched = {
              kind: 'order',
              businessId: o.businessId,
              status: o.status,
              branchName: 'Product Shop',
              serviceName: o.itemsSummary || `Order (${o.itemCount} items)`,
              code: o.orderCode,
            };
            break;
          }
        }
      }

      if (!matched) {
        setReviewVerifyError(`We couldn't find code ${clean}. Double-check your ticket, booking, or order receipt.`);
        return;
      }
      if (matched.businessId !== business.businessId) {
        setReviewVerifyError(`Code ${clean} belongs to a different business.`);
        return;
      }
      if (matched.status !== 'completed') {
        setReviewVerifyError(
          `Code ${clean} is currently "${matched.status.replace('_', ' ')}". Reviews unlock once your visit or order is marked completed.`,
        );
        return;
      }
      setVerifiedVisit({
        code: matched.code,
        branchName: matched.branchName,
        serviceName: matched.serviceName,
        kind: matched.kind,
      });
    } catch (err) {
      setReviewVerifyError(
        err instanceof Error ? err.message : 'Unable to verify this code right now.',
      );
    } finally {
      setReviewVerifying(false);
    }
  };

  const openVerifiedReviewModal = (prefillCode?: string) => {
    setReviewModalOpen(true);
    setReviewVerifyError(null);
    setReviewSubmitError(null);
    setReviewSubmitted(false);
    setReviewRating(5);
    if (!reviewAuthor && (custName || user?.displayName)) {
      setReviewAuthor(custName || user?.displayName || '');
    }
    if (!reviewPhoneInput && custPhone) {
      setReviewPhoneInput(custPhone);
    }
    if (!reviewServiceName && business.services[0]?.name) {
      setReviewServiceName(business.services[0].name);
    }
    if (prefillCode) {
      setReviewMode('code');
      setReviewCodeInput(prefillCode);
      void verifyReviewCode(prefillCode);
    } else {
      setReviewMode('quick');
      setVerifiedVisit(null);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewSubmitting(true);
    setReviewSubmitError(null);
    try {
      if (reviewMode === 'code' && verifiedVisit) {
        const id = await submitVerifiedReview({
          businessId: business.businessId,
          slug: business.slug,
          branchName: verifiedVisit.branchName,
          serviceName: verifiedVisit.serviceName,
          ticketCode: verifiedVisit.code,
          authorName: reviewAuthor.trim() || 'Verified guest',
          rating: reviewRating,
          comment: reviewComment.trim(),
        });
        const created: PublicReviewRecord = {
          id,
          businessId: business.businessId,
          slug: business.slug,
          branchName: verifiedVisit.branchName,
          serviceName: verifiedVisit.serviceName,
          ticketCode: verifiedVisit.code,
          authorName: reviewAuthor.trim() || 'Verified guest',
          rating: reviewRating,
          comment: reviewComment.trim(),
          verificationType: 'verified_code',
        };
        setLocalCreatedReviews((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
        onReviewCreated?.(created);
        setReviewSubmittedKind('verified_code');
        setReviewSubmitted(true);
        setReviewComment('');
      } else {
        const activeBranch =
          business.branches.find((b) => b.id === selectedBranchId) ?? business.branches[0];
        const branchLabel = activeBranch?.name || 'Main Branch';
        const svcLabel = reviewServiceName.trim() || 'General Service';
        const result = await submitPublicReview({
          businessId: business.businessId,
          slug: business.slug,
          branchName: branchLabel,
          serviceName: svcLabel,
          authorName: reviewAuthor.trim() || 'Customer',
          phone: reviewPhoneInput.trim() || undefined,
          rating: reviewRating,
          comment: reviewComment.trim(),
        });
        const created: PublicReviewRecord = {
          id: result.id,
          businessId: business.businessId,
          slug: business.slug,
          branchName: branchLabel,
          serviceName: svcLabel,
          ticketCode: result.ticketCode,
          authorName: reviewAuthor.trim() || 'Customer',
          rating: reviewRating,
          comment: reviewComment.trim(),
          verificationType: result.verificationType,
          phoneLast4: result.phoneLast4,
        };
        setLocalCreatedReviews((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
        onReviewCreated?.(created);
        setReviewSubmittedKind(result.verificationType);
        setReviewSubmitted(true);
        setReviewComment('');
      }
    } catch (err) {
      setReviewSubmitError(
        err instanceof Error ? err.message : 'Unable to submit your review. Please try again.',
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !showReviews) return;
    const raw = new URLSearchParams(window.location.search).get('review');
    if (!raw) return;
    const trimmed = raw.trim();
    if (!trimmed) return;
    const isGeneric = trimmed === '1' || trimmed.toLowerCase() === 'true';
    setReviewModalOpen(true);
    setReviewVerifyError(null);
    setReviewSubmitError(null);
    setReviewSubmitted(false);
    if (!isGeneric && trimmed.length >= 4) {
      const upper = trimmed.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      setReviewMode('code');
      setReviewCodeInput(upper);
      void verifyReviewCode(upper);
    } else {
      setReviewMode('quick');
    }
  }, [business.businessId]);

  const websiteConfig = useMemo(
    () => resolveWebsiteConfig(business.websiteConfig, business.category, business.brandColor),
    [business.websiteConfig, business.category, business.brandColor],
  );

  // Apply configured redirect rules for legacy subpage paths
  useEffect(() => {
    const redirects = business.seoMeta?.redirects ?? [];
    if (!redirects.length) return;
    const currentPath = storeTab === 'home' ? '/' : `/${storeTab}`;
    const match = redirects.find(
      (r) => r.active && r.fromPath.replace(/\/+$/, '') === currentPath,
    );
    if (!match) return;
    const target = match.toPath.replace(/^\/+/, '').replace(/\/+$/, '') || 'home';
    const validTabs: StoreTab[] = ['home', 'services', 'products', 'gallery', 'about', 'team', 'offers', 'reviews', 'contact', 'booking'];
    if (validTabs.includes(target as StoreTab) && target !== storeTab) {
      setStoreTab(target as StoreTab);
      onSubpageChange?.(target as StoreTab);
    }
  }, [business.seoMeta?.redirects, storeTab, onSubpageChange]);

  // Dynamic metadata, canonical URL, hreflang alternates & validated Schema.org JSON-LD
  useEffect(() => {
    const seo = business.seoMeta;
    const isPublished = business.storefrontSettings?.published !== false;
    const indexingAllowed = isPublished && seo?.indexingEnabled !== false;
    const lang = seo?.defaultLang || 'en';
    const auto = buildAutoMetadata(
      {
        name: business.name,
        category: business.category,
        description: business.description,
        primaryDistrict: business.primaryDistrict,
        services: business.services,
      },
      seo,
      lang,
    );

    const subpageLabelMap: Record<StoreTab, string> = {
      home: '',
      services: 'Services & Pricing',
      products: 'Shop Products',
      gallery: 'Gallery',
      about: 'About Us',
      team: 'Our Team',
      offers: 'Offers',
      reviews: 'Reviews',
      contact: 'Contact & Hours',
      booking: 'Book an Appointment',
    };
    const subLabel = subpageLabelMap[storeTab];
    const baseTitle = seo?.title?.trim() || auto.title;
    const finalTitle = subLabel ? `${subLabel} — ${business.name}` : baseTitle;
    const finalDesc = seo?.description?.trim() || auto.description;

    const canonicalUrl = getStoreCanonicalUrl(business.slug, storeTab, business, seo);
    const enabledLangs = seo?.enabledLangs?.length ? seo.enabledLangs : [lang];
    const hreflangs = enabledLangs.length > 1
      ? [
          ...enabledLangs.map((l) => ({
            lang: l,
            href: getStoreCanonicalUrl(business.slug, storeTab, business, seo, l),
          })),
          { lang: 'x-default', href: canonicalUrl },
        ]
      : [];

    const jsonLd = indexingAllowed
      ? buildStructuredData(business, { subpage: storeTab, reviews: storeReviews, seoMeta: seo })
      : null;

    applyHeadSeo({
      title: finalTitle.slice(0, 75),
      description: finalDesc.slice(0, 165),
      canonicalUrl,
      robots: indexingAllowed ? 'index, follow' : 'noindex, nofollow',
      lang,
      ogImage: business.coverImageUrl || business.logoUrl,
      ogImageAlt: seo?.ogImageAlt || `${business.name} in ${business.primaryDistrict}`,
      hreflangs,
      jsonLd,
    });
  }, [business, storeTab, storeReviews]);

  // Privacy-safe, non-blocking landing view attribution (zero PII)
  useEffect(() => {
    trackSeoEvent(business.businessId, 'landing_view', {
      pagePath: storeTab === 'home' ? `/shops/${business.slug}` : `/shops/${business.slug}/${storeTab}`,
    });
  }, [business.businessId, business.slug, storeTab]);
  const accent =
    websiteConfig.accentColor && /^#[0-9a-fA-F]{6}$/.test(websiteConfig.accentColor)
      ? websiteConfig.accentColor
      : business.brandColor && /^#[0-9a-fA-F]{6}$/.test(business.brandColor)
        ? business.brandColor
        : '#006e51';
  const accentEnd =
    websiteConfig.accentSecondaryColor && /^#[0-9a-fA-F]{6}$/.test(websiteConfig.accentSecondaryColor)
      ? websiteConfig.accentSecondaryColor
      : accent;
  const hasGradient = accentEnd.toLowerCase() !== accent.toLowerCase();
  const brandGradient = hasGradient ? `linear-gradient(135deg, ${accent}, ${accentEnd})` : accent;
  const primaryColor =
    websiteConfig.primaryColor && /^#[0-9a-fA-F]{6}$/.test(websiteConfig.primaryColor)
      ? websiteConfig.primaryColor
      : '#0b1526';
  const secondaryBg =
    websiteConfig.secondaryColor && /^#[0-9a-fA-F]{6}$/.test(websiteConfig.secondaryColor)
      ? websiteConfig.secondaryColor
      : '#fdf4ee';
  const pageBg =
    websiteConfig.bgColor && /^#[0-9a-fA-F]{6}$/.test(websiteConfig.bgColor)
      ? websiteConfig.bgColor
      : '#ffffff';
  const activeTpl = getWebsiteTemplateById(websiteConfig.templateId);
  const isDarkTheme = websiteConfig.themeMode === 'dark';
  const surfaceColor =
    websiteConfig.surfaceColor && /^#[0-9a-fA-F]{6}$/.test(websiteConfig.surfaceColor)
      ? websiteConfig.surfaceColor
      : isDarkTheme
        ? '#18181b'
        : '#ffffff';
  const mutedTextColor =
    websiteConfig.mutedTextColor && /^#[0-9a-fA-F]{6}$/.test(websiteConfig.mutedTextColor)
      ? websiteConfig.mutedTextColor
      : isDarkTheme
        ? '#a1a1aa'
        : '#64748b';
  const accentTextColor =
    websiteConfig.accentTextColor && /^#[0-9a-fA-F]{6}$/.test(websiteConfig.accentTextColor)
      ? websiteConfig.accentTextColor
      : '#ffffff';
  const heroLayout = websiteConfig.heroLayout ?? activeTpl.heroLayout ?? 'split';
  const serviceLayout = websiteConfig.serviceLayout ?? activeTpl.serviceLayout ?? 'cards';
  const showQuickActionsBar = Boolean(websiteConfig.quickActionsBar);
  const isIndividual = websiteConfig.audienceType === 'individual';
  const isDarkFooter = isDarkTheme || websiteConfig.footerTheme !== 'light';
  const borderSubtle = isDarkTheme ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.09)';
  const btnRadius = getButtonRadiusClass(websiteConfig.buttonStyle);
  const cardCls = isDarkTheme
    ? 'border rounded-2xl'
    : getCardStyleClass(websiteConfig.cardStyle);
  const fontCls = getFontClass(websiteConfig.fontPairing);
  const siteTitle = websiteConfig.websiteTitle?.trim() || business.name;
  const effectiveLogo = business.logoUrl;
  const effectiveCover = business.coverImageUrl;

  const settings = business.storefrontSettings;
  const products = useMemo(() => business.products ?? [], [business.products]);
  const galleryEntries = useMemo<PublicGalleryItemSummary[]>(() => {
    const merged = new Map<string, PublicGalleryItemSummary>();
    for (const item of business.galleryItems ?? []) {
      merged.set(item.id, item);
    }
    for (const item of remoteGallery) {
      merged.set(item.id, item);
    }
    if (merged.size > 0) {
      return Array.from(merged.values()).sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
      });
    }
    return (business.galleryUrls ?? []).map((url, idx) => ({
      id: `legacy_${idx}`,
      imageUrl: url,
      category: 'Portfolio',
      featured: idx === 0,
      sortOrder: idx,
    }));
  }, [business.galleryItems, business.galleryUrls, remoteGallery]);
  const showPrices = settings?.showPricesPublicly !== false;
  const showStaff = settings?.showStaffPublicly !== false && business.staffNames.length > 0;
  const showGallery = settings?.showGalleryPublicly !== false && galleryEntries.length > 0;
  const showProducts = settings?.showProductsPublicly !== false && products.length > 0;
  const showReviews = settings?.showReviewsPublicly !== false;
  const showOffers = settings?.showOffersPublicly !== false;
  const requireStaff = Boolean(settings?.requireStaffSelection && business.staffNames.length > 0);

  const galleryCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of galleryEntries) {
      const cat = item.category || 'Portfolio';
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [galleryEntries]);

  const filteredGallery = useMemo(
    () =>
      galleryCatFilter === 'all'
        ? galleryEntries
        : galleryEntries.filter((g) => (g.category || 'Portfolio') === galleryCatFilter),
    [galleryEntries, galleryCatFilter],
  );

  useEffect(() => {
    setStoreTab(initialSubpage);
  }, [initialSubpage]);

  useEffect(() => {
    setLogoFailed(false);
    setCoverFailed(false);
    setOrderConfirmation(null);
    setOrderError(null);
    if (!showOffers) {
      setOffers([]);
      return;
    }
    let active = true;
    void loadPublicOffersForBusiness(business.businessId)
      .then((list) => {
        if (active) setOffers(list);
      })
      .catch(() => {
        if (active) setOffers([]);
      });
    return () => {
      active = false;
    };
  }, [business.businessId, showOffers]);

  useEffect(() => {
    let active = true;
    void loadPublicGalleryForSlug(business.slug)
      .then((list) => {
        if (active) setRemoteGallery(list);
      })
      .catch(() => {
        if (active) setRemoteGallery([]);
      });
    return () => {
      active = false;
    };
  }, [business.slug]);

  useEffect(() => {
    if (lightboxIdx === null || filteredGallery.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight')
        setLightboxIdx((i) => (i === null ? null : (i + 1) % filteredGallery.length));
      if (e.key === 'ArrowLeft')
        setLightboxIdx((i) =>
          i === null ? null : (i - 1 + filteredGallery.length) % filteredGallery.length,
        );
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, filteredGallery.length]);

  const switchTab = (next: StoreTab) => {
    setStoreTab(next);
    onSubpageChange?.(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectedBranch =
    business.branches.find((b) => b.id === selectedBranchId) ?? business.branches[0] ?? null;
  const branchWalkIns = selectedBranch ? selectedBranch.acceptsWalkIns : business.acceptsWalkIns;
  const branchAppointments = selectedBranch
    ? selectedBranch.acceptsAppointments
    : business.acceptsAppointments;

  const todayKey = getKigaliTodayKey();
  const todayWeekday = getWeekdayKey(todayKey);
  const todayHours = selectedBranch?.hours?.[todayWeekday];
  const isTemporarilyClosed =
    business.status === 'temporarily_closed' || selectedBranch?.status === 'temporarily_closed';
  const openStatusLabel = isTemporarilyClosed
    ? 'Temporarily closed'
    : todayHours?.closed
      ? 'Closed today'
      : todayHours
        ? `Open today · ${todayHours.open}–${todayHours.close}`
        : 'Hours listed inside';

  const branchServices = useMemo(() => {
    const activeBranchId = selectedBranch?.id;
    return business.services.filter((svc) => {
      if (!svc.availableBranchIds || svc.availableBranchIds.length === 0 || !activeBranchId) {
        return true;
      }
      return svc.availableBranchIds.includes(activeBranchId);
    });
  }, [business.services, selectedBranch?.id]);

  const serviceCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const svc of branchServices) {
      const cat = svc.category || 'Services';
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [branchServices]);

  const filteredServices = useMemo(
    () =>
      serviceCatFilter === 'all'
        ? branchServices
        : branchServices.filter((s) => (s.category || 'Services') === serviceCatFilter),
    [branchServices, serviceCatFilter],
  );

  const productCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const cat = p.category || 'Hair care';
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [products]);

  const toggleSavedProduct = (productId: string) => {
    setSavedProductIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      try {
        window.localStorage.setItem(
          `soko_saved_products_${business.businessId}`,
          JSON.stringify(next),
        );
      } catch {
        // Ignore storage quota or private browsing errors
      }
      return next;
    });
  };

  const openProductQuickView = (prod: PublicBusinessProductSummary) => {
    setSelectedProductDetail(prod);
    setSelectedProductVariant(prod.variants?.[0] ?? '');
    trackSeoEvent(business.businessId, 'product_view', {
      pagePath: '/products',
      itemId: prod.id,
      itemName: prod.name,
    });
  };

  const filteredProducts = useMemo(() => {
    const query = productSearch.trim().toLowerCase();
    const list = products.filter((p) => {
      const matchesCat =
        productCatFilter === 'all' || (p.category || 'Hair care') === productCatFilter;
      if (!matchesCat) return false;
      if (!query) return true;
      return (
        p.name.toLowerCase().includes(query) ||
        (p.category || '').toLowerCase().includes(query) ||
        (p.description || '').toLowerCase().includes(query)
      );
    });
    if (productSort === 'price_asc') {
      return [...list].sort((a, b) => {
        if (Boolean(a.askPriceOnWhatsApp) !== Boolean(b.askPriceOnWhatsApp)) {
          return a.askPriceOnWhatsApp ? 1 : -1;
        }
        return a.priceRwf - b.priceRwf;
      });
    }
    if (productSort === 'price_desc') {
      return [...list].sort((a, b) => {
        if (Boolean(a.askPriceOnWhatsApp) !== Boolean(b.askPriceOnWhatsApp)) {
          return a.askPriceOnWhatsApp ? 1 : -1;
        }
        return b.priceRwf - a.priceRwf;
      });
    }
    if (productSort === 'sale') {
      return [...list].sort((a, b) => {
        const aSale = !a.askPriceOnWhatsApp && a.compareAtPriceRwf && a.compareAtPriceRwf > a.priceRwf ? 1 : 0;
        const bSale = !b.askPriceOnWhatsApp && b.compareAtPriceRwf && b.compareAtPriceRwf > b.priceRwf ? 1 : 0;
        return bSale - aSale;
      });
    }
    return list;
  }, [products, productCatFilter, productSearch, productSort]);

  const cartItems = useMemo(() => {
    const list: Array<{ product: PublicBusinessProductSummary; qty: number }> = [];
    for (const [id, qty] of Object.entries(cart)) {
      if (qty <= 0) continue;
      const product = products.find((p) => p.id === id);
      if (product) list.push({ product, qty });
    }
    return list;
  }, [cart, products]);

  const cartCount = cartItems.reduce((sum, item) => sum + item.qty, 0);
  const cartTotalRwf = cartItems.reduce((sum, item) => sum + item.product.priceRwf * item.qty, 0);

  const addToCart = (productId: string, maxStock: number) => {
    setCart((prev) => {
      const next = (prev[productId] ?? 0) + 1;
      if (maxStock > 0 && next > maxStock) return prev;
      return { ...prev, [productId]: next };
    });
  };

  const setCartQty = (productId: string, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: qty };
    });
  };

  const summary = useMemo(() => {
    const picked = business.services.filter((s) => selectedServiceIds.includes(s.id));
    const list = picked.length > 0 ? picked : business.services[0] ? [business.services[0]] : [];
    const totalPriceRwf = list.reduce((sum, s) => sum + s.priceRwf, 0);
    const totalDurationMinutes = list.reduce((sum, s) => sum + s.durationMinutes, 0) || 30;
    const combinedName = list.map((s) => s.name).join(' + ').slice(0, 100);
    return { list, totalPriceRwf, totalDurationMinutes, combinedName };
  }, [business.services, selectedServiceIds]);

  const avgRating = useMemo(() => {
    if (displayedReviews.length === 0) return null;
    return (displayedReviews.reduce((sum, r) => sum + r.rating, 0) / displayedReviews.length).toFixed(1);
  }, [displayedReviews]);

  const baseShareUrl = isCustomDomain
    ? `https://${business.customDomain || window.location.host}`
    : typeof window !== 'undefined'
      ? `${window.location.origin}/shops/${business.slug}`
      : `https://sokostyle.vercel.app/shops/${business.slug}`;
  const shareUrl = storeTab === 'home' ? baseShareUrl : `${baseShareUrl}/${storeTab}`;

  const contactPhone = selectedBranch?.phone || business.phone || '';
  const waDigits = cleanWhatsAppDigits(business.whatsappPhone || contactPhone);
  const waHref = buildWhatsAppUrl(
    business.whatsappPhone || contactPhone,
    `Hello ${business.name}, I saw your website and would like to inquire.`,
  );
  const buildProductWhatsAppUrl = (
    prod: PublicBusinessProductSummary,
    variant?: string,
    qty = 1,
  ) => {
    const phone = business.whatsappPhone || contactPhone;
    const optionPart = variant?.trim() ? ` (${prod.variantLabel || 'Option'}: ${variant.trim()})` : '';
    const pageUrl = typeof window !== 'undefined' ? window.location.href : '';
    const msg = prod.askPriceOnWhatsApp
      ? `Hello ${business.name}, I would like to ask the price for "${prod.name}"${optionPart}.${pageUrl ? `\n${pageUrl}` : ''}`
      : `Hello ${business.name}, I would like to order ${qty}× "${prod.name}"${optionPart} — ${formatCurrencyAmount(prod.priceRwf * qty, business.currency)}.${pageUrl ? `\n${pageUrl}` : ''}`;
    return buildWhatsAppUrl(phone, msg);
  };
  const countryName = getCountryConfig(business.countryCode).name;
  const currencyLabel = business.currency || 'RWF';
  const mapsQuery = encodeURIComponent(
    [business.name, selectedBranch?.address, selectedBranch?.district || business.primaryDistrict, countryName]
      .filter(Boolean)
      .join(', '),
  );
  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;
  const mapEmbedUrl = useMemo(
    () =>
      getSafeMapEmbedUrl(selectedBranch?.mapEmbedUrl, [
        business.name,
        selectedBranch?.address,
        selectedBranch?.district || business.primaryDistrict,
        countryName,
      ]),
    [selectedBranch?.mapEmbedUrl, selectedBranch?.address, selectedBranch?.district, business.name, business.primaryDistrict, countryName],
  );

  const depositPolicy = business.depositPolicy;
  const computedDeposit = useMemo(() => {
    if (!depositPolicy?.enabled || consultationMode) return 0;
    if (depositPolicy.mode === 'fixed') {
      return Math.max(0, Math.round(depositPolicy.amountRwf || 0));
    }
    return Math.max(0, Math.round(((summary.totalPriceRwf || 0) * (depositPolicy.percent || 0)) / 100));
  }, [depositPolicy, consultationMode, summary.totalPriceRwf]);

  const upcomingDays = useMemo(() => {
    const out: Array<{ key: string; weekdayShort: string; dayNum: string; monthShort: string; closed: boolean }> = [];
    const base = new Date(`${todayKey}T12:00:00Z`);
    for (let i = 0; i < 12; i += 1) {
      const d = new Date(base.getTime() + i * 86_400_000);
      const key = d.toISOString().slice(0, 10);
      const wk = getWeekdayKey(key);
      const closed = Boolean(selectedBranch?.hours?.[wk]?.closed);
      out.push({
        key,
        weekdayShort: i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
        dayNum: d.toLocaleDateString('en-US', { day: 'numeric', timeZone: 'UTC' }),
        monthShort: d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
        closed,
      });
    }
    return out;
  }, [todayKey, selectedBranch?.hours]);

  const handleCopyMomo = async () => {
    const num = depositPolicy?.momoNumber || contactPhone;
    if (!num) return;
    try {
      await navigator.clipboard.writeText(num);
      setCopiedMomo(true);
      window.setTimeout(() => setCopiedMomo(false), 2000);
    } catch {
      setCopiedMomo(false);
    }
  };

  const handleReferencePhotoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !onChangeReferencePhotos) return;
    const remaining = Math.max(0, 5 - referencePhotos.length);
    if (remaining <= 0) {
      setRefError('Maximum 5 reference photos per appointment.');
      return;
    }
    setRefUploading(true);
    setRefError(null);
    try {
      const { images, errors } = await compressImageFiles(files, 'service', remaining);
      if (images.length > 0) {
        onChangeReferencePhotos([...referencePhotos, ...images].slice(0, 5));
      }
      if (errors.length > 0) {
        setRefError(errors[0]);
      }
    } catch (err) {
      setRefError(err instanceof Error ? err.message : 'Unable to process photo.');
    } finally {
      setRefUploading(false);
    }
  };

  const renderWhyChooseIcon = (icon: string) => {
    switch (icon) {
      case 'award': return <Award className="w-5 h-5" />;
      case 'wallet': return <Wallet className="w-5 h-5" />;
      case 'heart': return <Heart className="w-5 h-5" />;
      case 'shield': return <ShieldCheck className="w-5 h-5" />;
      case 'calendar': return <CalendarClock className="w-5 h-5" />;
      default: return <Sparkles className="w-5 h-5" />;
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleCopyPromo = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedPromo(code);
      window.setTimeout(() => setCopiedPromo(null), 2000);
    } catch {
      setCopiedPromo(null);
    }
  };

  const openBookingWithService = (svc?: PublicBusinessServiceSummary, mode: 'queue' | 'book' = 'book') => {
    if (svc) {
      if (!selectedServiceIds.includes(svc.id)) onToggleService(svc.id);
      onChangeConsultationMode?.(false);
    }
    if (mode === 'book' && branchAppointments) {
      onChangeFlowMode('book');
      setBookingDrawerOpen(false);
      switchTab('booking');
      return;
    }
    if (mode === 'queue' && branchWalkIns) onChangeFlowMode('queue');
    else if (branchWalkIns) onChangeFlowMode('queue');
    setBookingDrawerOpen(true);
  };

  useEffect(() => {
    if (storeTab === 'booking' && branchAppointments && flowMode !== 'book') {
      onChangeFlowMode('book');
    }
  }, [storeTab, branchAppointments, flowMode, onChangeFlowMode]);

  const handlePlaceOrder = async () => {
    if (cartItems.length === 0) return;
    if (!cartName.trim()) {
      setOrderError('Enter your name to place this order.');
      return;
    }
    if (!cartPhone.trim()) {
      setOrderError('Enter your phone or WhatsApp number so the salon can confirm.');
      return;
    }
    if (cartFulfillment === 'delivery' && !cartAddress.trim()) {
      setOrderError('Enter a delivery address or switch to pickup.');
      return;
    }
    setOrderSubmitting(true);
    setOrderError(null);
    try {
      const summaryLines = cartItems.map(
        ({ product, qty }) => `• ${qty}× ${product.name} — ${formatCurrencyAmount(product.priceRwf * qty, business.currency)}`,
      );
      const res = await createProductOrder(business.businessId, {
        businessName: business.name,
        businessPhone: business.whatsappPhone || contactPhone || undefined,
        currency: business.currency || 'RWF',
        customerName: cartName.trim(),
        customerPhone: cartPhone.trim(),
        customerUid: user?.uid ?? '',
        items: cartItems.map(({ product, qty }) => ({
          productId: product.id,
          name: product.name,
          unitPriceRwf: product.priceRwf,
          qty,
          lineTotalRwf: product.priceRwf * qty,
        })),
        paymentMethod: cartPayment,
        fulfillmentType: cartFulfillment,
        deliveryAddress: cartFulfillment === 'delivery' ? cartAddress.trim() : undefined,
        notes: cartNote.trim() || undefined,
      });
      setOrderConfirmation({
        orderCode: res.orderCode,
        subtotalRwf: res.subtotalRwf,
        summaryLines,
      });
      trackSeoEvent(business.businessId, 'order_complete', {
        pagePath: `/shops/${business.slug}/products`,
        itemName: `Product order (${cartItems.length} item${cartItems.length === 1 ? '' : 's'})`,
        revenueRwf: res.subtotalRwf,
      });
      setCart({});
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Unable to place order right now.');
    } finally {
      setOrderSubmitting(false);
    }
  };

  const handleWhatsAppCartFollowUp = (orderCode: string, subtotal: number, lines: string[]) => {
    if (!waDigits) return;
    const text = [
      `Hello ${business.name}, I placed product order ${orderCode}:`,
      ...lines,
      `Total: ${formatCurrencyAmount(subtotal, business.currency)}`,
      `Fulfillment: ${cartFulfillment === 'delivery' ? `Delivery (${cartAddress.trim()})` : 'Branch pickup'}`,
      `Payment preference: ${cartPayment.replace('_', ' ')}`,
      cartName.trim() ? `Name: ${cartName.trim()}` : '',
      cartPhone.trim() ? `Phone: ${cartPhone.trim()}` : '',
      cartNote.trim() ? `Note: ${cartNote.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    const url = buildWhatsAppUrl(business.whatsappPhone || contactPhone, text);
    if (url) window.open(url, '_blank', 'noreferrer');
  };

  const handleWhatsAppContactForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!waDigits) return;
    const text = [
      `Hello ${business.name},`,
      msgBody.trim() || 'I would like to ask about your services.',
      msgName.trim() ? `Name: ${msgName.trim()}` : '',
      msgPhone.trim() ? `Phone: ${msgPhone.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    trackSeoEvent(business.businessId, 'enquiry_click', {
      pagePath: `/shops/${business.slug}/contact`,
      itemName: 'WhatsApp enquiry',
    });
    const url = buildWhatsAppUrl(business.whatsappPhone || contactPhone, text);
    if (url) window.open(url, '_blank', 'noreferrer');
  };

  const navItems: Array<{ id: StoreTab; label: string }> = useMemo(() => {
    const allowed: Record<StoreTab, boolean> = {
      home: true,
      services: true,
      products: showProducts,
      gallery: showGallery,
      about: true,
      team: showStaff,
      offers: showOffers && offers.length > 0,
      reviews: showReviews,
      contact: true,
      booking: false,
    };
    const seen = new Set<StoreTab>();
    const out: Array<{ id: StoreTab; label: string }> = [];
    for (const item of websiteConfig.navigation) {
      const pageId = item.page as StoreTab;
      if (!(pageId in allowed) || seen.has(pageId)) continue;
      const mandatory = MANDATORY_STORE_PAGES.includes(item.page);
      if (!mandatory && !item.visible) continue;
      if (!allowed[pageId]) continue;
      seen.add(pageId);
      out.push({ id: pageId, label: item.label?.trim() || pageId });
    }
    if (!seen.has('home')) out.unshift({ id: 'home', label: 'Home' });
    if (!seen.has('services')) out.push({ id: 'services', label: 'Services' });
    if (!seen.has('contact')) out.push({ id: 'contact', label: 'Contact' });
    return out;
  }, [websiteConfig.navigation, showProducts, showGallery, showStaff, showOffers, offers.length, showReviews]);

  const renderServiceCard = (svc: PublicBusinessServiceSummary) => {
    const picked = selectedServiceIds.includes(svc.id);
    const priceLabel = formatServicePrice(svc, currencyLabel);

    if (serviceLayout === 'toggle_list') {
      return (
        <article
          key={svc.id}
          className="px-4 sm:px-5 py-4 flex items-center justify-between gap-4 transition-colors"
          style={{
            backgroundColor: picked ? `${accent}14` : surfaceColor,
            borderBottom: `1px solid ${borderSubtle}`,
          }}
        >
          <div className="min-w-0 flex-1 space-y-1">
            <button
              type="button"
              onClick={() => setSelectedServiceDetail(svc)}
              className="text-left w-full group cursor-pointer"
            >
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className={`${fontCls} text-[15px] font-extrabold leading-snug group-hover:underline`}
                  style={{ color: primaryColor }}
                >
                  {svc.name}
                </h3>
                {svc.isPackage && (
                  <span
                    className="px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider rounded-md"
                    style={{ backgroundColor: accent, color: accentTextColor }}
                  >
                    Package
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5 text-xs">
                {showPrices && (
                  <span className="font-extrabold tabular-nums" style={{ color: accent }}>
                    {priceLabel}
                  </span>
                )}
                <span className="font-mono tabular-nums" style={{ color: mutedTextColor }}>
                  {formatDurationLabel(svc.durationMinutes)}
                </span>
              </div>
              {svc.description && (
                <p className="text-xs mt-1 line-clamp-2 leading-relaxed" style={{ color: mutedTextColor }}>
                  {svc.description}
                </p>
              )}
            </button>
          </div>
          <button
            type="button"
            onClick={() => openBookingWithService(svc, branchAppointments ? 'book' : 'queue')}
            aria-label={`${branchAppointments ? 'Book' : 'Queue'} ${svc.name}`}
            className="inline-flex items-center gap-2.5 shrink-0 cursor-pointer group"
          >
            <span
              className={`hidden sm:inline-flex px-3 py-1.5 text-xs font-extrabold ${btnRadius}`}
              style={{
                backgroundColor: picked ? accent : isDarkTheme ? 'rgba(255,255,255,0.08)' : primaryColor,
                color: picked ? accentTextColor : isDarkTheme ? primaryColor : '#ffffff',
              }}
            >
              {branchAppointments ? 'Select' : 'Queue'}
            </span>
            <span
              className="w-11 h-6 rounded-full inline-flex items-center px-0.5 transition-colors"
              style={{
                backgroundColor: picked ? accent : isDarkTheme ? '#27272a' : '#e2e8f0',
              }}
            >
              <span
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  picked ? 'translate-x-5' : ''
                }`}
              />
            </span>
          </button>
        </article>
      );
    }

    if (serviceLayout === 'rows') {
      return (
        <article
          key={svc.id}
          className={`flex items-center gap-3.5 sm:gap-4 p-3 sm:p-3.5 transition-all hover:shadow-md ${cardCls} ${
            picked ? 'ring-2 ring-offset-1' : ''
          }`}
          style={{
            backgroundColor: surfaceColor,
            borderColor: picked ? accent : borderSubtle,
          }}
        >
          <button
            type="button"
            onClick={() => setSelectedServiceDetail(svc)}
            className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden shrink-0 cursor-pointer"
            style={{ backgroundColor: secondaryBg }}
          >
            {svc.imageUrl ? (
              <img
                src={svc.imageUrl}
                alt={svc.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Scissors className="w-6 h-6 opacity-50" style={{ color: accent }} />
              </div>
            )}
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <button
              type="button"
              onClick={() => setSelectedServiceDetail(svc)}
              className="text-left w-full group cursor-pointer"
            >
              <h3
                className={`${fontCls} text-[15px] font-extrabold leading-snug truncate group-hover:underline`}
                style={{ color: primaryColor }}
              >
                {svc.name}
              </h3>
              {svc.description && (
                <p className="text-xs line-clamp-1 mt-0.5" style={{ color: mutedTextColor }}>
                  {svc.description}
                </p>
              )}
            </button>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {showPrices ? (
                <span className="font-extrabold tabular-nums" style={{ color: accent }}>
                  {priceLabel}
                </span>
              ) : (
                <span style={{ color: mutedTextColor }}>Ask price</span>
              )}
              <span style={{ color: mutedTextColor }}>· {formatDurationLabel(svc.durationMinutes)}</span>
              {svc.isPackage && (
                <span
                  className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide"
                  style={{ backgroundColor: `${accent}20`, color: isDarkTheme ? accent : primaryColor }}
                >
                  Package
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => openBookingWithService(svc, branchAppointments ? 'book' : 'queue')}
            className={`px-3.5 sm:px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1 transition-transform active:scale-[0.97] cursor-pointer shrink-0 ${btnRadius}`}
            style={{ backgroundColor: accent, color: accentTextColor }}
          >
            <span>{branchAppointments ? 'Book' : 'Queue'}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </article>
      );
    }

    return (
      <article
        key={svc.id}
        className={`group overflow-hidden flex flex-col transition-all hover:shadow-md ${cardCls} ${
          picked ? 'ring-2 ring-offset-1' : ''
        }`}
        style={{
          backgroundColor: surfaceColor,
          borderColor: picked ? accent : isDarkTheme ? borderSubtle : undefined,
          boxShadow: picked ? `0 0 0 2px ${accent}33` : undefined,
        }}
      >
        <div className="relative aspect-[4/4.3] overflow-hidden" style={{ backgroundColor: secondaryBg }}>
          {svc.imageUrl ? (
            <img
              src={svc.imageUrl}
              alt={svc.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center">
              <Scissors className="w-8 h-8 mb-2 opacity-50" style={{ color: accent }} />
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: mutedTextColor }}>
                {svc.category || business.category.replace('_', ' ')}
              </span>
            </div>
          )}
          <span
            className={`absolute top-3 left-3 px-2.5 py-1 text-[11px] font-bold shadow-xs ${btnRadius}`}
            style={{ backgroundColor: accent, color: accentTextColor }}
          >
            {formatDurationLabel(svc.durationMinutes)}
          </span>
          {svc.isPackage && (
            <span
              className={`absolute top-3 right-3 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${btnRadius}`}
              style={{ backgroundColor: isDarkTheme ? '#09090b' : primaryColor, color: '#ffffff' }}
            >
              Package
            </span>
          )}
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => setSelectedServiceDetail(svc)}
              className="text-left w-full group cursor-pointer"
            >
              <h3 className={`${fontCls} text-[15px] font-extrabold leading-snug line-clamp-2 group-hover:underline`} style={{ color: primaryColor }}>
                {svc.name}
              </h3>
              {svc.description && (
                <p className="text-xs mt-1 line-clamp-2 leading-relaxed" style={{ color: mutedTextColor }}>
                  {svc.description}
                </p>
              )}
              <span className="inline-block text-[10px] font-bold mt-1" style={{ color: accent }}>
                View details →
              </span>
            </button>
            {svc.preparationNote && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-2 py-1 mt-2 line-clamp-2">
                {svc.preparationNote}
              </p>
            )}
          </div>

          <div className="flex items-end justify-between gap-2 pt-1">
            {showPrices ? (
              <div className="min-w-0">
                <p
                  className={`${fontCls} text-sm font-extrabold tabular-nums leading-tight`}
                  style={{ color: accent }}
                >
                  {priceLabel}
                </p>
                {svc.options && svc.options.length > 0 && (
                  <p className="text-[10px] font-semibold mt-0.5" style={{ color: mutedTextColor }}>
                    +{svc.options.length} option{svc.options.length > 1 ? 's' : ''}
                  </p>
                )}
              </div>
            ) : (
              <span className="text-xs" style={{ color: mutedTextColor }}>Ask price</span>
            )}

            <button
              type="button"
              onClick={() => openBookingWithService(svc, branchAppointments ? 'book' : 'queue')}
              className={`px-3.5 py-2 text-xs font-extrabold inline-flex items-center gap-1 transition-transform active:scale-[0.97] cursor-pointer shrink-0 ${btnRadius}`}
              style={{
                backgroundColor: picked || isDarkTheme ? accent : primaryColor,
                color: picked || isDarkTheme ? accentTextColor : '#ffffff',
              }}
            >
              <span>{branchAppointments ? 'Book' : 'Queue'}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  const renderProductCard = (prod: PublicBusinessProductSummary, viewMode: 'grid' | 'list' = 'grid') => {
    const qtyInCart = cart[prod.id] ?? 0;
    const outOfStock = prod.stockQty <= 0;
    const isAskPrice = Boolean(prod.askPriceOnWhatsApp);
    const isOnSale =
      !isAskPrice &&
      typeof prod.compareAtPriceRwf === 'number' &&
      prod.compareAtPriceRwf > prod.priceRwf;
    const isSaved = savedProductIds.includes(prod.id);
    const waProductUrl = buildProductWhatsAppUrl(prod, prod.variants?.[0]);
    const hasWhatsApp = Boolean(waProductUrl);

    if (viewMode === 'list') {
      return (
        <article
          key={prod.id}
          className={`overflow-hidden flex flex-row items-stretch hover:shadow-md transition-all ${cardCls}`}
          style={{ backgroundColor: surfaceColor, borderColor: borderSubtle }}
        >
          <button
            type="button"
            onClick={() => openProductQuickView(prod)}
            className="relative w-28 sm:w-36 shrink-0 overflow-hidden cursor-pointer text-left"
            style={{ backgroundColor: secondaryBg }}
            aria-label={`View ${prod.name}`}
          >
            {prod.imageUrl ? (
              <img
                src={prod.imageUrl}
                alt={prod.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center opacity-35" style={{ color: mutedTextColor }}>
                <ShoppingBag className="w-8 h-8" />
              </div>
            )}
            {isOnSale && (
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-wide shadow-sm">
                SALE
              </span>
            )}
          </button>

          <div className="p-3.5 sm:p-4 flex-1 min-w-0 flex flex-col justify-between gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => openProductQuickView(prod)}
                  className={`${fontCls} text-sm sm:text-base font-extrabold leading-snug line-clamp-2 text-left hover:underline cursor-pointer`}
                  style={{ color: primaryColor }}
                >
                  {prod.name}
                </button>
                {prod.description && (
                  <p className="text-xs mt-1 line-clamp-1" style={{ color: mutedTextColor }}>
                    {prod.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => toggleSavedProduct(prod.id)}
                aria-label={isSaved ? 'Remove from saved' : 'Save product'}
                className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 border cursor-pointer transition-colors"
                style={{
                  borderColor: borderSubtle,
                  backgroundColor: isDarkTheme ? 'rgba(255,255,255,0.06)' : '#ffffff',
                  color: isSaved ? '#e11d48' : mutedTextColor,
                }}
              >
                <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-2 flex-wrap">
                {isAskPrice ? (
                  <span className="text-xs sm:text-sm font-bold" style={{ color: accent }}>
                    Ask price on WhatsApp
                  </span>
                ) : (
                  <>
                    <span className={`${fontCls} text-sm sm:text-base font-extrabold tabular-nums`} style={{ color: primaryColor }}>
                      {formatCurrencyAmount(prod.priceRwf, business.currency)}
                    </span>
                    {isOnSale && (
                      <span className="text-xs line-through tabular-nums" style={{ color: mutedTextColor }}>
                        {formatCurrencyAmount(prod.compareAtPriceRwf!, business.currency)}
                      </span>
                    )}
                  </>
                )}
                {prod.variants && prod.variants.length > 0 && (
                  <span className="text-[11px]" style={{ color: mutedTextColor }}>
                    · {prod.variants.length} options
                  </span>
                )}
                {outOfStock && <span className="text-[10px] font-bold text-rose-600">Out of stock</span>}
              </div>

              <div className="flex items-center gap-2">
                {waProductUrl && (
                  <a
                    href={waProductUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() =>
                      trackSeoEvent(business.businessId, 'enquiry_click', {
                        pagePath: '/products',
                        itemId: prod.id,
                        itemName: prod.name,
                      })
                    }
                    className={`h-9 px-3.5 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity ${btnRadius}`}
                    style={{ backgroundColor: accent, color: accentTextColor }}
                  >
                    <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{isAskPrice ? 'Ask Price on WhatsApp' : 'Order on WhatsApp'}</span>
                  </a>
                )}
                {!isAskPrice && !outOfStock && (
                  <button
                    type="button"
                    onClick={() => addToCart(prod.id, prod.stockQty)}
                    aria-label="Add to bag"
                    className={`h-9 px-2.5 border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${btnRadius}`}
                    style={{ borderColor: borderSubtle, color: primaryColor }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {!hasWhatsApp && <span>Add</span>}
                  </button>
                )}
              </div>
            </div>
          </div>
        </article>
      );
    }

    return (
      <article
        key={prod.id}
        className={`overflow-hidden flex flex-col hover:shadow-md transition-all group ${cardCls}`}
        style={{ backgroundColor: surfaceColor, borderColor: borderSubtle }}
      >
        <div className="relative aspect-square overflow-hidden" style={{ backgroundColor: secondaryBg }}>
          <button
            type="button"
            onClick={() => openProductQuickView(prod)}
            className="w-full h-full block cursor-pointer"
            aria-label={`View ${prod.name}`}
          >
            {prod.imageUrl ? (
              <img
                src={prod.imageUrl}
                alt={prod.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center opacity-35" style={{ color: mutedTextColor }}>
                <ShoppingBag className="w-10 h-10" />
              </div>
            )}
          </button>

          {isOnSale && (
            <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-wide shadow-sm pointer-events-none">
              SALE
            </span>
          )}

          <button
            type="button"
            onClick={() => toggleSavedProduct(prod.id)}
            aria-label={isSaved ? 'Remove from saved' : 'Save product'}
            className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center shadow-sm cursor-pointer transition-transform hover:scale-105"
            style={{
              backgroundColor: isDarkTheme ? 'rgba(15,23,42,0.82)' : 'rgba(255,255,255,0.94)',
              color: isSaved ? '#e11d48' : isDarkTheme ? '#e2e8f0' : '#334155',
            }}
          >
            <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
          <div>
            <button
              type="button"
              onClick={() => openProductQuickView(prod)}
              className={`${fontCls} text-sm font-bold leading-snug line-clamp-2 text-left hover:underline cursor-pointer`}
              style={{ color: primaryColor }}
            >
              {prod.name}
            </button>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 min-h-[22px]">
              {isAskPrice ? (
                <p className="text-xs font-bold" style={{ color: accent }}>
                  Ask price on WhatsApp
                </p>
              ) : (
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <p className={`${fontCls} text-sm sm:text-[15px] font-extrabold tabular-nums`} style={{ color: primaryColor }}>
                    {formatCurrencyAmount(prod.priceRwf, business.currency)}
                  </p>
                  {isOnSale && (
                    <span className="text-[11px] line-through tabular-nums" style={{ color: mutedTextColor }}>
                      {formatCurrencyAmount(prod.compareAtPriceRwf!, business.currency)}
                    </span>
                  )}
                </div>
              )}
              {outOfStock ? (
                <span className="text-[10px] font-bold text-rose-600 shrink-0">Out</span>
              ) : prod.stockQty <= 3 ? (
                <span className="text-[10px] font-bold text-amber-600 shrink-0">{prod.stockQty} left</span>
              ) : null}
            </div>

            {waProductUrl ? (
              <div className="flex items-center gap-1.5">
                <a
                  href={waProductUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() =>
                    trackSeoEvent(business.businessId, 'enquiry_click', {
                      pagePath: '/products',
                      itemId: prod.id,
                      itemName: prod.name,
                    })
                  }
                  className={`flex-1 h-9 px-2.5 text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity whitespace-nowrap ${btnRadius}`}
                  style={{ backgroundColor: accent, color: accentTextColor }}
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {isAskPrice ? 'Ask Price' : 'Order on WhatsApp'}
                  </span>
                </a>
                {!isAskPrice && !outOfStock && (
                  qtyInCart > 0 ? (
                    <button
                      type="button"
                      onClick={() => setCartOpen(true)}
                      aria-label={`${qtyInCart} in bag`}
                      className={`h-9 min-w-[36px] px-2 border text-[11px] font-bold tabular-nums inline-flex items-center justify-center gap-0.5 cursor-pointer shrink-0 ${btnRadius}`}
                      style={{ borderColor: borderSubtle, color: primaryColor, backgroundColor: secondaryBg }}
                    >
                      <ShoppingBag className="w-3 h-3" />
                      {qtyInCart}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => addToCart(prod.id, prod.stockQty)}
                      aria-label="Add to bag"
                      title="Add to bag"
                      className={`h-9 w-9 border inline-flex items-center justify-center cursor-pointer shrink-0 hover:opacity-80 transition-opacity ${btnRadius}`}
                      style={{ borderColor: borderSubtle, color: primaryColor }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )
                )}
              </div>
            ) : isAskPrice ? (
              <button
                type="button"
                onClick={() => openProductQuickView(prod)}
                className={`w-full h-9 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity ${btnRadius}`}
                style={{ backgroundColor: accent, color: accentTextColor }}
              >
                View details
              </button>
            ) : qtyInCart > 0 ? (
              <div
                className={`h-9 border px-2 flex items-center justify-between ${btnRadius}`}
                style={{ borderColor: borderSubtle, backgroundColor: secondaryBg }}
              >
                <button
                  type="button"
                  onClick={() => setCartQty(prod.id, qtyInCart - 1)}
                  className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                  style={{ backgroundColor: surfaceColor, color: primaryColor }}
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="font-mono text-xs font-bold tabular-nums" style={{ color: primaryColor }}>
                  {qtyInCart} in bag
                </span>
                <button
                  type="button"
                  onClick={() => addToCart(prod.id, prod.stockQty)}
                  disabled={qtyInCart >= prod.stockQty}
                  className="w-6 h-6 rounded-full flex items-center justify-center disabled:opacity-40 cursor-pointer"
                  style={{ backgroundColor: surfaceColor, color: primaryColor }}
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(prod.id, prod.stockQty)}
                className={`w-full h-9 hover:opacity-90 disabled:opacity-40 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-opacity ${btnRadius}`}
                style={{ backgroundColor: primaryColor, color: isDarkTheme ? '#09090b' : '#ffffff' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add to cart</span>
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  const salonBottomNavItems: MobileNavItem[] = useMemo(() => {
    const middleTab: MobileNavItem = showProducts
      ? {
          id: 'products',
          label: 'Shop',
          icon: ShoppingBag,
          badge: cartCount,
          active: !bookingDrawerOpen && storeTab === 'products',
          onClick: () => switchTab('products'),
        }
      : showGallery
        ? {
            id: 'gallery',
            label: 'Gallery',
            icon: ImageIcon,
            active: !bookingDrawerOpen && storeTab === 'gallery',
            onClick: () => switchTab('gallery'),
          }
        : showStaff
          ? {
              id: 'team',
              label: 'Team',
              icon: Users,
              active: !bookingDrawerOpen && storeTab === 'team',
              onClick: () => switchTab('team'),
            }
          : {
              id: 'reviews',
              label: 'Reviews',
              icon: Star,
              active: !bookingDrawerOpen && storeTab === 'reviews',
              onClick: () => switchTab('reviews'),
            };

    return [
      {
        id: 'home',
        label: 'Home',
        icon: Home,
        active: !bookingDrawerOpen && storeTab === 'home',
        onClick: () => switchTab('home'),
      },
      {
        id: 'services',
        label: 'Services',
        icon: Scissors,
        active: !bookingDrawerOpen && storeTab === 'services',
        onClick: () => switchTab('services'),
      },
      middleTab,
      {
        id: 'book',
        label: branchAppointments ? 'Book' : 'Queue',
        icon: branchAppointments ? CalendarClock : Ticket,
        active: bookingDrawerOpen || storeTab === 'booking',
        onClick: () => openBookingWithService(undefined, branchAppointments ? 'book' : 'queue'),
      },
      {
        id: 'contact',
        label: 'Contact',
        icon: Phone,
        active: !bookingDrawerOpen && storeTab === 'contact',
        onClick: () => switchTab('contact'),
      },
    ];
  }, [showProducts, showGallery, showStaff, cartCount, bookingDrawerOpen, storeTab, branchAppointments]);

  return (
    <div
      className={
        standalone
          ? 'min-h-screen pb-[calc(86px+env(safe-area-inset-bottom,0px))] md:pb-0'
          : 'space-y-6 pb-[calc(80px+env(safe-area-inset-bottom,0px))] md:pb-0'
      }
      style={{ backgroundColor: pageBg, color: primaryColor }}
    >
      {/* Dedicated Salon Website Sticky Header */}
      <header
        className="sticky top-0 z-30 backdrop-blur-md border-b"
        style={{
          backgroundColor: isDarkTheme ? 'rgba(12,12,14,0.92)' : 'rgba(255,255,255,0.95)',
          borderColor: borderSubtle,
        }}
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => switchTab('home')}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer"
            >
              <div
                className="w-10 h-10 rounded-full overflow-hidden border flex items-center justify-center font-display font-extrabold text-sm shrink-0"
                style={{ backgroundColor: accent, color: accentTextColor, borderColor: borderSubtle }}
              >
                {effectiveLogo && !logoFailed ? (
                  <img
                    src={effectiveLogo}
                    alt={`${siteTitle} logo`}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoFailed(true)}
                    className="w-full h-full object-cover bg-white"
                  />
                ) : (
                  siteTitle.slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="min-w-0 text-left">
                <span
                  className={`${fontCls} block font-extrabold text-base truncate max-w-[220px] sm:max-w-[320px]`}
                  style={{ color: primaryColor }}
                >
                  {siteTitle}
                </span>
                {isIndividual && (
                  <span className="block text-[11px] font-semibold truncate" style={{ color: mutedTextColor }}>
                    Independent Artist{business.hostSalonName ? ` · at ${business.hostSalonName}` : ''}
                  </span>
                )}
              </div>
            </button>
          </div>

          <nav className="hidden lg:flex items-center gap-1" aria-label={`${business.name} navigation`}>
            {navItems.map((item) => {
              const active = storeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => switchTab(item.id)}
                  className={`px-3 py-2 rounded-lg text-[13.5px] transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'font-extrabold' : 'font-semibold hover:opacity-80'
                  }`}
                  style={{ color: active ? accent : mutedTextColor }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {showProducts && (
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                aria-label="Open shopping bag"
                className="relative w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: surfaceColor,
                  borderColor: borderSubtle,
                  color: primaryColor,
                }}
              >
                <ShoppingBag className="w-[18px] h-[18px]" />
                {cartCount > 0 && (
                  <span
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full font-mono text-[10px] font-bold flex items-center justify-center tabular-nums"
                    style={{ backgroundColor: accent, color: accentTextColor }}
                  >
                    {cartCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => openBookingWithService(undefined, branchAppointments ? 'book' : 'queue')}
              disabled={isTemporarilyClosed || (!branchWalkIns && !branchAppointments)}
              className="h-10 px-4 sm:px-5 rounded-full text-xs sm:text-[13px] font-extrabold shadow-xs hover:opacity-95 disabled:opacity-45 whitespace-nowrap cursor-pointer"
              style={{ background: brandGradient, color: accentTextColor }}
            >
              {branchAppointments ? 'Book Now' : 'Join Queue'}
            </button>
          </div>
        </div>

        {/* Mobile scrollable sub-navigation */}
        <div
          className="lg:hidden border-t px-3 py-2 flex items-center gap-1 overflow-x-auto"
          style={{ backgroundColor: isDarkTheme ? '#0f0f12' : '#ffffff', borderColor: borderSubtle }}
        >
          {navItems.map((item) => {
            const active = storeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className="px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                style={
                  active
                    ? { backgroundColor: accent, color: accentTextColor }
                    : { backgroundColor: isDarkTheme ? 'rgba(255,255,255,0.08)' : '#f1f5f9', color: mutedTextColor }
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Live Announcement Banner */}
      {business.announcement && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-950">
          <div className="max-w-[1280px] mx-auto flex items-center justify-center gap-2 text-center">
            <Megaphone className="w-3.5 h-3.5 shrink-0" />
            <span className="font-medium">{business.announcement}</span>
          </div>
        </div>
      )}

      {/* Utility sub-strip for non-custom-domain visitors */}
      {!isCustomDomain && onBack && (
        <div
          className="border-b px-4 sm:px-6 py-2"
          style={{
            backgroundColor: isDarkTheme ? '#131316' : '#f8fafc',
            borderColor: borderSubtle,
            color: mutedTextColor,
          }}
        >
          <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-3 text-xs">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 font-semibold hover:opacity-80 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All salons on SokoStyle
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleFavorite}
                className="inline-flex items-center gap-1 font-semibold hover:opacity-80 cursor-pointer"
              >
                <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-red-500 text-red-500' : ''}`} />
                <span className="hidden sm:inline">{isFavorite ? 'Saved' : 'Save'}</span>
              </button>
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="inline-flex items-center gap-1 font-semibold hover:opacity-80 cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">QR</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center gap-1 font-semibold hover:opacity-80 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{copiedLink ? 'Copied' : 'Share'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAGE: HOME — ordered & customized via Storefront -> Website Editor */}
      {storeTab === 'home' && (
        <div>
          {websiteConfig.sections
            .filter((s) => s.enabled)
            .map((sec) => {
              if (sec.id === 'hero') {
                const rawTitle = (sec.title?.trim() || siteTitle).trim();
                const words = rawTitle.split(/\s+/);
                const leadTitle = words.length > 1 ? words.slice(0, -1).join(' ') : rawTitle;
                const highlightWord = words.length > 1 ? words[words.length - 1] : '';
                const useCollage = websiteConfig.heroCollageEnabled !== false && galleryEntries.length >= 2;
                const collagePhotos = galleryEntries.slice(0, 6);
                const leftCol = collagePhotos.filter((_, idx) => idx % 2 === 0);
                const rightCol = collagePhotos.filter((_, idx) => idx % 2 === 1);
                const trustPills = (websiteConfig.heroTrustPills ?? []).filter((p) => p.trim());
                const heroCoverSrc =
                  effectiveCover && !coverFailed ? effectiveCover : galleryEntries[0]?.imageUrl;

                const quickActionsRow = showQuickActionsBar ? (
                  <div
                    className="border-b"
                    style={{ backgroundColor: surfaceColor, borderColor: borderSubtle }}
                  >
                    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 grid grid-cols-5 gap-2 sm:gap-4 max-w-2xl lg:max-w-[1280px]">
                      {contactPhone ? (
                        <a
                          href={`tel:${contactPhone.replace(/\s+/g, '')}`}
                          className="flex flex-col items-center gap-1.5 text-center group"
                        >
                          <span
                            className="w-11 h-11 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105"
                            style={{ backgroundColor: isDarkTheme ? 'rgba(255,255,255,0.08)' : accent, color: isDarkTheme ? accent : accentTextColor }}
                          >
                            <Phone className="w-4 h-4" />
                          </span>
                          <span className="text-[11px] font-bold" style={{ color: mutedTextColor }}>Call</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => switchTab('contact')}
                          className="flex flex-col items-center gap-1.5 text-center cursor-pointer"
                        >
                          <span
                            className="w-11 h-11 rounded-2xl flex items-center justify-center"
                            style={{ backgroundColor: isDarkTheme ? 'rgba(255,255,255,0.08)' : accent, color: isDarkTheme ? accent : accentTextColor }}
                          >
                            <Phone className="w-4 h-4" />
                          </span>
                          <span className="text-[11px] font-bold" style={{ color: mutedTextColor }}>Contact</span>
                        </button>
                      )}
                      <a
                        href={waHref || '#contact'}
                        target={waHref ? '_blank' : undefined}
                        rel={waHref ? 'noreferrer' : undefined}
                        onClick={(e) => {
                          if (!waHref) {
                            e.preventDefault();
                            switchTab('contact');
                          }
                        }}
                        className="flex flex-col items-center gap-1.5 text-center group"
                      >
                        <span
                          className="w-11 h-11 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105"
                          style={{ backgroundColor: isDarkTheme ? 'rgba(255,255,255,0.08)' : accent, color: isDarkTheme ? accent : accentTextColor }}
                        >
                          <MessageCircle className="w-4 h-4" />
                        </span>
                        <span className="text-[11px] font-bold" style={{ color: mutedTextColor }}>Message</span>
                      </a>
                      <a
                        href={mapsHref}
                        target="_blank"
                        rel="noreferrer"
                        className="flex flex-col items-center gap-1.5 text-center group"
                      >
                        <span
                          className="w-11 h-11 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105"
                          style={{ backgroundColor: isDarkTheme ? 'rgba(255,255,255,0.08)' : accent, color: isDarkTheme ? accent : accentTextColor }}
                        >
                          <Navigation className="w-4 h-4" />
                        </span>
                        <span className="text-[11px] font-bold" style={{ color: mutedTextColor }}>Direction</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyLink()}
                        className="flex flex-col items-center gap-1.5 text-center cursor-pointer group"
                      >
                        <span
                          className="w-11 h-11 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105"
                          style={{ backgroundColor: isDarkTheme ? 'rgba(255,255,255,0.08)' : accent, color: isDarkTheme ? accent : accentTextColor }}
                        >
                          <Copy className="w-4 h-4" />
                        </span>
                        <span className="text-[11px] font-bold" style={{ color: mutedTextColor }}>
                          {copiedLink ? 'Copied' : 'Share'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setQrOpen(true)}
                        className="flex flex-col items-center gap-1.5 text-center cursor-pointer group"
                      >
                        <span
                          className="w-11 h-11 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105"
                          style={{ backgroundColor: isDarkTheme ? 'rgba(255,255,255,0.08)' : accent, color: isDarkTheme ? accent : accentTextColor }}
                        >
                          <QrCode className="w-4 h-4" />
                        </span>
                        <span className="text-[11px] font-bold" style={{ color: mutedTextColor }}>QR</span>
                      </button>
                    </div>
                  </div>
                ) : null;

                if (heroLayout === 'card_sheet') {
                  return (
                    <section key="hero" style={{ backgroundColor: pageBg }}>
                      <div className="relative h-64 sm:h-80 lg:h-[380px] overflow-hidden bg-slate-950">
                        {heroCoverSrc ? (
                          <img
                            src={heroCoverSrc}
                            alt={siteTitle}
                            referrerPolicy="no-referrer"
                            onError={() => setCoverFailed(true)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-slate-900 to-slate-800" />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
                      </div>
                      <div
                        className="max-w-[1280px] mx-auto px-4 sm:px-6 -mt-12 sm:-mt-16 relative z-10"
                      >
                        <div
                          className="rounded-t-[28px] border border-b-0 px-5 sm:px-8 pt-6 pb-8 space-y-5 shadow-xl"
                          style={{ backgroundColor: surfaceColor, borderColor: borderSubtle }}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-4 min-w-0">
                              <div
                                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-[3px] shrink-0 flex items-center justify-center font-extrabold text-xl"
                                style={{
                                  borderColor: accent,
                                  backgroundColor: isDarkTheme ? '#27272a' : secondaryBg,
                                  color: primaryColor,
                                }}
                              >
                                {effectiveLogo && !logoFailed ? (
                                  <img
                                    src={effectiveLogo}
                                    alt={`${siteTitle} logo`}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  siteTitle.slice(0, 2).toUpperCase()
                                )}
                              </div>
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className="px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider"
                                    style={{ backgroundColor: accent, color: accentTextColor }}
                                  >
                                    {isIndividual ? 'Independent Artist' : openStatusLabel}
                                  </span>
                                  {avgRating && (
                                    <span className="inline-flex items-center gap-1 text-xs font-bold" style={{ color: primaryColor }}>
                                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                                      {avgRating} ({storeReviews.length})
                                    </span>
                                  )}
                                </div>
                                <h1 className={`${fontCls} text-2xl sm:text-4xl font-extrabold leading-tight`} style={{ color: primaryColor }}>
                                  {rawTitle}
                                </h1>
                                <p className="text-xs sm:text-sm" style={{ color: mutedTextColor }}>
                                  {selectedBranch?.address || selectedBranch?.district || business.primaryDistrict}
                                  {isIndividual && business.hostSalonName ? ` · Hosted at ${business.hostSalonName}` : ''}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                              {branchAppointments && (
                                <button
                                  type="button"
                                  onClick={() => openBookingWithService(undefined, 'book')}
                                  disabled={isTemporarilyClosed}
                                  className={`px-6 py-3 text-sm font-extrabold inline-flex items-center gap-2 shadow-md hover:opacity-95 disabled:opacity-45 cursor-pointer ${btnRadius}`}
                                  style={{ background: brandGradient, color: accentTextColor }}
                                >
                                  <CalendarClock className="w-4 h-4" />
                                  Book Now
                                </button>
                              )}
                              {branchWalkIns && (
                                <button
                                  type="button"
                                  onClick={() => openBookingWithService(undefined, 'queue')}
                                  disabled={isTemporarilyClosed}
                                  className={`px-5 py-3 text-sm font-extrabold border inline-flex items-center gap-2 cursor-pointer ${btnRadius}`}
                                  style={{
                                    borderColor: borderSubtle,
                                    color: primaryColor,
                                    backgroundColor: isDarkTheme ? 'rgba(255,255,255,0.06)' : secondaryBg,
                                  }}
                                >
                                  <Ticket className="w-4 h-4" />
                                  Join Queue
                                </button>
                              )}
                            </div>
                          </div>
                          {(sec.subtitle?.trim() || business.description) && (
                            <p className="text-sm sm:text-base max-w-3xl leading-relaxed" style={{ color: mutedTextColor }}>
                              {sec.subtitle?.trim() || business.description}
                            </p>
                          )}
                          {business.branches.length > 1 && (
                            <div className="flex flex-wrap items-center gap-2">
                              {business.branches.map((b) => (
                                <button
                                  key={b.id}
                                  type="button"
                                  onClick={() => onChangeBranch(b.id)}
                                  className={`px-3.5 py-2 border text-xs font-bold cursor-pointer ${btnRadius}`}
                                  style={
                                    selectedBranch?.id === b.id
                                      ? { background: brandGradient, color: accentTextColor, borderColor: 'transparent' }
                                      : { backgroundColor: surfaceColor, borderColor: borderSubtle, color: primaryColor }
                                  }
                                >
                                  {b.name} · {b.district}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                      {quickActionsRow}
                    </section>
                  );
                }

                if (heroLayout === 'full_cover') {
                  return (
                    <section key="hero">
                      <div className="relative min-h-[380px] sm:min-h-[440px] lg:min-h-[500px] overflow-hidden bg-slate-950 flex items-end">
                        {heroCoverSrc && (
                          <img
                            src={heroCoverSrc}
                            alt={siteTitle}
                            referrerPolicy="no-referrer"
                            onError={() => setCoverFailed(true)}
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />
                        <div className="relative z-10 w-full max-w-[1280px] mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-4 text-white">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="px-3 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-wider"
                              style={{ backgroundColor: accent, color: accentTextColor }}
                            >
                              {isIndividual ? 'Independent Artist' : openStatusLabel}
                            </span>
                            {avgRating && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-white/90">
                                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                {avgRating} ({storeReviews.length} reviews)
                              </span>
                            )}
                          </div>
                          <h1 className={`${fontCls} text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.04] max-w-3xl`}>
                            {rawTitle}
                          </h1>
                          {(sec.subtitle?.trim() || business.description) && (
                            <p className="text-sm sm:text-base text-white/85 max-w-2xl leading-relaxed">
                              {sec.subtitle?.trim() || business.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-3 pt-2">
                            {branchAppointments && (
                              <button
                                type="button"
                                onClick={() => openBookingWithService(undefined, 'book')}
                                disabled={isTemporarilyClosed}
                                className={`px-6 py-3.5 text-sm font-extrabold inline-flex items-center gap-2 shadow-lg hover:opacity-95 disabled:opacity-45 cursor-pointer ${btnRadius}`}
                                style={{ background: brandGradient, color: accentTextColor }}
                              >
                                <CalendarClock className="w-4 h-4" />
                                Book an appointment
                              </button>
                            )}
                            {branchWalkIns && (
                              <button
                                type="button"
                                onClick={() => openBookingWithService(undefined, 'queue')}
                                disabled={isTemporarilyClosed}
                                className={`px-6 py-3.5 bg-white/15 backdrop-blur-sm border border-white/30 text-white text-sm font-extrabold inline-flex items-center gap-2 hover:bg-white/25 cursor-pointer ${btnRadius}`}
                              >
                                <Ticket className="w-4 h-4" />
                                Join walk-in queue
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                      {quickActionsRow}
                    </section>
                  );
                }

                if (heroLayout === 'centered_editorial') {
                  return (
                    <section
                      key="hero"
                      className="border-b"
                      style={{ backgroundColor: secondaryBg, borderColor: borderSubtle }}
                    >
                      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 sm:py-18 text-center space-y-5">
                        {effectiveLogo && !logoFailed && (
                          <img
                            src={effectiveLogo}
                            alt={`${siteTitle} logo`}
                            referrerPolicy="no-referrer"
                            className="w-20 h-20 rounded-full object-cover mx-auto border-[3px] shadow-md"
                            style={{ borderColor: accent }}
                          />
                        )}
                        <p className="text-xs font-extrabold uppercase tracking-wider" style={{ color: accent }}>
                          {isIndividual ? 'Independent Artist' : openStatusLabel} · {selectedBranch?.district || business.primaryDistrict}
                          {isIndividual && business.hostSalonName ? ` · Hosted at ${business.hostSalonName}` : ''}
                        </p>
                        <h1 className={`${fontCls} text-4xl sm:text-5xl font-extrabold leading-[1.06]`} style={{ color: primaryColor }}>
                          {rawTitle}
                        </h1>
                        {(sec.subtitle?.trim() || business.description) && (
                          <p className="text-base leading-relaxed max-w-xl mx-auto" style={{ color: mutedTextColor }}>
                            {sec.subtitle?.trim() || business.description}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                          {branchAppointments && (
                            <button
                              type="button"
                              onClick={() => openBookingWithService(undefined, 'book')}
                              disabled={isTemporarilyClosed}
                              className={`px-7 py-3.5 text-sm font-extrabold inline-flex items-center gap-2 shadow-md cursor-pointer ${btnRadius}`}
                              style={{ background: brandGradient, color: accentTextColor }}
                            >
                              <CalendarClock className="w-4 h-4" />
                              Book an appointment
                            </button>
                          )}
                          {branchWalkIns && (
                            <button
                              type="button"
                              onClick={() => openBookingWithService(undefined, 'queue')}
                              disabled={isTemporarilyClosed}
                              className={`px-6 py-3.5 border text-sm font-bold inline-flex items-center gap-2 cursor-pointer ${btnRadius}`}
                              style={{ borderColor: borderSubtle, color: primaryColor, backgroundColor: surfaceColor }}
                            >
                              <Ticket className="w-4 h-4" />
                              Join queue
                            </button>
                          )}
                        </div>
                        {heroCoverSrc && (
                          <div className="pt-4">
                            <img
                              src={heroCoverSrc}
                              alt={siteTitle}
                              referrerPolicy="no-referrer"
                              className="w-full max-h-[380px] object-cover rounded-3xl shadow-xl border"
                              style={{ borderColor: borderSubtle }}
                            />
                          </div>
                        )}
                      </div>
                      {quickActionsRow}
                    </section>
                  );
                }

                return (
                  <section
                    key="hero"
                    className="border-b overflow-hidden"
                    style={{ backgroundColor: secondaryBg, borderColor: borderSubtle }}
                  >
                    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                      <div className="lg:col-span-6 space-y-5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          {(websiteConfig.heroBadge?.trim() || isIndividual) && (
                            <span
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-extrabold shadow-xs"
                              style={{ backgroundColor: surfaceColor, borderColor: borderSubtle, color: accent }}
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              {websiteConfig.heroBadge?.trim() || 'Independent Artist'}
                            </span>
                          )}
                          <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider" style={{ color: accent }}>
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: accent }} />
                            {openStatusLabel} · {selectedBranch?.district || business.primaryDistrict}
                          </p>
                        </div>

                        <h1
                          className={`${fontCls} text-4xl sm:text-5xl xl:text-[56px] font-extrabold leading-[1.04]`}
                          style={{ color: primaryColor }}
                        >
                          {hasGradient && highlightWord ? (
                            <>
                              {leadTitle}{' '}
                              <span
                                className="bg-clip-text text-transparent"
                                style={{ backgroundImage: brandGradient }}
                              >
                                {highlightWord}
                              </span>
                            </>
                          ) : (
                            rawTitle
                          )}
                        </h1>

                        {(sec.subtitle?.trim() || business.description) && (
                          <p className="text-base leading-relaxed max-w-[52ch]" style={{ color: mutedTextColor }}>
                            {sec.subtitle?.trim() || business.description}
                          </p>
                        )}

                        {business.branches.length > 1 && (
                          <div className="flex flex-wrap items-center gap-2">
                            {business.branches.map((b) => (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => onChangeBranch(b.id)}
                                className={`px-3.5 py-2 border text-xs font-bold cursor-pointer ${btnRadius}`}
                                style={
                                  selectedBranch?.id === b.id
                                    ? { background: brandGradient, color: accentTextColor, borderColor: 'transparent' }
                                    : { backgroundColor: surfaceColor, borderColor: borderSubtle, color: primaryColor }
                                }
                              >
                                {b.name} · {b.district}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          {branchAppointments && (
                            <button
                              type="button"
                              onClick={() => openBookingWithService(undefined, 'book')}
                              disabled={isTemporarilyClosed}
                              className={`px-6 py-3.5 text-sm font-extrabold inline-flex items-center gap-2 shadow-md hover:opacity-95 disabled:opacity-45 cursor-pointer ${btnRadius}`}
                              style={{ background: brandGradient, color: accentTextColor }}
                            >
                              <CalendarClock className="w-4 h-4" />
                              Book an appointment
                            </button>
                          )}
                          {branchWalkIns && (
                            <button
                              type="button"
                              onClick={() => openBookingWithService(undefined, 'queue')}
                              disabled={isTemporarilyClosed}
                              className={`px-6 py-3.5 text-sm font-extrabold inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-45 cursor-pointer ${btnRadius}`}
                              style={{
                                backgroundColor: isDarkTheme ? 'rgba(255,255,255,0.1)' : primaryColor,
                                color: '#ffffff',
                              }}
                            >
                              <Ticket className="w-4 h-4" />
                              Join walk-in queue
                            </button>
                          )}
                          {showProducts && (
                            <button
                              type="button"
                              onClick={() => switchTab('products')}
                              className={`px-5 py-3.5 border text-sm font-bold inline-flex items-center gap-2 hover:opacity-85 cursor-pointer ${btnRadius}`}
                              style={{ backgroundColor: surfaceColor, borderColor: borderSubtle, color: primaryColor }}
                            >
                              <ShoppingBag className="w-4 h-4" />
                              Shop products
                            </button>
                          )}
                        </div>

                        {trustPills.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {trustPills.map((pill) => (
                              <span
                                key={pill}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold"
                                style={{ color: mutedTextColor }}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
                                {pill}
                              </span>
                            ))}
                          </div>
                        )}

                        {(avgRating || websiteConfig.socialProofLabel?.trim() || galleryEntries.length > 0) && (
                          <div className="flex items-center gap-3 pt-1">
                            <div className="flex -space-x-2">
                              {galleryEntries.slice(0, 4).length > 0
                                ? galleryEntries.slice(0, 4).map((g, i) => (
                                    <img
                                      key={g.id || i}
                                      src={g.imageUrl}
                                      alt=""
                                      referrerPolicy="no-referrer"
                                      className="w-8 h-8 rounded-full object-cover ring-2 ring-white bg-slate-200"
                                    />
                                  ))
                                : business.staffNames.slice(0, 3).map((name) => {
                                    const profile = business.staffProfiles?.find((p) => p.name === name);
                                    return profile?.photoUrl ? (
                                      <img
                                        key={name}
                                        src={profile.photoUrl}
                                        alt={name}
                                        referrerPolicy="no-referrer"
                                        className="w-8 h-8 rounded-full object-cover ring-2 ring-white bg-slate-200"
                                      />
                                    ) : (
                                      <span
                                        key={name}
                                        className="w-8 h-8 rounded-full ring-2 ring-white text-[10px] font-bold flex items-center justify-center"
                                        style={{ background: brandGradient, color: accentTextColor }}
                                      >
                                        {name.slice(0, 2).toUpperCase()}
                                      </span>
                                    );
                                  })}
                            </div>
                            <div className="text-xs" style={{ color: mutedTextColor }}>
                              {avgRating && (
                                <p className="inline-flex items-center gap-1 font-semibold">
                                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                                  <span className="font-bold" style={{ color: primaryColor }}>{avgRating}</span>
                                  <span>from {storeReviews.length} verified reviews</span>
                                </p>
                              )}
                              {websiteConfig.socialProofLabel?.trim() && (
                                <p className="text-[11px] font-semibold" style={{ color: mutedTextColor }}>
                                  {websiteConfig.socialProofLabel.trim()}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="lg:col-span-6">
                        {useCollage ? (
                          <div className="grid grid-cols-2 gap-3.5 items-start">
                            <div className="space-y-3.5">
                              {leftCol.map((item, idx) => (
                                <button
                                  key={item.id || idx}
                                  type="button"
                                  onClick={() => switchTab('gallery')}
                                  className={`block w-full overflow-hidden rounded-3xl border shadow-lg bg-slate-100 cursor-pointer group ${
                                    idx === 0 ? 'aspect-[4/5]' : 'aspect-square'
                                  }`}
                                  style={{ borderColor: borderSubtle }}
                                >
                                  <img
                                    src={item.imageUrl}
                                    alt={item.altText || item.title || `${siteTitle} look`}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                  />
                                </button>
                              ))}
                            </div>
                            <div className="space-y-3.5 pt-8">
                              {rightCol.map((item, idx) => (
                                <button
                                  key={item.id || idx}
                                  type="button"
                                  onClick={() => switchTab('gallery')}
                                  className={`block w-full overflow-hidden rounded-3xl border shadow-lg bg-slate-100 cursor-pointer group ${
                                    idx === 0 ? 'aspect-square' : 'aspect-[4/5]'
                                  }`}
                                  style={{ borderColor: borderSubtle }}
                                >
                                  <img
                                    src={item.imageUrl}
                                    alt={item.altText || item.title || `${siteTitle} look`}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div
                            className="aspect-[16/11] rounded-3xl overflow-hidden border shadow-xl bg-gradient-to-br from-[#0b1526] to-[#1e293b]"
                            style={{ borderColor: borderSubtle }}
                          >
                            {heroCoverSrc ? (
                              <img
                                src={heroCoverSrc}
                                alt={siteTitle}
                                referrerPolicy="no-referrer"
                                onError={() => setCoverFailed(true)}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-white">
                                <Scissors className="w-12 h-12 mb-3 opacity-80" />
                                <p className={`${fontCls} text-2xl font-extrabold`}>{siteTitle}</p>
                                <p className="text-sm text-white/75 mt-1 capitalize">
                                  {business.category.replace('_', ' ')} · {selectedBranch?.district || business.primaryDistrict}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    {quickActionsRow}
                  </section>
                );
              }

              if (sec.id === 'intro' || sec.id === 'custom_info') {
                return (
                  <section key={sec.id} className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
                    <div
                      className={`p-6 sm:p-8 ${cardCls}`}
                      style={{ backgroundColor: surfaceColor, borderColor: borderSubtle }}
                    >
                      <h2 className={`${fontCls} text-2xl sm:text-3xl font-extrabold`} style={{ color: primaryColor }}>
                        {sec.title?.trim() || (sec.id === 'intro' ? `About ${siteTitle}` : 'Good to know')}
                      </h2>
                      {(sec.body?.trim() || sec.subtitle?.trim() || business.description) && (
                        <p className="text-sm sm:text-base mt-3 max-w-3xl leading-relaxed" style={{ color: mutedTextColor }}>
                          {sec.body?.trim() || sec.subtitle?.trim() || business.description}
                        </p>
                      )}
                    </div>
                  </section>
                );
              }

              if (sec.id === 'services' && branchServices.length > 0) {
                const homeServices = branchServices.slice(0, websiteConfig.homepageServicesCount ?? 10);
                return (
                  <section key="services" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-6">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <h2 className={`${fontCls} text-2xl sm:text-3xl font-extrabold`} style={{ color: primaryColor }}>
                          {sec.title?.trim() || 'Popular services'}
                        </h2>
                        <p className="text-sm mt-1" style={{ color: mutedTextColor }}>
                          {sec.subtitle?.trim() || `Clear prices in ${currencyLabel} before you book or walk in.`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => switchTab('services')}
                        className="text-xs sm:text-sm font-bold inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                        style={{ color: accent }}
                      >
                        View all ({branchServices.length})
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                    {serviceLayout === 'toggle_list' ? (
                      <div
                        className="rounded-2xl border overflow-hidden"
                        style={{ borderColor: borderSubtle, backgroundColor: surfaceColor }}
                      >
                        {homeServices.map(renderServiceCard)}
                      </div>
                    ) : serviceLayout === 'rows' ? (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                        {homeServices.map(renderServiceCard)}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                        {homeServices.map(renderServiceCard)}
                      </div>
                    )}
                  </section>
                );
              }

              if (sec.id === 'products' && showProducts) {
                return (
                  <section key="products" className="border-y border-slate-200/70" style={{ backgroundColor: `${secondaryBg}99` }}>
                    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-6">
                      <div className="flex items-end justify-between gap-4">
                        <div>
                          <h2 className={`${fontCls} text-2xl sm:text-3xl font-extrabold`} style={{ color: primaryColor }}>
                            {sec.title?.trim() || 'Salon products'}
                          </h2>
                          <p className="text-sm text-slate-500 mt-1">
                            {sec.subtitle?.trim() || 'Order directly for pickup or delivery.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => switchTab('products')}
                          className="text-xs sm:text-sm font-bold inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                          style={{ color: accent }}
                        >
                          Shop all ({products.length})
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                        {products.slice(0, websiteConfig.homepageProductsCount ?? 8).map((prod) => renderProductCard(prod, 'grid'))}
                      </div>
                    </div>
                  </section>
                );
              }

              if (sec.id === 'gallery' && showGallery) {
                const featuredFirst = [...galleryEntries].sort(
                  (a, b) => Number(b.featured) - Number(a.featured) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
                );
                return (
                  <section key="gallery" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-6">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <h2 className={`${fontCls} text-2xl sm:text-3xl font-extrabold`} style={{ color: primaryColor }}>
                          {sec.title?.trim() || 'Our work'}
                        </h2>
                        {sec.subtitle && <p className="text-sm text-slate-500 mt-1">{sec.subtitle}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => switchTab('gallery')}
                        className="text-xs sm:text-sm font-bold inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                        style={{ color: accent }}
                      >
                        Full gallery ({galleryEntries.length})
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {featuredFirst.slice(0, 4).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            const idx = filteredGallery.findIndex((g) => g.id === item.id);
                            if (idx >= 0) setLightboxIdx(idx);
                            else {
                              setGalleryCatFilter('all');
                              const allIdx = galleryEntries.findIndex((g) => g.id === item.id);
                              setLightboxIdx(allIdx >= 0 ? allIdx : 0);
                            }
                          }}
                          className="group relative aspect-square rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer text-left"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.altText || item.title || item.category || `${siteTitle} work`}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          {item.mediaType === 'video' && item.videoUrl && (
                            <>
                              <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                                <span className="w-10 h-10 rounded-full bg-white/90 text-[#0b1526] flex items-center justify-center shadow-lg">
                                  <Play className="w-4 h-4 fill-[#0b1526] ml-0.5" />
                                </span>
                              </div>
                              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/75 text-white text-[10px] font-bold inline-flex items-center gap-1">
                                <Film className="w-3 h-3" /> Video
                              </span>
                            </>
                          )}
                          {(item.title || item.serviceName) && (
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-3">
                              <p className="text-xs font-bold text-white truncate">
                                {item.title || item.serviceName}
                              </p>
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  </section>
                );
              }

              if (sec.id === 'team' && showStaff) {
                return (
                  <section key="team" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-5">
                    <div className="flex items-end justify-between gap-4">
                      <h2 className={`${fontCls} text-2xl sm:text-3xl font-extrabold`} style={{ color: primaryColor }}>
                        {sec.title?.trim() || 'Meet our team'}
                      </h2>
                      <button type="button" onClick={() => switchTab('team')} className="text-xs font-bold hover:underline cursor-pointer" style={{ color: accent }}>
                        All specialists
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {business.staffNames.slice(0, 4).map((name) => {
                        const profile = business.staffProfiles?.find((p) => p.name === name);
                        return (
                          <div key={name} className={`p-4 flex items-center gap-3 ${cardCls}`}>
                            <div className="w-10 h-10 rounded-full overflow-hidden text-white font-bold text-xs flex items-center justify-center shrink-0" style={{ backgroundColor: accent }}>
                              {profile?.photoUrl ? (
                                <img
                                  src={profile.photoUrl}
                                  alt={name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                name.slice(0, 2).toUpperCase()
                              )}
                            </div>
                            <span className="text-sm font-bold truncate" style={{ color: primaryColor }}>{name}</span>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              }

              if (sec.id === 'offers' && showOffers && offers.length > 0) {
                return (
                  <section key="offers" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-4">
                    <h2 className={`${fontCls} text-2xl sm:text-3xl font-extrabold`} style={{ color: primaryColor }}>
                      {sec.title?.trim() || 'Current offers'}
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {offers.slice(0, 2).map((offer) => (
                        <div key={offer.id} className={`p-5 ${cardCls} space-y-2`}>
                          <p className="text-xs font-extrabold uppercase tracking-wider" style={{ color: accent }}>{offer.discountLabel}</p>
                          <p className={`${fontCls} text-lg font-extrabold`} style={{ color: primaryColor }}>{offer.title}</p>
                          {offer.description && <p className="text-xs text-slate-600">{offer.description}</p>}
                        </div>
                      ))}
                    </div>
                  </section>
                );
              }

              if (sec.id === 'reviews' && showReviews && displayedReviews.length > 0) {
                return (
                  <section key="reviews" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-5">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <h2 className={`${fontCls} text-2xl sm:text-3xl font-extrabold`} style={{ color: primaryColor }}>
                        {sec.title?.trim() || 'Verified reviews'}
                      </h2>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openVerifiedReviewModal()}
                          className={`px-3.5 py-1.5 text-xs font-bold border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer ${btnRadius}`}
                          style={{ color: primaryColor }}
                        >
                          Write a review
                        </button>
                        <button type="button" onClick={() => switchTab('reviews')} className="text-xs font-bold hover:underline cursor-pointer" style={{ color: accent }}>
                          Read all ({displayedReviews.length})
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {displayedReviews.slice(0, 3).map((rev) => (
                        <article key={rev.id} className={`p-5 ${cardCls} space-y-2`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold" style={{ color: primaryColor }}>{rev.authorName}</span>
                            <span className="inline-flex items-center gap-0.5 text-xs font-mono font-bold text-amber-600">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                              {rev.rating}.0
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 line-clamp-3">{rev.comment}</p>
                        </article>
                      ))}
                    </div>
                  </section>
                );
              }

              if (sec.id === 'why_choose') {
                const items =
                  websiteConfig.whyChooseItems && websiteConfig.whyChooseItems.length > 0
                    ? websiteConfig.whyChooseItems
                    : DEFAULT_WHY_CHOOSE_ITEMS;
                return (
                  <section key="why_choose" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-7">
                    <div className="text-center max-w-2xl mx-auto space-y-1.5">
                      <h2 className={`${fontCls} text-2xl sm:text-3xl font-extrabold`} style={{ color: primaryColor }}>
                        {sec.title?.trim() || websiteConfig.whyChooseTitle?.trim() || `Why choose ${siteTitle}`}
                      </h2>
                      <p className="text-sm text-slate-500">
                        {sec.subtitle?.trim() || websiteConfig.whyChooseSubtitle?.trim() || 'What keeps clients coming back.'}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {items.slice(0, 6).map((item, idx) => (
                        <div key={`${item.title}-${idx}`} className={`p-5 sm:p-6 space-y-3 ${cardCls}`}>
                          <div
                            className="w-11 h-11 rounded-2xl text-white flex items-center justify-center shadow-sm"
                            style={{ background: brandGradient }}
                          >
                            {renderWhyChooseIcon(item.icon)}
                          </div>
                          <h3 className={`${fontCls} text-base font-extrabold`} style={{ color: primaryColor }}>
                            {item.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              }

              if (sec.id === 'location' && selectedBranch) {
                return (
                  <section key="location" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
                    <div className={`overflow-hidden grid grid-cols-1 lg:grid-cols-12 ${cardCls}`}>
                      <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-5">
                        <div className="space-y-3">
                          <p className="text-xs font-extrabold uppercase tracking-wider" style={{ color: accent }}>
                            Visit us
                          </p>
                          <h2 className={`${fontCls} text-2xl sm:text-3xl font-extrabold`} style={{ color: primaryColor }}>
                            {sec.title?.trim() || selectedBranch.name || 'Find our studio'}
                          </h2>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            {[selectedBranch.address, selectedBranch.district || business.primaryDistrict, countryName]
                              .filter(Boolean)
                              .join(', ')}
                          </p>
                          <p className="text-xs font-semibold text-slate-700 inline-flex items-center gap-2">
                            <Clock className="w-4 h-4 shrink-0" style={{ color: accent }} />
                            <span>{openStatusLabel}</span>
                          </p>
                          {contactPhone && (
                            <p className="text-xs font-mono font-bold text-slate-800 flex items-center gap-2">
                              <Phone className="w-4 h-4 shrink-0" style={{ color: accent }} />
                              <a href={`tel:${contactPhone}`} className="hover:underline">{contactPhone}</a>
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2.5">
                          <a
                            href={mapsHref}
                            target="_blank"
                            rel="noreferrer"
                            className={`px-4 py-2.5 text-xs font-extrabold text-white inline-flex items-center gap-1.5 ${btnRadius}`}
                            style={{ background: brandGradient }}
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            Get directions
                          </a>
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noreferrer"
                              className={`px-4 py-2.5 text-xs font-bold border border-emerald-200 bg-emerald-50 text-[#006e51] inline-flex items-center gap-1.5 ${btnRadius}`}
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              WhatsApp
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => switchTab('contact')}
                            className={`px-4 py-2.5 text-xs font-bold border border-slate-300 bg-white text-slate-800 cursor-pointer ${btnRadius}`}
                          >
                            All hours
                          </button>
                        </div>
                      </div>
                      <div className="lg:col-span-7 min-h-[280px] bg-slate-100 border-t lg:border-t-0 lg:border-l border-slate-200">
                        {mapEmbedUrl ? (
                          <iframe
                            src={mapEmbedUrl}
                            title={`${business.name} location map`}
                            className="w-full h-full min-h-[280px] border-0"
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                            allowFullScreen
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center p-8 text-xs text-slate-500">
                            Map preview unavailable
                          </div>
                        )}
                      </div>
                    </div>
                  </section>
                );
              }

              if ((sec.id === 'hours' || sec.id === 'contact') && selectedBranch) {
                return (
                  <section key={sec.id} className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6">
                    <div className={`p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardCls}`}>
                      <div className="space-y-1">
                        <h3 className={`${fontCls} text-lg font-extrabold`} style={{ color: primaryColor }}>
                          {sec.title?.trim() || (sec.id === 'hours' ? 'Opening hours' : 'Get in touch')}
                        </h3>
                        <p className="text-xs text-slate-600">
                          {sec.id === 'hours'
                            ? openStatusLabel
                            : [contactPhone, selectedBranch.district || business.primaryDistrict].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => switchTab('contact')}
                        className={`px-4 py-2 text-xs font-bold text-white cursor-pointer shrink-0 ${btnRadius}`}
                        style={{ background: brandGradient }}
                      >
                        Hours &amp; Contact
                      </button>
                    </div>
                  </section>
                );
              }

              if (sec.id === 'cta_banner') {
                return (
                  <section key="cta_banner" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
                    <div
                      className="rounded-3xl p-8 sm:p-12 text-center text-white space-y-4 shadow-xl"
                      style={{ background: brandGradient }}
                    >
                      <h2 className={`${fontCls} text-3xl sm:text-4xl font-extrabold leading-tight`}>
                        {sec.title?.trim() || websiteConfig.ctaBannerTitle?.trim() || 'Ready to look your best?'}
                      </h2>
                      <p className="text-sm sm:text-base text-white/90 max-w-xl mx-auto">
                        {sec.subtitle?.trim() || websiteConfig.ctaBannerSubtitle?.trim() || 'Book your appointment in seconds — quick and easy, right here.'}
                      </p>
                      <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => openBookingWithService(undefined, branchAppointments ? 'book' : 'queue')}
                          className={`px-7 py-3.5 bg-white text-sm font-extrabold shadow-md hover:opacity-95 cursor-pointer inline-flex items-center gap-2 ${btnRadius}`}
                          style={{ color: primaryColor }}
                        >
                          <CalendarClock className="w-4 h-4" />
                          {websiteConfig.ctaBannerButtonLabel?.trim() || (branchAppointments ? 'Book Now' : 'Join Queue')}
                        </button>
                        {waHref && (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noreferrer"
                            className={`px-6 py-3.5 border border-white/40 bg-white/10 text-white text-sm font-bold hover:bg-white/20 inline-flex items-center gap-2 ${btnRadius}`}
                          >
                            <MessageCircle className="w-4 h-4" />
                            WhatsApp us
                          </a>
                        )}
                      </div>
                    </div>
                  </section>
                );
              }

              if (sec.id === 'socials' && (business.instagramUrl || business.facebookUrl || business.tiktokUrl)) {
                return (
                  <section key="socials" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 flex flex-wrap items-center gap-3">
                    {business.instagramUrl && (
                      <a href={business.instagramUrl} target="_blank" rel="noreferrer" className={`px-4 py-2 border border-slate-200 bg-white text-xs font-bold inline-flex items-center gap-1.5 ${btnRadius}`}>
                        <Instagram className="w-4 h-4" /> Instagram
                      </a>
                    )}
                    {business.facebookUrl && (
                      <a href={business.facebookUrl} target="_blank" rel="noreferrer" className={`px-4 py-2 border border-slate-200 bg-white text-xs font-bold inline-flex items-center gap-1.5 ${btnRadius}`}>
                        <ExternalLink className="w-3.5 h-3.5" /> Facebook
                      </a>
                    )}
                    {business.tiktokUrl && (
                      <a href={business.tiktokUrl} target="_blank" rel="noreferrer" className={`px-4 py-2 border border-slate-200 bg-white text-xs font-bold inline-flex items-center gap-1.5 ${btnRadius}`}>
                        <ExternalLink className="w-3.5 h-3.5" /> TikTok
                      </a>
                    )}
                  </section>
                );
              }

              return null;
            })}
        </div>
      )}

      {/* PAGE: ABOUT */}
      {storeTab === 'about' && (
        <div>
          <section className="border-b border-slate-200/70" style={{ backgroundColor: secondaryBg }}>
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-4">
              <p className="text-xs text-slate-500 font-medium">
                <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                  Home
                </button>{' '}
                / <span className="font-semibold" style={{ color: primaryColor }}>About</span>
              </p>
              <h1 className={`${fontCls} text-4xl sm:text-5xl font-extrabold`} style={{ color: primaryColor }}>
                {websiteConfig.pageHeaders?.about?.title?.trim() || (
                  <>About <span style={{ color: accent }}>{siteTitle}</span></>
                )}
              </h1>
              <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
                {websiteConfig.pageHeaders?.about?.subtitle?.trim() ||
                  business.description ||
                  `Welcome to ${siteTitle}, a dedicated ${business.category.replace(/_/g, ' ')} serving ${selectedBranch?.district || business.primaryDistrict}.`}
              </p>
            </div>
          </section>

          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-6">
              {effectiveCover && !coverFailed && (
                <div className="overflow-hidden rounded-2xl border border-slate-200 aspect-[16/9] bg-slate-100">
                  <img
                    src={effectiveCover}
                    alt={`${siteTitle} studio`}
                    referrerPolicy="no-referrer"
                    onError={() => setCoverFailed(true)}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="space-y-3">
                <h2 className={`${fontCls} text-2xl font-extrabold`} style={{ color: primaryColor }}>
                  Our Story &amp; Approach
                </h2>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
                  {business.description ||
                    `We focus on clean standards, welcoming hospitality, and clear pricing so every client leaves feeling confident. Explore our live menu, real team profiles, and verified customer reviews before booking.`}
                </p>
              </div>

              <div className="space-y-3">
                <h3 className={`${fontCls} text-xl font-extrabold`} style={{ color: primaryColor }}>
                  What We Specialize In
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(business.serviceCategories && business.serviceCategories.length > 0
                    ? business.serviceCategories
                    : DEFAULT_CATEGORY_HIGHLIGHTS[business.category] || DEFAULT_CATEGORY_HIGHLIGHTS.other
                  ).map((item) => (
                    <div
                      key={item}
                      className="p-4 rounded-xl border border-slate-200 bg-white flex items-center gap-3 text-sm font-semibold"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: accent }} />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {business.bookingPolicy && (
                <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                  <h3 className="text-sm font-extrabold" style={{ color: primaryColor }}>
                    Booking &amp; Salon Policies
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                    {business.bookingPolicy}
                  </p>
                </div>
              )}

              <div className="space-y-3">
                <h3 className={`${fontCls} text-xl font-extrabold`} style={{ color: primaryColor }}>
                  Frequently Asked Questions
                </h3>
                <div className="space-y-2.5">
                  <details className="group p-4 rounded-xl border border-slate-200 bg-white">
                    <summary className="text-sm font-bold text-[#0b1526] cursor-pointer">
                      How do I book an appointment or join the queue?
                    </summary>
                    <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                      {branchAppointments && branchWalkIns
                        ? `You can either book a scheduled time slot online or join our live walk-in queue from any service card. You will receive a tracking code immediately.`
                        : branchAppointments
                          ? `Select any service, choose your preferred professional and available time slot, and confirm. You will receive a booking code immediately.`
                          : `Select a service and join our live walk-in queue to receive your queue ticket code before arriving.`}
                    </p>
                  </details>
                  <details className="group p-4 rounded-xl border border-slate-200 bg-white">
                    <summary className="text-sm font-bold text-[#0b1526] cursor-pointer">
                      How can I pay for services or products?
                    </summary>
                    <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                      Prices are shown in {business.currency || 'RWF'}. You can confirm your preferred payment method (mobile money, cash, or card) directly with {siteTitle} when completing your visit or order.
                    </p>
                  </details>
                  <details className="group p-4 rounded-xl border border-slate-200 bg-white">
                    <summary className="text-sm font-bold text-[#0b1526] cursor-pointer">
                      How do I track my booking, queue ticket, or product order?
                    </summary>
                    <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                      Use the confirmation code (BK-, SS-, or OR-) in the Track page on SokoStyle, or tap the ready-to-send WhatsApp button after confirming to message {siteTitle} directly.
                    </p>
                  </details>
                </div>
              </div>
            </div>

            <aside className="lg:col-span-5 space-y-5">
              <div className="p-6 rounded-2xl border border-slate-200 bg-white space-y-4">
                <h3 className={`${fontCls} text-lg font-extrabold`} style={{ color: primaryColor }}>
                  Visit {siteTitle}
                </h3>
                <div className="space-y-2.5 text-xs sm:text-sm text-slate-600">
                  <p className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 mt-0.5 shrink-0" style={{ color: accent }} />
                    <span>
                      {[selectedBranch?.name, selectedBranch?.address, selectedBranch?.district || business.primaryDistrict]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="w-4 h-4 shrink-0" style={{ color: accent }} />
                    <span>{openStatusLabel}</span>
                  </p>
                  {contactPhone && (
                    <p className="flex items-center gap-2 font-mono">
                      <Phone className="w-4 h-4 shrink-0" style={{ color: accent }} />
                      <a href={`tel:${contactPhone}`} className="hover:underline">{contactPhone}</a>
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => openBookingWithService(undefined, branchAppointments ? 'book' : 'queue')}
                    className={`px-4 py-2.5 text-xs font-extrabold text-white cursor-pointer hover:opacity-90 ${btnRadius}`}
                    style={{ backgroundColor: accent }}
                  >
                    {branchAppointments ? 'Book Now' : 'Join Queue'}
                  </button>
                  <button
                    type="button"
                    onClick={() => switchTab('services')}
                    className={`px-4 py-2.5 text-xs font-bold border border-slate-300 bg-white text-slate-800 cursor-pointer hover:bg-slate-50 ${btnRadius}`}
                  >
                    View Services
                  </button>
                </div>

                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noreferrer"
                    className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold border border-emerald-200 bg-emerald-50 text-[#006e51] hover:bg-emerald-100 ${btnRadius}`}
                  >
                    <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
                  </a>
                )}
              </div>

              {business.branches.length > 1 && (
                <div className="p-6 rounded-2xl border border-slate-200 bg-white space-y-3">
                  <h3 className="text-sm font-extrabold" style={{ color: primaryColor }}>
                    Our Locations ({business.branches.length})
                  </h3>
                  <div className="space-y-2.5">
                    {business.branches.map((br) => (
                      <div key={br.id} className="text-xs border-b last:border-b-0 border-slate-100 pb-2 last:pb-0">
                        <p className="font-bold text-slate-900">{br.name}</p>
                        <p className="text-slate-500">{[br.address, br.district].filter(Boolean).join(', ')}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </section>
        </div>
      )}

      {/* PAGE: SERVICES */}
      {storeTab === 'services' && (
        <div>
          <section className="border-b border-slate-200/70" style={{ backgroundColor: secondaryBg }}>
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-4">
              <p className="text-xs text-slate-500 font-medium">
                <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                  Home
                </button>{' '}
                / <span className="font-semibold" style={{ color: primaryColor }}>Services</span>
              </p>
              <h1 className={`${fontCls} text-4xl sm:text-5xl font-extrabold`} style={{ color: primaryColor }}>
                {websiteConfig.pageHeaders?.services?.title?.trim() || (
                  <>Our <span style={{ color: accent }}>services</span></>
                )}
              </h1>
              <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
                {websiteConfig.pageHeaders?.services?.subtitle?.trim() ||
                  `Every service comes with a clear price in ${business.currency || 'RWF'} and duration. Book online or join the live walk-in queue.`}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openBookingWithService(undefined, branchAppointments ? 'book' : 'queue')}
                  className={`px-6 py-3 text-white text-sm font-extrabold shadow-xs cursor-pointer ${btnRadius}`}
                  style={{ backgroundColor: accent }}
                >
                  {branchAppointments ? 'Book an appointment' : 'Join walk-in queue'}
                </button>
              </div>
            </div>
          </section>

          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-6">
            {serviceCategories.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setServiceCatFilter('all')}
                  className={`px-4 py-2 text-xs font-bold cursor-pointer ${btnRadius} ${
                    serviceCatFilter === 'all' ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                  style={serviceCatFilter === 'all' ? { backgroundColor: primaryColor } : undefined}
                >
                  All ({branchServices.length})
                </button>
                {serviceCategories.map(([cat, count]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setServiceCatFilter(cat)}
                    className={`px-4 py-2 text-xs font-bold cursor-pointer ${btnRadius} ${
                      serviceCatFilter === cat ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                    style={serviceCatFilter === cat ? { backgroundColor: primaryColor } : undefined}
                  >
                    {cat} ({count})
                  </button>
                ))}
              </div>
            )}

            {filteredServices.length === 0 ? (
              <div
                className="border rounded-2xl p-10 text-center text-sm"
                style={{ backgroundColor: surfaceColor, borderColor: borderSubtle, color: mutedTextColor }}
              >
                No services published yet.
              </div>
            ) : serviceLayout === 'toggle_list' ? (
              <div
                className="rounded-2xl border overflow-hidden"
                style={{ backgroundColor: surfaceColor, borderColor: borderSubtle }}
              >
                {filteredServices.map(renderServiceCard)}
              </div>
            ) : serviceLayout === 'rows' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {filteredServices.map(renderServiceCard)}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {filteredServices.map(renderServiceCard)}
              </div>
            )}
          </section>
        </div>
      )}

      {/* PAGE: PRODUCTS SHOP */}
      {storeTab === 'products' && (
        <div>
          <section className="border-b" style={{ backgroundColor: secondaryBg, borderColor: borderSubtle }}>
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-3">
              <p className="text-xs font-medium" style={{ color: mutedTextColor }}>
                <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                  Home
                </button>{' '}
                / <span className="font-semibold" style={{ color: primaryColor }}>Products</span>
              </p>
              <h1 className={`${fontCls} text-3xl sm:text-5xl font-extrabold`} style={{ color: primaryColor }}>
                {websiteConfig.pageHeaders?.products?.title?.trim() || (
                  <>Browse All <span style={{ color: accent }}>Products</span></>
                )}
              </h1>
              <p className="text-sm sm:text-base max-w-2xl" style={{ color: mutedTextColor }}>
                {websiteConfig.pageHeaders?.products?.subtitle?.trim() ||
                  `Ask prices or order directly on WhatsApp from ${siteTitle}. Tap any product to view options and sizes.`}
              </p>
            </div>
          </section>

          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
            {products.length === 0 ? (
              <div
                className="border rounded-2xl p-12 text-center text-sm"
                style={{ backgroundColor: surfaceColor, borderColor: borderSubtle, color: mutedTextColor }}
              >
                No retail products are listed in this salon&apos;s shop yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                <aside className="hidden lg:block lg:col-span-3 space-y-1.5 sticky top-24">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider px-3 mb-2" style={{ color: mutedTextColor }}>
                    Categories
                  </p>
                  <button
                    type="button"
                    onClick={() => setProductCatFilter('all')}
                    className="w-full px-4 py-2.5 rounded-full text-xs font-bold flex items-center justify-between cursor-pointer transition-colors"
                    style={
                      productCatFilter === 'all'
                        ? { backgroundColor: accent, color: accentTextColor }
                        : { color: primaryColor, backgroundColor: 'transparent' }
                    }
                  >
                    <span>All products</span>
                    <span className="font-mono tabular-nums opacity-80">{products.length}</span>
                  </button>
                  {productCategories.map(([cat, count]) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setProductCatFilter(cat)}
                      className="w-full px-4 py-2.5 rounded-full text-xs font-bold flex items-center justify-between cursor-pointer transition-colors"
                      style={
                        productCatFilter === cat
                          ? { backgroundColor: accent, color: accentTextColor }
                          : { color: primaryColor, backgroundColor: 'transparent' }
                      }
                    >
                      <span className="truncate">{cat}</span>
                      <span className="font-mono tabular-nums opacity-80">{count}</span>
                    </button>
                  ))}
                </aside>

                <div className="lg:col-span-9 space-y-4">
                  {/* Search + Sort + Grid/List toolbar */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <div className="relative flex-1">
                      <Search
                        className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        style={{ color: mutedTextColor }}
                      />
                      <input
                        type="search"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Search products..."
                        aria-label="Search products"
                        className={`w-full h-10 pl-10 pr-4 text-sm border outline-none ${btnRadius}`}
                        style={{
                          backgroundColor: surfaceColor,
                          borderColor: borderSubtle,
                          color: primaryColor,
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={productSort}
                        onChange={(e) => setProductSort(e.target.value as typeof productSort)}
                        aria-label="Sort products"
                        className={`h-10 px-3 text-xs font-semibold border outline-none cursor-pointer ${btnRadius}`}
                        style={{
                          backgroundColor: surfaceColor,
                          borderColor: borderSubtle,
                          color: primaryColor,
                        }}
                      >
                        <option value="featured">Featured</option>
                        <option value="price_asc">Price: Low to High</option>
                        <option value="price_desc">Price: High to Low</option>
                        <option value="sale">On Sale</option>
                      </select>
                      <div
                        className={`inline-flex items-center p-0.5 border h-10 ${btnRadius}`}
                        style={{ backgroundColor: surfaceColor, borderColor: borderSubtle }}
                        role="group"
                        aria-label="Product view layout"
                      >
                        <button
                          type="button"
                          onClick={() => setProductViewMode('grid')}
                          aria-label="Grid view"
                          className={`w-8 h-8 inline-flex items-center justify-center cursor-pointer ${btnRadius}`}
                          style={
                            productViewMode === 'grid'
                              ? { backgroundColor: accent, color: accentTextColor }
                              : { color: mutedTextColor }
                          }
                        >
                          <LayoutGrid className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setProductViewMode('list')}
                          aria-label="List view"
                          className={`w-8 h-8 inline-flex items-center justify-center cursor-pointer ${btnRadius}`}
                          style={
                            productViewMode === 'list'
                              ? { backgroundColor: accent, color: accentTextColor }
                              : { color: mutedTextColor }
                          }
                        >
                          <List className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Mobile scrollable category pills */}
                  <div className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setProductCatFilter('all')}
                      className="px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border"
                      style={
                        productCatFilter === 'all'
                          ? { backgroundColor: accent, color: accentTextColor, borderColor: accent }
                          : { backgroundColor: surfaceColor, color: primaryColor, borderColor: borderSubtle }
                      }
                    >
                      All ({products.length})
                    </button>
                    {productCategories.map(([cat, count]) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setProductCatFilter(cat)}
                        className="px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border"
                        style={
                          productCatFilter === cat
                            ? { backgroundColor: accent, color: accentTextColor, borderColor: accent }
                            : { backgroundColor: surfaceColor, color: primaryColor, borderColor: borderSubtle }
                        }
                      >
                        {cat} ({count})
                      </button>
                    ))}
                  </div>

                  <p className="text-xs font-semibold" style={{ color: mutedTextColor }}>
                    {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'}
                  </p>

                  {filteredProducts.length === 0 ? (
                    <div
                      className="border rounded-2xl p-10 text-center text-sm space-y-2"
                      style={{ backgroundColor: surfaceColor, borderColor: borderSubtle, color: mutedTextColor }}
                    >
                      <p>No products match &ldquo;{productSearch}&rdquo;.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setProductSearch('');
                          setProductCatFilter('all');
                        }}
                        className="text-xs font-bold underline cursor-pointer"
                        style={{ color: accent }}
                      >
                        Reset filters
                      </button>
                    </div>
                  ) : productViewMode === 'list' ? (
                    <div className="space-y-3">
                      {filteredProducts.map((prod) => renderProductCard(prod, 'list'))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                      {filteredProducts.map((prod) => renderProductCard(prod, 'grid'))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* PAGE: GALLERY / OUR WORK */}
      {storeTab === 'gallery' && (
        <div>
          <section className="border-b border-slate-200/70" style={{ backgroundColor: secondaryBg }}>
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-3">
              <p className="text-xs text-slate-500 font-medium">
                <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                  Home
                </button>{' '}
                / <span className="font-semibold" style={{ color: primaryColor }}>Our work</span>
              </p>
              <h1 className={`${fontCls} text-4xl sm:text-5xl font-extrabold`} style={{ color: primaryColor }}>
                {websiteConfig.pageHeaders?.gallery?.title?.trim() || (
                  <>Our <span style={{ color: accent }}>work</span></>
                )}
              </h1>
              <p className="text-base text-slate-600 max-w-2xl">
                {websiteConfig.pageHeaders?.gallery?.subtitle?.trim() ||
                  'Real transformations by our team. Tap any look to see details or book the exact service.'}
              </p>
            </div>
          </section>

          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-6">
            {galleryCategories.length > 1 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGalleryCatFilter('all')}
                  className={`px-4 py-2 text-xs font-bold cursor-pointer ${btnRadius} ${
                    galleryCatFilter === 'all' ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                  style={galleryCatFilter === 'all' ? { backgroundColor: primaryColor } : undefined}
                >
                  All ({galleryEntries.length})
                </button>
                {galleryCategories.map(([cat, count]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setGalleryCatFilter(cat)}
                    className={`px-4 py-2 text-xs font-bold cursor-pointer ${btnRadius} ${
                      galleryCatFilter === cat ? 'text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                    style={galleryCatFilter === cat ? { backgroundColor: primaryColor } : undefined}
                  >
                    {cat} ({count})
                  </button>
                ))}
              </div>
            )}

            {filteredGallery.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
                <ImageIcon className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                No portfolio photos published yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredGallery.map((item, idx) => (
                  <article key={item.id} className={`overflow-hidden flex flex-col ${cardCls}`}>
                    <button
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className="relative aspect-[4/4.3] bg-slate-100 overflow-hidden cursor-pointer text-left"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.altText || item.title || item.caption || `${siteTitle} portfolio`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                      {item.mediaType === 'video' && item.videoUrl && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                          <span className="w-12 h-12 rounded-full bg-white/95 text-[#0b1526] flex items-center justify-center shadow-lg">
                            <Play className="w-5 h-5 fill-[#0b1526] ml-0.5" />
                          </span>
                        </div>
                      )}
                      <span
                        className={`absolute top-3 left-3 px-2.5 py-1 text-[10px] font-bold text-white inline-flex items-center gap-1 ${btnRadius}`}
                        style={{ backgroundColor: `${primaryColor}cc` }}
                      >
                        {item.mediaType === 'video' && <Film className="w-3 h-3" />}
                        {item.mediaType === 'video'
                          ? `Video${item.videoDurationSec ? ` · ${item.videoDurationSec}s` : ''}`
                          : item.category}
                      </span>
                      {item.featured && (
                        <span
                          className={`absolute top-3 right-3 px-2 py-0.5 text-[10px] font-extrabold text-white inline-flex items-center gap-1 ${btnRadius}`}
                          style={{ backgroundColor: accent }}
                        >
                          <Star className="w-3 h-3 fill-white" /> Featured
                        </span>
                      )}
                    </button>
                    <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        {(item.title || item.serviceName) && (
                          <p className="text-sm font-extrabold line-clamp-1" style={{ color: primaryColor }}>
                            {item.title || item.serviceName}
                          </p>
                        )}
                        {item.caption && (
                          <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{item.caption}</p>
                        )}
                        {(item.staffName || item.branchName) && (
                          <p className="text-[11px] text-slate-400 mt-1 truncate">
                            {[item.staffName ? `By ${item.staffName}` : '', item.branchName].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                      {item.serviceId && (
                        <button
                          type="button"
                          onClick={() => {
                            const matched = business.services.find((s) => s.id === item.serviceId);
                            if (item.staffName) onChangeStaff(item.staffName);
                            openBookingWithService(matched, branchAppointments ? 'book' : 'queue');
                          }}
                          className={`w-full py-2 text-xs font-bold text-white cursor-pointer ${btnRadius}`}
                          style={{ backgroundColor: accent }}
                        >
                          Book this service
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* PAGE: TEAM */}
      {storeTab === 'team' && (
        <div>
          <section className="border-b border-slate-200/70" style={{ backgroundColor: secondaryBg }}>
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-3">
              <p className="text-xs text-slate-500 font-medium">
                <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                  Home
                </button>{' '}
                / <span className="font-semibold" style={{ color: primaryColor }}>Team</span>
              </p>
              <h1 className={`${fontCls} text-4xl sm:text-5xl font-extrabold`} style={{ color: primaryColor }}>
                {websiteConfig.pageHeaders?.team?.title?.trim() || (
                  <>Meet our <span style={{ color: accent }}>team</span></>
                )}
              </h1>
              <p className="text-base text-slate-600 max-w-2xl">
                {websiteConfig.pageHeaders?.team?.subtitle?.trim() ||
                  `Skilled professionals at ${siteTitle}. Pick your preferred stylist or barber and book directly.`}
              </p>
            </div>
          </section>

          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
            {business.staffNames.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
                <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                No team members published yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {business.staffNames.map((name) => {
                  const profile = business.staffProfiles?.find((p) => p.name === name);
                  const roleLabel = profile?.role
                    ? profile.role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
                    : 'Specialist';
                  const branchLabels = profile?.branchIds?.length
                    ? business.branches
                        .filter((b) => profile.branchIds.includes(b.id))
                        .map((b) => b.name)
                        .join(' · ')
                    : selectedBranch?.name || business.primaryDistrict;
                  const workSamples = galleryEntries.filter(
                    (g) => g.staffName && g.staffName.toLowerCase() === name.toLowerCase(),
                  );
                  return (
                    <article
                      key={name}
                      className={`overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md ${cardCls}`}
                    >
                      <div
                        className="relative h-28 flex items-end px-6 pb-0"
                        style={{ backgroundColor: secondaryBg }}
                      >
                        {workSamples[0]?.imageUrl && (
                          <img
                            src={workSamples[0].imageUrl}
                            alt={`${name}'s work`}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover opacity-35"
                          />
                        )}
                        <div
                          className="relative z-10 translate-y-6 w-16 h-16 rounded-2xl overflow-hidden text-white font-display font-extrabold text-xl flex items-center justify-center shadow-lg border-4 border-white"
                          style={{ backgroundColor: accent }}
                        >
                          {profile?.photoUrl ? (
                            <img
                              src={profile.photoUrl}
                              alt={name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            name
                              .split(/\s+/)
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((w) => w[0]?.toUpperCase() ?? '')
                              .join('') || 'ST'
                          )}
                        </div>
                      </div>

                      <div className="pt-9 px-6 pb-6 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-1.5">
                          <h3 className={`${fontCls} text-lg font-extrabold truncate`} style={{ color: primaryColor }}>
                            {name}
                          </h3>
                          <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                            {roleLabel}
                          </p>
                          <p className="text-xs text-slate-500 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{branchLabels}</span>
                          </p>
                          {(profile?.serviceIds?.length || workSamples.length > 0) && (
                            <p className="text-[11px] text-slate-400 pt-1">
                              {[
                                profile?.serviceIds?.length
                                  ? `${profile.serviceIds.length} service${profile.serviceIds.length > 1 ? 's' : ''}`
                                  : '',
                                workSamples.length > 0
                                  ? `${workSamples.length} gallery photo${workSamples.length > 1 ? 's' : ''}`
                                  : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onChangeStaff(name);
                              openBookingWithService(undefined, branchAppointments ? 'book' : 'queue');
                            }}
                            className={`flex-1 py-2.5 text-white text-xs font-extrabold cursor-pointer hover:opacity-90 ${btnRadius}`}
                            style={{ backgroundColor: primaryColor }}
                          >
                            Book with {name.split(/\s+/)[0]}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedProName(name)}
                            className={`px-3.5 py-2.5 border border-slate-200 bg-white text-xs font-bold cursor-pointer hover:border-slate-400 ${btnRadius}`}
                            style={{ color: primaryColor }}
                          >
                            Profile
                          </button>
                          {workSamples.length > 0 && (
                            <button
                              type="button"
                              onClick={() => switchTab('gallery')}
                              className={`px-3.5 py-2.5 border border-slate-200 bg-white text-xs font-bold cursor-pointer hover:border-slate-400 ${btnRadius}`}
                              style={{ color: primaryColor }}
                            >
                              Work
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* PAGE: OFFERS */}
      {storeTab === 'offers' && (
        <div>
          <section className="border-b border-slate-200/70" style={{ backgroundColor: secondaryBg }}>
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-3">
              <p className="text-xs text-slate-500 font-medium">
                <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                  Home
                </button>{' '}
                / <span className="font-semibold" style={{ color: primaryColor }}>Offers</span>
              </p>
              <h1 className={`${fontCls} text-4xl sm:text-5xl font-extrabold`} style={{ color: primaryColor }}>
                {websiteConfig.pageHeaders?.offers?.title?.trim() || (
                  <>Active <span style={{ color: accent }}>offers</span></>
                )}
              </h1>
              <p className="text-base text-slate-600 max-w-2xl">
                {websiteConfig.pageHeaders?.offers?.subtitle?.trim() ||
                  `Exclusive promotions and seasonal packages from ${siteTitle}.`}
              </p>
            </div>
          </section>

          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {offers.map((offer) => (
                <div key={offer.id} className={`p-6 space-y-3 ${cardCls}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-wider" style={{ color: accent }}>
                        {offer.discountLabel}
                      </p>
                      <h3 className={`${fontCls} text-xl font-extrabold mt-1`} style={{ color: primaryColor }}>
                        {offer.title}
                      </h3>
                    </div>
                    <Tag className="w-5 h-5 text-slate-300 shrink-0" />
                  </div>
                  {offer.description && <p className="text-sm text-slate-600">{offer.description}</p>}
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    <span className="text-xs text-slate-500">Valid until {offer.validUntil}</span>
                    {offer.promoCode && (
                      <button
                        type="button"
                        onClick={() => void handleCopyPromo(offer.promoCode)}
                        className={`px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 font-mono text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${btnRadius}`}
                        style={{ color: primaryColor }}
                      >
                        {copiedPromo === offer.promoCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {offer.promoCode}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* PAGE: REVIEWS */}
      {storeTab === 'reviews' && (
        <div>
          <section className="border-b border-slate-200/70" style={{ backgroundColor: secondaryBg }}>
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-3">
                <p className="text-xs text-slate-500 font-medium">
                  <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                    Home
                  </button>{' '}
                  / <span className="font-semibold" style={{ color: primaryColor }}>Reviews</span>
                </p>
                <h1 className={`${fontCls} text-4xl sm:text-5xl font-extrabold`} style={{ color: primaryColor }}>
                  {websiteConfig.pageHeaders?.reviews?.title?.trim() || (
                    <>Customer <span style={{ color: accent }}>reviews</span></>
                  )}
                </h1>
                <p className="text-base text-slate-600 max-w-2xl">
                  {websiteConfig.pageHeaders?.reviews?.subtitle?.trim() ||
                    'Verified feedback linked to real completed visits.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 self-start">
                {avgRating && (
                  <div className={`px-5 py-3 bg-white border border-slate-200/80 inline-flex items-center gap-2.5 ${btnRadius}`}>
                    <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
                    <span className={`${fontCls} text-2xl font-extrabold tabular-nums`} style={{ color: primaryColor }}>
                      {avgRating}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      ({displayedReviews.length} review{displayedReviews.length === 1 ? '' : 's'})
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => openVerifiedReviewModal()}
                  className={`px-5 py-3 text-xs font-extrabold text-white inline-flex items-center gap-2 hover:opacity-90 cursor-pointer ${btnRadius}`}
                  style={{ backgroundColor: accent }}
                >
                  <Star className="w-4 h-4 fill-white" />
                  Write a Review
                </button>
              </div>
            </div>
          </section>

          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
            {displayedReviews.length === 0 ? (
              <div className={`p-10 text-center space-y-3 border-dashed border-slate-300 bg-white ${btnRadius}`}>
                <Star className="w-8 h-8 text-amber-400 mx-auto" />
                <p className={`${fontCls} text-lg font-extrabold`} style={{ color: primaryColor }}>
                  Be the first to review {siteTitle}
                </p>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  No code needed — pick a quick rating and message template, use your phone number, or enter a visit code (<span className="font-mono">SS-</span>, <span className="font-mono">BK-</span>, or <span className="font-mono">OR-</span>) if you have one.
                </p>
                <button
                  type="button"
                  onClick={() => openVerifiedReviewModal()}
                  className={`px-5 py-2.5 text-xs font-extrabold text-white hover:opacity-90 cursor-pointer ${btnRadius}`}
                  style={{ backgroundColor: accent }}
                >
                  Write a Review
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {displayedReviews.map((rev) => {
                  const isVerifiedCode = !rev.verificationType || rev.verificationType === 'verified_code';
                  return (
                  <article key={rev.id} className={`p-6 space-y-3 ${cardCls}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-sm" style={{ color: primaryColor }}>{rev.authorName}</p>
                          {isVerifiedCode ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-[#006e51]">
                              <ShieldCheck className="w-3 h-3" />
                              Verified visit
                            </span>
                          ) : rev.verificationType === 'phone' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-600">
                              <Phone className="w-2.5 h-2.5" />
                              Phone client
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-semibold text-slate-600">
                              Customer review
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">{rev.serviceName} · {rev.branchName}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-amber-600 shrink-0">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        {rev.rating}.0
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                    {rev.businessReply && (
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700">
                        <p className="font-bold mb-0.5" style={{ color: primaryColor }}>{siteTitle} replied:</p>
                        <p>{rev.businessReply}</p>
                      </div>
                    )}
                    {user && !rev.flagged && (
                      <button
                        type="button"
                        onClick={async () => {
                          await flagPublicReview(rev.id, 'Reported by customer from storefront');
                          onReviewFlagged(rev.id);
                        }}
                        className="text-[11px] font-semibold text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        Report review
                      </button>
                    )}
                  </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* PAGE: CONTACT US */}
      {storeTab === 'contact' && (
        <div>
          <section className="border-b border-slate-200/70" style={{ backgroundColor: secondaryBg }}>
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-3">
              <p className="text-xs text-slate-500 font-medium">
                <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                  Home
                </button>{' '}
                / <span className="font-semibold" style={{ color: primaryColor }}>Contact us</span>
              </p>
              <h1 className={`${fontCls} text-4xl sm:text-5xl font-extrabold`} style={{ color: primaryColor }}>
                {websiteConfig.pageHeaders?.contact?.title?.trim() || (
                  <>Contact <span style={{ color: accent }}>us</span></>
                )}
              </h1>
              {websiteConfig.pageHeaders?.contact?.subtitle?.trim() && (
                <p className="text-base text-slate-600 max-w-2xl">
                  {websiteConfig.pageHeaders.contact.subtitle}
                </p>
              )}
            </div>
          </section>

          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Send message via WhatsApp */}
            <form
              onSubmit={handleWhatsAppContactForm}
              className="lg:col-span-6 p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4"
            >
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#0b1526]">
                  Send us a message
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Fill this in and we&apos;ll pick it up on WhatsApp — quick and easy.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Your name</span>
                  <input
                    type="text"
                    value={msgName}
                    onChange={(e) => setMsgName(e.target.value)}
                    placeholder="e.g. Aline"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Phone (optional)</span>
                  <input
                    type="tel"
                    value={msgPhone}
                    onChange={(e) => setMsgPhone(e.target.value)}
                    placeholder="07XX XXX XXX"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Message</span>
                <textarea
                  rows={4}
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  placeholder="Tell us what you'd like — a style, a question, or a booking..."
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
                />
              </label>
              <button
                type="submit"
                disabled={!waDigits}
                className="w-full py-3.5 rounded-full text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-45 cursor-pointer"
                style={{ backgroundColor: accent }}
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send via WhatsApp</span>
              </button>
              <p className="text-[11px] text-slate-500 text-center">
                {waDigits
                  ? 'This opens WhatsApp with your message ready to send.'
                  : 'This salon has not added a WhatsApp number yet.'}
              </p>
            </form>

            {/* Right: Reach us directly */}
            <div className="lg:col-span-6 space-y-4">
              <h2 className="font-display text-2xl font-extrabold text-[#0b1526]">
                Reach us directly
              </h2>

              {contactPhone && (
                <a
                  href={`tel:${contactPhone}`}
                  className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 flex items-center gap-4 transition-colors"
                >
                  <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: `${accent}15`, color: accent }}>
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Call us</p>
                    <p className="font-mono text-sm font-bold text-[#0b1526]">{contactPhone}</p>
                  </div>
                </a>
              )}

              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  className="p-4 rounded-2xl bg-white border flex items-center gap-4 transition-colors"
                  style={{ borderColor: `${accent}50` }}
                >
                  <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: `${accent}15`, color: accent }}>
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">WhatsApp</p>
                    <p className="text-sm font-bold text-[#0b1526]">Chat with us</p>
                  </div>
                </a>
              )}

              <a
                href={mapsHref}
                target="_blank"
                rel="noreferrer"
                className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 flex items-center gap-4 transition-colors"
              >
                <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: `${accent}15`, color: accent }}>
                  <Navigation className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Visit us</p>
                  <p className="text-sm font-bold text-[#0b1526]">
                    {[selectedBranch?.address, selectedBranch?.district || business.primaryDistrict]
                      .filter(Boolean)
                      .join(' · ') || 'Kigali, Rwanda'}
                  </p>
                </div>
              </a>

              {selectedBranch?.hours && (
                <div className="p-5 rounded-2xl bg-white border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Clock className="w-4 h-4" style={{ color: accent }} />
                    <span>Opening hours ({selectedBranch.name})</span>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {DAY_LABELS.map(({ key, label }) => {
                      const d = selectedBranch.hours?.[key];
                      const isToday = key === todayWeekday;
                      return (
                        <div key={key} className={`py-1.5 flex items-center justify-between ${isToday ? 'font-bold text-[#0b1526]' : 'text-slate-600'}`}>
                          <span>{label}</span>
                          <span className="font-mono tabular-nums">
                            {d?.closed ? 'Closed' : d ? `${d.open} – ${d.close}` : '—'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {business.bookingPolicy && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                  <p className="font-bold text-[#0b1526] mb-1">Booking &amp; cancellation policy</p>
                  <p>{business.bookingPolicy}</p>
                </div>
              )}

              {mapEmbedUrl && (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 h-60">
                  <iframe
                    src={mapEmbedUrl}
                    title={`${business.name} map preview`}
                    className="w-full h-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {business.instagramUrl && (
                  <a href={business.instagramUrl} target="_blank" rel="noreferrer" className="px-3.5 py-2 rounded-full border border-slate-200 bg-white text-xs font-bold text-[#0b1526] inline-flex items-center gap-1.5">
                    <Instagram className="w-4 h-4" /> Instagram
                  </a>
                )}
                {business.facebookUrl && (
                  <a href={business.facebookUrl} target="_blank" rel="noreferrer" className="px-3.5 py-2 rounded-full border border-slate-200 bg-white text-xs font-bold text-[#0b1526] inline-flex items-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5" /> Facebook
                  </a>
                )}
                {business.tiktokUrl && (
                  <a href={business.tiktokUrl} target="_blank" rel="noreferrer" className="px-3.5 py-2 rounded-full border border-slate-200 bg-white text-xs font-bold text-[#0b1526] inline-flex items-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5" /> TikTok
                  </a>
                )}
                {business.website && (
                  <a href={business.website} target="_blank" rel="noreferrer" className="px-3.5 py-2 rounded-full border border-slate-200 bg-white text-xs font-bold text-[#0b1526] inline-flex items-center gap-1.5">
                    <ExternalLink className="w-3.5 h-3.5" /> Website
                  </a>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* PAGE: DEDICATED FULL-PAGE /booking EXPERIENCE */}
      {storeTab === 'booking' && (
        <div className="pb-16">
          <section className="border-b border-slate-200/70" style={{ backgroundColor: secondaryBg }}>
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-2.5">
              <p className="text-xs text-slate-500 font-medium">
                <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                  Home
                </button>{' '}
                / <span className="font-semibold" style={{ color: primaryColor }}>Book an Appointment</span>
              </p>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className={`${fontCls} text-3xl sm:text-4xl font-extrabold`} style={{ color: primaryColor }}>
                    Book your visit at{' '}
                    <span className={hasGradient ? 'bg-clip-text text-transparent' : ''} style={hasGradient ? { backgroundImage: brandGradient } : { color: accent }}>
                      {siteTitle}
                    </span>
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Pick your service, choose a time slot, and add inspiration photos if helpful.
                  </p>
                </div>
                {branchWalkIns && (
                  <button
                    type="button"
                    onClick={() => openBookingWithService(undefined, 'queue')}
                    className={`px-4 py-2 text-xs font-bold bg-white border border-slate-300 inline-flex items-center gap-1.5 hover:border-slate-500 cursor-pointer shrink-0 ${btnRadius}`}
                    style={{ color: primaryColor }}
                  >
                    <Ticket className="w-3.5 h-3.5" style={{ color: accent }} />
                    Prefer to walk in today? Join live queue
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
            {createdCode?.kind === 'book' ? (
              <div className="max-w-xl mx-auto p-7 sm:p-9 rounded-3xl bg-white border border-emerald-200 shadow-lg text-center space-y-5">
                <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#006e51] mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h2 className={`${fontCls} text-2xl font-extrabold text-[#0b1526]`}>
                    Appointment confirmed!
                  </h2>
                  <p className="text-xs text-slate-600">
                    Save your booking code below to track status or share with {business.name}.
                  </p>
                </div>
                <p className="font-mono text-3xl font-extrabold tracking-wider text-[#006e51] bg-emerald-50 border border-emerald-200 rounded-2xl py-3">
                  {createdCode.code}
                </p>

                {depositPolicy?.enabled && !consultationMode && computedDeposit > 0 && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-left space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                        Deposit to secure your chair
                      </p>
                      <span className="font-mono text-sm font-extrabold text-amber-950">
                        {formatCurrencyAmount(computedDeposit, business.currency)}
                      </span>
                    </div>
                    {(depositPolicy.momoNumber || contactPhone) && (
                      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-amber-200">
                        <div>
                          <p className="text-[10px] font-bold uppercase text-slate-500">MoMo / Airtel Number</p>
                          <p className="font-mono text-sm font-bold text-[#0b1526]">
                            {depositPolicy.momoNumber || contactPhone}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyMomo()}
                          className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-[11px] font-bold text-amber-950 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          {copiedMomo ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    )}
                    {depositPolicy.note && (
                      <p className="text-[11px] text-amber-900 leading-relaxed">{depositPolicy.note}</p>
                    )}
                    <p className="text-[10px] text-amber-800/90 leading-relaxed">
                      Send the deposit via Mobile Money, then tap WhatsApp below to send your confirmation proof. (Automated in-app MoMo prompt unlocks once the salon connects a payment gateway API.)
                    </p>
                  </div>
                )}

                <div className="space-y-2.5 pt-1">
                  {(() => {
                    const confirmWa = buildWhatsAppUrl(
                      business.whatsappPhone || contactPhone,
                      `Hello ${business.name}, I just booked appointment ${createdCode.code} for ${consultationMode ? `Free consultation (${depositPolicy?.freeConsultationMinutes ?? 15} min)` : summary.combinedName} on ${bookingDate} at ${bookingTime}${selectedBranch ? ` (${selectedBranch.name})` : ''}.${depositPolicy?.enabled && !consultationMode && computedDeposit > 0 ? ` I am sending the deposit of ${formatCurrencyAmount(computedDeposit, business.currency)} now.` : ''} Please confirm!`,
                    );
                    if (!confirmWa) return null;
                    return (
                      <a
                        href={confirmWa}
                        target="_blank"
                        rel="noreferrer"
                        className={`w-full py-3.5 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95 ${btnRadius}`}
                        style={{ background: brandGradient }}
                      >
                        <MessageCircle className="w-4 h-4" />
                        {depositPolicy?.enabled && !consultationMode && computedDeposit > 0
                          ? 'Send payment proof on WhatsApp'
                          : 'Send confirmation on WhatsApp'}
                      </a>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => onTrackCode(createdCode.code)}
                    className={`w-full py-3 bg-[#0b1526] text-white text-xs font-bold cursor-pointer ${btnRadius}`}
                  >
                    Track live status
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left Column: 01, 02, 03 */}
                <div className="lg:col-span-8 space-y-6">
                  {/* Step 01: Services */}
                  <div className={`p-5 sm:p-7 space-y-5 ${cardCls}`}>
                    <div className="flex items-start gap-3">
                      <span
                        className="w-8 h-8 rounded-full text-white font-mono text-xs font-extrabold flex items-center justify-center shrink-0"
                        style={{ background: brandGradient }}
                      >
                        01
                      </span>
                      <div>
                        <h2 className={`${fontCls} text-xl font-extrabold`} style={{ color: primaryColor }}>
                          What can we do for you?
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Select one or more services, or start with a quick consultation.
                        </p>
                      </div>
                    </div>

                    {depositPolicy?.freeConsultationEnabled && (
                      <button
                        type="button"
                        onClick={() => onChangeConsultationMode?.(!consultationMode)}
                        className={`w-full p-4 rounded-2xl border-2 text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                          consultationMode
                            ? 'bg-emerald-50/70 border-[#006e51]'
                            : 'bg-slate-50 border-dashed border-slate-300 hover:border-slate-400'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <p className="text-sm font-extrabold text-[#0b1526]">
                            Not sure yet? Book a free {depositPolicy.freeConsultationMinutes ?? 15}-min consultation
                          </p>
                          <p className="text-xs text-slate-600">
                            Chat with our team first so we can recommend the best style and exact price.
                          </p>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
                            consultationMode ? 'bg-[#006e51] text-white' : 'bg-white border border-slate-300 text-slate-700'
                          }`}
                        >
                          {consultationMode ? 'Selected' : 'Free'}
                        </span>
                      </button>
                    )}

                    {serviceCategories.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setBookingCatFilter('all')}
                          className={`px-3 py-1.5 text-xs font-bold cursor-pointer ${btnRadius} ${
                            bookingCatFilter === 'all' ? 'text-white' : 'bg-slate-100 text-slate-700'
                          }`}
                          style={bookingCatFilter === 'all' ? { backgroundColor: primaryColor } : undefined}
                        >
                          All ({branchServices.length})
                        </button>
                        {serviceCategories.map(([cat, count]) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setBookingCatFilter(cat)}
                            className={`px-3 py-1.5 text-xs font-bold cursor-pointer ${btnRadius} ${
                              bookingCatFilter === cat ? 'text-white' : 'bg-slate-100 text-slate-700'
                            }`}
                            style={bookingCatFilter === cat ? { backgroundColor: primaryColor } : undefined}
                          >
                            {cat} ({count})
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(bookingCatFilter === 'all'
                        ? branchServices
                        : branchServices.filter((s) => (s.category || 'Services') === bookingCatFilter)
                      ).map((svc) => {
                        const selected = !consultationMode && selectedServiceIds.includes(svc.id);
                        return (
                          <button
                            key={svc.id}
                            type="button"
                            onClick={() => {
                              onChangeConsultationMode?.(false);
                              onToggleService(svc.id);
                            }}
                            className={`p-3.5 rounded-2xl border-2 text-left flex items-center gap-3 transition-all cursor-pointer ${
                              selected ? 'bg-slate-50 shadow-xs' : 'bg-white border-slate-200 hover:border-slate-300'
                            }`}
                            style={selected ? { borderColor: accent } : undefined}
                          >
                            {svc.imageUrl ? (
                              <img
                                src={svc.imageUrl}
                                alt={svc.name}
                                referrerPolicy="no-referrer"
                                className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-100"
                              />
                            ) : (
                              <div className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: secondaryBg, color: accent }}>
                                <Scissors className="w-5 h-5" />
                              </div>
                            )}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-extrabold text-[#0b1526] truncate">{svc.name}</p>
                              <p className="text-[11px] text-slate-500">{formatDurationLabel(svc.durationMinutes)}</p>
                              {showPrices && (
                                <p className="text-xs font-extrabold tabular-nums mt-0.5" style={{ color: accent }}>
                                  {formatServicePrice(svc, currencyLabel)}
                                </p>
                              )}
                            </div>
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                selected ? 'text-white' : 'border border-slate-300 text-transparent'
                              }`}
                              style={selected ? { background: brandGradient } : undefined}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 02: Date & Time */}
                  <div className={`p-5 sm:p-7 space-y-5 ${cardCls}`}>
                    <div className="flex items-start gap-3">
                      <span
                        className="w-8 h-8 rounded-full text-white font-mono text-xs font-extrabold flex items-center justify-center shrink-0"
                        style={{ background: brandGradient }}
                      >
                        02
                      </span>
                      <div>
                        <h2 className={`${fontCls} text-xl font-extrabold`} style={{ color: primaryColor }}>
                          When works for you?
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Choose a branch, preferred specialist, date, and open time slot.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {business.branches.length > 1 && (
                        <label className="block">
                          <span className="text-xs font-bold text-slate-700">Branch</span>
                          <select
                            value={selectedBranch?.id ?? ''}
                            onChange={(e) => onChangeBranch(e.target.value)}
                            className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                          >
                            {business.branches.map((b) => (
                              <option key={b.id} value={b.id}>{b.name} — {b.district}</option>
                            ))}
                          </select>
                        </label>
                      )}
                      <label className="block">
                        <span className="text-xs font-bold text-slate-700">
                          Preferred specialist {requireStaff ? '*' : '(optional)'}
                        </span>
                        <select
                          value={preferredStaff}
                          onChange={(e) => onChangeStaff(e.target.value)}
                          className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                        >
                          <option value="">{requireStaff ? 'Select a specialist...' : 'Any available specialist'}</option>
                          {business.staffNames.map((n) => (
                            <option key={n} value={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    {/* Horizontal 12-day visual date strip */}
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-700 block">Choose a day</span>
                      <div className="flex gap-2 overflow-x-auto pb-2">
                        {upcomingDays.map((day) => {
                          const active = bookingDate === day.key;
                          return (
                            <button
                              key={day.key}
                              type="button"
                              disabled={day.closed}
                              onClick={() => onChangeBookingDate(day.key)}
                              className={`min-w-[68px] py-2.5 px-2 rounded-2xl border text-center shrink-0 transition-all cursor-pointer ${
                                active
                                  ? 'text-white border-transparent shadow-sm'
                                  : day.closed
                                    ? 'bg-slate-50 border-slate-200 text-slate-300 cursor-not-allowed'
                                    : 'bg-white border-slate-200 text-slate-800 hover:border-slate-400'
                              }`}
                              style={active ? { background: brandGradient } : undefined}
                            >
                              <p className={`text-[10px] font-bold uppercase ${active ? 'text-white/85' : 'text-slate-500'}`}>
                                {day.weekdayShort}
                              </p>
                              <p className="font-mono text-lg font-extrabold leading-tight my-0.5">{day.dayNum}</p>
                              <p className={`text-[10px] font-semibold ${active ? 'text-white/80' : 'text-slate-400'}`}>
                                {day.closed ? 'Closed' : day.monthShort}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Morning / Afternoon / Evening time slot buckets */}
                    <div className="space-y-3">
                      <span className="text-xs font-bold text-slate-700 block">Available time slots</span>
                      {slotsLoading ? (
                        <p className="text-xs text-slate-500 py-2">Checking live schedule...</p>
                      ) : (() => {
                        const interval = selectedBranch?.slotIntervalMinutes || 30;
                        const staffKey = normalizeStaffKey(preferredStaff || 'any');
                        const weekday = getWeekdayKey(bookingDate || todayKey);
                        const dayHours = selectedBranch?.hours?.[weekday];
                        const durationForSlots = consultationMode
                          ? depositPolicy?.freeConsultationMinutes ?? 15
                          : summary.totalDurationMinutes;
                        const slots = generateAvailableSlots(
                          dayHours?.closed ? '09:00' : dayHours?.open ?? '08:00',
                          dayHours?.closed ? '09:00' : dayHours?.close ?? '20:00',
                          interval,
                          durationForSlots,
                        );
                        const lockedSet = new Set(
                          slotLocks.filter((l) => l.staffKey === staffKey).map((l) => l.bucketTime),
                        );
                        if (dayHours?.closed || slots.length === 0) {
                          return <p className="text-xs text-red-600 font-semibold">Closed on this day. Pick another date above.</p>;
                        }
                        const groups = [
                          { label: 'Morning', items: slots.filter((s) => Number(s.slice(0, 2)) < 12) },
                          { label: 'Afternoon', items: slots.filter((s) => { const h = Number(s.slice(0, 2)); return h >= 12 && h < 17; }) },
                          { label: 'Evening', items: slots.filter((s) => Number(s.slice(0, 2)) >= 17) },
                        ].filter((g) => g.items.length > 0);
                        return (
                          <div className="space-y-3">
                            {groups.map((grp) => (
                              <div key={grp.label} className="space-y-1.5">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{grp.label}</p>
                                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
                                  {grp.items.map((slot) => {
                                    const needed = getSlotBuckets(slot, durationForSlots);
                                    const blocked = needed.some((b) => lockedSet.has(b));
                                    const active = bookingTime === slot;
                                    return (
                                      <button
                                        key={slot}
                                        type="button"
                                        disabled={blocked}
                                        onClick={() => onChangeBookingTime(slot)}
                                        className={`py-2.5 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
                                          active
                                            ? 'text-white border-transparent shadow-xs'
                                            : blocked
                                              ? 'bg-slate-100 text-slate-300 border-slate-100 line-through cursor-not-allowed'
                                              : 'bg-white text-slate-800 border-slate-200 hover:border-slate-400'
                                        }`}
                                        style={active ? { background: brandGradient } : undefined}
                                      >
                                        {slot}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Step 03: Details + Notes + Reference Photos */}
                  <div className={`p-5 sm:p-7 space-y-5 ${cardCls}`}>
                    <div className="flex items-start gap-3">
                      <span
                        className="w-8 h-8 rounded-full text-white font-mono text-xs font-extrabold flex items-center justify-center shrink-0"
                        style={{ background: brandGradient }}
                      >
                        03
                      </span>
                      <div>
                        <h2 className={`${fontCls} text-xl font-extrabold`} style={{ color: primaryColor }}>
                          Your details
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          We&apos;ll send your confirmation code right after you submit.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-xs font-bold text-slate-700">Full name *</span>
                        <input
                          type="text"
                          value={custName}
                          onChange={(e) => onChangeCustName(e.target.value)}
                          placeholder="Your full name"
                          className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-bold text-slate-700">Phone / WhatsApp *</span>
                        <input
                          type="tel"
                          value={custPhone}
                          onChange={(e) => onChangeCustPhone(e.target.value)}
                          placeholder="0788 000 000"
                          className="mt-1 w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl bg-white"
                        />
                      </label>
                    </div>

                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">Notes (optional)</span>
                      <textarea
                        rows={3}
                        value={bookingNotes}
                        onChange={(e) => onChangeBookingNotes?.(e.target.value)}
                        placeholder="Hair length, preferred color, allergies, or anything your stylist should know..."
                        className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                      />
                    </label>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700">
                          Reference photos (optional · max 5)
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {referencePhotos.length}/5
                        </span>
                      </div>
                      <label className="flex flex-col items-center justify-center gap-1.5 border-2 border-dashed border-slate-300 hover:border-slate-400 rounded-2xl p-5 bg-slate-50/70 cursor-pointer text-center">
                        <Upload className="w-5 h-5" style={{ color: accent }} />
                        <span className="text-xs font-bold text-slate-800">
                          {refUploading ? 'Compressing photos...' : 'Upload inspiration photos'}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Show your stylist the exact look you want (JPG, PNG, WebP)
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={refUploading || referencePhotos.length >= 5}
                          onChange={(e) => {
                            void handleReferencePhotoUpload(e.target.files);
                            e.currentTarget.value = '';
                          }}
                          className="sr-only"
                        />
                      </label>
                      {refError && <p className="text-xs font-semibold text-red-600">{refError}</p>}
                      {referencePhotos.length > 0 && (
                        <div className="flex flex-wrap gap-2.5 pt-1">
                          {referencePhotos.map((url, idx) => (
                            <div key={idx} className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                              <img src={url} alt={`Reference ${idx + 1}`} className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() => onChangeReferencePhotos?.(referencePhotos.filter((_, i) => i !== idx))}
                                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                                aria-label="Remove photo"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Column: Sticky Booking Summary */}
                <aside className="lg:col-span-4 lg:sticky lg:top-24">
                  <div className={`p-6 space-y-4 ${cardCls}`}>
                    <h3 className={`${fontCls} text-lg font-extrabold`} style={{ color: primaryColor }}>
                      Booking summary
                    </h3>
                    <div className="space-y-2.5 text-xs border-b border-slate-100 pb-4">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-slate-500">Service</span>
                        <span className="font-bold text-right text-[#0b1526]">
                          {consultationMode
                            ? `Free consultation (${depositPolicy?.freeConsultationMinutes ?? 15}m)`
                            : summary.combinedName || 'Select a service'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Duration</span>
                        <span className="font-semibold text-[#0b1526]">
                          {formatDurationLabel(consultationMode ? (depositPolicy?.freeConsultationMinutes ?? 15) : summary.totalDurationMinutes)}
                        </span>
                      </div>
                      {selectedBranch && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">Branch</span>
                          <span className="font-semibold text-[#0b1526]">{selectedBranch.name}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Specialist</span>
                        <span className="font-semibold text-[#0b1526]">{preferredStaff || 'Any available'}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">When</span>
                        <span className="font-mono font-bold text-[#0b1526]">{bookingDate} · {bookingTime}</span>
                      </div>
                      {referencePhotos.length > 0 && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">Photos</span>
                          <span className="font-semibold text-[#006e51]">{referencePhotos.length} attached</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-600">Total</span>
                      <span className={`${fontCls} text-2xl font-extrabold tabular-nums`} style={{ color: primaryColor }}>
                        {consultationMode
                          ? 'Free'
                          : showPrices
                            ? formatCurrencyAmount(summary.totalPriceRwf, business.currency)
                            : 'Ask price'}
                      </span>
                    </div>

                    {depositPolicy?.enabled && !consultationMode && computedDeposit > 0 && (
                      <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-1 text-xs">
                        <div className="flex items-center justify-between font-bold text-amber-950">
                          <span>Deposit due after booking</span>
                          <span className="font-mono">{formatCurrencyAmount(computedDeposit, business.currency)}</span>
                        </div>
                        <p className="text-[11px] text-amber-800 leading-relaxed">
                          MoMo / Airtel payment instructions and WhatsApp confirmation appear right after you submit.
                        </p>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={submitting || !custName.trim() || (requireStaff && !preferredStaff) || (!consultationMode && summary.list.length === 0)}
                      onClick={onSubmit}
                      className={`w-full py-3.5 text-white text-sm font-extrabold shadow-md hover:opacity-95 disabled:opacity-45 cursor-pointer ${btnRadius}`}
                      style={{ background: brandGradient }}
                    >
                      {submitting ? 'Confirming...' : 'Confirm appointment'}
                    </button>

                    {business.bookingPolicy && (
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        {business.bookingPolicy}
                      </p>
                    )}
                  </div>
                </aside>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Multi-Column Salon Footer (Dark or Light) — Unified SokoStyle Type Scale */}
      <footer
        className={`mt-16 border-t ${
          isDarkFooter
            ? 'border-white/10 text-slate-300'
            : 'bg-white border-slate-200 text-slate-600'
        }`}
        style={isDarkFooter ? { backgroundColor: isDarkTheme ? '#09090b' : '#0b1526' } : undefined}
      >
        <div className="max-w-[1280px] mx-auto px-6 pt-14 pb-24 md:pb-16 sm:pt-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
            {/* Brand */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-full overflow-hidden border border-white/15 flex items-center justify-center text-white font-display font-extrabold text-sm shrink-0"
                  style={{ background: brandGradient }}
                >
                  {effectiveLogo && !logoFailed ? (
                    <img
                      src={effectiveLogo}
                      alt={`${siteTitle} logo`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover bg-white"
                    />
                  ) : (
                    siteTitle.slice(0, 2).toUpperCase()
                  )}
                </div>
                <span
                  className={`${fontCls} font-extrabold text-lg tracking-tight ${isDarkFooter ? 'text-white' : ''}`}
                  style={isDarkFooter ? undefined : { color: primaryColor }}
                >
                  {siteTitle}
                </span>
              </div>
              <p className={`text-[15px] leading-relaxed max-w-[280px] ${isDarkFooter ? 'text-slate-400' : 'text-slate-500'}`}>
                {websiteConfig.footerTagline?.trim() ||
                  business.description ||
                  `${business.category.replace(/_/g, ' ')} serving ${selectedBranch?.district || business.primaryDistrict}. Book online or walk in with transparent ${currencyLabel} pricing.`}
              </p>
              {(business.instagramUrl || business.facebookUrl || business.tiktokUrl) && (
                <div className="flex flex-wrap items-center gap-4 pt-1 text-[15px] font-medium">
                  {business.instagramUrl && (
                    <a
                      href={business.instagramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`transition-colors ${
                        isDarkFooter ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-[#0b1526]'
                      }`}
                    >
                      Instagram
                    </a>
                  )}
                  {business.facebookUrl && (
                    <a
                      href={business.facebookUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`transition-colors ${
                        isDarkFooter ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-[#0b1526]'
                      }`}
                    >
                      Facebook
                    </a>
                  )}
                  {business.tiktokUrl && (
                    <a
                      href={business.tiktokUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`transition-colors ${
                        isDarkFooter ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-[#0b1526]'
                      }`}
                    >
                      TikTok
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Services */}
            <div className="space-y-4">
              <h3 className={`text-xs font-extrabold uppercase tracking-[0.08em] ${isDarkFooter ? 'text-white' : 'text-[#0b1526]'}`}>
                Services
              </h3>
              <ul className="space-y-3">
                {serviceCategories.slice(0, 6).map(([cat]) => (
                  <li key={cat}>
                    <button
                      type="button"
                      onClick={() => {
                        setServiceCatFilter(cat);
                        switchTab('services');
                      }}
                      className={`text-left text-[15px] font-medium transition-colors cursor-pointer ${
                        isDarkFooter ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-[#0b1526]'
                      }`}
                    >
                      {cat}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Explore */}
            <div className="space-y-4">
              <h3 className={`text-xs font-extrabold uppercase tracking-[0.08em] ${isDarkFooter ? 'text-white' : 'text-[#0b1526]'}`}>
                Explore
              </h3>
              <ul className="space-y-3">
                {navItems.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => switchTab(item.id)}
                      className={`text-left text-[15px] font-medium transition-colors cursor-pointer ${
                        isDarkFooter ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-[#0b1526]'
                      }`}
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Visit & Book */}
            <div className="space-y-4">
              <h3 className={`text-xs font-extrabold uppercase tracking-[0.08em] ${isDarkFooter ? 'text-white' : 'text-[#0b1526]'}`}>
                Visit &amp; Book
              </h3>
              <div className={`space-y-2.5 text-[15px] leading-relaxed ${isDarkFooter ? 'text-slate-400' : 'text-slate-600'}`}>
                <p>
                  {[selectedBranch?.name, selectedBranch?.address, selectedBranch?.district || business.primaryDistrict]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <p>{openStatusLabel}</p>
                {contactPhone && (
                  <p className="font-mono tabular-nums">
                    <a
                      href={`tel:${contactPhone}`}
                      className={`transition-colors hover:underline ${isDarkFooter ? 'text-slate-300 hover:text-white' : 'text-slate-800'}`}
                    >
                      {contactPhone}
                    </a>
                  </p>
                )}
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => openBookingWithService(undefined, branchAppointments ? 'book' : 'queue')}
                  className={`px-6 py-3 text-[15px] font-bold text-white cursor-pointer hover:opacity-95 transition-opacity ${btnRadius}`}
                  style={{ background: brandGradient }}
                >
                  {branchAppointments ? 'Book an appointment' : 'Join walk-in queue'}
                </button>
              </div>
            </div>
          </div>

          <div
            className={`mt-12 pt-7 border-t flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm ${
              isDarkFooter ? 'border-slate-800/90 text-slate-400' : 'border-slate-200 text-slate-500'
            }`}
          >
            <p>
              © {new Date().getFullYear()} <strong className={isDarkFooter ? 'text-white' : 'text-[#0b1526]'}>{siteTitle}</strong>. All rights reserved.
            </p>
            <p>
              Powered by <strong className={isDarkFooter ? 'text-white' : 'text-[#0b1526]'}>SokoStyle</strong>
            </p>
          </div>
        </div>
      </footer>

      {/* Native App-Style Mobile Bottom Navigation scoped to this salon */}
      <MobileBottomNav
        items={salonBottomNavItems}
        accentColor={accent}
        accentTextColor={accentTextColor}
        dark={isDarkTheme}
        floatingDock={Boolean(activeTpl.floatingBottomDock)}
        ariaLabel={`${business.name} mobile navigation`}
      />

      {/* Floating WhatsApp Shortcut */}
      {waHref && typeof document !== 'undefined' && createPortal(
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          aria-label={`Message ${business.name} on WhatsApp`}
          className="fixed bottom-[calc(82px+env(safe-area-inset-bottom,0px))] md:bottom-6 right-4 z-[43] w-13 h-13 rounded-full shadow-xl flex items-center justify-center hover:scale-105 transition-transform"
          style={{ backgroundColor: accent, color: accentTextColor }}
        >
          <MessageCircle className="w-6 h-6" />
        </a>,
        document.body,
      )}

      {/* Slide-over Shopping Cart Drawer */}
      {cartOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping bag">
          <div className="fixed inset-0 bg-[#0b1526]/45 backdrop-blur-[2px]" onClick={() => setCartOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-[#0b1526]">
                Shopping bag ({cartCount})
              </h2>
              <button type="button" onClick={() => setCartOpen(false)} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer" aria-label="Close bag">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {orderConfirmation ? (
                <div className="p-5 rounded-2xl bg-[#ecfdf5] border border-[#a7f3d0] text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-[#006e51] mx-auto" />
                  <p className="font-display text-lg font-extrabold text-[#0b1526]">Order received</p>
                  <p className="font-mono text-2xl font-extrabold tracking-wider text-[#006e51]">
                    {orderConfirmation.orderCode}
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Your order for <strong>{formatCurrencyAmount(orderConfirmation.subtotalRwf, business.currency)}</strong> has been sent to {business.name}. The salon will confirm availability and payment directly before fulfillment.
                  </p>
                  {waDigits && (
                    <button
                      type="button"
                      onClick={() =>
                        handleWhatsAppCartFollowUp(
                          orderConfirmation.orderCode,
                          orderConfirmation.subtotalRwf,
                          orderConfirmation.summaryLines,
                        )
                      }
                      className={`w-full py-3 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer ${btnRadius}`}
                      style={{ backgroundColor: accent }}
                    >
                      <MessageCircle className="w-4 h-4" />
                      Notify salon on WhatsApp
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setOrderConfirmation(null);
                      setCartOpen(false);
                    }}
                    className={`w-full py-2.5 border border-slate-300 bg-white text-xs font-bold text-[#0b1526] cursor-pointer ${btnRadius}`}
                  >
                    Done
                  </button>
                </div>
              ) : cartItems.length === 0 ? (
                <div className="text-center py-12 text-sm text-slate-500">
                  <ShoppingBag className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                  Your bag is empty.
                </div>
              ) : (
                <>
                  {cartItems.map(({ product, qty }) => (
                    <div key={product.id} className="flex gap-3 p-3 rounded-2xl border border-slate-200">
                      {product.imageUrl ? (
                        <img src={product.imageUrl} alt={product.name} referrerPolicy="no-referrer" className="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-100" />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 text-slate-300">
                          <ShoppingBag className="w-6 h-6" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm text-[#0b1526] truncate">{product.name}</p>
                        <p className="text-xs font-mono font-bold mt-0.5" style={{ color: accent }}>
                          {formatCurrencyAmount(product.priceRwf * qty, business.currency)}
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <button type="button" onClick={() => setCartQty(product.id, qty - 1)} className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center cursor-pointer"><Minus className="w-3 h-3" /></button>
                          <span className="font-mono text-xs font-bold tabular-nums w-5 text-center">{qty}</span>
                          <button type="button" onClick={() => addToCart(product.id, product.stockQty)} disabled={qty >= product.stockQty} className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center disabled:opacity-40 cursor-pointer"><Plus className="w-3 h-3" /></button>
                          <button type="button" onClick={() => setCartQty(product.id, 0)} className="ml-auto p-1 text-slate-400 hover:text-red-600 cursor-pointer" aria-label="Remove"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                    </div>
                  ))}

                  <div className="space-y-3 pt-3 border-t border-slate-200">
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setCartFulfillment('pickup')}
                        className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                          cartFulfillment === 'pickup' ? 'bg-white shadow-xs text-[#0b1526]' : 'text-slate-600'
                        }`}
                      >
                        Branch pickup
                      </button>
                      <button
                        type="button"
                        onClick={() => setCartFulfillment('delivery')}
                        className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                          cartFulfillment === 'delivery' ? 'bg-white shadow-xs text-[#0b1526]' : 'text-slate-600'
                        }`}
                      >
                        Delivery
                      </button>
                    </div>

                    <input type="text" value={cartName} onChange={(e) => setCartName(e.target.value)} placeholder="Your full name *" className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl" />
                    <input type="tel" value={cartPhone} onChange={(e) => setCartPhone(e.target.value)} placeholder="Phone / WhatsApp *" className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl" />

                    {cartFulfillment === 'delivery' && (
                      <input type="text" value={cartAddress} onChange={(e) => setCartAddress(e.target.value)} placeholder="Delivery address / landmark *" className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl" />
                    )}

                    <label className="block">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Preferred payment</span>
                      <select
                        value={cartPayment}
                        onChange={(e) => setCartPayment(e.target.value as PaymentMethod)}
                        className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                      >
                        <option value="mtn_momo">MTN MoMo (confirm with salon)</option>
                        <option value="airtel_money">Airtel Money (confirm with salon)</option>
                        <option value="cash">Cash on pickup / delivery</option>
                        <option value="card">Card in person</option>
                        <option value="bank_transfer">Bank transfer</option>
                      </select>
                    </label>

                    <input type="text" value={cartNote} onChange={(e) => setCartNote(e.target.value)} placeholder="Notes (optional)" className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl" />

                    {orderError && (
                      <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                        {orderError}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>

            {!orderConfirmation && cartItems.length > 0 && (
              <div className="p-5 border-t border-slate-200 space-y-3 bg-slate-50 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-600">Total</span>
                  <span className="font-display text-xl font-extrabold tabular-nums text-[#0b1526]">
                    {formatCurrencyAmount(cartTotalRwf, business.currency)}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={orderSubmitting}
                  onClick={() => void handlePlaceOrder()}
                  className={`w-full py-3.5 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-45 cursor-pointer ${btnRadius}`}
                  style={{ backgroundColor: accent }}
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{orderSubmitting ? 'Placing order...' : 'Place order'}</span>
                </button>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}

      {/* Slide-over Booking / Walk-in Queue Drawer */}
      {bookingDrawerOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Book or join queue">
          <div className="fixed inset-0 bg-[#0b1526]/45 backdrop-blur-[2px]" onClick={() => setBookingDrawerOpen(false)} />
          <div className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-[#0b1526]">
                {flowMode === 'book' ? 'Book an appointment' : 'Join walk-in queue'}
              </h2>
              <button type="button" onClick={() => setBookingDrawerOpen(false)} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {branchWalkIns && branchAppointments && (
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => onChangeFlowMode('book')}
                    className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${flowMode === 'book' ? 'bg-white shadow-xs text-[#0b1526]' : 'text-slate-600'}`}
                  >
                    Book appointment
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeFlowMode('queue')}
                    className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${flowMode === 'queue' ? 'bg-white shadow-xs text-[#0b1526]' : 'text-slate-600'}`}
                  >
                    Walk-in queue
                  </button>
                </div>
              )}

              {createdCode ? (
                <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-[#006e51] mx-auto" />
                  <p className="font-display text-lg font-extrabold text-[#0b1526]">
                    {createdCode.kind === 'book' ? 'Appointment confirmed' : 'You are in the queue'}
                  </p>
                  <p className="font-mono text-2xl font-extrabold tracking-wider text-[#006e51]">
                    {createdCode.code}
                  </p>
                  {createdCode.kind === 'book' && depositPolicy?.enabled && !consultationMode && computedDeposit > 0 && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-left space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-amber-950">
                        <span>Deposit required</span>
                        <span className="font-mono">{formatCurrencyAmount(computedDeposit, business.currency)}</span>
                      </div>
                      {(depositPolicy.momoNumber || contactPhone) && (
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 text-xs">
                          <span className="font-mono font-bold text-[#0b1526]">{depositPolicy.momoNumber || contactPhone}</span>
                          <button
                            type="button"
                            onClick={() => void handleCopyMomo()}
                            className="font-bold text-amber-900 cursor-pointer"
                          >
                            {copiedMomo ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      )}
                      <p className="text-[10px] text-amber-800 leading-relaxed">
                        Send the deposit via Mobile Money and tap WhatsApp below to send your proof.
                      </p>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setBookingDrawerOpen(false);
                      onTrackCode(createdCode.code);
                    }}
                    className="w-full py-3 rounded-full bg-[#0b1526] text-white text-xs font-bold cursor-pointer"
                  >
                    Track live status
                  </button>
                  {(() => {
                    const confirmWa = buildWhatsAppUrl(
                      business.whatsappPhone || contactPhone,
                      createdCode.kind === 'book'
                        ? `Hello ${business.name}, I just booked appointment ${createdCode.code}${summary.combinedName ? ` for ${summary.combinedName}` : ''}${bookingDate ? ` on ${bookingDate}` : ''}${bookingTime ? ` at ${bookingTime}` : ''}${selectedBranch ? ` (${selectedBranch.name})` : ''}.${depositPolicy?.enabled && !consultationMode && computedDeposit > 0 ? ` Deposit due: ${formatCurrencyAmount(computedDeposit, business.currency)}.` : ''} Please confirm!`
                        : `Hello ${business.name}, I just joined your walk-in queue with ticket ${createdCode.code}${summary.combinedName ? ` for ${summary.combinedName}` : ''}${selectedBranch ? ` (${selectedBranch.name})` : ''}.`,
                    );
                    if (!confirmWa) return null;
                    return (
                      <a
                        href={confirmWa}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-3 rounded-full border border-[#a7f3d0] bg-white text-[#006e51] text-xs font-extrabold inline-flex items-center justify-center gap-2 hover:bg-emerald-50"
                      >
                        <MessageCircle className="w-4 h-4" />
                        {createdCode.kind === 'book' && depositPolicy?.enabled && !consultationMode && computedDeposit > 0
                          ? 'Send payment proof on WhatsApp'
                          : 'Send confirmation on WhatsApp'}
                      </a>
                    );
                  })()}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Selected service</p>
                    <p className="text-sm font-bold text-[#0b1526]">{summary.combinedName || 'Choose a service'}</p>
                    <p className="text-xs text-slate-500">
                      {formatDurationLabel(summary.totalDurationMinutes)}
                      {showPrices ? ` · ${formatCurrencyAmount(summary.totalPriceRwf, business.currency)}` : ''}
                    </p>
                  </div>

                  {business.branches.length > 1 && (
                    <label className="block">
                      <span className="text-xs font-bold text-slate-700">Branch</span>
                      <select
                        value={selectedBranch?.id ?? ''}
                        onChange={(e) => onChangeBranch(e.target.value)}
                        className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                      >
                        {business.branches.map((b) => (
                          <option key={b.id} value={b.id}>{b.name} — {b.district}</option>
                        ))}
                      </select>
                    </label>
                  )}

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700">
                        Choose your professional {requireStaff ? '*' : '(optional)'}
                      </span>
                      {preferredStaff && !requireStaff && (
                        <button
                          type="button"
                          onClick={() => onChangeStaff('')}
                          className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div
                      className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-0.5"
                      role="radiogroup"
                      aria-label="Choose your professional"
                    >
                      {!requireStaff && (
                        <button
                          type="button"
                          role="radio"
                          aria-checked={preferredStaff === ''}
                          onClick={() => onChangeStaff('')}
                          className={`relative flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            preferredStaff === ''
                              ? 'shadow-xs'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                          style={
                            preferredStaff === ''
                              ? { borderColor: accent, backgroundColor: secondaryBg }
                              : undefined
                          }
                        >
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: preferredStaff === '' ? accent : '#f1f5f9',
                              color: preferredStaff === '' ? '#ffffff' : '#475569',
                            }}
                          >
                            <Users className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#0b1526] leading-tight truncate">
                              Any available
                            </p>
                            <p className="text-[10px] text-slate-500 leading-tight truncate mt-0.5">
                              Fastest slot
                            </p>
                          </div>
                          {preferredStaff === '' && (
                            <span
                              className="w-4 h-4 rounded-full text-white flex items-center justify-center shrink-0"
                              style={{ backgroundColor: accent }}
                            >
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      )}
                      {business.staffNames.map((n) => {
                        const profile = business.staffProfiles?.find((p) => p.name === n);
                        const isSelected = preferredStaff === n;
                        const roleLabel = profile?.role
                          ? profile.role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
                          : 'Specialist';
                        const initials =
                          n
                            .split(/\s+/)
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((w) => w[0]?.toUpperCase() ?? '')
                            .join('') || 'ST';
                        return (
                          <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => onChangeStaff(n)}
                            className={`relative flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'shadow-xs'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                            style={
                              isSelected
                                ? { borderColor: accent, backgroundColor: secondaryBg }
                                : undefined
                            }
                          >
                            <div
                              className="w-10 h-10 rounded-full overflow-hidden text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0 ring-1 ring-slate-200/80"
                              style={{ backgroundColor: accent }}
                            >
                              {profile?.photoUrl ? (
                                <img
                                  src={profile.photoUrl}
                                  alt={n}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                initials
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-[#0b1526] leading-tight truncate">
                                {n}
                              </p>
                              <p className="text-[10px] text-slate-500 leading-tight truncate mt-0.5">
                                {roleLabel}
                              </p>
                            </div>
                            {isSelected && (
                              <span
                                className="w-4 h-4 rounded-full text-white flex items-center justify-center shrink-0"
                                style={{ backgroundColor: accent }}
                              >
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {flowMode === 'book' && (
                    <>
                      <label className="block">
                        <span className="text-xs font-bold text-slate-700">Date</span>
                        <input
                          type="date"
                          value={bookingDate}
                          min={todayKey}
                          onChange={(e) => onChangeBookingDate(e.target.value)}
                          className="mt-1 w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl bg-white"
                        />
                      </label>
                      <div>
                        <span className="text-xs font-bold text-slate-700 block mb-1.5">Available time slots</span>
                        {slotsLoading ? (
                          <p className="text-xs text-slate-500">Checking schedule...</p>
                        ) : (
                          <div className="grid grid-cols-4 gap-1.5 max-h-40 overflow-y-auto pr-1">
                            {(() => {
                              const interval = selectedBranch?.slotIntervalMinutes || 30;
                              const staffKey = normalizeStaffKey(preferredStaff || 'any');
                              const weekday = getWeekdayKey(bookingDate || todayKey);
                              const dayHours = selectedBranch?.hours?.[weekday];
                              const slots = generateAvailableSlots(
                                dayHours?.closed ? '09:00' : dayHours?.open ?? '08:00',
                                dayHours?.closed ? '09:00' : dayHours?.close ?? '20:00',
                                interval,
                                summary.totalDurationMinutes,
                              );
                              const lockedSet = new Set(
                                slotLocks
                                  .filter((l) => l.staffKey === staffKey)
                                  .map((l) => l.bucketTime),
                              );
                              if (dayHours?.closed || slots.length === 0) {
                                return <p className="col-span-4 text-xs text-red-600">Closed on this day.</p>;
                              }
                              return slots.map((slot) => {
                                const needed = getSlotBuckets(slot, summary.totalDurationMinutes);
                                const blocked = needed.some((b) => lockedSet.has(b));
                                return (
                                  <button
                                    key={slot}
                                    type="button"
                                    disabled={blocked}
                                    onClick={() => onChangeBookingTime(slot)}
                                    className={`py-2 rounded-lg text-[11px] font-mono font-bold border cursor-pointer ${
                                      bookingTime === slot
                                        ? 'text-white border-transparent'
                                        : blocked
                                          ? 'bg-slate-100 text-slate-300 border-slate-100 line-through cursor-not-allowed'
                                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                                    }`}
                                    style={bookingTime === slot ? { backgroundColor: accent } : undefined}
                                  >
                                    {slot}
                                  </button>
                                );
                              });
                            })()}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  <label className="block">
                    <span className="text-xs font-bold text-slate-700">Full name *</span>
                    <input
                      type="text"
                      value={custName}
                      onChange={(e) => onChangeCustName(e.target.value)}
                      placeholder="Your full name"
                      className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-bold text-slate-700">Phone / WhatsApp</span>
                    <input
                      type="tel"
                      value={custPhone}
                      onChange={(e) => onChangeCustPhone(e.target.value)}
                      placeholder="0788 000 000"
                      className="mt-1 w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={submitting || !custName.trim() || (requireStaff && !preferredStaff)}
                    onClick={onSubmit}
                    className="w-full py-3.5 rounded-full text-white text-sm font-extrabold disabled:opacity-45 cursor-pointer"
                    style={{ backgroundColor: accent }}
                  >
                    {submitting
                      ? 'Submitting...'
                      : flowMode === 'book'
                        ? 'Confirm appointment'
                        : 'Join walk-in queue'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* QR Code Modal */}
      {qrOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1526]/60 backdrop-blur-xs" onClick={() => setQrOpen(false)}>
          <div className="bg-white rounded-3xl p-6 max-w-xs w-full text-center space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-lg font-extrabold text-[#0b1526]">{business.name}</h3>
            <div className="p-4 bg-white border border-slate-200 rounded-2xl inline-block">
              <QRCodeSVG value={baseShareUrl} size={180} />
            </div>
            <p className="text-xs text-slate-500 font-mono break-all">{baseShareUrl}</p>
            <button type="button" onClick={() => setQrOpen(false)} className="w-full py-2.5 rounded-full bg-[#0b1526] text-white text-xs font-bold cursor-pointer">
              Close
            </button>
          </div>
        </div>,
        document.body,
      )}

      {/* Lightbox Modal with attribution & Book This Service */}
      {lightboxIdx !== null && filteredGallery[lightboxIdx] && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1526]/92 backdrop-blur-xs"
          onClick={() => setLightboxIdx(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            aria-label="Close gallery"
          >
            <X className="w-6 h-6" />
          </button>
          {filteredGallery.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx((lightboxIdx - 1 + filteredGallery.length) % filteredGallery.length);
                }}
                className="absolute left-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                aria-label="Previous photo"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx((lightboxIdx + 1) % filteredGallery.length);
                }}
                className="absolute right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                aria-label="Next photo"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}
          <div
            className="max-w-3xl w-full flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            {filteredGallery[lightboxIdx].mediaType === 'video' && filteredGallery[lightboxIdx].videoUrl ? (
              <video
                key={filteredGallery[lightboxIdx].videoUrl}
                src={filteredGallery[lightboxIdx].videoUrl}
                poster={filteredGallery[lightboxIdx].imageUrl}
                controls
                autoPlay
                playsInline
                className="max-w-full max-h-[68vh] rounded-2xl bg-black"
              />
            ) : (
              <img
                src={filteredGallery[lightboxIdx].imageUrl}
                alt={filteredGallery[lightboxIdx].altText || filteredGallery[lightboxIdx].title || `Gallery ${lightboxIdx + 1}`}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[68vh] rounded-2xl object-contain bg-black/20"
              />
            )}
            <div className="w-full max-w-xl bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/75 inline-flex items-center gap-1.5">
                  {filteredGallery[lightboxIdx].mediaType === 'video' && <Film className="w-3 h-3" />}
                  {filteredGallery[lightboxIdx].category}
                </p>
                {(filteredGallery[lightboxIdx].title || filteredGallery[lightboxIdx].serviceName) && (
                  <p className="font-display text-base font-extrabold truncate">
                    {filteredGallery[lightboxIdx].title || filteredGallery[lightboxIdx].serviceName}
                  </p>
                )}
                {filteredGallery[lightboxIdx].caption && (
                  <p className="text-xs text-white/80 mt-0.5 line-clamp-2">
                    {filteredGallery[lightboxIdx].caption}
                  </p>
                )}
                {(filteredGallery[lightboxIdx].staffName || filteredGallery[lightboxIdx].branchName) && (
                  <p className="text-[11px] text-white/65 mt-1">
                    {[
                      filteredGallery[lightboxIdx].staffName
                        ? `By ${filteredGallery[lightboxIdx].staffName}`
                        : '',
                      filteredGallery[lightboxIdx].branchName,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>
              {(() => {
                const item = filteredGallery[lightboxIdx];
                const matchedSvc = item.serviceId
                  ? business.services.find((s) => s.id === item.serviceId)
                  : undefined;
                if (!matchedSvc && !item.serviceId) return null;
                return (
                  <div className="flex flex-col sm:items-end gap-1 shrink-0">
                    {matchedSvc && (
                      <span className="text-xs font-extrabold text-white/95 tabular-nums">
                        {formatServicePrice(matchedSvc, currencyLabel)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (item.staffName) onChangeStaff(item.staffName);
                        setLightboxIdx(null);
                        openBookingWithService(matchedSvc, branchAppointments ? 'book' : 'queue');
                      }}
                      className={`px-4 py-2.5 text-xs font-extrabold text-white shrink-0 cursor-pointer ${btnRadius}`}
                      style={{ backgroundColor: accent }}
                    >
                      Book This Service
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* Service Detail Modal */}
      {selectedServiceDetail && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={selectedServiceDetail.name}>
          <div className="fixed inset-0 bg-[#0b1526]/55 backdrop-blur-[2px]" onClick={() => setSelectedServiceDetail(null)} />
          <div className="relative z-10 w-full max-w-lg bg-white rounded-3xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            {selectedServiceDetail.imageUrl && (
              <div className="relative h-56 bg-slate-100 shrink-0">
                <img
                  src={selectedServiceDetail.imageUrl}
                  alt={selectedServiceDetail.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setSelectedServiceDetail(null)}
                  aria-label="Close service details"
                  className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 text-[#0b1526] flex items-center justify-center shadow-md cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className="p-6 overflow-y-auto space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: accent }}>
                    {selectedServiceDetail.category || 'Service'} · {formatDurationLabel(selectedServiceDetail.durationMinutes)}
                  </p>
                  <h3 className={`${fontCls} text-2xl font-extrabold mt-0.5`} style={{ color: primaryColor }}>
                    {selectedServiceDetail.name}
                  </h3>
                </div>
                {!selectedServiceDetail.imageUrl && (
                  <button
                    type="button"
                    onClick={() => setSelectedServiceDetail(null)}
                    aria-label="Close service details"
                    className="p-2 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {showPrices && (
                <p className="font-display text-2xl font-extrabold tabular-nums" style={{ color: accent }}>
                  {formatServicePrice(selectedServiceDetail, business.currency)}
                </p>
              )}

              {selectedServiceDetail.description && (
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {selectedServiceDetail.description}
                </p>
              )}

              {selectedServiceDetail.includedServiceNames && selectedServiceDetail.includedServiceNames.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Package includes</p>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {selectedServiceDetail.includedServiceNames.map((n) => (
                      <li key={n} className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
                        <span>{n}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedServiceDetail.options && selectedServiceDetail.options.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Available options</p>
                  <div className="space-y-1.5">
                    {selectedServiceDetail.options.map((opt) => (
                      <div key={opt.id} className="flex items-center justify-between text-xs px-3 py-2 rounded-xl border border-slate-200">
                        <span className="font-semibold text-slate-800">{opt.label}</span>
                        <span className="font-mono font-bold tabular-nums" style={{ color: accent }}>
                          {opt.priceDeltaRwf
                            ? `${opt.priceDeltaRwf > 0 ? '+' : ''}${formatCurrencyAmount(opt.priceDeltaRwf, business.currency)}`
                            : 'Included'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedServiceDetail.preparationNote && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <strong>Preparation note:</strong> {selectedServiceDetail.preparationNote}
                </div>
              )}

              {selectedServiceDetail.bookingPolicyNote && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                  <strong>Policy:</strong> {selectedServiceDetail.bookingPolicyNote}
                </div>
              )}

              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const svc = selectedServiceDetail;
                    setSelectedServiceDetail(null);
                    openBookingWithService(svc, branchAppointments ? 'book' : 'queue');
                  }}
                  className={`flex-1 py-3 px-4 text-white text-xs font-extrabold cursor-pointer hover:opacity-90 ${btnRadius}`}
                  style={{ backgroundColor: accent }}
                >
                  {branchAppointments ? 'Book this service' : 'Join queue for this service'}
                </button>
                {(() => {
                  const askUrl = buildWhatsAppUrl(
                    business.whatsappPhone || contactPhone,
                    `Hello ${business.name}, I have a question about "${selectedServiceDetail.name}".`,
                  );
                  if (!askUrl) return null;
                  return (
                    <a
                      href={askUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`py-3 px-4 border border-emerald-200 bg-emerald-50 text-[#006e51] text-xs font-bold inline-flex items-center gap-1.5 ${btnRadius}`}
                    >
                      <MessageCircle className="w-4 h-4" /> Ask
                    </a>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* Product Quick-View Modal */}
      {selectedProductDetail && typeof document !== 'undefined' && createPortal(
        (() => {
          const prod = selectedProductDetail;
          const isAskPrice = Boolean(prod.askPriceOnWhatsApp);
          const isOnSale =
            !isAskPrice &&
            typeof prod.compareAtPriceRwf === 'number' &&
            prod.compareAtPriceRwf > prod.priceRwf;
          const outOfStock = prod.stockQty <= 0;
          const isSaved = savedProductIds.includes(prod.id);
          const activeVariant =
            selectedProductVariant || prod.variants?.[0] || '';
          const waModalUrl = buildProductWhatsAppUrl(prod, activeVariant, 1);

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
              aria-label={prod.name}
            >
              <div
                className="fixed inset-0 bg-[#0b1526]/60 backdrop-blur-[2px]"
                onClick={() => setSelectedProductDetail(null)}
              />
              <div
                className="relative z-10 w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl max-h-[92vh] flex flex-col border"
                style={{ backgroundColor: surfaceColor, borderColor: borderSubtle }}
              >
                {/* Header */}
                <div
                  className="px-5 py-3.5 border-b flex items-center justify-between gap-3 shrink-0"
                  style={{ borderColor: borderSubtle }}
                >
                  <h3
                    className={`${fontCls} text-base sm:text-lg font-extrabold truncate`}
                    style={{ color: primaryColor }}
                  >
                    {prod.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSelectedProductDetail(null)}
                    aria-label="Close product details"
                    className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer hover:opacity-75"
                    style={{ color: primaryColor }}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Scrollable body */}
                <div className="overflow-y-auto flex-1">
                  <div
                    className="relative aspect-[4/3] max-h-[360px] w-full overflow-hidden"
                    style={{ backgroundColor: secondaryBg }}
                  >
                    {prod.imageUrl ? (
                      <img
                        src={prod.imageUrl}
                        alt={prod.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center opacity-35" style={{ color: mutedTextColor }}>
                        <ShoppingBag className="w-12 h-12" />
                      </div>
                    )}
                    {isOnSale && (
                      <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-extrabold uppercase tracking-wide shadow-sm">
                        SALE
                      </span>
                    )}
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="flex items-baseline justify-between gap-3 flex-wrap">
                      <div className="flex items-baseline gap-2.5 flex-wrap">
                        {isAskPrice ? (
                          <p className={`${fontCls} text-xl font-extrabold`} style={{ color: accent }}>
                            Ask price on WhatsApp
                          </p>
                        ) : (
                          <>
                            <p className={`${fontCls} text-2xl font-extrabold tabular-nums`} style={{ color: primaryColor }}>
                              {formatCurrencyAmount(prod.priceRwf, business.currency)}
                            </p>
                            {isOnSale && (
                              <span className="text-sm line-through tabular-nums" style={{ color: mutedTextColor }}>
                                {formatCurrencyAmount(prod.compareAtPriceRwf!, business.currency)}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      <span
                        className="text-xs font-semibold"
                        style={{ color: outOfStock ? '#e11d48' : mutedTextColor }}
                      >
                        {outOfStock
                          ? 'Out of stock'
                          : prod.stockQty <= 3
                            ? `Only ${prod.stockQty} left`
                            : prod.category || 'In stock'}
                      </span>
                    </div>

                    {prod.description && (
                      <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: mutedTextColor }}>
                        {prod.description}
                      </p>
                    )}

                    {prod.variants && prod.variants.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold" style={{ color: mutedTextColor }}>
                          {prod.variantLabel || 'Select Option'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {prod.variants.map((variant) => {
                            const selected = activeVariant === variant;
                            return (
                              <button
                                key={variant}
                                type="button"
                                onClick={() => setSelectedProductVariant(variant)}
                                className="min-w-[44px] h-10 px-3.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors"
                                style={
                                  selected
                                    ? {
                                        backgroundColor: accent,
                                        color: accentTextColor,
                                        borderColor: accent,
                                      }
                                    : {
                                        backgroundColor: surfaceColor,
                                        color: primaryColor,
                                        borderColor: borderSubtle,
                                      }
                                }
                              >
                                {variant}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="pt-1 space-y-2.5">
                      <div className="flex items-center gap-2.5">
                        {waModalUrl ? (
                          <a
                            href={waModalUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() =>
                              trackSeoEvent(business.businessId, 'enquiry_click', {
                                pagePath: '/products',
                                itemId: prod.id,
                                itemName: prod.name,
                              })
                            }
                            className={`flex-1 h-11 px-4 text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity ${btnRadius}`}
                            style={{ backgroundColor: accent, color: accentTextColor }}
                          >
                            <MessageCircle className="w-4 h-4 shrink-0" />
                            <span>
                              {isAskPrice ? 'Ask Price on WhatsApp' : 'Order on WhatsApp'}
                            </span>
                          </a>
                        ) : !isAskPrice && !outOfStock ? (
                          <button
                            type="button"
                            onClick={() => {
                              addToCart(prod.id, prod.stockQty);
                              setSelectedProductDetail(null);
                              setCartOpen(true);
                            }}
                            className={`flex-1 h-11 px-4 text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer ${btnRadius}`}
                            style={{ backgroundColor: accent, color: accentTextColor }}
                          >
                            <ShoppingBag className="w-4 h-4 shrink-0" />
                            <span>Add to bag</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProductDetail(null);
                              switchTab('contact');
                            }}
                            className={`flex-1 h-11 px-4 text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer ${btnRadius}`}
                            style={{ backgroundColor: accent, color: accentTextColor }}
                          >
                            Contact salon
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleSavedProduct(prod.id)}
                          aria-label={isSaved ? 'Remove from saved' : 'Save product'}
                          className={`w-11 h-11 border inline-flex items-center justify-center shrink-0 cursor-pointer ${btnRadius}`}
                          style={{
                            borderColor: borderSubtle,
                            color: isSaved ? '#e11d48' : primaryColor,
                            backgroundColor: surfaceColor,
                          }}
                        >
                          <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      {waModalUrl && !isAskPrice && !outOfStock && (
                        <button
                          type="button"
                          onClick={() => {
                            addToCart(prod.id, prod.stockQty);
                            setSelectedProductDetail(null);
                            setCartOpen(true);
                          }}
                          className={`w-full h-10 border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-80 ${btnRadius}`}
                          style={{ borderColor: borderSubtle, color: primaryColor }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add to bag for multi-item order</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })(),
        document.body,
      )}

      {/* Professional Profile Modal */}
      {selectedProName && typeof document !== 'undefined' && createPortal(
        (() => {
          const profile = business.staffProfiles?.find((p) => p.name === selectedProName);
          const roleLabel = profile?.role
            ? profile.role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
            : 'Specialist';
          const proServices = profile?.serviceIds?.length
            ? business.services.filter((s) => profile.serviceIds.includes(s.id))
            : business.services;
          const proBranches = profile?.branchIds?.length
            ? business.branches.filter((b) => profile.branchIds.includes(b.id))
            : business.branches;
          const workSamples = galleryEntries.filter(
            (g) => g.staffName && g.staffName.toLowerCase() === selectedProName.toLowerCase(),
          );
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={selectedProName}>
              <div className="fixed inset-0 bg-[#0b1526]/55 backdrop-blur-[2px]" onClick={() => setSelectedProName(null)} />
              <div className="relative z-10 w-full max-w-lg bg-white rounded-3xl overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between gap-4" style={{ backgroundColor: secondaryBg }}>
                  <div className="flex items-center gap-4 min-w-0">
                    <div
                      className="w-14 h-14 rounded-2xl overflow-hidden text-white font-display font-extrabold text-xl flex items-center justify-center shadow-md shrink-0"
                      style={{ backgroundColor: accent }}
                    >
                      {profile?.photoUrl ? (
                        <img
                          src={profile.photoUrl}
                          alt={selectedProName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        selectedProName
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((w) => w[0]?.toUpperCase() ?? '')
                          .join('') || 'ST'
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className={`${fontCls} text-xl font-extrabold truncate`} style={{ color: primaryColor }}>
                        {selectedProName}
                      </h3>
                      <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                        {roleLabel}
                      </p>
                      {proBranches.length > 0 && (
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {proBranches.map((b) => b.name).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProName(null)}
                    aria-label="Close profile"
                    className="p-2 rounded-full bg-white/80 text-slate-600 cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-6 overflow-y-auto space-y-5">
                  {proServices.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Services performed ({proServices.length})
                      </p>
                      <div className="space-y-1.5">
                        {proServices.slice(0, 12).map((svc) => (
                          <div key={svc.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs">
                            <span className="font-semibold text-slate-800 truncate">{svc.name}</span>
                            <button
                              type="button"
                              onClick={() => {
                                onChangeStaff(selectedProName);
                                setSelectedProName(null);
                                openBookingWithService(svc, branchAppointments ? 'book' : 'queue');
                              }}
                              className="font-bold shrink-0 cursor-pointer"
                              style={{ color: accent }}
                            >
                              {branchAppointments ? 'Book →' : 'Queue →'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {workSamples.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Recent work ({workSamples.length})
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {workSamples.slice(0, 6).map((g) => (
                          <img
                            key={g.id}
                            src={g.imageUrl}
                            alt={g.altText || g.title || `${selectedProName} work`}
                            referrerPolicy="no-referrer"
                            className="aspect-square rounded-xl object-cover bg-slate-100"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const pro = selectedProName;
                      setSelectedProName(null);
                      onChangeStaff(pro);
                      openBookingWithService(undefined, branchAppointments ? 'book' : 'queue');
                    }}
                    className={`w-full py-3 text-white text-xs font-extrabold cursor-pointer hover:opacity-90 ${btnRadius}`}
                    style={{ backgroundColor: accent }}
                  >
                    {branchAppointments ? `Book with ${selectedProName.split(/\s+/)[0]}` : `Join queue with ${selectedProName.split(/\s+/)[0]}`}
                  </button>
                </div>
              </div>
            </div>
          );
        })(),
        document.body,
      )}

      {/* Customer Review Modal */}
      {reviewModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Write a review"
        >
          <div
            className="fixed inset-0 bg-[#0b1526]/55 backdrop-blur-[2px]"
            onClick={() => setReviewModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1" style={{ color: accent }}>
                  {reviewMode === 'code' && verifiedVisit ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Verified Visit Review
                    </>
                  ) : (
                    <>
                      <Star className="w-3.5 h-3.5 fill-current" />
                      Customer Review
                    </>
                  )}
                </p>
                <h3 className={`${fontCls} text-lg font-extrabold`} style={{ color: primaryColor }}>
                  Rate {siteTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReviewModalOpen(false)}
                aria-label="Close review dialog"
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {reviewSubmitted ? (
                <div className="text-center space-y-3 py-4">
                  <CheckCircle2 className="w-12 h-12 text-[#006e51] mx-auto" />
                  <h4 className={`${fontCls} text-xl font-extrabold`} style={{ color: primaryColor }}>
                    Thank you for your review!
                  </h4>
                  <p className="text-sm text-slate-600">
                    Your {reviewSubmittedKind === 'verified_code' ? 'verified ' : ''}{reviewRating}-star review is now live on {siteTitle}&apos;s page.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setReviewModalOpen(false);
                      switchTab('reviews');
                    }}
                    className={`px-5 py-2.5 text-xs font-extrabold text-white cursor-pointer ${btnRadius}`}
                    style={{ backgroundColor: accent }}
                  >
                    View reviews
                  </button>
                </div>
              ) : (
                <>
                  {/* Mode switcher: No code needed vs Optional Visit Code */}
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setReviewMode('quick');
                        setReviewSubmitError(null);
                      }}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        reviewMode === 'quick'
                          ? 'bg-white text-[#0b1526] shadow-xs'
                          : 'text-slate-600 hover:text-[#0b1526]'
                      }`}
                    >
                      Quick / Phone
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReviewMode('code');
                        setReviewSubmitError(null);
                      }}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        reviewMode === 'code'
                          ? 'bg-white text-[#0b1526] shadow-xs'
                          : 'text-slate-600 hover:text-[#0b1526]'
                      }`}
                    >
                      Have a code?
                    </button>
                  </div>

                  {reviewMode === 'code' && (
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-700">
                        Visit or order code (for Verified badge)
                      </label>
                      <p className="text-[11px] text-slate-500">
                        Don&apos;t remember it? Switch to <strong>Quick / Phone</strong> above — no code is required.
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={reviewCodeInput}
                          onChange={(e) => setReviewCodeInput(e.target.value.toUpperCase())}
                          placeholder="e.g. SS-ABC123"
                          className="flex-1 px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl bg-white"
                        />
                        <button
                          type="button"
                          disabled={reviewVerifying || !reviewCodeInput.trim()}
                          onClick={() => void verifyReviewCode(reviewCodeInput)}
                          className={`px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5 shrink-0 ${btnRadius}`}
                          style={{ backgroundColor: primaryColor }}
                        >
                          {reviewVerifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          Verify
                        </button>
                      </div>
                      {reviewVerifyError && (
                        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                          {reviewVerifyError}
                        </p>
                      )}
                      {verifiedVisit && (
                        <div className="flex items-start gap-2 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] px-3 py-2.5 text-xs text-[#006e51]">
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold">Verified {verifiedVisit.code}</p>
                            <p className="text-emerald-900/80">
                              {verifiedVisit.serviceName} · {verifiedVisit.branchName}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {(reviewMode === 'quick' || verifiedVisit) && (
                    <form onSubmit={(e) => void handleSubmitReview(e)} className="space-y-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-700">Your rating</label>
                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setReviewRating(star)}
                              aria-label={`Rate ${star} star${star === 1 ? '' : 's'}`}
                              className="p-1 cursor-pointer transition-transform hover:scale-110"
                            >
                              <Star
                                className={`w-7 h-7 ${
                                  star <= reviewRating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-200'
                                }`}
                              />
                            </button>
                          ))}
                          <span className="ml-2 text-xs font-bold text-slate-600">{reviewRating} / 5</span>
                        </div>
                      </div>

                      {reviewMode === 'quick' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">
                              Phone (optional)
                            </label>
                            <input
                              type="tel"
                              value={reviewPhoneInput}
                              onChange={(e) => setReviewPhoneInput(e.target.value)}
                              placeholder="+250 788 ..."
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                            />
                            <p className="text-[10px] text-slate-400">
                              Never shown publicly.
                            </p>
                          </div>
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">
                              Service (optional)
                            </label>
                            {business.services.length > 0 ? (
                              <select
                                value={reviewServiceName}
                                onChange={(e) => setReviewServiceName(e.target.value)}
                                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                              >
                                {business.services.slice(0, 30).map((svc) => (
                                  <option key={svc.id} value={svc.name}>
                                    {svc.name}
                                  </option>
                                ))}
                                <option value="General Service">General Service</option>
                              </select>
                            ) : (
                              <input
                                type="text"
                                value={reviewServiceName}
                                onChange={(e) => setReviewServiceName(e.target.value)}
                                placeholder="e.g. Haircut"
                                maxLength={80}
                                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                              />
                            )}
                          </div>
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">Your name (optional)</label>
                        <input
                          type="text"
                          value={reviewAuthor}
                          onChange={(e) => setReviewAuthor(e.target.value)}
                          placeholder={reviewMode === 'code' ? 'Verified guest' : 'Your name'}
                          maxLength={80}
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label className="block text-xs font-bold text-slate-700">
                            Quick message templates
                          </label>
                          <span className="text-[10px] font-semibold text-slate-400">
                            Tap to fill
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {REVIEW_MESSAGE_TEMPLATES.filter(
                            (tpl) => reviewRating >= tpl.minRating && reviewRating <= tpl.maxRating,
                          ).map((tpl) => {
                            const active = reviewComment.trim() === tpl.text;
                            return (
                              <button
                                key={tpl.id}
                                type="button"
                                onClick={() => setReviewComment(tpl.text)}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer text-left ${
                                  active
                                    ? 'bg-[#ecfdf5] border-[#006e51] text-[#006e51]'
                                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400'
                                }`}
                              >
                                {tpl.label}
                              </button>
                            );
                          })}
                        </div>
                        <textarea
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          rows={3}
                          maxLength={600}
                          placeholder="Tap a template above or write your own note..."
                          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white resize-none"
                        />
                      </div>

                      {reviewSubmitError && (
                        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                          {reviewSubmitError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={reviewSubmitting || (reviewMode === 'quick' && reviewComment.trim().length < 3)}
                        className={`w-full py-3 text-xs font-extrabold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer inline-flex items-center justify-center gap-2 ${btnRadius}`}
                        style={{ backgroundColor: accent }}
                      >
                        {reviewSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                        {reviewSubmitting
                          ? 'Publishing review...'
                          : reviewMode === 'code'
                            ? 'Submit Verified Review'
                            : 'Submit Review'}
                      </button>
                    </form>
                  )}
                </>
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
