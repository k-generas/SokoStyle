import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  Instagram,
  MapPin,
  Megaphone,
  MessageCircle,
  Minus,
  Navigation,
  Phone,
  Plus,
  QrCode,
  Scissors,
  ShoppingBag,
  Star,
  Tag,
  Ticket,
  Trash2,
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
  PublicBusinessProductSummary,
  PublicBusinessRecord,
  PublicBusinessServiceSummary,
  PublicOfferRecord,
  PublicReviewRecord,
  PublicSlotLockRecord,
  WeeklyHours,
} from '../types/sokostyle';

export type StoreTab = 'home' | 'services' | 'products' | 'gallery' | 'team' | 'offers' | 'reviews' | 'contact';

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
  const [storeTab, setStoreTab] = useState<StoreTab>(initialSubpage);
  const [serviceCatFilter, setServiceCatFilter] = useState<string>('all');
  const [productCatFilter, setProductCatFilter] = useState<string>('all');
  const [offers, setOffers] = useState<PublicOfferRecord[]>([]);
  const [qrOpen, setQrOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [bookingDrawerOpen, setBookingDrawerOpen] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartName, setCartName] = useState(custName);
  const [cartPhone, setCartPhone] = useState(custPhone);
  const [cartNote, setCartNote] = useState('');
  const [msgName, setMsgName] = useState(custName);
  const [msgPhone, setMsgPhone] = useState(custPhone);
  const [msgBody, setMsgBody] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPromo, setCopiedPromo] = useState<string | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);

  const accent =
    business.brandColor && /^#[0-9a-fA-F]{6}$/.test(business.brandColor)
      ? business.brandColor
      : '#006e51';

  const settings = business.storefrontSettings;
  const products = useMemo(() => business.products ?? [], [business.products]);
  const gallery = useMemo(() => business.galleryUrls ?? [], [business.galleryUrls]);
  const showPrices = settings?.showPricesPublicly !== false;
  const showStaff = settings?.showStaffPublicly !== false && business.staffNames.length > 0;
  const showGallery = settings?.showGalleryPublicly !== false && gallery.length > 0;
  const showProducts = settings?.showProductsPublicly !== false && products.length > 0;
  const showReviews = settings?.showReviewsPublicly !== false;
  const showOffers = settings?.showOffersPublicly !== false;
  const requireStaff = Boolean(settings?.requireStaffSelection && business.staffNames.length > 0);

  useEffect(() => {
    setStoreTab(initialSubpage);
  }, [initialSubpage]);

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

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === 'ArrowRight') setLightboxIdx((i) => (i === null ? null : (i + 1) % gallery.length));
      if (e.key === 'ArrowLeft')
        setLightboxIdx((i) => (i === null ? null : (i - 1 + gallery.length) % gallery.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, gallery.length]);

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

  const serviceCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const svc of business.services) {
      const cat = svc.category || 'Services';
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [business.services]);

  const filteredServices = useMemo(
    () =>
      serviceCatFilter === 'all'
        ? business.services
        : business.services.filter((s) => (s.category || 'Services') === serviceCatFilter),
    [business.services, serviceCatFilter],
  );

  const productCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const cat = p.category || 'Hair care';
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [products]);

  const filteredProducts = useMemo(
    () =>
      productCatFilter === 'all'
        ? products
        : products.filter((p) => (p.category || 'Hair care') === productCatFilter),
    [products, productCatFilter],
  );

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
    if (storeReviews.length === 0) return null;
    return (storeReviews.reduce((sum, r) => sum + r.rating, 0) / storeReviews.length).toFixed(1);
  }, [storeReviews]);

  const baseShareUrl = isCustomDomain
    ? `https://${business.customDomain || window.location.host}`
    : typeof window !== 'undefined'
      ? `${window.location.origin}/shops/${business.slug}`
      : `https://sokostyle.vercel.app/shops/${business.slug}`;
  const shareUrl = storeTab === 'home' ? baseShareUrl : `${baseShareUrl}/${storeTab}`;

  const contactPhone = selectedBranch?.phone || business.phone || '';
  const waDigits = cleanWhatsAppDigits(business.whatsappPhone || contactPhone);
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hello ${business.name}, I saw your website and would like to inquire.`)}`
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

  const openBookingWithService = (svc?: PublicBusinessServiceSummary, mode: 'queue' | 'book' = 'book') => {
    if (svc && !selectedServiceIds.includes(svc.id)) {
      onToggleService(svc.id);
    }
    if (mode === 'queue' && branchWalkIns) onChangeFlowMode('queue');
    else if (mode === 'book' && branchAppointments) onChangeFlowMode('book');
    else if (branchWalkIns) onChangeFlowMode('queue');
    setBookingDrawerOpen(true);
  };

  const handleWhatsAppCartOrder = () => {
    if (!waDigits || cartItems.length === 0) return;
    const lines = [
      `Hello ${business.name}, I would like to order:`,
      ...cartItems.map(
        ({ product, qty }) => `• ${qty}× ${product.name} — ${formatRwf(product.priceRwf * qty)}`,
      ),
      `Total: ${formatRwf(cartTotalRwf)}`,
      cartName.trim() ? `Name: ${cartName.trim()}` : '',
      cartPhone.trim() ? `Phone: ${cartPhone.trim()}` : '',
      cartNote.trim() ? `Note: ${cartNote.trim()}` : '',
    ].filter(Boolean);
    window.open(`https://wa.me/${waDigits}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noreferrer');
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
    window.open(`https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`, '_blank', 'noreferrer');
  };

  const navItems: Array<{ id: StoreTab; label: string }> = [
    { id: 'home', label: 'Home' },
    { id: 'services', label: 'Services' },
    ...(showProducts ? [{ id: 'products' as const, label: 'Products' }] : []),
    ...(showGallery ? [{ id: 'gallery' as const, label: 'Our work' }] : []),
    ...(showStaff ? [{ id: 'team' as const, label: 'Team' }] : []),
    ...(showOffers && offers.length > 0 ? [{ id: 'offers' as const, label: 'Offers' }] : []),
    ...(showReviews && storeReviews.length > 0 ? [{ id: 'reviews' as const, label: 'Reviews' }] : []),
    { id: 'contact', label: 'Contact us' },
  ];

  const renderServiceCard = (svc: PublicBusinessServiceSummary) => {
    const picked = selectedServiceIds.includes(svc.id);
    return (
      <article
        key={svc.id}
        className={`group rounded-2xl bg-white border overflow-hidden flex flex-col transition-all hover:shadow-md ${
          picked ? 'border-2 shadow-sm' : 'border-slate-200/90'
        }`}
        style={picked ? { borderColor: accent } : undefined}
      >
        <div className="relative aspect-[4/4.3] bg-[#fdf4ee] overflow-hidden">
          {svc.imageUrl ? (
            <img
              src={svc.imageUrl}
              alt={svc.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-br from-[#fdf4ee] via-[#f8fafc] to-[#eef2f6]">
              <Scissors className="w-8 h-8 mb-2 opacity-50" style={{ color: accent }} />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {svc.category || business.category.replace('_', ' ')}
              </span>
            </div>
          )}
          <span
            className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-white text-[11px] font-bold shadow-xs"
            style={{ backgroundColor: accent }}
          >
            {formatDurationLabel(svc.durationMinutes)}
          </span>
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          <div>
            <h3 className="font-display text-[15px] font-extrabold text-[#0b1526] leading-snug line-clamp-2">
              {svc.name}
            </h3>
            {svc.description && (
              <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                {svc.description}
              </p>
            )}
          </div>

          <div className="flex items-end justify-between gap-2 pt-1">
            {showPrices ? (
              <div className="min-w-0">
                <p
                  className="font-display text-base font-extrabold tabular-nums leading-none"
                  style={{ color: accent }}
                >
                  {svc.priceRwf.toLocaleString('en-US')}
                </p>
                <p className="text-[10px] font-extrabold uppercase tracking-wider mt-0.5" style={{ color: accent }}>
                  RWF
                </p>
              </div>
            ) : (
              <span className="text-xs text-slate-400">Ask price</span>
            )}

            <button
              type="button"
              onClick={() => openBookingWithService(svc, branchAppointments ? 'book' : 'queue')}
              className="px-3.5 py-2 rounded-full text-white text-xs font-bold inline-flex items-center gap-1 transition-transform active:scale-[0.97] cursor-pointer shrink-0"
              style={{ backgroundColor: picked ? accent : '#0b1526' }}
            >
              <span>{branchAppointments ? 'Book' : 'Queue'}</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  const renderProductCard = (prod: PublicBusinessProductSummary) => {
    const qtyInCart = cart[prod.id] ?? 0;
    const outOfStock = prod.stockQty <= 0;
    return (
      <article
        key={prod.id}
        className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden flex flex-col hover:shadow-md transition-all"
      >
        <div className="relative aspect-square bg-[#f8fafc] overflow-hidden">
          {prod.imageUrl ? (
            <img
              src={prod.imageUrl}
              alt={prod.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-[#f8fafc] text-slate-300">
              <ShoppingBag className="w-10 h-10" />
            </div>
          )}
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#0b1526]/85 text-white text-[10px] font-bold">
            {prod.category || 'Product'}
          </span>
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
          <div>
            <h3 className="font-display text-[15px] font-extrabold text-[#0b1526] leading-snug line-clamp-2">
              {prod.name}
            </h3>
            {prod.description && (
              <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                {prod.description}
              </p>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-base font-extrabold tabular-nums" style={{ color: accent }}>
                {formatRwf(prod.priceRwf)}
              </p>
              {outOfStock ? (
                <span className="text-[10px] font-bold text-red-600">Out of stock</span>
              ) : prod.stockQty <= 3 ? (
                <span className="text-[10px] font-bold text-amber-700">{prod.stockQty} left</span>
              ) : null}
            </div>

            {qtyInCart > 0 ? (
              <div className="h-10 rounded-full border border-slate-300 bg-slate-50 px-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setCartQty(prod.id, qtyInCart - 1)}
                  className="w-7 h-7 rounded-full bg-white border border-slate-200 flex items-center justify-center text-[#0b1526] cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-xs font-bold tabular-nums">{qtyInCart} in bag</span>
                <button
                  type="button"
                  onClick={() => addToCart(prod.id, prod.stockQty)}
                  disabled={qtyInCart >= prod.stockQty}
                  className="w-7 h-7 rounded-full bg-white border border-slate-200 flex items-center justify-center text-[#0b1526] disabled:opacity-40 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(prod.id, prod.stockQty)}
                className="w-full h-10 rounded-full bg-[#0b1526] hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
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

  return (
    <div className={standalone ? 'min-h-screen bg-white text-[#0b1526] pb-28 md:pb-0' : 'space-y-6'}>
      {/* Dedicated Salon Website Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => switchTab('home')}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer"
            >
              <div
                className="w-10 h-10 rounded-full overflow-hidden border border-slate-200 flex items-center justify-center text-white font-display font-extrabold text-sm shrink-0"
                style={{ backgroundColor: accent }}
              >
                {business.logoUrl && !logoFailed ? (
                  <img
                    src={business.logoUrl}
                    alt={`${business.name} logo`}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoFailed(true)}
                    className="w-full h-full object-cover bg-white"
                  />
                ) : (
                  business.name.slice(0, 2).toUpperCase()
                )}
              </div>
              <span className="font-display font-extrabold text-base text-[#0b1526] truncate max-w-[180px] sm:max-w-[220px]">
                {business.name}
              </span>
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
                  className={`px-3 py-2 rounded-lg text-[13.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active ? 'text-[#0b1526] font-extrabold' : 'text-slate-600 hover:text-[#0b1526]'
                  }`}
                  style={active ? { color: accent } : undefined}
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
                className="relative w-10 h-10 rounded-full border border-slate-200 hover:border-slate-300 bg-white flex items-center justify-center text-[#0b1526] cursor-pointer"
              >
                <ShoppingBag className="w-[18px] h-[18px]" />
                {cartCount > 0 && (
                  <span
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-white font-mono text-[10px] font-bold flex items-center justify-center tabular-nums"
                    style={{ backgroundColor: accent }}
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
              className="h-10 px-4 sm:px-5 rounded-full text-white text-xs sm:text-[13px] font-extrabold shadow-xs hover:opacity-95 disabled:opacity-45 whitespace-nowrap cursor-pointer"
              style={{ backgroundColor: accent }}
            >
              {branchAppointments ? 'Book Now' : 'Join Queue'}
            </button>
          </div>
        </div>

        {/* Mobile scrollable sub-navigation */}
        <div className="lg:hidden border-t border-slate-100 px-3 py-2 flex items-center gap-1 overflow-x-auto bg-white">
          {navItems.map((item) => {
            const active = storeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-white' : 'text-slate-600 bg-slate-100'
                }`}
                style={active ? { backgroundColor: accent } : undefined}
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
        <div className="bg-slate-50 border-b border-slate-200/70 px-4 sm:px-6 py-2">
          <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-3 text-xs">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-[#0b1526] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All salons on SokoStyle
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleFavorite}
                className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#0b1526] cursor-pointer"
              >
                <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-red-500 text-red-500' : ''}`} />
                <span className="hidden sm:inline">{isFavorite ? 'Saved' : 'Save'}</span>
              </button>
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#0b1526] cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">QR</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#0b1526] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{copiedLink ? 'Copied' : 'Share'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAGE: HOME */}
      {storeTab === 'home' && (
        <div>
          <section className="bg-[#fdf4ee] border-b border-slate-200/70">
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6 space-y-5">
                <p className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider" style={{ color: accent }}>
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: accent }} />
                  {openStatusLabel} · {selectedBranch?.district || business.primaryDistrict}
                </p>

                <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-[#0b1526] leading-[1.05] tracking-[-0.03em]">
                  {business.name}
                </h1>

                {business.description && (
                  <p className="text-base text-slate-600 leading-relaxed max-w-[52ch]">
                    {business.description}
                  </p>
                )}

                {business.branches.length > 1 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {business.branches.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onChangeBranch(b.id)}
                        className={`px-3.5 py-2 rounded-full border text-xs font-bold cursor-pointer ${
                          selectedBranch?.id === b.id
                            ? 'text-white border-transparent'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                        style={selectedBranch?.id === b.id ? { backgroundColor: accent } : undefined}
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
                      className="px-6 py-3.5 rounded-full text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-sm hover:opacity-95 disabled:opacity-45 cursor-pointer"
                      style={{ backgroundColor: accent }}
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
                      className="px-6 py-3.5 rounded-full bg-[#0b1526] text-white text-sm font-extrabold inline-flex items-center gap-2 hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
                    >
                      <Ticket className="w-4 h-4" />
                      Join walk-in queue
                    </button>
                  )}
                  {showProducts && (
                    <button
                      type="button"
                      onClick={() => switchTab('products')}
                      className="px-5 py-3.5 rounded-full bg-white border border-slate-300 text-[#0b1526] text-sm font-bold inline-flex items-center gap-2 hover:border-[#0b1526] cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      Shop products
                    </button>
                  )}
                </div>

                {avgRating && (
                  <p className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 pt-1">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                    <span className="font-bold text-[#0b1526]">{avgRating}</span>
                    <span>from {storeReviews.length} verified reviews</span>
                  </p>
                )}
              </div>

              <div className="lg:col-span-6">
                <div className="aspect-[16/11] rounded-3xl overflow-hidden border border-slate-200/80 shadow-xl bg-gradient-to-br from-[#0b1526] to-[#1e293b]">
                  {business.coverImageUrl && !coverFailed ? (
                    <img
                      src={business.coverImageUrl}
                      alt={business.name}
                      referrerPolicy="no-referrer"
                      onError={() => setCoverFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : gallery[0] ? (
                    <img
                      src={gallery[0]}
                      alt={`${business.name} work`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-white">
                      <Scissors className="w-12 h-12 mb-3 opacity-80" />
                      <p className="font-display text-2xl font-extrabold">{business.name}</p>
                      <p className="text-sm text-white/75 mt-1 capitalize">
                        {business.category.replace('_', ' ')} · {selectedBranch?.district || business.primaryDistrict}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Featured Services Preview */}
          {business.services.length > 0 && (
            <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b1526]">
                    Popular <span style={{ color: accent }}>services</span>
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">Clear prices in RWF before you book or walk in.</p>
                </div>
                <button
                  type="button"
                  onClick={() => switchTab('services')}
                  className="text-xs sm:text-sm font-bold inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                  style={{ color: accent }}
                >
                  View all ({business.services.length})
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {business.services.slice(0, 5).map(renderServiceCard)}
              </div>
            </section>
          )}

          {/* Retail Products Preview */}
          {showProducts && (
            <section className="bg-[#fdf4ee]/60 border-y border-slate-200/70">
              <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-6">
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b1526]">
                      Salon <span style={{ color: accent }}>products</span>
                    </h2>
                    <p className="text-sm text-slate-500 mt-1">Order directly from the salon via WhatsApp.</p>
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {products.slice(0, 4).map(renderProductCard)}
                </div>
              </div>
            </section>
          )}

          {/* Gallery Preview */}
          {showGallery && (
            <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-6">
              <div className="flex items-end justify-between gap-4">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b1526]">
                  Our <span style={{ color: accent }}>work</span>
                </h2>
                <button
                  type="button"
                  onClick={() => switchTab('gallery')}
                  className="text-xs sm:text-sm font-bold inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                  style={{ color: accent }}
                >
                  Full gallery ({gallery.length})
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {gallery.slice(0, 4).map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="aspect-square rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer"
                  >
                    <img
                      src={url}
                      alt={`${business.name} work ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* PAGE: SERVICES */}
      {storeTab === 'services' && (
        <div>
          <section className="bg-[#fdf4ee] border-b border-slate-200/70">
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-4">
              <p className="text-xs text-slate-500 font-medium">
                <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                  Home
                </button>{' '}
                / <span className="text-[#0b1526] font-semibold">Services</span>
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-[#0b1526] tracking-[-0.03em]">
                Our <span style={{ color: accent }}>services</span>
              </h1>
              <p className="text-base text-slate-600 max-w-2xl leading-relaxed">
                Every service comes with a clear price in RWF and duration. Book online or join the live walk-in queue.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openBookingWithService(undefined, branchAppointments ? 'book' : 'queue')}
                  className="px-6 py-3 rounded-full text-white text-sm font-extrabold shadow-xs cursor-pointer"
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
                  className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                    serviceCatFilter === 'all' ? 'bg-[#0b1526] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  All ({business.services.length})
                </button>
                {serviceCategories.map(([cat, count]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setServiceCatFilter(cat)}
                    className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                      serviceCatFilter === cat ? 'bg-[#0b1526] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                ))}
              </div>
            )}

            {filteredServices.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
                No services published yet.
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
          <section className="bg-[#fdf4ee] border-b border-slate-200/70">
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-3">
              <p className="text-xs text-slate-500 font-medium">
                <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                  Home
                </button>{' '}
                / <span className="text-[#0b1526] font-semibold">Products</span>
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-[#0b1526] tracking-[-0.03em]">
                Shop <span style={{ color: accent }}>products</span>
              </h1>
              <p className="text-base text-slate-600 max-w-2xl">
                Add items to your bag and send your complete order directly to {business.name} on WhatsApp.
              </p>
            </div>
          </section>

          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
            {products.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
                No retail products are listed in this salon&apos;s shop yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <aside className="lg:col-span-3 space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 px-3 mb-2">
                    Categories
                  </p>
                  <button
                    type="button"
                    onClick={() => setProductCatFilter('all')}
                    className={`w-full px-4 py-2.5 rounded-full text-xs font-bold flex items-center justify-between cursor-pointer ${
                      productCatFilter === 'all'
                        ? 'bg-[#0b1526] text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>All products</span>
                    <span className="font-mono tabular-nums opacity-80">{products.length}</span>
                  </button>
                  {productCategories.map(([cat, count]) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setProductCatFilter(cat)}
                      className={`w-full px-4 py-2.5 rounded-full text-xs font-bold flex items-center justify-between cursor-pointer ${
                        productCatFilter === cat
                          ? 'bg-[#0b1526] text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{cat}</span>
                      <span className="font-mono tabular-nums opacity-80">{count}</span>
                    </button>
                  ))}
                </aside>

                <div className="lg:col-span-9 space-y-4">
                  <p className="text-xs font-semibold text-slate-500">
                    {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {filteredProducts.map(renderProductCard)}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* PAGE: GALLERY / OUR WORK */}
      {storeTab === 'gallery' && (
        <div>
          <section className="bg-[#fdf4ee] border-b border-slate-200/70">
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-3">
              <p className="text-xs text-slate-500 font-medium">
                <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                  Home
                </button>{' '}
                / <span className="text-[#0b1526] font-semibold">Our work</span>
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-[#0b1526] tracking-[-0.03em]">
                Our <span style={{ color: accent }}>work</span>
              </h1>
            </div>
          </section>

          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
            {gallery.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
                <ImageIcon className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                No portfolio photos uploaded yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {gallery.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="aspect-[4/4.3] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer hover:shadow-md transition-shadow"
                  >
                    <img
                      src={url}
                      alt={`${business.name} portfolio ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                    />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* PAGE: TEAM */}
      {storeTab === 'team' && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-6">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0b1526]">
            Our <span style={{ color: accent }}>team</span>
          </h1>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {business.staffNames.map((name) => (
              <div
                key={name}
                className="p-5 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-12 h-12 rounded-full text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0"
                    style={{ backgroundColor: accent }}
                  >
                    {name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-[#0b1526] truncate">{name}</p>
                    <p className="text-xs text-slate-500 flex items-center gap-1">
                      <Users className="w-3 h-3" /> Specialist
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onChangeStaff(name);
                    openBookingWithService(undefined, branchAppointments ? 'book' : 'queue');
                  }}
                  className="px-3.5 py-2 rounded-full text-white text-xs font-bold cursor-pointer shrink-0"
                  style={{ backgroundColor: '#0b1526' }}
                >
                  Choose
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* PAGE: OFFERS */}
      {storeTab === 'offers' && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-6">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0b1526]">
            Active <span style={{ color: accent }}>offers</span>
          </h1>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {offers.map((offer) => (
              <div key={offer.id} className="p-6 rounded-2xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
                      {offer.discountLabel}
                    </p>
                    <h3 className="font-display text-lg font-extrabold text-[#0b1526] mt-1">
                      {offer.title}
                    </h3>
                  </div>
                  <Tag className="w-5 h-5 text-slate-300 shrink-0" />
                </div>
                {offer.description && <p className="text-sm text-slate-600">{offer.description}</p>}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <span className="text-xs text-slate-500">Valid until {offer.validUntil}</span>
                  {offer.promoCode && (
                    <button
                      type="button"
                      onClick={() => void handleCopyPromo(offer.promoCode)}
                      className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 font-mono text-xs font-bold text-[#0b1526] inline-flex items-center gap-1.5 cursor-pointer"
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
      )}

      {/* PAGE: REVIEWS */}
      {storeTab === 'reviews' && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-6">
          <div className="flex items-end justify-between gap-4">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0b1526]">
              Customer <span style={{ color: accent }}>reviews</span>
            </h1>
            {avgRating && (
              <p className="inline-flex items-center gap-1.5 font-display text-xl font-extrabold tabular-nums">
                <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
                {avgRating} <span className="text-sm font-medium text-slate-500">({storeReviews.length})</span>
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {storeReviews.map((rev) => (
              <article key={rev.id} className="p-5 rounded-2xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-[#0b1526]">{rev.authorName}</p>
                    <p className="text-[11px] text-slate-500">{rev.serviceName} · {rev.branchName}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-amber-600">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                    {rev.rating}.0
                  </span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                {rev.businessReply && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700">
                    <p className="font-bold text-[#0b1526] mb-0.5">{business.name} replied:</p>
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
            ))}
          </div>
        </section>
      )}

      {/* PAGE: CONTACT US */}
      {storeTab === 'contact' && (
        <div>
          <section className="bg-[#fdf4ee] border-b border-slate-200/70">
            <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-3">
              <p className="text-xs text-slate-500 font-medium">
                <button type="button" onClick={() => switchTab('home')} className="hover:underline cursor-pointer">
                  Home
                </button>{' '}
                / <span className="text-[#0b1526] font-semibold">Contact us</span>
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-[#0b1526] tracking-[-0.03em]">
                Contact <span style={{ color: accent }}>us</span>
              </h1>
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

      {/* Minimal Storefront Footer */}
      <footer className="mt-12 border-t border-slate-200 bg-white px-4 sm:px-6 py-8">
        <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} <strong className="text-[#0b1526]">{business.name}</strong>
            {selectedBranch?.district ? ` · ${selectedBranch.district}` : ''}
          </p>
          <p className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" />
            Powered by <strong className="text-[#0b1526]">SokoStyle</strong>
          </p>
        </div>
      </footer>

      {/* Floating WhatsApp Shortcut */}
      {waHref && typeof document !== 'undefined' && createPortal(
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          aria-label={`Message ${business.name} on WhatsApp`}
          className="fixed bottom-[calc(140px+env(safe-area-inset-bottom,0px))] md:bottom-6 right-4 z-[43] w-13 h-13 rounded-full text-white shadow-xl flex items-center justify-center hover:scale-105 transition-transform"
          style={{ backgroundColor: accent }}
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
              {cartItems.length === 0 ? (
                <div className="text-center py-12 text-sm text-slate-500">
                  <ShoppingBag className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                  Your bag is empty.
                </div>
              ) : (
                cartItems.map(({ product, qty }) => (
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
                        {formatRwf(product.priceRwf * qty)}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <button type="button" onClick={() => setCartQty(product.id, qty - 1)} className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center cursor-pointer"><Minus className="w-3 h-3" /></button>
                        <span className="font-mono text-xs font-bold tabular-nums w-5 text-center">{qty}</span>
                        <button type="button" onClick={() => addToCart(product.id, product.stockQty)} disabled={qty >= product.stockQty} className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center disabled:opacity-40 cursor-pointer"><Plus className="w-3 h-3" /></button>
                        <button type="button" onClick={() => setCartQty(product.id, 0)} className="ml-auto p-1 text-slate-400 hover:text-red-600 cursor-pointer" aria-label="Remove"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  </div>
                ))
              )}

              {cartItems.length > 0 && (
                <div className="space-y-3 pt-3 border-t border-slate-200">
                  <input type="text" value={cartName} onChange={(e) => setCartName(e.target.value)} placeholder="Your name" className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl" />
                  <input type="tel" value={cartPhone} onChange={(e) => setCartPhone(e.target.value)} placeholder="Phone number" className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl" />
                  <input type="text" value={cartNote} onChange={(e) => setCartNote(e.target.value)} placeholder="Pickup or delivery note (optional)" className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl" />
                </div>
              )}
            </div>

            {cartItems.length > 0 && (
              <div className="p-5 border-t border-slate-200 space-y-3 bg-slate-50 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-600">Total</span>
                  <span className="font-display text-xl font-extrabold tabular-nums text-[#0b1526]">
                    {formatRwf(cartTotalRwf)}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!waDigits}
                  onClick={handleWhatsAppCartOrder}
                  className="w-full py-3.5 rounded-full text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-45 cursor-pointer"
                  style={{ backgroundColor: accent }}
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{waDigits ? 'Order via WhatsApp' : 'Add WhatsApp number in settings'}</span>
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
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Selected service</p>
                    <p className="text-sm font-bold text-[#0b1526]">{summary.combinedName || 'Choose a service'}</p>
                    <p className="text-xs text-slate-500">
                      {formatDurationLabel(summary.totalDurationMinutes)}
                      {showPrices ? ` · ${formatRwf(summary.totalPriceRwf)}` : ''}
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

                  <label className="block">
                    <span className="text-xs font-bold text-slate-700">
                      Professional {requireStaff ? '*' : '(optional)'}
                    </span>
                    <select
                      value={preferredStaff}
                      onChange={(e) => onChangeStaff(e.target.value)}
                      className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                    >
                      <option value="">{requireStaff ? 'Select a professional...' : 'Any available professional'}</option>
                      {business.staffNames.map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </label>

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

      {/* Lightbox Modal */}
      {lightboxIdx !== null && gallery[lightboxIdx] && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1526]/90 backdrop-blur-xs" onClick={() => setLightboxIdx(null)}>
          <button type="button" onClick={() => setLightboxIdx(null)} className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer" aria-label="Close gallery">
            <X className="w-6 h-6" />
          </button>
          {gallery.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIdx((lightboxIdx - 1 + gallery.length) % gallery.length);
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
                  setLightboxIdx((lightboxIdx + 1) % gallery.length);
                }}
                className="absolute right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                aria-label="Next photo"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}
          <img
            src={gallery[lightboxIdx]}
            alt={`Gallery ${lightboxIdx + 1}`}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
          />
        </div>,
        document.body,
      )}
    </div>
  );
}
