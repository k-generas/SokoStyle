import { useEffect, useState } from 'react';
import {
  CalendarClock,
  Heart,
  LifeBuoy,
  MapPin,
  Search,
  Ticket,
  CheckCircle2,
  ArrowLeft,
  Check,
  Star,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { BUSINESS_CATEGORIES, formatRwf, RWANDA_DISTRICTS } from '../data/templates';
import { SokoLogo } from './SokoLogo';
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
  lookupPublicTicket,
  toggleFavoriteBusiness,
} from '../lib/platformService';
import { claimGuestQueueTicket } from '../lib/identityService';
import { flagPublicReview, loadBusinessReviews, submitVerifiedReview } from '../lib/operationsService';
import { useLanguage } from '../lib/i18n';
import type {
  CustomerActivityRecord,
  FavoriteBusinessRecord,
  PublicBookingLookup,
  PublicBusinessRecord,
  PublicReviewRecord,
  PublicSlotLockRecord,
  PublicTicketLookup,
  QueueTicketStatus,
} from '../types/sokostyle';

interface CustomerPortalViewProps {
  user: User | null;
  initialSlug?: string | null;
  onSignInPrompt: () => void;
  onBackToLanding?: () => void;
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
  onSignInPrompt,
  onBackToLanding,
}: CustomerPortalViewProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<CustomerTab>('discover');
  const [businesses, setBusinesses] = useState<PublicBusinessRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');

  const [selectedBiz, setSelectedBiz] = useState<PublicBusinessRecord | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [preferredStaff, setPreferredStaff] = useState('');
  const [custName, setCustName] = useState(user?.displayName ?? '');
  const [custPhone, setCustPhone] = useState('+250 788 ');
  const [bookingDate, setBookingDate] = useState(getKigaliTodayKey());
  const [bookingTime, setBookingTime] = useState('10:00');
  const [slotLocks, setSlotLocks] = useState<PublicSlotLockRecord[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [flowMode, setFlowMode] = useState<'queue' | 'book'>('queue');
  const [submitting, setSubmitting] = useState(false);
  const [createdCode, setCreatedCode] = useState<{ kind: 'queue' | 'book'; code: string; bizName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Ticket & booking tracker + guest linking
  const [trackCode, setTrackCode] = useState('');
  const [tracked, setTracked] = useState<PublicTicketLookup | null>(null);
  const [trackedBooking, setTrackedBooking] = useState<PublicBookingLookup | null>(null);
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

  const filtered = businesses.filter((b) => {
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      b.name.toLowerCase().includes(q) ||
      b.services.some((s) => s.name.toLowerCase().includes(q));
    const matchCat = categoryFilter === 'all' || b.category === categoryFilter;
    const matchDist =
      districtFilter === 'all' ||
      b.primaryDistrict === districtFilter ||
      b.branches.some((br) => br.district === districtFilter);
    return matchSearch && matchCat && matchDist;
  });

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

  const openStorefront = (biz: PublicBusinessRecord) => {
    setSelectedBiz(biz);
    const activeBranch = biz.branches.find((b) => b.status === 'active') ?? biz.branches[0];
    setSelectedBranchId(activeBranch?.id ?? '');
    setSelectedServiceIds(biz.services[0]?.id ? [biz.services[0].id] : []);
    setFlowMode(activeBranch?.acceptsWalkIns !== false ? 'queue' : 'book');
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
    if (!branch || summary.list.length === 0) {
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
        setCreatedCode({ kind: 'queue', code: res.ticketCode, bizName: selectedBiz.name });
        setTrackCode(res.ticketCode);
      } else {
        const res = await createAppointment(
          {
            businessId: selectedBiz.businessId,
            businessName: selectedBiz.name,
            branchId: branch.id,
            branchName: branch.name,
            customerName: custName,
            customerPhone: custPhone,
            serviceId: summary.primaryId,
            serviceName: summary.combinedName,
            assignedStaffName: preferredStaff || 'Assigned on arrival',
            scheduledDate: bookingDate,
            scheduledTime: bookingTime,
            durationMinutes: summary.totalDurationMinutes,
            priceRwf: summary.totalPriceRwf,
          },
          user,
        );
        setCreatedCode({ kind: 'book', code: res.bookingCode, bizName: selectedBiz.name });
        setTrackCode(res.bookingCode);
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
    setRevSent(false);
    if (!raw) return;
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
    } else {
      setTrackNotFound(true);
    }
  };

  const handleSubmitReview = async () => {
    if (!tracked) return;
    setSubmitting(true);
    setError(null);
    try {
      const bizMatch = businesses.find((b) => b.businessId === tracked.businessId);
      await submitVerifiedReview({
        businessId: tracked.businessId,
        slug: bizMatch?.slug ?? '',
        branchName: tracked.branchName,
        serviceName: tracked.serviceName,
        ticketCode: tracked.ticketCode,
        authorName: revAuthor.trim() || user?.displayName || 'Verified customer',
        rating: revRating,
        comment: revComment,
      });
      setRevSent(true);
      setRevComment('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit review for this ticket.');
    } finally {
      setSubmitting(false);
    }
  };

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

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0b1526]">
      {onBackToLanding && (
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4">
          <button type="button" onClick={onBackToLanding} className="cursor-pointer">
            <SokoLogo size="sm" />
          </button>
          <button
            type="button"
            onClick={onSignInPrompt}
            className="px-4 py-2 rounded-xl bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            Sign in / Get Started
          </button>
        </header>
      )}
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            {onBackToLanding && (
              <button
                type="button"
                onClick={onBackToLanding}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0b1526] mb-2 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to SokoStyle home
              </button>
            )}
            <p className="text-xs text-[#006e51] font-bold uppercase tracking-wide">
              Customer Discovery &amp; Queue
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0b1526] mt-1 tracking-[-0.03em]">
              Find a barbershop, salon, or spa
            </h1>
            <p className="text-sm text-slate-600 mt-1.5 font-medium">
              Browse services and RWF prices without an account. Join a walk-in queue or track your ticket code.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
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
                    ? 'bg-white text-[#006e51] shadow-sm'
                    : 'text-slate-600 hover:text-[#0b1526]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}

        {tab === 'discover' && !selectedBiz && (
          <div className="space-y-6">
            <div className="bg-white border border-neutral-200 rounded-xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 relative">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('searchPlaceholder')}
                  className="w-full pl-10 pr-3.5 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="md:col-span-3 px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                <option value="all">{t('allCategories')}</option>
                {BUSINESS_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
              <select
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                className="md:col-span-3 px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                <option value="all">{t('allDistricts')}</option>
                {RWANDA_DISTRICTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            {loading ? (
              <p className="py-10 text-center text-sm text-neutral-500">Loading Rwanda directory...</p>
            ) : filtered.length === 0 ? (
              <div className="bg-white border border-neutral-200 rounded-xl p-10 text-center">
                <p className="font-display font-semibold text-neutral-900">
                  No published salons match yet
                </p>
                <p className="text-sm text-neutral-500 mt-1">
                  Once a business owner activates their workspace (or loads the Kigali Beauty Group sample), it appears here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filtered.map((biz) => {
                  const isFav = favSet.has(biz.businessId);
                  return (
                    <article
                      key={biz.slug}
                      className="bg-white border border-neutral-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs text-neutral-500 capitalize">
                              {biz.category.replace('_', ' ')} · {biz.primaryDistrict}
                            </p>
                            <h2 className="font-display text-lg font-bold text-neutral-950 mt-0.5">
                              {biz.name}
                            </h2>
                            {biz.hostSalonName && (
                              <p className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-[#006e51]">
                                Hosted at {biz.hostSalonName}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleToggleFav(biz)}
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              isFav ? 'border-red-200 text-red-600 bg-red-50' : 'border-neutral-200 text-neutral-400 hover:text-neutral-700'
                            }`}
                            aria-label="Save favorite"
                          >
                            <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                        </div>

                        <p className="text-xs text-neutral-600 mt-2 line-clamp-2">
                          {biz.description || `${biz.branches.length} branch(es) · ${biz.services.length} services`}
                        </p>

                        <div className="mt-4 pt-3 border-t border-neutral-100 space-y-1 text-xs text-neutral-600">
                          <p className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                            <span>{biz.branches.map((b) => b.name).join(' · ')}</span>
                          </p>
                          <p className="text-neutral-500">
                            {biz.acceptsWalkIns ? 'Walk-in queue' : ''}
                            {biz.acceptsWalkIns && biz.acceptsAppointments ? ' · ' : ''}
                            {biz.acceptsAppointments ? 'Online booking' : ''}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => openStorefront(biz)}
                        className="w-full py-2.5 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 cursor-pointer"
                      >
                        View services &amp; join queue
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Public Storefront / Guest Queue / Booking Flow */}
        {tab === 'discover' && selectedBiz && (
          <div className="space-y-6">
            <button
              type="button"
              onClick={() => setSelectedBiz(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-950 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to discovery
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
                <div>
                  <p className="text-xs text-[#0f766e] font-medium capitalize">
                    {selectedBiz.category.replace('_', ' ')} · /b/{selectedBiz.slug}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">
                    {selectedBiz.name}
                  </h2>
                  {selectedBiz.description && (
                    <p className="text-sm text-neutral-600 mt-1.5">{selectedBiz.description}</p>
                  )}
                </div>

                <div className="pt-4 border-t border-neutral-200">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-xs font-semibold text-neutral-700">
                      Select 1 or more services
                    </h3>
                    {(() => {
                      const summary = getSelectedServiceSummary(selectedBiz);
                      return (
                        <span className="text-[11px] font-mono font-bold text-[#006e51] tabular-nums">
                          {summary.list.length} selected · {summary.totalDurationMinutes} min · {formatRwf(summary.totalPriceRwf)}
                        </span>
                      );
                    })()}
                  </div>
                  <div className="divide-y divide-neutral-100">
                    {selectedBiz.services.map((svc) => {
                      const isPicked = selectedServiceIds.includes(svc.id);
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => toggleServiceSelection(svc.id)}
                          className={`w-full py-3 px-3 text-left flex items-center justify-between gap-4 rounded-lg transition-colors cursor-pointer ${
                            isPicked ? 'bg-[#ecfdf5]' : 'hover:bg-neutral-50'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                isPicked
                                  ? 'bg-[#006e51] border-[#006e51] text-white'
                                  : 'border-neutral-300 bg-white'
                              }`}
                            >
                              {isPicked && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-neutral-950 truncate">{svc.name}</p>
                              <p className="text-xs text-neutral-500">
                                {svc.category} · {svc.durationMinutes} min
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-semibold text-neutral-900 tabular-nums shrink-0">
                            {formatRwf(svc.priceRwf)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {storeReviews.length > 0 && (
                  <div className="pt-4 border-t border-neutral-200 space-y-3">
                    <h3 className="text-xs font-semibold text-neutral-700">
                      Verified customer reviews ({storeReviews.length})
                    </h3>
                    <div className="space-y-2.5">
                      {storeReviews.map((rev) => (
                        <div key={rev.id} className="p-3 rounded-lg bg-[#f6f7f8] border border-neutral-200 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-neutral-900">{rev.authorName}</span>
                            <span className="inline-flex items-center gap-0.5 text-amber-600 font-mono">
                              <Star className="w-3 h-3 fill-current" /> {rev.rating}/5
                            </span>
                          </div>
                          {rev.comment && <p className="text-neutral-700">{rev.comment}</p>}
                          {rev.businessReply && (
                            <p className="text-[#0f766e] pt-1 border-t border-neutral-200">
                              <strong>Business reply:</strong> {rev.businessReply}
                            </p>
                          )}
                          {user && !rev.flagged && (
                            <div className="pt-1 flex justify-end">
                              <button
                                type="button"
                                onClick={async () => {
                                  await flagPublicReview(rev.id, 'Flagged by customer from storefront');
                                  setStoreReviews((prev) =>
                                    prev.map((item) => (item.id === rev.id ? { ...item, flagged: true } : item)),
                                  );
                                }}
                                className="text-[10px] text-neutral-400 hover:text-red-700 cursor-pointer"
                              >
                                Report review
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                {createdCode ? (
                  <div className="text-center py-4 space-y-3">
                    <CheckCircle2 className="w-10 h-10 text-[#0f766e] mx-auto" />
                    <p className="text-xs text-neutral-500">
                      {createdCode.kind === 'queue' ? 'Queue ticket issued' : 'Booking request sent'}
                    </p>
                    <p className="font-mono text-3xl font-bold tracking-wider text-neutral-950">
                      {createdCode.code}
                    </p>
                    <p className="text-xs text-neutral-600">
                      Save this private lookup code to track your live status at <strong>{createdCode.bizName}</strong>.
                    </p>
                    {createdCode.code && (
                      <button
                        type="button"
                        onClick={() => {
                          const code = createdCode.code;
                          setTab('track');
                          setSelectedBiz(null);
                          void handleTrackLookup(code);
                        }}
                        className="mt-2 px-4 py-2 text-xs font-medium text-white bg-[#0f766e] rounded-lg cursor-pointer"
                      >
                        Track live status
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {(() => {
                      const summary = getSelectedServiceSummary(selectedBiz);
                      return (
                        <div className="rounded-xl bg-[#f8fafc] border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-600 truncate">
                            {summary.combinedName}
                          </span>
                          <span className="font-mono font-bold text-[#0b1526] shrink-0 tabular-nums">
                            {summary.totalDurationMinutes}m · {formatRwf(summary.totalPriceRwf)}
                          </span>
                        </div>
                      );
                    })()}
                    <div className="flex items-center gap-1 p-1 bg-neutral-200/70 rounded-lg">
                      <button
                        type="button"
                        disabled={!branchWalkIns}
                        onClick={() => setFlowMode('queue')}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          flowMode === 'queue' ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600'
                        }`}
                      >
                        <Ticket className="w-3.5 h-3.5" />
                        {t('joinQueue')}
                      </button>
                      <button
                        type="button"
                        disabled={!branchAppointments}
                        onClick={() => setFlowMode('book')}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          flowMode === 'book' ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600'
                        }`}
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        {t('bookSlot')}
                      </button>
                    </div>

                    <label className="block">
                      <span className="text-xs font-medium text-neutral-700">Branch</span>
                      <select
                        value={selectedBranchId}
                        onChange={(e) => {
                          const nextId = e.target.value;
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
                        className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                      >
                        {selectedBiz.branches.map((br) => (
                          <option key={br.id} value={br.id}>
                            {br.name} — {br.district}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-neutral-700">Your name *</span>
                      <input
                        type="text"
                        value={custName}
                        onChange={(e) => setCustName(e.target.value)}
                        placeholder="Guest name or full name"
                        className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-medium text-neutral-700">Phone (optional for walk-in)</span>
                      <input
                        type="tel"
                        value={custPhone}
                        onChange={(e) => setCustPhone(e.target.value)}
                        className="mt-1 w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                      />
                    </label>

                    {selectedBiz.staffNames.length > 0 && (
                      <label className="block">
                        <span className="text-xs font-medium text-neutral-700">Preferred barber / stylist</span>
                        <select
                          value={preferredStaff}
                          onChange={(e) => setPreferredStaff(e.target.value)}
                          className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                        >
                          <option value="">No preference (next available)</option>
                          {selectedBiz.staffNames.map((n) => (
                            <option key={n} value={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                    )}

                    {flowMode === 'book' && (() => {
                      const activeBr = selectedBiz.branches.find((b) => b.id === selectedBranchId) ?? selectedBiz.branches[0];
                      const totalDuration = getSelectedServiceSummary(selectedBiz).totalDurationMinutes;
                      const dayHours = activeBr?.hours?.[getWeekdayKey(bookingDate)];
                      const isClosedDay = Boolean(dayHours?.closed);
                      const slots = isClosedDay
                        ? []
                        : generateAvailableSlots(
                            dayHours?.open || '08:00',
                            dayHours?.close || '20:00',
                            activeBr?.slotIntervalMinutes || 30,
                            totalDuration,
                          );
                      const chosenStaffKey = preferredStaff ? normalizeStaffKey(preferredStaff) : '';
                      const isSlotTaken = (slotTime: string) => {
                        if (!chosenStaffKey) return false;
                        const needed = getSlotBuckets(slotTime, totalDuration);
                        return needed.some((b) =>
                          slotLocks.some((lk) => lk.staffKey === chosenStaffKey && lk.bucketTime === b),
                        );
                      };

                      return (
                        <div className="space-y-2.5">
                          <label className="block">
                            <span className="text-xs font-medium text-neutral-700">Date</span>
                            <input
                              type="date"
                              min={getKigaliTodayKey()}
                              value={bookingDate}
                              onChange={(e) => setBookingDate(e.target.value)}
                              className="mt-1 w-full px-3 py-2 text-xs font-mono border border-neutral-300 rounded-lg"
                            />
                          </label>
                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="text-xs font-medium text-neutral-700">
                                Available time slots
                              </span>
                              {slotsLoading && (
                                <span className="text-[10px] text-neutral-500">Checking live availability...</span>
                              )}
                            </div>
                            {isClosedDay ? (
                              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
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
                                      onClick={() => setBookingTime(slot)}
                                      className={`py-1.5 text-[11px] font-mono rounded-lg border transition-colors ${
                                        taken
                                          ? 'bg-neutral-100 border-neutral-200 text-neutral-400 line-through cursor-not-allowed'
                                          : active
                                            ? 'bg-[#0b1526] border-[#0b1526] text-white font-semibold cursor-pointer'
                                            : 'bg-white border-neutral-200 text-neutral-800 hover:border-[#006e51] cursor-pointer'
                                      }`}
                                    >
                                      {slot}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                            {!preferredStaff && (
                              <p className="text-[10px] text-neutral-500 mt-1">
                                Choose a specific barber/stylist above to lock their exact slot and view live taken times.
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    <button
                      type="button"
                      onClick={handleSubmitQueueOrBooking}
                      disabled={submitting}
                      className="w-full py-2.5 text-sm font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] disabled:opacity-50 cursor-pointer"
                    >
                      {submitting
                        ? 'Submitting...'
                        : flowMode === 'queue'
                          ? t('getQueueTicket')
                          : t('requestAppointment')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Guest Queue & Booking Tracker */}
        {tab === 'track' && (
          <div className="max-w-xl bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-neutral-950">
              Track your live queue ticket or booking
            </h2>
            <p className="text-xs text-neutral-500">
              Enter your private queue code (<span className="font-mono">SS-4K2M9Q</span>) or booking code (<span className="font-mono">BK-7P3N8R</span>). No login required.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value.toUpperCase())}
                placeholder="SS-XXXXXX or BK-XXXXXX"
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
              <p className="text-xs text-red-700">No active queue ticket or booking found for that code.</p>
            )}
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
                {tracked.status === 'completed' && (
                  <div className="pt-3 mt-2 border-t border-neutral-200 space-y-2.5">
                    {revSent ? (
                      <p className="text-xs font-medium text-[#0f766e]">
                        Thank you! Your verified review has been published.
                      </p>
                    ) : (
                      <>
                        <p className="text-xs font-semibold text-neutral-900">How was your experience today?</p>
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
                          placeholder="Share feedback about your visit..."
                          className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-lg bg-white"
                        />
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleSubmitReview()}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0f766e] rounded-lg cursor-pointer"
                        >
                          Submit verified review
                        </button>
                      </>
                    )}
                  </div>
                )}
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
                            <p className="font-medium text-neutral-950">
                              {item.businessName} · {item.branchName}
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
                                {formatRwf(item.priceRwf)}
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
    </div>
  );
}
