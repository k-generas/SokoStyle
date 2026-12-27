import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  Instagram,
  MapPin,
  Megaphone,
  MessageCircle,
  Navigation,
  Phone,
  QrCode,
  Star,
  Tag,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { User } from 'firebase/auth';
import { formatRwf } from '../data/templates';
import {
  generateAvailableSlots,
  getKigaliTodayKey,
  getSlotBuckets,
  getWeekdayKey,
  normalizeStaffKey,
} from '../lib/dateUtils';
import { loadPublicOffersForBusiness } from '../lib/platformService';
import { flagPublicReview } from '../lib/operationsService';
import { useLanguage } from '../lib/i18n';
import type {
  PublicBusinessRecord,
  PublicOfferRecord,
  PublicReviewRecord,
  PublicSlotLockRecord,
  WeeklyHours,
} from '../types/sokostyle';

interface StorefrontDetailViewProps {
  user: User | null;
  business: PublicBusinessRecord;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onBack: () => void;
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
}

type StoreTab = 'services' | 'team' | 'gallery' | 'offers' | 'reviews' | 'about';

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

export function StorefrontDetailView({
  user,
  business,
  isFavorite,
  onToggleFavorite,
  onBack,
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
}: StorefrontDetailViewProps) {
  const { t } = useLanguage();
  const [storeTab, setStoreTab] = useState<StoreTab>('services');
  const [offers, setOffers] = useState<PublicOfferRecord[]>([]);
  const [qrOpen, setQrOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPromo, setCopiedPromo] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);

  const settings = business.storefrontSettings;
  const showPrices = settings?.showPricesPublicly !== false;
  const showStaff = settings?.showStaffPublicly !== false && business.staffNames.length > 0;
  const showGallery =
    settings?.showGalleryPublicly !== false && Boolean(business.galleryUrls && business.galleryUrls.length > 0);
  const showReviews = settings?.showReviewsPublicly !== false;
  const showOffers = settings?.showOffersPublicly !== false;
  const requireStaff = Boolean(settings?.requireStaffSelection && business.staffNames.length > 0);

  useEffect(() => {
    setLogoFailed(false);
    setCoverFailed(false);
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

  const servicesByCategory = useMemo(() => {
    const map = new Map<string, typeof business.services>();
    for (const svc of business.services) {
      const cat = svc.category || 'Services';
      const arr = map.get(cat) ?? [];
      arr.push(svc);
      map.set(cat, arr);
    }
    return Array.from(map.entries());
  }, [business.services]);

  const summary = useMemo(() => {
    const picked = business.services.filter((s) => selectedServiceIds.includes(s.id));
    const list = picked.length > 0 ? picked : business.services[0] ? [business.services[0]] : [];
    const totalPriceRwf = list.reduce((sum, s) => sum + s.priceRwf, 0);
    const totalDurationMinutes = list.reduce((sum, s) => sum + s.durationMinutes, 0) || 30;
    const combinedName = list.map((s) => s.name).join(' + ').slice(0, 100);
    return { list, totalPriceRwf, totalDurationMinutes, combinedName };
  }, [business.services, selectedServiceIds]);

  const avgRating = useMemo(() => {
    if (storeReviews.length === 0) return null;
    const total = storeReviews.reduce((sum, r) => sum + r.rating, 0);
    return (total / storeReviews.length).toFixed(1);
  }, [storeReviews]);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/shops/${business.slug}`
      : `https://sokostyle.vercel.app/shops/${business.slug}`;

  const contactPhone = selectedBranch?.phone || business.phone || '';
  const waDigits = cleanWhatsAppDigits(business.whatsappPhone || contactPhone);
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hello ${business.name}, I saw your SokoStyle storefront and would like to inquire.`)}`
    : null;
  const mapsQuery = encodeURIComponent(
    [business.name, selectedBranch?.address, selectedBranch?.district || business.primaryDistrict, 'Rwanda']
      .filter(Boolean)
      .join(', '),
  );
  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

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

  const availableTabs: Array<{ id: StoreTab; label: string; count?: number }> = [
    { id: 'services', label: 'Services', count: business.services.length },
    ...(showStaff ? [{ id: 'team' as const, label: 'Team', count: business.staffNames.length }] : []),
    ...(showGallery
      ? [{ id: 'gallery' as const, label: 'Gallery', count: business.galleryUrls?.length }]
      : []),
    ...(showOffers && offers.length > 0
      ? [{ id: 'offers' as const, label: 'Offers', count: offers.length }]
      : []),
    ...(showReviews ? [{ id: 'reviews' as const, label: 'Reviews', count: storeReviews.length }] : []),
    { id: 'about', label: 'About & Hours' },
  ];

  const handleChooseProAction = (proName: string, nextMode: 'queue' | 'book') => {
    onChangeStaff(proName);
    if (nextMode === 'queue' && branchWalkIns) onChangeFlowMode('queue');
    else if (nextMode === 'book' && branchAppointments) onChangeFlowMode('book');
    document.getElementById('storefront-booking-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0b1526] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to discovery
        </button>
        <span className="hidden sm:inline font-mono text-[11px] text-slate-500">
          /shops/{business.slug}
        </span>
      </div>

      {/* Storefront Hero Banner */}
      <section className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xs">
        <div className="relative h-40 sm:h-52 bg-gradient-to-br from-[#0b1526] via-[#0e2a36] to-[#006e51]">
          {business.coverImageUrl && !coverFailed && (
            <img
              src={business.coverImageUrl}
              alt={`${business.name} storefront`}
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1526]/80 via-[#0b1526]/25 to-transparent" />
        </div>

        <div className="px-5 sm:px-7 pb-6">
          <div className="-mt-10 sm:-mt-12 flex flex-col sm:flex-row sm:items-end justify-between gap-4 relative z-10">
            <div className="flex items-end gap-4 min-w-0">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-4 border-white bg-[#006e51] text-white shadow-md flex items-center justify-center overflow-hidden shrink-0">
                {business.logoUrl && !logoFailed ? (
                  <img
                    src={business.logoUrl}
                    alt={`${business.name} logo`}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoFailed(true)}
                    className="w-full h-full object-cover bg-white"
                  />
                ) : (
                  <span className="font-display text-2xl font-extrabold tracking-tight">
                    {business.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0 pb-1">
                <p className="text-xs font-semibold text-[#006e51] capitalize">
                  {business.category.replace('_', ' ')} · {selectedBranch?.district || business.primaryDistrict}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b1526] tracking-[-0.02em] truncate">
                  {business.name}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onToggleFavorite}
                className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  isFavorite
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
                <span>{isFavorite ? 'Saved' : 'Save'}</span>
              </button>
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                aria-label="Show storefront QR code"
              >
                <QrCode className="w-4 h-4" />
                <span>QR</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>{copiedLink ? 'Copied' : 'Share'}</span>
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
            <span className={`font-bold ${isTemporarilyClosed ? 'text-red-700' : 'text-[#006e51]'}`}>
              {openStatusLabel}
            </span>
            {avgRating && (
              <span className="inline-flex items-center gap-1 font-semibold text-[#0b1526] tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                {avgRating} ({storeReviews.length})
              </span>
            )}
            {business.hostSalonName && (
              <span className="font-semibold text-[#006e51]">
                Hosted at {business.hostSalonName}
              </span>
            )}
            {selectedBranch?.address && (
              <span className="inline-flex items-center gap-1 text-slate-500">
                <MapPin className="w-3.5 h-3.5" />
                {selectedBranch.address}
              </span>
            )}
          </div>

          {business.description && (
            <p className="mt-3 text-sm text-slate-600 leading-relaxed max-w-3xl">
              {business.description}
            </p>
          )}

          {/* Quick Contact Strip */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {contactPhone && (
              <a
                href={`tel:${contactPhone}`}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#f8fafc] border border-slate-200 hover:border-[#006e51]/50 text-xs font-bold text-[#0b1526] inline-flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5 text-[#006e51]" />
                Call
              </a>
            )}
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] hover:bg-emerald-100 text-xs font-bold text-[#006e51] inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </a>
            )}
            <a
              href={mapsHref}
              target="_blank"
              rel="noreferrer"
              className="min-h-[40px] px-3.5 rounded-xl bg-[#f8fafc] border border-slate-200 hover:border-[#006e51]/50 text-xs font-bold text-[#0b1526] inline-flex items-center gap-1.5"
            >
              <Navigation className="w-3.5 h-3.5 text-[#006e51]" />
              Directions
            </a>
            {business.instagramUrl && (
              <a
                href={business.instagramUrl}
                target="_blank"
                rel="noreferrer"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#f8fafc] border border-slate-200 hover:border-[#006e51]/50 text-xs font-bold text-[#0b1526] inline-flex items-center gap-1.5"
              >
                <Instagram className="w-3.5 h-3.5 text-[#006e51]" />
                Instagram
              </a>
            )}
            {business.website && (
              <a
                href={business.website.startsWith('http') ? business.website : `https://${business.website}`}
                target="_blank"
                rel="noreferrer"
                className="min-h-[40px] px-3.5 rounded-xl bg-[#f8fafc] border border-slate-200 hover:border-[#006e51]/50 text-xs font-bold text-[#0b1526] inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#006e51]" />
                Website
              </a>
            )}
          </div>

          {business.announcement && (
            <div className="mt-4 flex items-start gap-2.5 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
              <Megaphone className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>{business.announcement}</span>
            </div>
          )}
        </div>
      </section>

      {/* Main Content + Booking / Queue Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Storefront Section Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl overflow-x-auto">
            {availableTabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStoreTab(item.id)}
                className={`px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  storeTab === item.id
                    ? 'bg-white text-[#006e51] shadow-sm'
                    : 'text-slate-600 hover:text-[#0b1526]'
                }`}
              >
                {item.label}
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className="ml-1.5 font-mono text-[11px] opacity-70 tabular-nums">
                    {item.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* SERVICES TAB */}
          {storeTab === 'services' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#0b1526]">
                  Services menu
                </h3>
                <span className="text-xs font-mono font-bold text-[#006e51] tabular-nums">
                  {summary.list.length} selected · {summary.totalDurationMinutes} min
                  {showPrices ? ` · ${formatRwf(summary.totalPriceRwf)}` : ''}
                </span>
              </div>

              {servicesByCategory.map(([categoryName, svcList]) => (
                <div key={categoryName} className="space-y-2">
                  <p className="text-xs font-bold text-slate-500 capitalize">
                    {categoryName}
                  </p>
                  <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
                    {svcList.map((svc) => {
                      const isPicked = selectedServiceIds.includes(svc.id);
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => onToggleService(svc.id)}
                          className={`w-full px-4 py-3.5 text-left flex items-start justify-between gap-4 transition-colors cursor-pointer ${
                            isPicked ? 'bg-[#ecfdf5]' : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <span
                              className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                isPicked
                                  ? 'bg-[#006e51] border-[#006e51] text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {isPicked && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#0b1526]">{svc.name}</p>
                              {svc.description && (
                                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                                  {svc.description}
                                </p>
                              )}
                              <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                                {svc.durationMinutes} min
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-bold text-[#0b1526] tabular-nums shrink-0 mt-0.5">
                            {showPrices ? formatRwf(svc.priceRwf) : 'Ask price'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TEAM TAB */}
          {storeTab === 'team' && showStaff && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#006e51]" />
                <h3 className="font-display text-lg font-bold text-[#0b1526]">
                  Professionals
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {business.staffNames.map((name) => {
                  const selected = preferredStaff === name;
                  const initials = name
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((s) => s[0]?.toUpperCase() ?? '')
                    .join('');
                  return (
                    <div
                      key={name}
                      className={`p-4 rounded-2xl border flex flex-col gap-3 ${
                        selected ? 'border-[#006e51] bg-[#ecfdf5]/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-[#0b1526] text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                          {initials || 'PR'}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0b1526] truncate">{name}</p>
                          <p className="text-xs text-slate-500">
                            {selectedBranch?.name || 'Available professional'}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {branchWalkIns && (
                          <button
                            type="button"
                            onClick={() => handleChooseProAction(name, 'queue')}
                            className="flex-1 py-2 px-3 rounded-xl bg-[#ecfdf5] text-[#006e51] hover:bg-emerald-100 text-xs font-bold cursor-pointer"
                          >
                            Join queue
                          </button>
                        )}
                        {branchAppointments && (
                          <button
                            type="button"
                            onClick={() => handleChooseProAction(name, 'book')}
                            className="flex-1 py-2 px-3 rounded-xl bg-[#0b1526] text-white hover:bg-slate-800 text-xs font-bold cursor-pointer"
                          >
                            Book
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* GALLERY TAB */}
          {storeTab === 'gallery' && showGallery && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#006e51]" />
                <h3 className="font-display text-lg font-bold text-[#0b1526]">
                  Portfolio &amp; studio gallery
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {(business.galleryUrls ?? []).map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setLightboxUrl(url)}
                    className="aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer hover:opacity-95"
                  >
                    <img
                      src={url}
                      alt={`${business.name} work ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* OFFERS TAB */}
          {storeTab === 'offers' && showOffers && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#006e51]" />
                <h3 className="font-display text-lg font-bold text-[#0b1526]">
                  Active offers &amp; promotions
                </h3>
              </div>
              {offers.length === 0 ? (
                <p className="text-sm text-slate-500">No active promotions right now.</p>
              ) : (
                <div className="space-y-3">
                  {offers.map((offer) => (
                    <div
                      key={offer.id}
                      className="p-4 rounded-2xl border border-[#a7f3d0] bg-[#ecfdf5]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-extrabold text-[#006e51]">
                          {offer.discountLabel}
                          {offer.validUntil ? ` · Valid until ${offer.validUntil}` : ''}
                        </p>
                        <p className="font-display text-base font-bold text-[#0b1526] mt-0.5">
                          {offer.title}
                        </p>
                        <p className="text-xs text-slate-600 mt-1">{offer.description}</p>
                      </div>
                      {offer.promoCode && (
                        <button
                          type="button"
                          onClick={() => void handleCopyPromo(offer.promoCode)}
                          className="min-h-[40px] px-3.5 rounded-xl bg-white border border-[#a7f3d0] font-mono text-xs font-bold text-[#0b1526] hover:bg-emerald-50 shrink-0 cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <Copy className="w-3.5 h-3.5 text-[#006e51]" />
                          {copiedPromo === offer.promoCode ? 'Copied' : offer.promoCode}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* REVIEWS TAB */}
          {storeTab === 'reviews' && showReviews && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-[#0b1526]">
                  Verified customer reviews
                </h3>
                {avgRating && (
                  <span className="inline-flex items-center gap-1 text-sm font-bold text-[#0b1526] tabular-nums">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                    {avgRating}/5
                  </span>
                )}
              </div>
              {storeReviews.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No verified reviews yet. Customers can leave a review after completing a tracked visit.
                </p>
              ) : (
                <div className="space-y-3">
                  {storeReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-xl bg-[#f8fafc] border border-slate-200 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0b1526]">{rev.authorName}</span>
                        <span className="inline-flex items-center gap-0.5 text-amber-600 font-mono tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-current" /> {rev.rating}/5
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {rev.serviceName} · {rev.branchName}
                      </p>
                      {rev.comment && <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>}
                      {rev.businessReply && (
                        <p className="text-xs text-[#006e51] pt-2 border-t border-slate-200">
                          <strong>Business reply:</strong> {rev.businessReply}
                        </p>
                      )}
                      {user && !rev.flagged && (
                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={async () => {
                              await flagPublicReview(rev.id, 'Flagged by customer from storefront');
                              onReviewFlagged(rev.id);
                            }}
                            className="text-[11px] text-slate-400 hover:text-red-700 cursor-pointer"
                          >
                            Report review
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ABOUT & HOURS TAB */}
          {storeTab === 'about' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0b1526]">
                  About {business.name}
                </h3>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  {business.description || 'Visit us in person or book your preferred slot directly from this storefront.'}
                </p>
              </div>

              {business.bookingPolicy && (
                <div className="p-4 rounded-xl bg-[#f8fafc] border border-slate-200 space-y-1">
                  <p className="text-xs font-bold text-[#0b1526]">Booking &amp; cancellation policy</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{business.bookingPolicy}</p>
                </div>
              )}

              <div className="space-y-3">
                <p className="text-xs font-bold text-[#0b1526]">
                  Branches &amp; opening hours (Africa/Kigali)
                </p>
                {business.branches.map((br) => (
                  <div
                    key={br.id}
                    className={`p-4 rounded-xl border space-y-3 ${
                      br.id === selectedBranch?.id
                        ? 'border-[#006e51] bg-[#ecfdf5]/25'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#0b1526]">{br.name}</p>
                        <p className="text-xs text-slate-500">
                          {br.district}
                          {br.address ? ` · ${br.address}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onChangeBranch(br.id)}
                        className="text-xs font-bold text-[#006e51] hover:underline shrink-0 cursor-pointer"
                      >
                        {br.id === selectedBranch?.id ? 'Selected' : 'Select'}
                      </button>
                    </div>
                    {br.hours && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs pt-2 border-t border-slate-100">
                        {DAY_LABELS.map(({ key, label }) => {
                          const d = br.hours?.[key];
                          const isToday = key === todayWeekday;
                          return (
                            <div
                              key={key}
                              className={`flex items-center justify-between py-0.5 ${
                                isToday ? 'font-bold text-[#006e51]' : 'text-slate-600'
                              }`}
                            >
                              <span>{label}</span>
                              <span className="font-mono tabular-nums">
                                {!d || d.closed ? 'Closed' : `${d.open}–${d.close}`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Booking & Walk-in Queue Side Panel */}
        <aside
          id="storefront-booking-panel"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 lg:sticky lg:top-24"
        >
          {createdCode ? (
            <div className="text-center py-4 space-y-3">
              <CheckCircle2 className="w-10 h-10 text-[#006e51] mx-auto" />
              <p className="text-xs font-semibold text-slate-500">
                {createdCode.kind === 'queue' ? 'Queue ticket issued' : 'Booking request sent'}
              </p>
              <p className="font-mono text-3xl font-bold tracking-wider text-[#0b1526]">
                {createdCode.code}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Save this private code to track your live status at <strong>{createdCode.bizName}</strong>.
                {createdCode.kind === 'queue' && ` Estimated service time: ~${summary.totalDurationMinutes} min.`}
              </p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
                <button
                  type="button"
                  onClick={() => onTrackCode(createdCode.code)}
                  className="px-4 py-2.5 text-xs font-bold text-white bg-[#006e51] hover:bg-[#005841] rounded-xl cursor-pointer"
                >
                  Track live status
                </button>
                {waHref && (
                  <a
                    href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                      `Hello ${createdCode.bizName}, my SokoStyle ${createdCode.kind === 'queue' ? 'queue code' : 'booking code'} is ${createdCode.code}.`,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2.5 text-xs font-bold text-[#006e51] bg-[#ecfdf5] border border-[#a7f3d0] rounded-xl inline-flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Message salon
                  </a>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-[#f8fafc] border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 truncate font-medium">{summary.combinedName}</span>
                <span className="font-mono font-bold text-[#0b1526] shrink-0 tabular-nums">
                  {summary.totalDurationMinutes}m
                  {showPrices ? ` · ${formatRwf(summary.totalPriceRwf)}` : ''}
                </span>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  disabled={!branchWalkIns}
                  onClick={() => onChangeFlowMode('queue')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    flowMode === 'queue' ? 'bg-white text-[#0b1526] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <Ticket className="w-3.5 h-3.5" />
                  {t('joinQueue')}
                </button>
                <button
                  type="button"
                  disabled={!branchAppointments}
                  onClick={() => onChangeFlowMode('book')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-bold rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    flowMode === 'book' ? 'bg-white text-[#0b1526] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  {t('bookSlot')}
                </button>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Branch</span>
                <select
                  value={selectedBranchId}
                  onChange={(e) => onChangeBranch(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  {business.branches.map((br) => (
                    <option key={br.id} value={br.id}>
                      {br.name} — {br.district}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Your name *</span>
                <input
                  type="text"
                  value={custName}
                  onChange={(e) => onChangeCustName(e.target.value)}
                  placeholder="Guest name or full name"
                  className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700">
                  Phone {flowMode === 'queue' ? '(optional for walk-in)' : '(for reminders)'}
                </span>
                <input
                  type="tel"
                  value={custPhone}
                  onChange={(e) => onChangeCustPhone(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 text-sm font-mono border border-slate-300 rounded-xl"
                />
              </label>

              {business.staffNames.length > 0 && (
                <label className="block">
                  <span className="text-xs font-semibold text-slate-700">
                    Preferred professional {requireStaff ? '*' : ''}
                  </span>
                  <select
                    value={preferredStaff}
                    onChange={(e) => onChangeStaff(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="">
                      {requireStaff ? 'Select a professional' : 'Any available professional'}
                    </option>
                    {business.staffNames.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {flowMode === 'queue' && (
                <div className="flex items-center gap-2 text-xs text-slate-600 bg-[#f8fafc] border border-slate-200 rounded-xl px-3 py-2.5">
                  <Clock className="w-4 h-4 text-[#006e51] shrink-0" />
                  <span>
                    Estimated service duration: <strong>{summary.totalDurationMinutes} min</strong>. Watch your code after joining for live updates.
                  </span>
                </div>
              )}

              {flowMode === 'book' && (() => {
                const dayHours = selectedBranch?.hours?.[getWeekdayKey(bookingDate)];
                const isClosedDay = Boolean(dayHours?.closed);
                const slots = isClosedDay
                  ? []
                  : generateAvailableSlots(
                      dayHours?.open || '08:00',
                      dayHours?.close || '20:00',
                      selectedBranch?.slotIntervalMinutes || 30,
                      summary.totalDurationMinutes,
                    );
                const chosenStaffKey = preferredStaff ? normalizeStaffKey(preferredStaff) : '';
                const isSlotTaken = (slotTime: string) => {
                  if (!chosenStaffKey) return false;
                  const needed = getSlotBuckets(slotTime, summary.totalDurationMinutes);
                  return needed.some((b) =>
                    slotLocks.some((lk) => lk.staffKey === chosenStaffKey && lk.bucketTime === b),
                  );
                };

                return (
                  <div className="space-y-2.5">
                    <label className="block">
                      <span className="text-xs font-semibold text-slate-700">Date</span>
                      <input
                        type="date"
                        min={getKigaliTodayKey()}
                        value={bookingDate}
                        onChange={(e) => onChangeBookingDate(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl"
                      />
                    </label>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-slate-700">Available time slots</span>
                        {slotsLoading && (
                          <span className="text-[10px] text-slate-500">Checking live availability...</span>
                        )}
                      </div>
                      {isClosedDay ? (
                        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                          This branch is closed on the selected day. Pick another date.
                        </p>
                      ) : (
                        <div className="grid grid-cols-4 gap-1.5 max-h-40 overflow-y-auto pr-1">
                          {slots.map((slot) => {
                            const taken = isSlotTaken(slot);
                            const active = bookingTime === slot && !taken;
                            return (
                              <button
                                key={slot}
                                type="button"
                                disabled={taken}
                                onClick={() => onChangeBookingTime(slot)}
                                className={`py-2 text-[11px] font-mono rounded-lg border transition-colors ${
                                  taken
                                    ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed'
                                    : active
                                      ? 'bg-[#0b1526] border-[#0b1526] text-white font-semibold cursor-pointer'
                                      : 'bg-white border-slate-200 text-slate-800 hover:border-[#006e51] cursor-pointer'
                                }`}
                              >
                                {slot}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {!preferredStaff && (
                        <p className="text-[11px] text-slate-500 mt-1">
                          Choose a specific professional above to lock their exact slot and see booked times.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })()}

              {business.bookingPolicy && (
                <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
                  <strong>Policy:</strong> {business.bookingPolicy}
                </p>
              )}

              <button
                type="button"
                onClick={onSubmit}
                disabled={submitting || (requireStaff && !preferredStaff)}
                className="w-full min-h-[44px] py-2.5 text-sm font-bold text-white bg-[#006e51] rounded-xl hover:bg-[#005841] disabled:opacity-50 cursor-pointer transition-colors"
              >
                {submitting
                  ? 'Submitting...'
                  : flowMode === 'queue'
                    ? t('getQueueTicket')
                    : t('requestAppointment')}
              </button>
            </>
          )}
        </aside>
      </div>

      {/* Storefront QR Modal */}
      {qrOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1526]/60 backdrop-blur-xs"
          onClick={() => setQrOpen(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 max-w-xs w-full text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="font-display font-bold text-sm text-[#0b1526]">Storefront QR</p>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                className="p-1 text-slate-500 hover:text-[#0b1526] cursor-pointer"
                aria-label="Close QR modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="inline-block p-4 rounded-2xl border border-slate-200 bg-white">
              <QRCodeSVG value={shareUrl} size={184} />
            </div>
            <div>
              <p className="font-display font-bold text-[#0b1526]">{business.name}</p>
              <p className="text-[11px] font-mono text-slate-500 break-all mt-1">{shareUrl}</p>
            </div>
          </div>
        </div>
      )}

      {/* Gallery Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1526]/85 backdrop-blur-xs"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-5 right-5 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            aria-label="Close photo"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={lightboxUrl}
            alt="Portfolio preview"
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[85dvh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
