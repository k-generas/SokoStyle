import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Heart,
  LifeBuoy,
  MapPin,
  MessageCircle,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  Store,
  Ticket,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { BUSINESS_CATEGORIES, formatRwf, RWANDA_DISTRICTS } from '../data/templates';
import { formatCurrencyAmount } from '../lib/countriesConfig';
import { buildWhatsAppUrl } from '../lib/integrations';
import { getSalonCardCover } from '../lib/categoryCover';
import { SokoLogo } from './SokoLogo';
import { PublicFooter } from './PublicFooter';
import { StorefrontDetailView, type StoreTab } from './StorefrontDetailView';
import {
  generateAvailableSlots,
  getKigaliTodayKey,
  getSlotBuckets,
  getWeekdayKey,
  normalizeStaffKey,
} from '../lib/dateUtils';
import {
  cancelOwnAppointment,
  createAppointment,
  createQueueTicket,
  createSupportTicket,
  loadCustomerActivity,
  loadCustomerFavorites,
  loadPublicBusinessBySlug,
  loadPublicBusinesses,
  loadPublicSlotLocks,
  lookupPublicBooking,
  lookupPublicOrder,
  lookupPublicTicket,
  toggleFavoriteBusiness,
} from '../lib/platformService';
import { claimGuestQueueTicket } from '../lib/identityService';
import { flagPublicReview, loadBusinessReviews, submitVerifiedReview } from '../lib/operationsService';
import { useLanguage } from '../lib/i18n';
import { applyHeadSeo, trackSeoEvent } from '../lib/seoHead';
import type {
  CustomerActivityRecord,
  FavoriteBusinessRecord,
  PublicBookingLookup,
  PublicBusinessRecord,
  PublicOrderLookup,
  PublicReviewRecord,
  PublicSlotLockRecord,
  PublicTicketLookup,
  QueueTicketStatus,
} from '../types/sokostyle';

interface CustomerPortalViewProps {
  user: User | null;
  initialSlug?: string | null;
  initialSubpage?: StoreTab;
  isCustomDomain?: boolean;
  onSignInPrompt: () => void;
  onBackToLanding?: () => void;
  onNavigate?: (path: string) => void;
}

const QUEUE_EXPLANATION: Record<QueueTicketStatus, string> = {
  waiting: 'You are in the queue. Watch this code for your turn.',
  called: 'The business is ready for you. Please head to the counter.',
  in_service: 'Your service has started.',
  completed: 'Your service is finished. Thank you for visiting.',
  skipped: 'The business could not reach you when called. Speak to staff to rejoin.',
  left: 'This ticket was marked as left the queue.',
  no_show: 'This ticket was marked as a no-show after being called.',
  cancelled: 'This queue entry was cancelled.',
};

type CustomerTab = 'discover' | 'track' | 'activity' | 'favorites' | 'support';

export function CustomerPortalView({
  user,
  initialSlug,
  initialSubpage = 'home',
  isCustomDomain = false,
  onSignInPrompt,
  onBackToLanding,
  onNavigate,
}: CustomerPortalViewProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<CustomerTab>('discover');
  const [businesses, setBusinesses] = useState<PublicBusinessRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'walk_in' | 'booking' | 'products'>('all');
  const [sortBy, setSortBy] = useState<'recommended' | 'most_services' | 'lowest_price'>('recommended');

  const [selectedBiz, setSelectedBiz] = useState<PublicBusinessRecord | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [preferredStaff, setPreferredStaff] = useState('');
  const [custName, setCustName] = useState(user?.displayName ?? '');
  const [custPhone, setCustPhone] = useState('+250 788 ');
  const [bookingDate, setBookingDate] = useState(getKigaliTodayKey());
  const [bookingTime, setBookingTime] = useState('10:00');
  const [bookingNotes, setBookingNotes] = useState('');
  const [referencePhotos, setReferencePhotos] = useState<string[]>([]);
  const [consultationMode, setConsultationMode] = useState(false);
  const [slotLocks, setSlotLocks] = useState<PublicSlotLockRecord[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [flowMode, setFlowMode] = useState<'queue' | 'book'>('queue');
  const [submitting, setSubmitting] = useState(false);
  const [createdCode, setCreatedCode] = useState<{ kind: 'queue' | 'book'; code: string; bizName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Ticket, booking & order tracker + guest linking
  const [trackCode, setTrackCode] = useState('');
  const [tracked, setTracked] = useState<PublicTicketLookup | null>(null);
  const [trackedBooking, setTrackedBooking] = useState<PublicBookingLookup | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<PublicOrderLookup | null>(null);
  const [trackNotFound, setTrackNotFound] = useState(false);
  const [claimCode, setClaimCode] = useState('');
  const [claimNotice, setClaimNotice] = useState<string | null>(null);

  // Signed-in customer data
  const [favorites, setFavorites] = useState<FavoriteBusinessRecord[]>([]);
  const [activity, setActivity] = useState<CustomerActivityRecord[]>([]);
  const [liveStatuses, setLiveStatuses] = useState<Record<string, string>>({});
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [activityNotice, setActivityNotice] = useState<string | null>(null);
  const [supSubject, setSupSubject] = useState('');
  const [supMessage, setSupMessage] = useState('');
  const [supSent, setSupSent] = useState(false);

  // Verified reviews
  const [storeReviews, setStoreReviews] = useState<PublicReviewRecord[]>([]);
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revAuthor, setRevAuthor] = useState(user?.displayName ?? '');
  const [revSent, setRevSent] = useState(false);

  const hydrateLiveActivityStatuses = async (items: CustomerActivityRecord[]) => {
    const recentItems = items.slice(0, 15);
    if (recentItems.length === 0) return;
    const entries = await Promise.all(
      recentItems.map(async (item) => {
        try {
          if (item.kind === 'booking') {
            const live = await lookupPublicBooking(item.code);
            return live ? ([item.code, live.status] as const) : null;
          }
          if (item.kind === 'order') {
            const live = await lookupPublicOrder(item.code);
            return live ? ([item.code, live.status] as const) : null;
          }
          const live = await lookupPublicTicket(item.code);
          return live ? ([item.code, live.status] as const) : null;
        } catch {
          return null;
        }
      }),
    );
    const next: Record<string, string> = {};
    entries.forEach((e) => {
      if (e) next[e[0]] = e[1];
    });
    setLiveStatuses(next);
  };

  const handleCancelOwnBooking = async (item: CustomerActivityRecord) => {
    if (!user) return;
    setSubmitting(true);
    setError(null);
    setActivityNotice(null);
    try {
      await cancelOwnAppointment(user, item);
      setConfirmCancelId(null);
      setLiveStatuses((prev) => ({ ...prev, [item.code]: 'cancelled' }));
      setActivity((prev) =>
        prev.map((a) => (a.id === item.id ? { ...a, status: 'cancelled' } : a)),
      );
      setActivityNotice(
        `Booking ${item.code} cancelled. The salon will see this update immediately and release the chair slot.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const loadDirectory = async () => {
    setLoading(true);
    try {
      const list = await loadPublicBusinesses(false);
      setBusinesses(list);
      if (initialSlug && !selectedBiz) {
        const direct =
          list.find((b) => b.slug === initialSlug) ??
          (await loadPublicBusinessBySlug(initialSlug));
        if (direct) {
          openStorefront(direct);
        }
      }
      if (user) {
        const [favs, acts] = await Promise.all([
          loadCustomerFavorites(user.uid),
          loadCustomerActivity(user.uid),
        ]);
        setFavorites(favs);
        setActivity(acts);
        void hydrateLiveActivityStatuses(acts);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDirectory();
  }, [user?.uid, initialSlug]);

  const publishedBusinesses = businesses.filter(
    (b) =>
      b.storefrontSettings?.published !== false &&
      b.storefrontSettings?.marketplaceVisible !== false,
  );

  const filtered = publishedBusinesses
    .filter((b) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        b.name.toLowerCase().includes(q) ||
        (b.description ?? '').toLowerCase().includes(q) ||
        b.primaryDistrict.toLowerCase().includes(q) ||
        b.services.some((s) => s.name.toLowerCase().includes(q));
      const matchCat = categoryFilter === 'all' || b.category === categoryFilter;
      const matchDist =
        districtFilter === 'all' ||
        b.primaryDistrict === districtFilter ||
        b.branches.some((br) => br.district === districtFilter);
      const matchAvail =
        availabilityFilter === 'all' ||
        (availabilityFilter === 'walk_in' && b.acceptsWalkIns) ||
        (availabilityFilter === 'booking' && b.acceptsAppointments) ||
        (availabilityFilter === 'products' && Boolean(b.products && b.products.length > 0));
      return matchSearch && matchCat && matchDist && matchAvail;
    })
    .sort((a, b) => {
      if (sortBy === 'most_services') {
        return b.services.length - a.services.length;
      }
      if (sortBy === 'lowest_price') {
        const minA = a.services.length ? Math.min(...a.services.map((s) => s.priceRwf)) : Number.MAX_SAFE_INTEGER;
        const minB = b.services.length ? Math.min(...b.services.map((s) => s.priceRwf)) : Number.MAX_SAFE_INTEGER;
        return minA - minB;
      }
      // Recommended: prioritize salons with real uploaded covers, more services, and multiple branches
      const score = (biz: PublicBusinessRecord) =>
        (biz.coverImageUrl ? 3 : 0) +
        (biz.galleryItems && biz.galleryItems.length > 0 ? 2 : 0) +
        Math.min(biz.services.length, 6) +
        (biz.branches.length > 1 ? 2 : 0);
      return score(b) - score(a);
    });

  const totalServicesListed = publishedBusinesses.reduce((sum, b) => sum + b.services.length, 0);
  const hasActiveFilters =
    Boolean(search.trim()) ||
    categoryFilter !== 'all' ||
    districtFilter !== 'all' ||
    availabilityFilter !== 'all';

  const getOpenNowLabel = (biz: PublicBusinessRecord): { open: boolean; label: string } | null => {
    const branch = biz.branches.find((b) => b.status === 'active') ?? biz.branches[0];
    const todayKey = getKigaliTodayKey();
    const wk = getWeekdayKey(todayKey);
    const hrs = branch?.hours?.[wk];
    if (!hrs) return null;
    if (hrs.closed) return { open: false, label: 'Closed today' };
    try {
      const kigaliNow = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Kigali',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date());
      if (kigaliNow >= hrs.open && kigaliNow <= hrs.close) {
        return { open: true, label: `Open · Until ${hrs.close}` };
      }
      return { open: false, label: `Closed · Opens ${hrs.open}` };
    } catch {
      return { open: true, label: `${hrs.open}–${hrs.close}` };
    }
  };

  useEffect(() => {
    if (!selectedBiz || !selectedBranchId || flowMode !== 'book' || !bookingDate) {
      setSlotLocks([]);
      return;
    }
    let active = true;
    setSlotsLoading(true);
    void loadPublicSlotLocks(selectedBiz.businessId, selectedBranchId, bookingDate)
      .then((locks) => {
        if (active) setSlotLocks(locks);
      })
      .catch(() => {
        if (active) setSlotLocks([]);
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedBiz?.businessId, selectedBranchId, bookingDate, flowMode]);

  useEffect(() => {
    if (selectedBiz) return;
    const origin = typeof window !== 'undefined' && window.location.origin.startsWith('https://')
      ? window.location.origin
      : 'https://sokostyle.vercel.app';
    applyHeadSeo({
      title: 'Discover Salons & Barbershops in Rwanda — SokoStyle',
      description: 'Browse verified barbershops, hair salons, beauty studios, nail studios, and spas across Kigali and Rwanda. Book online or join live queues.',
      canonicalUrl: `${origin}/app`,
      robots: 'index, follow',
    });
  }, [selectedBiz]);

  const openStorefront = (biz: PublicBusinessRecord) => {
    setSelectedBiz(biz);
    const activeBranch = biz.branches.find((b) => b.status === 'active') ?? biz.branches[0];
    setSelectedBranchId(activeBranch?.id ?? '');
    setSelectedServiceIds(biz.services[0]?.id ? [biz.services[0].id] : []);
    setFlowMode(activeBranch?.acceptsWalkIns !== false ? 'queue' : 'book');
    setBookingNotes('');
    setReferencePhotos([]);
    setConsultationMode(false);
    setCreatedCode(null);
    setError(null);
    setStoreReviews([]);
    void loadBusinessReviews(biz.businessId)
      .then((list) => setStoreReviews(list.filter((r) => r.moderationStatus !== 'hidden')))
      .catch(() => setStoreReviews([]));
  };

  const toggleServiceSelection = (serviceId: string) => {
    setSelectedServiceIds((prev) => {
      if (prev.includes(serviceId)) {
        return prev.length > 1 ? prev.filter((id) => id !== serviceId) : prev;
      }
      return [...prev, serviceId];
    });
  };

  const getSelectedServiceSummary = (biz: PublicBusinessRecord) => {
    const picked = biz.services.filter((s) => selectedServiceIds.includes(s.id));
    const list = picked.length > 0 ? picked : biz.services[0] ? [biz.services[0]] : [];
    const totalPriceRwf = list.reduce((sum, s) => sum + s.priceRwf, 0);
    const totalDurationMinutes = list.reduce((sum, s) => sum + s.durationMinutes, 0) || 30;
    const combinedName = list.map((s) => s.name).join(' + ').slice(0, 100);
    const primaryId = list[0]?.id ?? '';
    return { list, totalPriceRwf, totalDurationMinutes, combinedName, primaryId };
  };

  const handleSubmitQueueOrBooking = async () => {
    if (!selectedBiz) return;
    const branch = selectedBiz.branches.find((b) => b.id === selectedBranchId) ?? selectedBiz.branches[0];
    const summary = getSelectedServiceSummary(selectedBiz);
    const isConsultation = flowMode === 'book' && consultationMode;
    if (!branch || (!isConsultation && summary.list.length === 0)) {
      setError('Select an available branch and at least one service.');
      return;
    }
    if (branch.status !== 'active') {
      setError(`${branch.name} is currently ${branch.status.replace('_', ' ')} and is not accepting new entries.`);
      return;
    }
    if (custName.trim().length < 1) {
      setError('Enter your name for the queue ticket or booking.');
      return;
    }
    if (
      selectedBiz.storefrontSettings?.requireStaffSelection &&
      selectedBiz.staffNames.length > 0 &&
      !preferredStaff
    ) {
      setError('Please select a preferred professional to continue.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      if (flowMode === 'queue') {
        const res = await createQueueTicket(
          {
            businessId: selectedBiz.businessId,
            businessName: selectedBiz.name,
            branchId: branch.id,
            branchName: branch.name,
            customerName: custName,
            customerPhone: custPhone,
            serviceId: summary.primaryId,
            serviceName: summary.combinedName,
            assignedStaffName: preferredStaff || 'Next available',
            entryMethod: 'public_booking_link',
            priceRwf: summary.totalPriceRwf,
          },
          user,
        );
        trackSeoEvent(selectedBiz.businessId, 'booking_complete', {
          pagePath: `/shops/${selectedBiz.slug}`,
          branchId: branch.id,
          itemId: summary.primaryId,
          itemName: summary.combinedName,
          revenueRwf: summary.totalPriceRwf,
        });
        setCreatedCode({ kind: 'queue', code: res.ticketCode, bizName: selectedBiz.name });
        setTrackCode(res.ticketCode);
      } else {
        const consultMins = selectedBiz.depositPolicy?.freeConsultationMinutes ?? 15;
        const aptServiceId = isConsultation ? 'free_consultation' : summary.primaryId;
        const aptServiceName = isConsultation ? `Free consultation (${consultMins} min)` : summary.combinedName;
        const aptDuration = isConsultation ? consultMins : summary.totalDurationMinutes;
        const aptPrice = isConsultation ? 0 : summary.totalPriceRwf;
        const res = await createAppointment(
          {
            businessId: selectedBiz.businessId,
            businessName: selectedBiz.name,
            branchId: branch.id,
            branchName: branch.name,
            customerName: custName,
            customerPhone: custPhone,
            serviceId: aptServiceId,
            serviceName: aptServiceName,
            assignedStaffName: preferredStaff || 'Assigned on arrival',
            scheduledDate: bookingDate,
            scheduledTime: bookingTime,
            durationMinutes: aptDuration,
            priceRwf: aptPrice,
            notes: bookingNotes,
            referencePhotos,
          },
          user,
        );
        trackSeoEvent(selectedBiz.businessId, 'booking_complete', {
          pagePath: `/shops/${selectedBiz.slug}`,
          branchId: branch.id,
          itemId: aptServiceId,
          itemName: aptServiceName,
          revenueRwf: aptPrice,
        });
        setCreatedCode({ kind: 'book', code: res.bookingCode, bizName: selectedBiz.name });
        setTrackCode(res.bookingCode);
        setBookingNotes('');
        setReferencePhotos([]);
      }
      if (user) {
        setActivity(await loadCustomerActivity(user.uid));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackLookup = async (overrideCode?: string) => {
    const raw = (overrideCode ?? trackCode).trim().toUpperCase();
    setTrackNotFound(false);
    setTracked(null);
    setTrackedBooking(null);
    setTrackedOrder(null);
    setRevSent(false);
    if (!raw) return;
    if (raw.startsWith('OR-')) {
      const order = await lookupPublicOrder(raw);
      if (order) {
        setTrackedOrder(order);
      } else {
        setTrackNotFound(true);
      }
      return;
    }
    if (raw.startsWith('BK-')) {
      const booking = await lookupPublicBooking(raw);
      if (booking) {
        setTrackedBooking(booking);
      } else {
        setTrackNotFound(true);
      }
      return;
    }
    const found = await lookupPublicTicket(raw);
    if (found) {
      setTracked(found);
      return;
    }
    const fallbackBooking = await lookupPublicBooking(raw);
    if (fallbackBooking) {
      setTrackedBooking(fallbackBooking);
      return;
    }
    const fallbackOrder = await lookupPublicOrder(raw);
    if (fallbackOrder) {
      setTrackedOrder(fallbackOrder);
    } else {
      setTrackNotFound(true);
    }
  };

  const handleSubmitReview = async (target?: {
    businessId: string;
    branchName: string;
    serviceName: string;
    ticketCode: string;
  }) => {
    const resolved =
      target ??
      (tracked
        ? {
            businessId: tracked.businessId,
            branchName: tracked.branchName,
            serviceName: tracked.serviceName,
            ticketCode: tracked.ticketCode,
          }
        : trackedBooking
          ? {
              businessId: trackedBooking.businessId,
              branchName: trackedBooking.branchName,
              serviceName: trackedBooking.serviceName,
              ticketCode: trackedBooking.bookingCode,
            }
          : trackedOrder
            ? {
                businessId: trackedOrder.businessId,
                branchName: trackedOrder.fulfillmentType === 'delivery' ? 'Delivery order' : 'Online shop pickup',
                serviceName: (trackedOrder.itemsSummary || 'Product order').slice(0, 100),
                ticketCode: trackedOrder.orderCode,
              }
            : null);
    if (!resolved) return;
    setSubmitting(true);
    setError(null);
    try {
      const bizMatch = businesses.find((b) => b.businessId === resolved.businessId);
      await submitVerifiedReview({
        businessId: resolved.businessId,
        slug: bizMatch?.slug ?? '',
        branchName: resolved.branchName.slice(0, 100),
        serviceName: resolved.serviceName.slice(0, 100),
        ticketCode: resolved.ticketCode,
        authorName: revAuthor.trim() || user?.displayName || 'Verified customer',
        rating: revRating,
        comment: revComment,
      });
      setRevSent(true);
      setRevComment('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit review for this code.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderVerifiedReviewForm = (promptText: string, target: {
    businessId: string;
    branchName: string;
    serviceName: string;
    ticketCode: string;
  }) => (
    <div className="pt-3 mt-2 border-t border-neutral-200 space-y-2.5">
      {revSent ? (
        <p className="text-xs font-medium text-[#0f766e]">
          Thank you! Your verified review has been published.
        </p>
      ) : (
        <>
          <p className="text-xs font-semibold text-neutral-900">{promptText}</p>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRevRating(n)}
                className={`p-1 cursor-pointer ${n <= revRating ? 'text-amber-500' : 'text-neutral-300'}`}
                aria-label={`Rate ${n} stars`}
              >
                <Star className="w-5 h-5 fill-current" />
              </button>
            ))}
          </div>
          <input
            type="text"
            value={revAuthor}
            onChange={(e) => setRevAuthor(e.target.value)}
            placeholder="Your name (optional)"
            className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-white"
          />
          <textarea
            rows={2}
            value={revComment}
            onChange={(e) => setRevComment(e.target.value)}
            placeholder="Share feedback about your experience..."
            className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-white"
          />
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSubmitReview(target)}
            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0f766e] rounded-lg cursor-pointer"
          >
            Submit verified review
          </button>
        </>
      )}
    </div>
  );

  const handleToggleFav = async (biz: PublicBusinessRecord) => {
    if (!user) {
      onSignInPrompt();
      return;
    }
    const isFav = favorites.some((f) => f.businessId === biz.businessId);
    await toggleFavoriteBusiness(user.uid, biz, isFav);
    setFavorites(await loadCustomerFavorites(user.uid));
  };

  const handleSendSupport = async () => {
    if (!user) {
      onSignInPrompt();
      return;
    }
    if (!supSubject.trim() || !supMessage.trim()) return;
    setSubmitting(true);
    try {
      await createSupportTicket(user, {
        requesterType: 'customer',
        subject: supSubject,
        message: supMessage,
      });
      setSupSubject('');
      setSupMessage('');
      setSupSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send support ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimGuestTicket = async () => {
    if (!user || !claimCode.trim()) return;
    setClaimNotice(null);
    setSubmitting(true);
    try {
      const ok = await claimGuestQueueTicket(user, claimCode);
      if (!ok) {
        setClaimNotice('No matching ticket found for that code. Double-check the exact ticket code.');
      } else {
        setClaimCode('');
        const acts = await loadCustomerActivity(user.uid);
        setActivity(acts);
        void hydrateLiveActivityStatuses(acts);
        setClaimNotice('Guest ticket verified and linked to your personal account.');
      }
    } catch (err) {
      setClaimNotice(err instanceof Error ? err.message : 'Unable to link ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  const favSet = new Set(favorites.map((f) => f.businessId));
  const selectedBranch =
    selectedBiz?.branches.find((b) => b.id === selectedBranchId) ?? selectedBiz?.branches[0] ?? null;
  const branchWalkIns = selectedBranch ? selectedBranch.acceptsWalkIns : selectedBiz?.acceptsWalkIns ?? false;
  const branchAppointments = selectedBranch
    ? selectedBranch.acceptsAppointments
    : selectedBiz?.acceptsAppointments ?? false;

  if (tab === 'discover' && selectedBiz) {
    return (
      <StorefrontDetailView
        user={user}
        business={selectedBiz}
        isFavorite={favSet.has(selectedBiz.businessId)}
        onToggleFavorite={() => void handleToggleFav(selectedBiz)}
        standalone
        isCustomDomain={isCustomDomain}
        initialSubpage={initialSubpage}
        onSubpageChange={(nextSub) => {
          if (typeof window === 'undefined') return;
          const nextPath = isCustomDomain
            ? nextSub === 'home'
              ? '/'
              : `/${nextSub}`
            : nextSub === 'home'
              ? `/shops/${selectedBiz.slug}`
              : `/shops/${selectedBiz.slug}/${nextSub}`;
          if (window.location.pathname !== nextPath) {
            window.history.pushState({}, '', nextPath);
          }
        }}
        onBack={
          isCustomDomain
            ? undefined
            : () => {
                setSelectedBiz(null);
                if (typeof window !== 'undefined' && window.location.pathname !== '/app') {
                  window.history.pushState({}, '', '/app');
                }
              }
        }
        selectedBranchId={selectedBranchId}
        onChangeBranch={(nextId) => {
          setSelectedBranchId(nextId);
          const br = selectedBiz.branches.find((b) => b.id === nextId);
          if (br) {
            if (flowMode === 'book' && !br.acceptsAppointments && br.acceptsWalkIns) {
              setFlowMode('queue');
            } else if (flowMode === 'queue' && !br.acceptsWalkIns && br.acceptsAppointments) {
              setFlowMode('book');
            }
          }
        }}
        selectedServiceIds={selectedServiceIds}
        onToggleService={toggleServiceSelection}
        preferredStaff={preferredStaff}
        onChangeStaff={setPreferredStaff}
        custName={custName}
        onChangeCustName={setCustName}
        custPhone={custPhone}
        onChangeCustPhone={setCustPhone}
        bookingDate={bookingDate}
        onChangeBookingDate={setBookingDate}
        bookingTime={bookingTime}
        onChangeBookingTime={setBookingTime}
        bookingNotes={bookingNotes}
        onChangeBookingNotes={setBookingNotes}
        referencePhotos={referencePhotos}
        onChangeReferencePhotos={setReferencePhotos}
        consultationMode={consultationMode}
        onChangeConsultationMode={setConsultationMode}
        slotLocks={slotLocks}
        slotsLoading={slotsLoading}
        flowMode={flowMode}
        onChangeFlowMode={setFlowMode}
        submitting={submitting}
        createdCode={createdCode}
        onSubmit={() => void handleSubmitQueueOrBooking()}
        onTrackCode={(code) => {
          setTab('track');
          setSelectedBiz(null);
          void handleTrackLookup(code);
        }}
        storeReviews={storeReviews}
        onReviewFlagged={(reviewId) =>
          setStoreReviews((prev) =>
            prev.map((item) => (item.id === reviewId ? { ...item, flagged: true } : item)),
          )
        }
        onReviewCreated={(rev) =>
          setStoreReviews((prev) => [rev, ...prev.filter((item) => item.id !== rev.id)])
        }
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0b1526] flex flex-col">
      {onBackToLanding && (
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4">
          <button type="button" onClick={onBackToLanding} className="cursor-pointer shrink-0">
            <SokoLogo size="sm" />
          </button>
          <button
            type="button"
            onClick={onSignInPrompt}
            className="px-4 py-2 rounded-xl bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] text-xs font-extrabold cursor-pointer whitespace-nowrap transition-colors"
          >
            Sign in / Get Started
          </button>
        </header>
      )}

      {/* Editorial Discovery Hero */}
      <div className="bg-white border-b border-slate-200/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-8 pb-7 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="max-w-2xl space-y-2">
              {onBackToLanding && (
                <button
                  type="button"
                  onClick={onBackToLanding}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#0b1526] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to SokoStyle home
                </button>
              )}
              <h1 className="font-display text-[clamp(2rem,3.6vw,2.85rem)] font-extrabold text-[#0b1526] tracking-[-0.03em] leading-[1.08] text-balance">
                Find a barbershop, salon, or spa
              </h1>
              <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-[60ch]">
                Compare real services and local prices across verified businesses. Join a live walk-in queue or reserve a chair — no account required.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/70 self-start lg:self-auto">
              {(
                [
                  { id: 'discover', label: t('discover') },
                  { id: 'track', label: t('trackTab') },
                  { id: 'activity', label: t('activityTab') },
                  { id: 'favorites', label: t('favoritesTab') },
                  { id: 'support', label: t('supportTab') },
                ] as Array<{ id: CustomerTab; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setSelectedBiz(null);
                  }}
                  className={`px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    tab === item.id
                      ? 'bg-white text-[#006e51] shadow-xs'
                      : 'text-slate-600 hover:text-[#0b1526]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {tab === 'discover' && !selectedBiz && (
            <div className="space-y-4">
              {/* Integrated Search & Filter Bar */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-2.5 grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <div className="md:col-span-6 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search salon, fade, braids, nails, or neighborhood..."
                    className="w-full h-11 pl-10 pr-3.5 text-[15px] border border-slate-200 rounded-xl bg-white text-[#0b1526] placeholder:text-slate-400"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="md:col-span-3 h-11 px-3.5 text-sm font-semibold border border-slate-200 rounded-xl bg-white text-[#0b1526]"
                >
                  <option value="all">{t('allCategories')}</option>
                  {BUSINESS_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
                <select
                  value={districtFilter}
                  onChange={(e) => setDistrictFilter(e.target.value)}
                  className="md:col-span-3 h-11 px-3.5 text-sm font-semibold border border-slate-200 rounded-xl bg-white text-[#0b1526]"
                >
                  <option value="all">{t('allDistricts')}</option>
                  {RWANDA_DISTRICTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              {/* Interactive Category Quick-Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                    categoryFilter === 'all'
                      ? 'bg-[#0b1526] text-white border-[#0b1526]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  All ({publishedBusinesses.length})
                </button>
                {BUSINESS_CATEGORIES.map((c) => {
                  const count = publishedBusinesses.filter((b) => b.category === c.id).length;
                  if (count === 0 && c.id === 'other') return null;
                  const active = categoryFilter === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategoryFilter(active ? 'all' : c.id)}
                      className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#006e51] text-white border-[#006e51]'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {c.label} {count > 0 ? `(${count})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8 space-y-10">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}

        {tab === 'discover' && !selectedBiz && (
          <div className="space-y-8">
            {/* Summary, Capability Filters & Sort Toolbar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <span className="font-bold text-[#0b1526] tabular-nums">
                  {filtered.length} {filtered.length === 1 ? 'business' : 'businesses'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{totalServicesListed} services listed</span>
                <span aria-hidden="true">·</span>
                <span>Transparent local prices</span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setCategoryFilter('all');
                      setDistrictFilter('all');
                      setAvailabilityFilter('all');
                    }}
                    className="ml-2 text-xs font-bold text-[#006e51] hover:underline cursor-pointer"
                  >
                    Reset filters
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/70">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'walk_in', label: 'Walk-in' },
                      { id: 'booking', label: 'Booking' },
                      { id: 'products', label: 'Shop' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAvailabilityFilter(opt.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                        availabilityFilter === opt.id
                          ? 'bg-white text-[#0b1526] shadow-xs'
                          : 'text-slate-600 hover:text-[#0b1526]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    aria-label="Sort businesses"
                    className="px-3 py-2 text-xs font-bold border border-slate-200 rounded-lg bg-white text-[#0b1526] cursor-pointer"
                  >
                    <option value="recommended">Recommended</option>
                    <option value="most_services">Most services</option>
                    <option value="lowest_price">Lowest price</option>
                  </select>
                </label>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="bg-white border border-slate-200 rounded-2xl overflow-hidden animate-pulse">
                    <div className="aspect-[16/10] bg-slate-200/80" />
                    <div className="p-5 space-y-3">
                      <div className="h-3 w-1/3 bg-slate-200 rounded" />
                      <div className="h-5 w-2/3 bg-slate-200 rounded" />
                      <div className="h-3 w-full bg-slate-100 rounded" />
                      <div className="h-10 w-full bg-slate-200 rounded-xl mt-4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4">
                <Store className="w-9 h-9 text-slate-300 mx-auto" />
                <div className="space-y-1">
                  <p className="font-display text-xl font-extrabold text-[#0b1526]">
                    No salons match those filters
                  </p>
                  <p className="text-[15px] text-slate-600 max-w-md mx-auto">
                    Try clearing your search or switching district/category to see all verified salons open on SokoStyle.
                  </p>
                </div>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setCategoryFilter('all');
                      setDistrictFilter('all');
                      setAvailabilityFilter('all');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#006e51] hover:bg-[#005841] text-white text-sm font-bold cursor-pointer"
                  >
                    Show all businesses
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filtered.map((biz) => {
                  const isFav = favSet.has(biz.businessId);
                  const cover = getSalonCardCover(biz);
                  const openInfo = getOpenNowLabel(biz);
                  const sortedPrices = biz.services.map((s) => s.priceRwf).filter((p) => p > 0);
                  const minPrice = sortedPrices.length > 0 ? Math.min(...sortedPrices) : 0;
                  const topServices = biz.services.slice(0, 3);
                  const waHref = buildWhatsAppUrl(
                    biz.whatsappPhone || biz.phone,
                    `Hello ${biz.name}, I found your page on SokoStyle and would like to inquire.`,
                  );
                  const initials = biz.name
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() ?? '')
                    .join('') || 'SS';

                  return (
                    <article
                      key={biz.slug}
                      className="group bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#006e51]/60 hover:shadow-[0_14px_34px_rgba(11,21,38,0.08)] transition-all duration-200"
                    >
                      <div>
                        {/* Visual 16:10 Cover */}
                        <div
                          onClick={() => openStorefront(biz)}
                          className="relative aspect-[16/10] bg-slate-100 overflow-hidden cursor-pointer"
                        >
                          <img
                            src={cover.src}
                            alt={`${biz.name} in ${biz.primaryDistrict}`}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />

                          {/* Favorite toggle */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleFav(biz);
                            }}
                            className={`absolute top-3 right-3 w-9 h-9 rounded-full backdrop-blur-sm flex items-center justify-center shadow-sm cursor-pointer transition-colors ${
                              isFav
                                ? 'bg-red-500 text-white'
                                : 'bg-white/95 text-slate-600 hover:text-red-500'
                            }`}
                            aria-label="Save favorite"
                          >
                            <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                          </button>

                          {/* Bottom overlay: logo/initials + open status */}
                          <div className="absolute inset-x-3.5 bottom-3 flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-white text-[#0b1526] font-display font-extrabold text-xs flex items-center justify-center overflow-hidden shadow-md shrink-0">
                                {biz.logoUrl ? (
                                  <img
                                    src={biz.logoUrl}
                                    alt={`${biz.name} logo`}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  initials
                                )}
                              </div>
                              {openInfo && (
                                <span className="text-xs font-bold text-white drop-shadow-xs truncate">
                                  {openInfo.label}
                                </span>
                              )}
                            </div>
                            {minPrice > 0 && (
                              <span className="text-xs font-extrabold text-white tabular-nums shrink-0 drop-shadow-xs">
                                From {formatCurrencyAmount(minPrice, biz.currency)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Card Body */}
                        <div className="p-5 space-y-3.5">
                          <div className="space-y-1">
                            <p className="text-xs font-semibold text-slate-500 capitalize">
                              {biz.category.replace('_', ' ')}
                              <span aria-hidden="true"> · </span>
                              {biz.primaryDistrict}
                            </p>
                            <h2
                              onClick={() => openStorefront(biz)}
                              className="font-display text-xl font-extrabold text-[#0b1526] leading-snug cursor-pointer group-hover:text-[#006e51] transition-colors truncate"
                            >
                              {biz.name}
                            </h2>
                            {biz.hostSalonName && (
                              <p className="text-xs font-semibold text-[#006e51]">
                                Hosted at {biz.hostSalonName}
                              </p>
                            )}
                            <p className="text-[14px] leading-relaxed text-slate-600 line-clamp-2 pt-0.5">
                              {biz.description || `${biz.branches.length} branch${biz.branches.length === 1 ? '' : 'es'} offering ${biz.services.length} services with clear pricing.`}
                            </p>
                          </div>

                          {/* Top 3 Real Services with Prices */}
                          {topServices.length > 0 && (
                            <div className="border-t border-slate-100 pt-3 space-y-2">
                              {topServices.map((svc) => (
                                <button
                                  key={svc.id}
                                  type="button"
                                  onClick={() => openStorefront(biz)}
                                  className="w-full flex items-center justify-between gap-2 text-left hover:text-[#006e51] transition-colors cursor-pointer"
                                >
                                  <span className="text-[13.5px] font-medium text-slate-800 truncate">
                                    {svc.name}
                                    <span className="text-slate-400 font-normal"> · {svc.durationMinutes}m</span>
                                  </span>
                                  <span className="text-[13px] font-extrabold text-[#0b1526] tabular-nums shrink-0">
                                    {formatCurrencyAmount(svc.priceRwf, biz.currency)}
                                  </span>
                                </button>
                              ))}
                              {biz.services.length > 3 && (
                                <p className="text-xs font-semibold text-[#006e51]">
                                  +{biz.services.length - 3} more service{biz.services.length - 3 === 1 ? '' : 's'}
                                </p>
                              )}
                            </div>
                          )}

                          {/* Quiet Metadata Line */}
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500 pt-1">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              {biz.branches.length > 1
                                ? `${biz.branches.length} branches`
                                : biz.branches[0]?.name || 'Main Branch'}
                            </span>
                            {(biz.acceptsWalkIns || biz.acceptsAppointments) && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {biz.acceptsWalkIns && biz.acceptsAppointments
                                    ? 'Walk-in & Booking'
                                    : biz.acceptsWalkIns
                                      ? 'Walk-in queue'
                                      : 'Online booking'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Clean Action Row */}
                      <div className="px-5 pb-5 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openStorefront(biz)}
                          className="flex-1 py-2.5 px-4 text-sm font-bold text-white bg-[#006e51] hover:bg-[#005841] rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span>{biz.acceptsAppointments ? 'View services & book' : 'View services & queue'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        {waHref && (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`Message ${biz.name} on WhatsApp`}
                            title="Chat on WhatsApp"
                            className="w-10 h-10 rounded-xl border border-slate-200 hover:border-[#006e51] hover:bg-[#ecfdf5] text-[#006e51] flex items-center justify-center shrink-0 transition-colors"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Editorial How-It-Works Strip */}
            <section className="pt-8 border-t border-slate-200">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
                <div className="space-y-2">
                  <p className="font-mono text-xs font-bold text-[#006e51]">01</p>
                  <h3 className="font-display text-lg font-extrabold text-[#0b1526]">
                    Browse real local prices
                  </h3>
                  <p className="text-[15px] leading-relaxed text-slate-600">
                    Every salon posts transparent service menus, durations, and photos directly from their live dashboard.
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="font-mono text-xs font-bold text-[#006e51]">02</p>
                  <h3 className="font-display text-lg font-extrabold text-[#0b1526]">
                    Book online or walk in
                  </h3>
                  <p className="text-[15px] leading-relaxed text-slate-600">
                    Reserve a scheduled chair or grab a live walk-in queue ticket in seconds — no account needed.
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="font-mono text-xs font-bold text-[#006e51]">03</p>
                  <h3 className="font-display text-lg font-extrabold text-[#0b1526]">
                    Track your code live
                  </h3>
                  <p className="text-[15px] leading-relaxed text-slate-600">
                    Follow your booking, queue turn, or product order status anytime, then leave a verified review after your visit.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* Public Storefront / Guest Queue / Booking Flow */}
        {tab === 'discover' && selectedBiz && (
          <StorefrontDetailView
            user={user}
            business={selectedBiz}
            isFavorite={favSet.has(selectedBiz.businessId)}
            onToggleFavorite={() => void handleToggleFav(selectedBiz)}
            onBack={() => setSelectedBiz(null)}
            selectedBranchId={selectedBranchId}
            onChangeBranch={(nextId) => {
              setSelectedBranchId(nextId);
              const br = selectedBiz.branches.find((b) => b.id === nextId);
              if (br) {
                if (flowMode === 'book' && !br.acceptsAppointments && br.acceptsWalkIns) {
                  setFlowMode('queue');
                } else if (flowMode === 'queue' && !br.acceptsWalkIns && br.acceptsAppointments) {
                  setFlowMode('book');
                }
              }
            }}
            selectedServiceIds={selectedServiceIds}
            onToggleService={toggleServiceSelection}
            preferredStaff={preferredStaff}
            onChangeStaff={setPreferredStaff}
            custName={custName}
            onChangeCustName={setCustName}
            custPhone={custPhone}
            onChangeCustPhone={setCustPhone}
            bookingDate={bookingDate}
            onChangeBookingDate={setBookingDate}
            bookingTime={bookingTime}
            onChangeBookingTime={setBookingTime}
            bookingNotes={bookingNotes}
            onChangeBookingNotes={setBookingNotes}
            referencePhotos={referencePhotos}
            onChangeReferencePhotos={setReferencePhotos}
            consultationMode={consultationMode}
            onChangeConsultationMode={setConsultationMode}
            slotLocks={slotLocks}
            slotsLoading={slotsLoading}
            flowMode={flowMode}
            onChangeFlowMode={setFlowMode}
            submitting={submitting}
            createdCode={createdCode}
            onSubmit={() => void handleSubmitQueueOrBooking()}
            onTrackCode={(code) => {
              setTab('track');
              setSelectedBiz(null);
              void handleTrackLookup(code);
            }}
            storeReviews={storeReviews}
            onReviewFlagged={(reviewId) =>
              setStoreReviews((prev) =>
                prev.map((item) => (item.id === reviewId ? { ...item, flagged: true } : item)),
              )
            }
            onReviewCreated={(rev) =>
              setStoreReviews((prev) => [rev, ...prev.filter((item) => item.id !== rev.id)])
            }
          />
        )}

        {/* Guest Queue & Booking Tracker */}
        {tab === 'track' && (
          <div className="max-w-xl bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-neutral-950">
              Track your ticket, booking, or product order
            </h2>
            <p className="text-xs text-neutral-500">
              Enter your queue code (<span className="font-mono">SS-XXXXXX</span>), booking code (<span className="font-mono">BK-XXXXXX</span>), or product order code (<span className="font-mono">OR-XXXXXX</span>). No login required.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value.toUpperCase())}
                placeholder="SS-, BK-, or OR-XXXXXX"
                className="flex-1 px-3.5 py-2 text-sm font-mono uppercase border border-neutral-300 rounded-lg"
              />
              <button
                type="button"
                onClick={() => void handleTrackLookup()}
                className="px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer"
              >
                Check status
              </button>
            </div>
            {trackNotFound && (
              <p className="text-xs text-red-700">No queue ticket, booking, or product order found for that code.</p>
            )}
            {trackedOrder && (() => {
              const waOrderUrl = buildWhatsAppUrl(
                trackedOrder.businessPhone,
                `Hello ${trackedOrder.businessName}, I am checking on my product order ${trackedOrder.orderCode} (${trackedOrder.itemsSummary}, ${formatCurrencyAmount(trackedOrder.subtotalAmount, trackedOrder.currency)}). Current status shown: ${trackedOrder.status}.`,
              );
              return (
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#0b1526] inline-flex items-center gap-1.5">
                      <ShoppingBag className="w-4 h-4 text-[#006e51]" />
                      {trackedOrder.orderCode}
                    </span>
                    <span className="text-xs font-extrabold capitalize text-[#006e51]">
                      {trackedOrder.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-[#0b1526] font-semibold">
                    {trackedOrder.businessName} · <span className="capitalize">{trackedOrder.fulfillmentType}</span>
                  </p>
                  <p className="text-xs text-slate-700">{trackedOrder.itemsSummary}</p>
                  <p className="text-xs font-mono font-bold text-[#0b1526] pt-2 border-t border-slate-200">
                    Total: {formatCurrencyAmount(trackedOrder.subtotalAmount, trackedOrder.currency)} ({trackedOrder.itemCount} item{trackedOrder.itemCount === 1 ? '' : 's'})
                  </p>
                  {waOrderUrl && (
                    <a
                      href={waOrderUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ecfdf5] border border-[#a7f3d0] text-xs font-bold text-[#006e51]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Message salon on WhatsApp
                    </a>
                  )}
                  <p className="text-[11px] text-slate-500">
                    Personal contact details are never exposed on public lookup codes.
                  </p>
                  {trackedOrder.status === 'completed' &&
                    renderVerifiedReviewForm('How was your product order?', {
                      businessId: trackedOrder.businessId,
                      branchName: trackedOrder.fulfillmentType === 'delivery' ? 'Delivery order' : 'Online shop pickup',
                      serviceName: (trackedOrder.itemsSummary || 'Product order').slice(0, 100),
                      ticketCode: trackedOrder.orderCode,
                    })}
                </div>
              );
            })()}
            {trackedBooking && (
              <div className="p-4 rounded-lg bg-[#ecfdf5]/60 border border-[#a7f3d0] space-y-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-[#0b1526]">{trackedBooking.bookingCode}</span>
                  <span className="text-xs font-extrabold capitalize text-[#006e51]">
                    {trackedBooking.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-[#0b1526] font-semibold">
                  {trackedBooking.businessName} · {trackedBooking.branchName}
                </p>
                <p className="text-xs text-slate-700">
                  {trackedBooking.serviceName} · Staff: {trackedBooking.assignedStaffName}
                </p>
                <p className="text-xs font-mono font-semibold text-[#0b1526] pt-2 border-t border-[#a7f3d0]">
                  Scheduled: {trackedBooking.scheduledDate} at {trackedBooking.scheduledTime} ({trackedBooking.durationMinutes} min)
                </p>
                <p className="text-[11px] text-slate-600">
                  Personal contact details are never stored on public lookup codes. To cancel or reschedule, sign in if you booked with an account or contact {trackedBooking.businessName} directly with code <span className="font-mono font-semibold">{trackedBooking.bookingCode}</span>.
                </p>
                {trackedBooking.status === 'completed' &&
                  renderVerifiedReviewForm('How was your appointment?', {
                    businessId: trackedBooking.businessId,
                    branchName: trackedBooking.branchName,
                    serviceName: trackedBooking.serviceName,
                    ticketCode: trackedBooking.bookingCode,
                  })}
              </div>
            )}
            {tracked && (
              <div className="p-4 rounded-lg bg-[#f6f7f8] border border-neutral-200 space-y-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-neutral-950">{tracked.ticketCode}</span>
                  <span className="text-xs font-semibold capitalize text-[#0f766e]">
                    {tracked.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-neutral-800 font-medium">{tracked.businessName} · {tracked.branchName}</p>
                <p className="text-xs text-neutral-600">
                  {tracked.serviceName} · Staff: {tracked.assignedStaffName}
                </p>
                <p className="text-xs text-neutral-700 pt-2 border-t border-neutral-200">
                  {QUEUE_EXPLANATION[tracked.status]}
                </p>
                {tracked.status === 'completed' &&
                  renderVerifiedReviewForm('How was your experience today?', {
                    businessId: tracked.businessId,
                    branchName: tracked.branchName,
                    serviceName: tracked.serviceName,
                    ticketCode: tracked.ticketCode,
                  })}
              </div>
            )}
          </div>
        )}

        {/* Signed-in Customer Activity + Verified Guest Ticket Linking */}
        {tab === 'activity' && (
          <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
            {!user ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-sm text-neutral-700">Sign in to view your queue and booking history.</p>
                <button
                  type="button"
                  onClick={onSignInPrompt}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0f766e] rounded-lg cursor-pointer"
                >
                  Continue with Google
                </button>
              </div>
            ) : (
              <>
                <div className="p-4 rounded-lg bg-[#f6f7f8] border border-neutral-200 space-y-2">
                  <p className="text-xs font-semibold text-neutral-900">
                    Link a previous guest ticket code
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    We never merge history automatically by phone or name. Enter your verified ticket code to attach it to your account.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={claimCode}
                      onChange={(e) => setClaimCode(e.target.value.toUpperCase())}
                      placeholder="SS-XXXXXX"
                      className="flex-1 min-w-[160px] px-3 py-1.5 text-xs font-mono uppercase border border-neutral-300 rounded-lg bg-white"
                    />
                    <button
                      type="button"
                      disabled={submitting || !claimCode.trim()}
                      onClick={() => void handleClaimGuestTicket()}
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-neutral-950 rounded-lg disabled:opacity-50 cursor-pointer"
                    >
                      Verify &amp; link
                    </button>
                  </div>
                  {claimNotice && (
                    <p className="text-xs text-[#0f766e] font-medium">{claimNotice}</p>
                  )}
                </div>

                {activityNotice && (
                  <div className="p-3 rounded-lg bg-[#ecfdf5] border border-[#a7f3d0] text-xs font-semibold text-[#006e51]">
                    {activityNotice}
                  </div>
                )}

                {activity.length === 0 ? (
                  <p className="text-sm text-neutral-500 py-8 text-center">No queue tickets or bookings recorded yet.</p>
                ) : (
                  <div className="divide-y divide-neutral-100">
                    {activity.map((item) => {
                      const currentStatus = liveStatuses[item.code] ?? item.status;
                      const canCancel =
                        item.kind === 'booking' &&
                        (currentStatus === 'pending' || currentStatus === 'confirmed');
                      return (
                        <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                          <div>
                            <p className="font-medium text-neutral-950 inline-flex items-center gap-2">
                              {item.businessName} · {item.branchName}
                              {item.kind === 'order' && (
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#006e51] bg-[#ecfdf5] border border-[#a7f3d0] px-1.5 py-0.5 rounded">
                                  Order
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-neutral-500">
                              <span className="font-mono">{item.code}</span> · {item.serviceName} · {item.scheduledLabel}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1 shrink-0">
                            <p className="text-xs font-semibold capitalize text-[#0f766e]">
                              {currentStatus.replace('_', ' ')}
                            </p>
                            {item.priceRwf > 0 && (
                              <p className="font-mono text-xs text-neutral-600 tabular-nums">
                                {formatCurrencyAmount(
                                  item.priceRwf,
                                  businesses.find((b) => b.businessId === item.businessId)?.currency || 'RWF',
                                )}
                              </p>
                            )}
                            {canCancel && (
                              confirmCancelId === item.id ? (
                                <div className="inline-flex items-center gap-1.5 pt-1">
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => void handleCancelOwnBooking(item)}
                                    className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                  >
                                    Confirm cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelId(null)}
                                    className="px-2 py-1 rounded-md border border-slate-300 text-[11px] font-semibold text-slate-700 cursor-pointer"
                                  >
                                    Keep
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelId(item.id)}
                                  className="text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
                                >
                                  Cancel booking
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {tab === 'favorites' && (
          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            {!user ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-sm text-neutral-700">Sign in to save your favorite salons and barbershops.</p>
                <button
                  type="button"
                  onClick={onSignInPrompt}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0f766e] rounded-lg cursor-pointer"
                >
                  Continue with Google
                </button>
              </div>
            ) : favorites.length === 0 ? (
              <p className="text-sm text-neutral-500 py-8 text-center">No favorites saved yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {favorites.map((fav) => (
                  <div key={fav.businessId} className="p-4 rounded-lg border border-neutral-200 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-neutral-950">{fav.name}</p>
                      <p className="text-xs text-neutral-500 capitalize">
                        {fav.category.replace('_', ' ')} · {fav.district}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const found = businesses.find((b) => b.businessId === fav.businessId);
                        if (found) {
                          setTab('discover');
                          openStorefront(found);
                        }
                      }}
                      className="text-xs font-medium text-[#0f766e] hover:underline cursor-pointer"
                    >
                      Open
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'support' && (
          <div className="max-w-xl bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-4 h-4 text-[#0f766e]" />
              <h2 className="font-display text-lg font-semibold text-neutral-950">Contact SokoStyle support</h2>
            </div>
            {!user ? (
              <button
                type="button"
                onClick={onSignInPrompt}
                className="px-4 py-2 text-sm font-medium text-white bg-[#0f766e] rounded-lg cursor-pointer"
              >
                Sign in to submit a request
              </button>
            ) : supSent ? (
              <p className="text-sm text-[#0f766e]">Support request submitted. Platform operations will review it shortly.</p>
            ) : (
              <>
                <input
                  type="text"
                  value={supSubject}
                  onChange={(e) => setSupSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg"
                />
                <textarea
                  rows={3}
                  value={supMessage}
                  onChange={(e) => setSupMessage(e.target.value)}
                  placeholder="Describe your issue or question"
                  className="w-full px-3.5 py-2 text-sm border border-neutral-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => void handleSendSupport()}
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg cursor-pointer"
                >
                  Submit request
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {!isCustomDomain && onNavigate && (
        <PublicFooter
          onNavigate={onNavigate}
          onSignIn={onSignInPrompt}
          onGetStarted={onSignInPrompt}
        />
      )}
    </div>
  );
}
