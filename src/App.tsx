import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  AlertTriangle,
  Banknote,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Compass,
  CreditCard,
  DoorClosed,
  ExternalLink,
  GitBranch,
  Globe,
  History,
  Home,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  LayoutTemplate,
  LifeBuoy,
  LogIn,
  LogOut,
  Menu,
  MoreHorizontal,
  Package,
  Plus,
  QrCode,
  Scissors,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Store,
  Tag,
  Ticket,
  UserCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { auth } from './lib/firebase';
import { isPhoneAliasEmail } from './lib/authService';
import {
  ensureUserProfile,
  loadBusinessBundle,
  seedKigaliBeautyGroup,
  type BusinessBundle,
} from './lib/firestoreService';
import {
  acceptInvitation,
  declineInvitation,
  loadAuthorizedWorkspaces,
  loadMyPendingInvitations,
} from './lib/identityService';
import {
  createSupportTicket,
  isVerifiedPlatformAdmin,
  loadPublicBusinessByCustomDomain,
  syncPublicBusiness,
  toBusinessSlug,
} from './lib/platformService';
import { resolveEffectiveConfig, validateConfiguration } from './lib/configEngine';
import { getKigaliTodayKey, toKigaliDateKey } from './lib/dateUtils';
import { formatRwf, getTemplateById, ROLE_META } from './data/templates';
import type {
  BusinessRecord,
  BusinessRole,
  InvitationRecord,
  UserMembershipRecord,
} from './types/sokostyle';
import { SokoLogo } from './components/SokoLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingView } from './components/LandingView';
import { OnboardingWizard } from './components/OnboardingWizard';
import { OperationsView } from './components/OperationsView';
import { BranchesView } from './components/BranchesView';
import { ServicesAndResourcesView } from './components/ServicesAndResourcesView';
import { TeamRolesView } from './components/TeamRolesView';
import { AuditHistoryView } from './components/AuditHistoryView';
import { CustomerPortalView } from './components/CustomerPortalView';
import { QueueAndBookingsView } from './components/QueueAndBookingsView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { WorkspaceHubView } from './components/WorkspaceHubView';
import { AuthModal, type AuthModalTab } from './components/AuthModal';
import { AccountSecurityView } from './components/AccountSecurityView';
import { PaymentsView } from './components/PaymentsView';
import { CustomersView } from './components/CustomersView';
import { ClosingReportsView } from './components/ClosingReportsView';
import { BillingView } from './components/BillingView';
import { OffersManagerView } from './components/OffersManagerView';
import { GalleryManagerView } from './components/GalleryManagerView';
import { WebsiteEditorView } from './components/WebsiteEditorView';
import { OrdersView } from './components/OrdersView';
import { PublicPageView } from './components/SolutionPageView';
import { LoginPageView, type LoginMode } from './components/LoginPageView';
import { StylistChairView } from './components/StylistChairView';
import { MobileBottomNav, type MobileNavItem } from './components/MobileBottomNav';
import { QuickActionsSheet, type QuickActionItem } from './components/QuickActionsSheet';
import { SokoAssistant } from './components/SokoAssistant';
import type { StoreTab } from './components/StorefrontDetailView';

type AppMode = 'hub' | 'business' | 'customer' | 'admin' | 'account';

type WorkspaceTab =
  | 'overview'
  | 'my_chair'
  | 'queue'
  | 'bookings'
  | 'orders'
  | 'payments'
  | 'customers'
  | 'closing'
  | 'onboarding'
  | 'branches'
  | 'operations'
  | 'storefront_settings'
  | 'services'
  | 'products'
  | 'gallery'
  | 'website'
  | 'team'
  | 'audit'
  | 'offers'
  | 'billing'
  | 'support';

const EMPTY_BUNDLE: BusinessBundle = {
  branches: [],
  services: [],
  members: [],
  resourcesByBranch: {},
  auditLogs: [],
  queueTickets: [],
  appointments: [],
  payments: [],
  customers: [],
  reviews: [],
};

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  group: 'WORKSPACE' | 'STOREFRONT' | 'OPERATIONS' | 'MANAGEMENT';
  icon: typeof LayoutDashboard;
  roles?: BusinessRole[];
}> = [
  { id: 'overview', label: 'Dashboard', group: 'WORKSPACE', icon: LayoutDashboard },
  {
    id: 'my_chair',
    label: 'My Chair',
    group: 'WORKSPACE',
    icon: Sparkles,
    roles: ['owner', 'business_manager', 'branch_manager', 'receptionist', 'staff'],
  },
  {
    id: 'queue',
    label: 'Live Queue',
    group: 'WORKSPACE',
    icon: Ticket,
    roles: ['owner', 'business_manager', 'branch_manager', 'receptionist', 'staff'],
  },
  {
    id: 'bookings',
    label: 'Appointments',
    group: 'WORKSPACE',
    icon: CalendarClock,
    roles: ['owner', 'business_manager', 'branch_manager', 'receptionist', 'staff'],
  },
  {
    id: 'payments',
    label: 'Payments & Ledger',
    group: 'WORKSPACE',
    icon: Banknote,
    roles: ['owner', 'business_manager', 'branch_manager', 'receptionist', 'accountant'],
  },
  {
    id: 'customers',
    label: 'Customers',
    group: 'WORKSPACE',
    icon: UserCheck,
    roles: ['owner', 'business_manager', 'branch_manager', 'receptionist', 'staff'],
  },
  {
    id: 'website',
    label: 'Website Editor',
    group: 'STOREFRONT',
    icon: LayoutTemplate,
    roles: ['owner', 'business_manager'],
  },
  {
    id: 'gallery',
    label: 'Gallery',
    group: 'STOREFRONT',
    icon: ImageIcon,
    roles: ['owner', 'business_manager', 'branch_manager', 'receptionist', 'staff'],
  },
  {
    id: 'products',
    label: 'Products',
    group: 'STOREFRONT',
    icon: ShoppingBag,
    roles: ['owner', 'business_manager', 'branch_manager', 'receptionist'],
  },
  {
    id: 'orders',
    label: 'Product Orders',
    group: 'STOREFRONT',
    icon: Package,
    roles: ['owner', 'business_manager', 'branch_manager', 'receptionist', 'accountant'],
  },
  {
    id: 'storefront_settings',
    label: 'Storefront Settings',
    group: 'STOREFRONT',
    icon: Store,
    roles: ['owner', 'business_manager'],
  },
  {
    id: 'closing',
    label: 'Closing & Reviews',
    group: 'OPERATIONS',
    icon: DoorClosed,
    roles: ['owner', 'business_manager', 'branch_manager', 'accountant'],
  },
  {
    id: 'services',
    label: 'Services & Rooms',
    group: 'OPERATIONS',
    icon: Scissors,
    roles: ['owner', 'business_manager', 'branch_manager', 'receptionist'],
  },
  {
    id: 'branches',
    label: 'Branches',
    group: 'OPERATIONS',
    icon: GitBranch,
    roles: ['owner', 'business_manager', 'branch_manager'],
  },
  {
    id: 'offers',
    label: 'Offers & Promos',
    group: 'OPERATIONS',
    icon: Tag,
    roles: ['owner'],
  },
  {
    id: 'team',
    label: 'Team & Roles',
    group: 'MANAGEMENT',
    icon: Users,
    roles: ['owner', 'business_manager', 'branch_manager'],
  },
  {
    id: 'operations',
    label: 'Operations Rules',
    group: 'MANAGEMENT',
    icon: SlidersHorizontal,
    roles: ['owner', 'business_manager'],
  },
  {
    id: 'onboarding',
    label: 'Onboarding',
    group: 'MANAGEMENT',
    icon: ClipboardList,
    roles: ['owner', 'business_manager'],
  },
  {
    id: 'audit',
    label: 'Audit History',
    group: 'MANAGEMENT',
    icon: History,
    roles: ['owner', 'business_manager', 'branch_manager', 'accountant'],
  },
  {
    id: 'billing',
    label: 'Plan & Billing',
    group: 'MANAGEMENT',
    icon: CreditCard,
    roles: ['owner', 'business_manager'],
  },
  { id: 'support', label: 'Support', group: 'MANAGEMENT', icon: LifeBuoy },
];

const VALID_STORE_SUBPAGES = new Set<StoreTab>([
  'home',
  'services',
  'products',
  'gallery',
  'team',
  'offers',
  'reviews',
  'contact',
]);

function parseStoreSubpage(raw?: string | null): StoreTab {
  const clean = (raw ?? '').toLowerCase() as StoreTab;
  return VALID_STORE_SUBPAGES.has(clean) ? clean : 'home';
}

function isPlatformHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === 'sokostyle.vercel.app' ||
    h.endsWith('.run.app') ||
    h.endsWith('.vercel.app') ||
    h.endsWith('.web.app') ||
    h.endsWith('.firebaseapp.com')
  );
}

function parseRoute(pathname: string): {
  mode: AppMode;
  slug: string | null;
  subpage: StoreTab;
  businessId: string | null;
} {
  if (pathname.startsWith('/shops/')) {
    const parts = pathname.slice(7).split('/');
    return {
      mode: 'customer',
      slug: parts[0] || null,
      subpage: parseStoreSubpage(parts[1]),
      businessId: null,
    };
  }
  if (pathname.startsWith('/b/')) {
    const parts = pathname.slice(3).split('/');
    return {
      mode: 'customer',
      slug: parts[0] || null,
      subpage: parseStoreSubpage(parts[1]),
      businessId: null,
    };
  }
  if (pathname === '/app' || pathname.startsWith('/app/')) {
    return { mode: 'customer', slug: null, subpage: 'home', businessId: null };
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return { mode: 'admin', slug: null, subpage: 'home', businessId: null };
  }
  if (pathname === '/account' || pathname.startsWith('/account/')) {
    return { mode: 'account', slug: null, subpage: 'home', businessId: null };
  }
  if (pathname.startsWith('/business/')) {
    return {
      mode: 'business',
      slug: null,
      subpage: 'home',
      businessId: pathname.slice(10).split('/')[0] || null,
    };
  }
  return { mode: 'hub', slug: null, subpage: 'home', businessId: null };
}

function SokoStyleWorkspace() {
  const initialRoute = parseRoute(typeof window !== 'undefined' ? window.location.pathname : '/');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>('signin');

  const [guestCustomerView, setGuestCustomerView] = useState(
    initialRoute.mode === 'customer' || Boolean(initialRoute.slug),
  );
  const [publicPath, setPublicPath] = useState<string>(
    typeof window !== 'undefined' ? window.location.pathname : '/',
  );
  const [loginMode, setLoginMode] = useState<LoginMode>(() => {
    if (typeof window === 'undefined') return 'signin';
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'signup' ? 'signup' : 'signin';
  });
  const [routeSlug, setRouteSlug] = useState<string | null>(initialRoute.slug);
  const [routeSubpage, setRouteSubpage] = useState<StoreTab>(initialRoute.subpage);
  const [customDomainSlug, setCustomDomainSlug] = useState<string | null>(null);
  const [appMode, setAppMode] = useState<AppMode>(
    initialRoute.slug ? 'customer' : initialRoute.mode,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isPlatformHost(window.location.hostname)) return;
    let active = true;
    void loadPublicBusinessByCustomDomain(window.location.hostname).then((biz) => {
      if (!active || !biz) return;
      setCustomDomainSlug(biz.slug);
      setRouteSlug(biz.slug);
      setRouteSubpage(parseStoreSubpage(window.location.pathname.replace(/^\//, '').split('/')[0]));
      setGuestCustomerView(true);
      setAppMode('customer');
    });
    return () => {
      active = false;
    };
  }, []);

  const [businesses, setBusinesses] = useState<BusinessRecord[]>([]);
  const [memberships, setMemberships] = useState<UserMembershipRecord[]>([]);
  const [pendingInvites, setPendingInvites] = useState<InvitationRecord[]>([]);
  const [busyInviteId, setBusyInviteId] = useState<string | null>(null);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(
    initialRoute.businessId,
  );
  const [bundle, setBundle] = useState<BusinessBundle>(EMPTY_BUNDLE);
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<WorkspaceTab>('overview');
  const [newBusinessMode, setNewBusinessMode] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [sendingSupport, setSendingSupport] = useState(false);
  const [supportSent, setSupportSent] = useState<string | null>(null);

  const isAdmin = isVerifiedPlatformAdmin(user);

  const navigate = useCallback((nextPath: string, nextMode: AppMode, slug: string | null = null) => {
    setAppMode(nextMode);
    setRouteSlug(slug);
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  }, []);

  const navigatePublic = useCallback((nextPath: string, nextLoginMode?: LoginMode) => {
    if (nextLoginMode) setLoginMode(nextLoginMode);
    const cleanPath = nextPath.split('?')[0] || '/';
    setPublicPath(cleanPath);
    if (cleanPath === '/app' || cleanPath.startsWith('/b/') || cleanPath.startsWith('/shops/')) {
      setGuestCustomerView(true);
      setAppMode('customer');
      const nextSlug = cleanPath.startsWith('/shops/')
        ? cleanPath.slice(7).split('/')[0] || null
        : cleanPath.startsWith('/b/')
          ? cleanPath.slice(3).split('/')[0] || null
          : null;
      setRouteSlug(nextSlug);
    } else {
      setGuestCustomerView(false);
      setAppMode('hub');
      setRouteSlug(null);
    }
    if (typeof window !== 'undefined') {
      const targetUrl = nextLoginMode === 'signup' && cleanPath === '/login'
        ? '/login?mode=signup'
        : nextPath;
      if (window.location.pathname + window.location.search !== targetUrl) {
        window.history.pushState({}, '', targetUrl);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      const pathname = window.location.pathname;
      const params = new URLSearchParams(window.location.search);
      setPublicPath(pathname);
      if (params.get('mode') === 'signup') setLoginMode('signup');
      else if (params.get('mode') === 'login') setLoginMode('signin');
      const r = parseRoute(pathname);
      setRouteSlug(r.slug);
      setRouteSubpage(r.subpage);
      setAppMode(r.mode);
      if (r.businessId) setSelectedBusinessId(r.businessId);
      setGuestCustomerView(r.mode === 'customer' || Boolean(r.slug));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const loadIdentityData = useCallback(
    async (activeUser: User, preferredBizId?: string | null) => {
      setLoadingData(true);
      setWorkspaceError(null);
      try {
        const [{ businesses: bizList, memberships: memList }, invites] = await Promise.all([
          loadAuthorizedWorkspaces(activeUser.uid),
          loadMyPendingInvitations(activeUser.email),
        ]);
        setBusinesses(bizList);
        setMemberships(memList);
        setPendingInvites(invites);

        const targetId =
          preferredBizId && bizList.some((b) => b.id === preferredBizId)
            ? preferredBizId
            : selectedBusinessId && bizList.some((b) => b.id === selectedBusinessId)
              ? selectedBusinessId
              : bizList[0]?.id ?? null;

        if (targetId) {
          setSelectedBusinessId(targetId);
          const targetBiz = bizList.find((b) => b.id === targetId);
          const targetMem = memList.find((m) => m.businessId === targetId && m.status === 'active');
          const scopedBranchIds =
            targetBiz?.ownerId === activeUser.uid ||
            isVerifiedPlatformAdmin(activeUser) ||
            !targetMem ||
            ['owner', 'business_manager', 'accountant'].includes(targetMem.role)
              ? undefined
              : targetMem.branchIds;
          const loaded = await loadBusinessBundle(targetId, scopedBranchIds);
          setBundle(loaded);
          return { bizList, loaded, targetId, invites };
        }
        setSelectedBusinessId(null);
        setBundle(EMPTY_BUNDLE);
        return { bizList, loaded: EMPTY_BUNDLE, targetId: null, invites };
      } catch (err) {
        setWorkspaceError(err instanceof Error ? err.message : 'Unable to load workspace.');
        return null;
      } finally {
        setLoadingData(false);
      }
    },
    [selectedBusinessId],
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setGuestCustomerView(false);
        await ensureUserProfile(nextUser);
        const route = parseRoute(window.location.pathname);
        const result = await loadIdentityData(nextUser, route.businessId);
        if (route.mode === 'admin' && !isVerifiedPlatformAdmin(nextUser)) {
          navigate('/', 'hub');
        } else if (route.mode === 'hub' && result) {
          // Send new users straight into Business Setup and single-business users straight to their dashboard
          if (result.bizList.length === 1 && result.invites.length === 0) {
            const biz = result.bizList[0];
            setNewBusinessMode(false);
            setTab(biz.onboardingCompleted ? 'overview' : 'onboarding');
            navigate(`/business/${biz.id}`, 'business');
          } else if (
            result.bizList.length === 0 &&
            result.invites.length === 0 &&
            !isVerifiedPlatformAdmin(nextUser)
          ) {
            setNewBusinessMode(true);
            setTab('onboarding');
            navigate('/business/new', 'business');
          }
        }
      } else {
        setBusinesses([]);
        setMemberships([]);
        setPendingInvites([]);
        setSelectedBusinessId(null);
        setBundle(EMPTY_BUNDLE);
        const route = parseRoute(window.location.pathname);
        if (route.mode !== 'customer') {
          setAppMode('hub');
        }
      }
    });
    return unsub;
  }, []);

  const refreshWorkspace = useCallback(
    async (targetBizId?: string) => {
      if (!user) return;
      const result = await loadIdentityData(user, targetBizId ?? selectedBusinessId);
      setNewBusinessMode(false);
      // Automatically keep public Discover storefront in sync when owner refreshes after edits
      if (result && result.targetId) {
        const biz = result.bizList.find((b) => b.id === result.targetId);
        if (biz && biz.ownerId === user.uid && biz.status === 'active') {
          void syncPublicBusiness(
            biz,
            result.loaded.branches,
            result.loaded.services,
            result.loaded.members,
          ).catch(() => {});
        }
      }
    },
    [user, selectedBusinessId, loadIdentityData],
  );

  const handleSelectBusiness = async (bizId: string) => {
    // Re-load cleanly and clear cached previous workspace bundle first
    setBundle(EMPTY_BUNDLE);
    setSelectedBusinessId(bizId);
    setNewBusinessMode(false);
    setMobileNavOpen(false);
    setPublishNotice(null);
    setTab('overview');
    navigate(`/business/${bizId}`, 'business');
    setLoadingData(true);
    try {
      const targetBiz = businesses.find((b) => b.id === bizId);
      const targetMem = memberships.find((m) => m.businessId === bizId && m.status === 'active');
      const scopedBranchIds =
        (user && targetBiz?.ownerId === user.uid) ||
        isAdmin ||
        !targetMem ||
        ['owner', 'business_manager', 'accountant'].includes(targetMem.role)
          ? undefined
          : targetMem.branchIds;
      const loaded = await loadBusinessBundle(bizId, scopedBranchIds);
      setBundle(loaded);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to switch business.');
    } finally {
      setLoadingData(false);
    }
  };

  const openAuthModal = (initialTab: AuthModalTab = 'signin') => {
    setAuthModalTab(initialTab);
    setAuthModalOpen(true);
  };


  const handleSeedDemo = async () => {
    if (!user) return;
    setSeeding(true);
    setWorkspaceError(null);
    try {
      const bizId = await seedKigaliBeautyGroup(user);
      await refreshWorkspace(bizId);
      navigate(`/business/${bizId}`, 'business');
      setTab('overview');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Failed to load sample workspace.');
    } finally {
      setSeeding(false);
    }
  };

  const handleAcceptInvite = async (inv: InvitationRecord) => {
    if (!user) return;
    setBusyInviteId(inv.id);
    setWorkspaceError(null);
    try {
      await acceptInvitation(user, inv);
      await loadIdentityData(user, inv.businessId);
      navigate(`/business/${inv.businessId}`, 'business');
      setTab('overview');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setBusyInviteId(null);
    }
  };

  const handleDeclineInvite = async (inv: InvitationRecord) => {
    if (!user) return;
    setBusyInviteId(inv.id);
    try {
      await declineInvitation(inv.id);
      setPendingInvites(await loadMyPendingInvitations(user.email));
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to decline invitation.');
    } finally {
      setBusyInviteId(null);
    }
  };

  const handlePublishToDirectory = async (biz: BusinessRecord) => {
    setPublishing(true);
    setPublishNotice(null);
    setWorkspaceError(null);
    try {
      const slug = await syncPublicBusiness(biz, bundle.branches, bundle.services, bundle.members);
      setPublishNotice(`Published storefront live at /shops/${slug}`);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to publish to directory.');
    } finally {
      setPublishing(false);
    }
  };

  const handleSendBusinessSupport = async (e: React.FormEvent, bizId?: string) => {
    e.preventDefault();
    if (!user || !supportSubject.trim() || !supportMessage.trim()) return;
    setSendingSupport(true);
    setSupportSent(null);
    setWorkspaceError(null);
    try {
      await createSupportTicket(user, {
        requesterType: 'business',
        businessId: bizId,
        subject: supportSubject,
        message: supportMessage,
      });
      setSupportSubject('');
      setSupportMessage('');
      setSupportSent('Support request sent to the SokoStyle operations team.');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Unable to submit support request.');
    } finally {
      setSendingSupport(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f6f7f8] flex items-center justify-center">
        <p className="text-sm text-neutral-500">Loading SokoStyle...</p>
      </div>
    );
  }

  const publicBottomNavItems: MobileNavItem[] = [
    {
      id: 'top',
      label: 'Top',
      icon: Compass,
      active: !guestCustomerView && publicPath === '/',
      onClick: () => {
        if (!guestCustomerView && publicPath === '/') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          navigatePublic('/');
        }
      },
    },
    {
      id: 'salons',
      label: 'Salons',
      icon: Store,
      active: guestCustomerView,
      onClick: () => navigatePublic('/app'),
    },
    {
      id: 'pricing',
      label: 'Pricing',
      icon: Tag,
      active: !guestCustomerView && publicPath === '/pricing',
      onClick: () => navigatePublic('/pricing'),
    },
    {
      id: 'signin',
      label: 'Sign In',
      icon: LogIn,
      active: false,
      onClick: () => navigatePublic('/login', 'signin'),
    },
  ];

  const publicQuickActions: QuickActionItem[] = [
    {
      id: 'find-salon',
      label: 'Find a Salon',
      description: 'Browse RWF prices & join queues',
      icon: Store,
      tone: 'brand',
      onClick: () => navigatePublic('/app'),
    },
    {
      id: 'register-biz',
      label: 'Register Business',
      description: 'Start free in minutes',
      icon: Plus,
      tone: 'dark',
      onClick: () => navigatePublic('/login?mode=signup', 'signup'),
    },
    {
      id: 'pricing',
      label: 'Pricing Plans',
      description: '0% haircut commission',
      icon: Tag,
      onClick: () => navigatePublic('/pricing'),
    },
    {
      id: 'offers',
      label: 'Offers & Promos',
      description: 'Active Kigali deals',
      icon: Sparkles,
      onClick: () => navigatePublic('/offers'),
    },
    {
      id: 'how-it-works',
      label: 'How It Works',
      description: 'Queues, QR & bookings',
      icon: ClipboardList,
      onClick: () => navigatePublic('/resources/how-it-works'),
    },
    {
      id: 'contact',
      label: 'Support',
      description: 'Get setup help',
      icon: LifeBuoy,
      onClick: () => navigatePublic('/resources/contact-support'),
    },
  ];

  // Account-free Customer Portal & Standalone Salon Website (/app, /shops/:slug, /b/:slug, or Custom Domain)
  if (!user && guestCustomerView) {
    const isStandaloneStore = Boolean(routeSlug);
    return (
      <div className={isStandaloneStore ? '' : 'pb-28 md:pb-0'}>
        <CustomerPortalView
          user={null}
          initialSlug={routeSlug}
          initialSubpage={routeSubpage}
          isCustomDomain={Boolean(customDomainSlug)}
          onSignInPrompt={() => openAuthModal('signin')}
          onBackToLanding={customDomainSlug ? undefined : () => navigatePublic('/')}
        />
        {!isStandaloneStore && (
          <>
            <MobileBottomNav items={publicBottomNavItems} />
            <QuickActionsSheet
              subtitle="Explore salons or launch your shop"
              actions={publicQuickActions}
            />
            <SokoAssistant
              contextLabel="Guest salon discovery"
              suggestions={[
                'How do I join a walk-in queue?',
                'Do I need an account to book?',
                'Nshaka gufungura salon yanjye kuri SokoStyle',
                'Compare SokoStyle plans in RWF',
              ]}
            />
          </>
        )}
        {authModalOpen && (
          <AuthModal
            initialTab={authModalTab}
            onClose={() => setAuthModalOpen(false)}
            onSuccess={(mode) => {
              setAuthModalOpen(false);
              if (mode === 'signup' && !routeSlug) {
                setNewBusinessMode(true);
                setTab('onboarding');
                navigate('/business/new', 'business');
              }
            }}
          />
        )}
      </div>
    );
  }

  // Dedicated Login / Register Page (/login)
  if (!user && publicPath === '/login') {
    return (
      <LoginPageView
        initialMode={loginMode}
        onExploreSalons={() => navigatePublic('/app')}
        onBackHome={() => navigatePublic('/')}
        onSuccess={() => {
          // Handled by onAuthStateChanged: routes directly to Business Setup or Business Dashboard
        }}
      />
    );
  }

  // Dedicated Solutions, Resources, Offers & Pricing Pages
  if (
    !user &&
    (publicPath.startsWith('/solutions/') ||
      publicPath.startsWith('/resources/') ||
      publicPath === '/offers' ||
      publicPath === '/pricing')
  ) {
    return (
      <>
        <PublicPageView
          path={publicPath}
          onNavigate={(p) => navigatePublic(p)}
          onSignIn={() => navigatePublic('/login', 'signin')}
          onGetStarted={() => navigatePublic('/login?mode=signup', 'signup')}
        />
        <MobileBottomNav items={publicBottomNavItems} />
        <QuickActionsSheet
          subtitle="Explore salons or launch your shop"
          actions={publicQuickActions}
        />
        <SokoAssistant contextLabel={`Public page ${publicPath}`} />
      </>
    );
  }

  if (!user) {
    return (
      <>
        <LandingView
          onSignIn={() => navigatePublic('/login', 'signin')}
          onCreateAccount={() => navigatePublic('/login?mode=signup', 'signup')}
          onOpenCustomerPortal={() => navigatePublic('/app')}
          onNavigate={(p) => navigatePublic(p)}
          signingIn={false}
          authError={null}
        />
        <MobileBottomNav items={publicBottomNavItems} />
        <QuickActionsSheet
          subtitle="Explore salons or launch your shop"
          actions={publicQuickActions}
        />
        <SokoAssistant contextLabel="SokoStyle home page" />
      </>
    );
  }

  // Signed-in My SokoStyle Hub (workspace switcher across Owner, Staff, Customer, Admin)
  if (appMode === 'hub') {
    const hubNavItems: MobileNavItem[] = [
      {
        id: 'hub',
        label: 'Hub',
        icon: LayoutGrid,
        active: true,
        onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }),
      },
      {
        id: 'salons',
        label: 'Salons',
        icon: Store,
        onClick: () => navigate('/app', 'customer'),
      },
      {
        id: 'new',
        label: 'New Shop',
        icon: Plus,
        onClick: () => {
          setNewBusinessMode(true);
          setTab('onboarding');
          navigate('/business/new', 'business');
        },
      },
      {
        id: 'account',
        label: 'Account',
        icon: UserCog,
        onClick: () => navigate('/account', 'account'),
      },
    ];
    const hubQuickActions: QuickActionItem[] = [
      {
        id: 'new-biz',
        label: 'Register Business',
        description: 'Launch a salon or barbershop',
        icon: Plus,
        tone: 'brand',
        onClick: () => {
          setNewBusinessMode(true);
          setTab('onboarding');
          navigate('/business/new', 'business');
        },
      },
      {
        id: 'customer-app',
        label: 'Discover Salons',
        description: 'Browse RWF services',
        icon: Store,
        onClick: () => navigate('/app', 'customer'),
      },
      {
        id: 'account-sec',
        label: 'Account & Security',
        description: 'Profile and sign-in',
        icon: UserCog,
        onClick: () => navigate('/account', 'account'),
      },
      ...(businesses.length > 0
        ? [
            {
              id: 'open-first',
              label: 'Open Dashboard',
              description: businesses[0].name,
              icon: LayoutDashboard,
              tone: 'dark' as const,
              onClick: () => void handleSelectBusiness(selectedBusinessId || businesses[0].id),
            },
          ]
        : []),
    ];
    return (
      <div className="min-h-screen bg-[#f8fafc] text-[#0b1526] pb-32 md:pb-8">
        <header className="h-[68px] bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <SokoLogo />
          <div className="flex items-center gap-3">
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('/admin', 'admin')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#fbbf24] bg-[#0b1526] rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin Suite
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/account', 'account')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0b1526] cursor-pointer"
            >
              <UserCog className="w-3.5 h-3.5" />
              Account
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0b1526] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </header>
        {workspaceError && (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6">
            <div className="flex items-start gap-2.5 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{workspaceError}</span>
            </div>
          </div>
        )}
        <WorkspaceHubView
          user={user}
          businesses={businesses}
          memberships={memberships}
          invitations={pendingInvites}
          isAdmin={isAdmin}
          busyInviteId={busyInviteId}
          onOpenCustomer={() => navigate('/app', 'customer')}
          onOpenBusiness={(bizId) => void handleSelectBusiness(bizId)}
          onCreateBusiness={() => {
            setNewBusinessMode(true);
            setTab('onboarding');
            navigate('/business/new', 'business');
          }}
          onOpenAdmin={() => navigate('/admin', 'admin')}
          onOpenAccount={() => navigate('/account', 'account')}
          onAcceptInvite={(inv) => void handleAcceptInvite(inv)}
          onDeclineInvite={(inv) => void handleDeclineInvite(inv)}
        />
        <MobileBottomNav items={hubNavItems} />
        <QuickActionsSheet
          subtitle="Manage your workspaces"
          actions={hubQuickActions}
        />
        <SokoAssistant contextLabel="Workspace Hub" />
      </div>
    );
  }

  // Account & Security page (/account)
  if (appMode === 'account') {
    const accountNavItems: MobileNavItem[] = [
      {
        id: 'hub',
        label: 'Hub',
        icon: LayoutGrid,
        onClick: () => navigate('/', 'hub'),
      },
      {
        id: 'salons',
        label: 'Salons',
        icon: Store,
        onClick: () => navigate('/app', 'customer'),
      },
      businesses.length > 0
        ? {
            id: 'dash',
            label: 'Dashboard',
            icon: LayoutDashboard,
            onClick: () => navigate(`/business/${selectedBusinessId || businesses[0].id}`, 'business'),
          }
        : {
            id: 'register',
            label: 'Start Shop',
            icon: Plus,
            onClick: () => {
              setNewBusinessMode(true);
              setTab('onboarding');
              navigate('/business/new', 'business');
            },
          },
      {
        id: 'account',
        label: 'Account',
        icon: UserCog,
        active: true,
        onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }),
      },
    ];

    return (
      <div className="min-h-screen bg-[#f8fafc] text-[#0b1526] pb-32 md:pb-8">
        <header className="h-[68px] bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <button
            type="button"
            onClick={() => navigate('/', 'hub')}
            className="cursor-pointer"
          >
            <SokoLogo />
          </button>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0b1526] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </header>
        <AccountSecurityView
          user={user}
          onBack={() => navigate('/', 'hub')}
          onUserUpdated={(updated) => setUser(updated)}
        />
        <MobileBottomNav items={accountNavItems} />
        <QuickActionsSheet
          subtitle="Account & workspace shortcuts"
          actions={[
            {
              id: 'acc-hub',
              label: 'Workspace Hub',
              description: 'Switch workspaces',
              icon: LayoutGrid,
              onClick: () => navigate('/', 'hub'),
            },
            {
              id: 'acc-salons',
              label: 'Browse Salons',
              description: 'Find & book services',
              icon: Store,
              tone: 'brand',
              onClick: () => navigate('/app', 'customer'),
            },
          ]}
        />
        <SokoAssistant contextLabel="Account & Security" />
      </div>
    );
  }

  // Signed-in Customer Portal full-width mode with workspace return bar
  if (appMode === 'customer') {
    const customerNavItems: MobileNavItem[] = [
      {
        id: 'salons',
        label: 'Salons',
        icon: Store,
        active: true,
        onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }),
      },
      {
        id: 'hub',
        label: 'Workspaces',
        icon: LayoutGrid,
        onClick: () => navigate('/', 'hub'),
      },
      businesses.length > 0
        ? {
            id: 'dash',
            label: 'Dashboard',
            icon: LayoutDashboard,
            onClick: () => navigate(`/business/${selectedBusinessId || businesses[0].id}`, 'business'),
          }
        : {
            id: 'register',
            label: 'Start Shop',
            icon: Plus,
            onClick: () => {
              setNewBusinessMode(true);
              setTab('onboarding');
              navigate('/business/new', 'business');
            },
          },
      {
        id: 'account',
        label: 'Account',
        icon: UserCog,
        onClick: () => navigate('/account', 'account'),
      },
    ];
    const isStandaloneStore = Boolean(routeSlug);
    return (
      <div className={`min-h-screen bg-[#f6f7f8] ${isStandaloneStore ? '' : 'pb-32 md:pb-8'}`}>
        {!isStandaloneStore && (
          <div className="bg-neutral-950 text-white px-4 sm:px-8 h-11 flex items-center justify-between text-xs">
            <span className="truncate">
              Customer App · {user.displayName || (isPhoneAliasEmail(user.email) ? `+${user.email?.split('@')[0] ?? ''}` : user.email)}
            </span>
            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => navigate('/', 'hub')}
                className="font-medium hover:underline cursor-pointer whitespace-nowrap"
              >
                Switch workspace
              </button>
              <button
                type="button"
                onClick={() => navigate('/account', 'account')}
                className="font-medium hover:underline cursor-pointer whitespace-nowrap"
              >
                Account
              </button>
              {businesses.length > 0 ? (
                <button
                  type="button"
                  onClick={() => navigate(`/business/${selectedBusinessId || businesses[0].id}`, 'business')}
                  className="font-medium hover:underline cursor-pointer whitespace-nowrap"
                >
                  Dashboard
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNewBusinessMode(true);
                    setTab('onboarding');
                    navigate('/business/new', 'business');
                  }}
                  className="px-3 py-1 rounded-lg bg-[#19c35b] hover:bg-[#14a84d] text-[#0b1526] font-extrabold cursor-pointer whitespace-nowrap transition-colors"
                >
                  + Register a business
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => navigate('/admin', 'admin')}
                  className="font-medium text-teal-300 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Admin
                </button>
              )}
            </div>
          </div>
        )}
        <CustomerPortalView
          user={user}
          initialSlug={routeSlug}
          initialSubpage={routeSubpage}
          isCustomDomain={Boolean(customDomainSlug)}
          onSignInPrompt={() => openAuthModal('signin')}
        />
        {!isStandaloneStore && (
          <>
            <MobileBottomNav items={customerNavItems} />
            <QuickActionsSheet
              subtitle="Customer shortcuts"
              actions={[
                {
                  id: 'switch-ws',
                  label: 'Switch Workspace',
                  description: 'Return to Workspace Hub',
                  icon: LayoutGrid,
                  onClick: () => navigate('/', 'hub'),
                },
                businesses.length > 0
                  ? {
                      id: 'open-dash',
                      label: 'Business Dashboard',
                      description: businesses[0].name,
                      icon: LayoutDashboard,
                      tone: 'brand',
                      onClick: () =>
                        navigate(`/business/${selectedBusinessId || businesses[0].id}`, 'business'),
                    }
                  : {
                      id: 'start-shop',
                      label: 'Register Business',
                      description: 'Open your salon storefront',
                      icon: Plus,
                      tone: 'brand',
                      onClick: () => {
                        setNewBusinessMode(true);
                        setTab('onboarding');
                        navigate('/business/new', 'business');
                      },
                    },
                {
                  id: 'acct',
                  label: 'Account',
                  description: 'Profile & security',
                  icon: UserCog,
                  onClick: () => navigate('/account', 'account'),
                },
                {
                  id: 'scroll-top',
                  label: 'Top of Directory',
                  description: 'Browse salons again',
                  icon: Compass,
                  onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }),
                },
              ]}
            />
            <SokoAssistant
              contextLabel="Signed-in Customer Portal"
              suggestions={[
                'How do I track my queue ticket?',
                'How do verified reviews work?',
                'How do I register my own salon?',
                'Compare SokoStyle plans in RWF',
              ]}
            />
          </>
        )}
      </div>
    );
  }

  // Strictly gated Superadmin Command Center — never rendered or linked for non-admins
  if (appMode === 'admin' && isAdmin) {
    return (
      <AdminConsoleView
        adminUser={user}
        onNavigateHub={() => navigate('/', 'hub')}
        onNavigateCustomer={() => navigate('/app', 'customer')}
        onNavigateBusiness={
          businesses.length > 0
            ? () => navigate(`/business/${selectedBusinessId || businesses[0].id}`, 'business')
            : undefined
        }
        onSignOut={() => void signOut(auth)}
      />
    );
  }

  const activeBusiness =
    !newBusinessMode && selectedBusinessId
      ? businesses.find((b) => b.id === selectedBusinessId) ?? null
      : null;

  const activeMembership = activeBusiness
    ? memberships.find((m) => m.businessId === activeBusiness.id && m.status === 'active')
    : undefined;

  const activeRole: BusinessRole = activeBusiness
    ? activeBusiness.ownerId === user.uid
      ? 'owner'
      : activeMembership?.role ?? 'staff'
    : 'owner';

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.roles || newBusinessMode || item.roles.includes(activeRole),
  );

  const validationIssues = activeBusiness
    ? validateConfiguration(
        activeBusiness,
        bundle.branches,
        bundle.services,
        bundle.members,
        bundle.resourcesByBranch,
      )
    : [];
  const blockingCount = validationIssues.filter((i) => i.severity === 'error').length;

  const appointmentsEnabled = activeBusiness
    ? activeBusiness.config.appointments.mode !== 'disabled' ||
      bundle.branches.some(
        (b) => resolveEffectiveConfig(activeBusiness, b).effective.appointments.mode !== 'disabled',
      )
    : false;
  const waitingCount = bundle.queueTickets.filter(
    (q) => q.status === 'waiting' || q.status === 'called',
  ).length;
  const inServiceCount = bundle.queueTickets.filter((q) => q.status === 'in_service').length;
  const completedQueueCount = bundle.queueTickets.filter((q) => q.status === 'completed').length;
  const activeAppointmentsCount = bundle.appointments.filter(
    (a) => a.status === 'pending' || a.status === 'confirmed' || a.status === 'checked_in',
  ).length;

  const activeTabLabel = NAV_ITEMS.find((n) => n.id === tab)?.label ?? 'Overview';

  const todayKey = getKigaliTodayKey();
  const validPayments = bundle.payments.filter((p) => p.status === 'paid' || p.status === 'partial');
  const todaySalesRwf = validPayments
    .filter((p) => toKigaliDateKey(p.createdAt) === todayKey)
    .reduce((sum, p) => sum + (p.amountReceivedRwf || 0), 0);
  const totalSalesRwf = validPayments.reduce((sum, p) => sum + (p.amountReceivedRwf || 0), 0);
  const canViewSales = activeRole !== 'staff';
  const repeatingCustomersCount = bundle.customers.filter((c) => c.visitsCount >= 2).length;
  const returningPct =
    bundle.customers.length > 0
      ? Math.round((repeatingCustomersCount / bundle.customers.length) * 100)
      : 0;
  const activeMembersList = bundle.members.filter((m) => m.status === 'active');
  const availableStaffCount = activeMembersList.filter(
    (m) => (m.availabilityStatus ?? 'available') === 'available',
  ).length;
  const displayName =
    user.displayName ||
    (isPhoneAliasEmail(user.email) ? `+${user.email?.split('@')[0] ?? ''}` : user.email?.split('@')[0] ?? 'Owner');
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('') || 'SS';

  const navGroups: Array<'WORKSPACE' | 'STOREFRONT' | 'OPERATIONS' | 'MANAGEMENT'> = [
    'WORKSPACE',
    'STOREFRONT',
    'OPERATIONS',
    'MANAGEMENT',
  ];

  const renderSidebarNav = (isMobile = false) => (
    <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
      {navGroups.map((group) => {
        const items = visibleNavItems.filter((n) => n.group === group);
        if (items.length === 0) return null;
        return (
          <div key={group} className="space-y-1">
            <p className="px-3 pb-1 text-[11px] font-bold tracking-[0.06em] text-slate-400 uppercase">
              {group}
            </p>
            {items.map((item) => {
              const Icon = item.icon;
              const disabled = !activeBusiness && item.id !== 'onboarding' && item.id !== 'support';
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    setTab(item.id);
                    if (isMobile) setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13.5px] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    isActive
                      ? 'bg-[#ecfdf5] text-[#006e51] font-bold'
                      : 'text-slate-600 font-medium hover:bg-slate-50 hover:text-[#0b1526]'
                  }`}
                >
                  <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-[#006e51]' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                  {item.id === 'queue' && activeBusiness && waitingCount > 0 && (
                    <span className={`ml-auto font-mono text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${isActive ? 'bg-[#006e51] text-white' : 'bg-slate-100 text-slate-700'}`}>
                      {waitingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0b1526] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[258px] lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="h-[68px] px-5 flex items-center border-b border-slate-100">
          <button
            type="button"
            onClick={() => navigate('/', 'hub')}
            className="cursor-pointer"
          >
            <SokoLogo />
          </button>
        </div>

        {renderSidebarNav(false)}

        <div className="p-3.5 border-t border-slate-100 space-y-2">
          <div className="rounded-xl bg-[#f8fafc] border border-slate-200 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#0b1526] truncate">
                {activeBusiness ? activeBusiness.name : 'No Business Selected'}
              </p>
              {activeBusiness && (
                <span className="px-2 py-0.5 rounded-md bg-[#ecfdf5] border border-[#a7f3d0] text-[10px] font-bold text-[#006e51] capitalize shrink-0">
                  {activeBusiness.status === 'active' ? 'Active' : activeBusiness.status.replace('_', ' ')}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 mt-1 truncate">
              {activeBusiness
                ? `${activeBusiness.currency} · ${activeBusiness.category.replace('_', ' ')}`
                : 'Register or select a studio'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileNavOpen(false)} />
          <div className="relative w-72 bg-white h-full flex flex-col border-r border-slate-200 shadow-xl">
            <div className="h-[68px] px-5 flex items-center justify-between border-b border-slate-200">
              <SokoLogo size="sm" />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-500 hover:text-[#0b1526] cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderSidebarNav(true)}
            <div className="p-3.5 border-t border-slate-200 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  navigate('/', 'hub');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>All workspaces</span>
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    navigate('/admin', 'admin');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-bold text-[#fbbf24] bg-[#0b1526] rounded-lg cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Super Admin Console</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-[68px] bg-white border-b border-slate-200 px-4 sm:px-7 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-700 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Compact Business Switcher Pill */}
            {businesses.length > 0 && (
              <div className="flex items-center gap-2 px-2 py-1.5 rounded-xl border border-slate-200 bg-white max-w-[260px]">
                <div className="w-7 h-7 rounded-lg bg-[#006e51] text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                  {(activeBusiness?.name ?? 'S').slice(0, 2).toUpperCase()}
                </div>
                <select
                  aria-label="Switch business"
                  value={newBusinessMode ? '__new__' : activeBusiness?.id ?? ''}
                  onChange={(e) => {
                    if (e.target.value === '__new__') {
                      setNewBusinessMode(true);
                      setTab('onboarding');
                      navigate('/business/new', 'business');
                    } else {
                      void handleSelectBusiness(e.target.value);
                    }
                  }}
                  className="bg-transparent text-xs font-extrabold text-[#0b1526] pr-1 focus:outline-none truncate cursor-pointer"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                  <option value="__new__">+ New business</option>
                </select>
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-md bg-[#ecfdf5] text-[10px] font-mono font-bold text-[#006e51] shrink-0">
                  {businesses.length}
                </span>
              </div>
            )}

            <div className="hidden xl:flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
              <span>SokoStyle</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
              <span>Workspace</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
              <span className="font-bold text-[#0b1526]">{activeTabLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 relative">
            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate('/admin', 'admin')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0b1526] text-[#fbbf24] text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                title="Open Super Admin Console"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Admin</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setAccountMenuOpen((o) => !o)}
              className="flex items-center gap-2.5 pl-2 pr-1.5 py-1 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
              aria-expanded={accountMenuOpen}
            >
              <div className="hidden sm:block text-right leading-tight">
                <p className="text-xs font-extrabold text-[#0b1526] truncate max-w-[140px]">
                  {displayName}
                </p>
                <p className="text-[11px] font-medium text-slate-500 truncate max-w-[140px]">
                  {activeBusiness ? ROLE_META[activeRole]?.label ?? activeRole : 'Personal account'}
                </p>
              </div>
              <div className="w-9 h-9 rounded-full bg-[#006e51] text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                {initials}
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {accountMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setAccountMenuOpen(false)}
                />
                <div className="absolute right-0 top-[54px] z-40 w-[268px] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
                  {isAdmin && (
                    <div className="bg-[#0b1526] p-3 space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#fbbf24]">
                          Super Admin Suite
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#fbbf24] text-[#0b1526] text-[10px] font-extrabold uppercase">
                          Active
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          navigate('/admin', 'admin');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-[#fbbf24] cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>Super Admin Console</span>
                      </button>
                    </div>
                  )}

                  <div className="p-2 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        navigate('/', 'hub');
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <LayoutGrid className="w-4 h-4 text-[#006e51]" />
                        Switch Workspace
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {businesses.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        navigate('/app', 'customer');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Globe className="w-4 h-4 text-slate-500" />
                      <span>Customer App</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        navigate('/account', 'account');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <UserCog className="w-4 h-4 text-slate-500" />
                      <span>Profile &amp; Security</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setNewBusinessMode(true);
                        setTab('onboarding');
                        navigate('/business/new', 'business');
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-slate-500" />
                      <span>Register New Business</span>
                    </button>
                  </div>

                  <div className="p-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        void signOut(auth);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 pb-36 md:pb-10 max-w-[1200px] w-full mx-auto">
          {workspaceError && (
            <div className="mb-6 flex items-start gap-2.5 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{workspaceError}</span>
            </div>
          )}

          {publishNotice && (
            <div className="mb-6 flex items-center gap-2 p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{publishNotice}</span>
            </div>
          )}

          {loadingData && !activeBusiness ? (
            <div className="py-20 text-center text-sm text-neutral-500">
              Loading your SokoStyle businesses...
            </div>
          ) : tab === 'support' ? (
            <div className="max-w-xl space-y-6">
              <div>
                <p className="text-xs text-neutral-500">Operations helpdesk</p>
                <h1 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">
                  Contact SokoStyle Support
                </h1>
                <p className="text-sm text-neutral-600 mt-1">
                  Send configuration, billing, or branch setup questions directly to the platform operations team.
                </p>
              </div>
              <form
                onSubmit={(e) => void handleSendBusinessSupport(e, activeBusiness?.id)}
                className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4"
              >
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">Subject</label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={supportSubject}
                    onChange={(e) => setSupportSubject(e.target.value)}
                    placeholder="e.g. Assistance setting up Nyarugenge branch hours"
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">Message</label>
                  <textarea
                    required
                    rows={4}
                    maxLength={800}
                    value={supportMessage}
                    onChange={(e) => setSupportMessage(e.target.value)}
                    placeholder="Describe what you need help with..."
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>
                {supportSent && (
                  <p className="text-xs text-[#0f766e] font-medium">{supportSent}</p>
                )}
                <button
                  type="submit"
                  disabled={sendingSupport}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] disabled:opacity-50 cursor-pointer"
                >
                  {sendingSupport ? 'Sending...' : 'Submit request'}
                </button>
              </form>
            </div>
          ) : !activeBusiness && tab !== 'onboarding' ? (
            <div className="max-w-2xl mx-auto py-12">
              <div className="bg-white border border-neutral-200 rounded-xl p-8 lg:p-10 text-center">
                <Building2 className="w-8 h-8 text-neutral-400 mx-auto mb-4" />
                <h1 className="font-display text-2xl font-bold text-neutral-950">
                  Set up your first business
                </h1>
                <p className="text-sm text-neutral-600 mt-2 max-w-md mx-auto leading-relaxed">
                  Register your barbershop, salon, nail studio, or spa from scratch—or explore the pre-configured Kigali Beauty Group multi-branch example.
                </p>
                <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setNewBusinessMode(true);
                      setTab('onboarding');
                    }}
                    className="w-full sm:w-auto px-5 py-2.5 text-sm font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] cursor-pointer"
                  >
                    Start guided onboarding
                  </button>
                  <button
                    type="button"
                    onClick={handleSeedDemo}
                    disabled={seeding}
                    className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-neutral-900 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
                  >
                    {seeding ? 'Creating sample...' : 'Load Kigali Beauty Group example'}
                  </button>
                </div>
              </div>
            </div>
          ) : tab === 'onboarding' ? (
            <OnboardingWizard
              user={user}
              existingBusiness={newBusinessMode ? null : activeBusiness}
              branches={newBusinessMode ? [] : bundle.branches}
              services={newBusinessMode ? [] : bundle.services}
              members={newBusinessMode ? [] : bundle.members}
              resourcesByBranch={newBusinessMode ? {} : bundle.resourcesByBranch}
              onRefresh={async (bizId) => {
                setNewBusinessMode(false);
                await refreshWorkspace(bizId);
              }}
              onComplete={() => setTab('overview')}
            />
          ) : activeBusiness && tab === 'overview' ? (
            <div className="space-y-6">
              {/* Studio Overview Header */}
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                <div>
                  <h1 className="font-display text-3xl sm:text-[38px] font-extrabold tracking-[-0.03em] text-[#0b1526] leading-tight">
                    Studio Overview
                  </h1>
                  <div className="flex flex-wrap items-center gap-2.5 mt-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ecfdf5] border border-[#a7f3d0] text-xs font-bold text-[#006e51]">
                      Free Plan
                    </span>
                    <span className="text-xs font-medium text-slate-500 capitalize">
                      {activeBusiness.category.replace('_', ' ')} · {activeBusiness.currency} · {activeBusiness.timezone}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 mt-2">
                    Hello <strong className="text-[#0b1526]">{displayName}</strong>, live operations for <strong className="text-[#0b1526]">{activeBusiness.name}</strong>.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setTab('support')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold hover:bg-indigo-100 cursor-pointer whitespace-nowrap"
                  >
                    <LifeBuoy className="w-3.5 h-3.5" />
                    Support
                  </button>
                  {(activeRole === 'owner' || activeRole === 'business_manager') && (
                    <>
                      <button
                        type="button"
                        onClick={() => setTab('storefront_settings')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-[#0b1526] cursor-pointer whitespace-nowrap"
                      >
                        <Store className="w-3.5 h-3.5" />
                        Storefront Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('website')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-[#0b1526] cursor-pointer whitespace-nowrap"
                      >
                        <LayoutTemplate className="w-3.5 h-3.5" />
                        Website Editor
                      </button>
                    </>
                  )}
                  <a
                    href={`/shops/${toBusinessSlug(activeBusiness.name, activeBusiness.id)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-[#006e51] hover:text-[#006e51] whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    View Live Site
                  </a>
                  {activeRole === 'owner' && (
                    <button
                      type="button"
                      onClick={() => void handlePublishToDirectory(activeBusiness)}
                      disabled={publishing}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-[#006e51] text-xs font-bold hover:bg-emerald-100 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      {publishing ? 'Syncing...' : 'Sync Discover'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setTab('queue')}
                    className="inline-flex items-center justify-center p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:border-[#0b1526] cursor-pointer"
                    title="Live Queue & Entrance QR"
                    aria-label="Open Live Queue & Entrance QR"
                  >
                    <QrCode className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('queue')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0b1526] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    Walk-In Queue
                  </button>
                </div>
              </div>

              {/* Full-Width Mint Onboarding Status Strip */}
              <div className="bg-[#ecfdf5] border border-[#a7f3d0] rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-[#006e51] text-white flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-[#0b1526]">
                      {activeBusiness.onboardingCompleted
                        ? 'Studio Onboarding Complete (8/8)'
                        : `Setup in Progress — Step ${activeBusiness.onboardingStep}/8`}
                    </p>
                    <p className="text-xs font-medium text-[#006e51] mt-0.5">
                      {activeBusiness.onboardingCompleted
                        ? `${bundle.branches.filter((b) => b.status === 'active').length} active branch(es) · ${bundle.services.filter((s) => s.status === 'active').length} active services · Config v${activeBusiness.configVersion}`
                        : 'Finish configuring your branch rules, services, and team to activate full operations.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {activeRole === 'owner' || activeRole === 'business_manager' ? (
                    <button
                      type="button"
                      onClick={() => setTab(activeBusiness.onboardingCompleted ? 'closing' : 'onboarding')}
                      className="px-3.5 py-2 rounded-xl bg-white border border-[#a7f3d0] text-xs font-bold text-[#0b1526] hover:bg-emerald-50 cursor-pointer whitespace-nowrap"
                    >
                      {activeBusiness.onboardingCompleted ? 'Daily Closing Report' : 'Resume Onboarding'}
                    </button>
                  ) : null}
                </div>
              </div>

              {/* 4 High-Contrast Real KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {canViewSales ? (
                  <button
                    type="button"
                    onClick={() => setTab('payments')}
                    className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#006e51]">
                        Sales Momentum
                      </span>
                      <span className="text-[11px] font-bold text-[#006e51]">Ledger →</span>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between text-xs text-slate-500">
                        <span>Today (Kigali)</span>
                        <span className="font-display text-lg font-extrabold text-[#0b1526] tabular-nums">
                          {formatRwf(todaySalesRwf)}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                        <span>Total Recorded</span>
                        <span className="font-display text-lg font-extrabold text-[#006e51] tabular-nums">
                          {formatRwf(totalSalesRwf)}
                        </span>
                      </div>
                    </div>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTab('queue')}
                    className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-5 text-left transition-colors cursor-pointer"
                  >
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      My Queue Completed
                    </span>
                    <p className="font-display text-3xl font-extrabold text-[#0b1526] mt-3 tabular-nums">
                      {completedQueueCount}
                    </p>
                    <p className="text-xs font-medium text-slate-500 mt-1">
                      Completed service tickets
                    </p>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setTab('queue')}
                  className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Queue &amp; Bookings
                    </span>
                    <div className="w-8 h-8 rounded-lg bg-[#ecfdf5] flex items-center justify-center">
                      <Ticket className="w-4 h-4 text-[#006e51]" />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-3xl font-extrabold text-[#0b1526] tabular-nums">
                        {waitingCount + inServiceCount}
                      </span>
                      <span className="text-xs font-bold text-slate-500 uppercase">Active</span>
                    </div>
                    <p className="text-xs font-bold text-[#006e51] mt-1 tabular-nums">
                      {waitingCount} waiting · {inServiceCount} in chair
                    </p>
                    {appointmentsEnabled && (
                      <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        {activeAppointmentsCount} upcoming appointment(s)
                      </p>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('customers')}
                  className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Customer Retention
                    </span>
                    <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center">
                      <UserCheck className="w-4 h-4 text-[#0b1526]" />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-display text-3xl font-extrabold text-[#0b1526] tabular-nums">
                        {bundle.customers.length}
                      </span>
                      {bundle.customers.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#ecfdf5] text-[11px] font-bold text-[#006e51]">
                          {returningPct}% Returning
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
                      {repeatingCustomersCount} repeat customer account(s)
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab(activeRole === 'owner' || activeRole === 'business_manager' ? 'team' : 'queue')}
                  className="bg-white border border-slate-200 hover:border-[#006e51]/50 rounded-2xl p-5 text-left transition-colors cursor-pointer flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Staff &amp; Setup
                    </span>
                    <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
                      <Users className="w-4 h-4 text-amber-700" />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-3xl font-extrabold text-[#0b1526] tabular-nums">
                        {availableStaffCount}
                      </span>
                      <span className="text-xs font-bold text-slate-500">
                        / {activeMembersList.length} available
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1.5 truncate">
                      {getTemplateById(activeBusiness.templateId).name} · v{activeBusiness.configVersion}
                    </p>
                  </div>
                </button>
              </div>

              {/* Branch Operational Matrix */}
              <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-neutral-200 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-base font-semibold text-neutral-950">
                      Branch Operational Matrix
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Effective settings resolved across platform defaults, template, business, and local branch overrides.
                    </p>
                  </div>
                  {(activeRole === 'owner' || activeRole === 'business_manager') && (
                    <button
                      type="button"
                      onClick={() => setTab('branches')}
                      className="text-xs font-medium text-[#0f766e] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Manage branches
                    </button>
                  )}
                </div>

                {bundle.branches.length === 0 ? (
                  <p className="p-6 text-sm text-neutral-500">No branches configured yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-[#f6f7f8] border-b border-neutral-200 text-xs text-neutral-500">
                        <tr>
                          <th className="py-3 px-4 font-medium">Branch</th>
                          <th className="py-3 px-4 font-medium">District</th>
                          <th className="py-3 px-4 font-medium">Booking Mode</th>
                          <th className="py-3 px-4 font-medium">Queue Policy</th>
                          <th className="py-3 px-4 font-medium">Assignment</th>
                          <th className="py-3 px-4 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bundle.branches.map((br) => {
                          const eff = resolveEffectiveConfig(activeBusiness, br);
                          return (
                            <tr key={br.id} className="border-b border-neutral-100">
                              <td className="py-3 px-4">
                                <p className="font-medium text-neutral-950">{br.name}</p>
                                <p className="font-mono text-[11px] text-neutral-400">{br.code}</p>
                              </td>
                              <td className="py-3 px-4 text-neutral-600">{br.district}</td>
                              <td className="py-3 px-4 text-neutral-800">
                                {eff.effective.appointments.mode === 'disabled'
                                  ? 'Walk-ins only'
                                  : eff.effective.appointments.mode === 'appointments_only'
                                    ? 'Appointments only'
                                    : 'Walk-ins + Appointments'}
                                <span className="block text-[11px] text-neutral-400">
                                  via {eff.origins['appointments.mode']}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-neutral-800 capitalize">
                                {eff.effective.queue.organization.replace('_', ' ')} · {eff.effective.queue.allocation.replace('_', ' ')}
                              </td>
                              <td className="py-3 px-4 text-neutral-700 capitalize">
                                {eff.effective.queue.assignmentControl.replace('_', ' ')}
                              </td>
                              <td className="py-3 px-4 text-xs capitalize text-neutral-700">
                                {br.status.replace('_', ' ')}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Validation & Safeguards Panel */}
              {(activeRole === 'owner' || activeRole === 'business_manager') && (
                <div className="bg-white border border-neutral-200 rounded-xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-base font-semibold text-neutral-950">
                      Configuration Validation &amp; Readiness
                    </h2>
                    <span className="text-xs font-mono tabular-nums text-neutral-500">
                      {blockingCount} blocking · {validationIssues.length - blockingCount} warnings
                    </span>
                  </div>
                  {validationIssues.length === 0 ? (
                    <div className="flex items-center gap-2.5 text-sm text-[#0f766e]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>All business and branch rules pass operational integrity checks.</span>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {validationIssues.map((issue) => (
                        <div
                          key={issue.id}
                          className={`p-3.5 rounded-lg border text-sm ${
                            issue.severity === 'error'
                              ? 'bg-red-50 border-red-200 text-red-900'
                              : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          <p className="font-medium">
                            {issue.severity === 'error' ? 'Blocking' : 'Warning'} · {issue.scopeName}
                          </p>
                          <p className="text-xs mt-1">
                            {issue.message} {issue.actionHint}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : activeBusiness && tab === 'my_chair' ? (
            <StylistChairView
              user={user}
              business={activeBusiness}
              branches={bundle.branches}
              members={bundle.members}
              queueTickets={bundle.queueTickets}
              appointments={bundle.appointments}
              onRefresh={() => refreshWorkspace(activeBusiness.id)}
            />
          ) : activeBusiness && (tab === 'queue' || tab === 'bookings') ? (
            <QueueAndBookingsView
              mode={tab}
              user={user}
              activeRole={activeRole}
              business={activeBusiness}
              branches={bundle.branches}
              services={bundle.services}
              members={bundle.members}
              queueTickets={bundle.queueTickets}
              appointments={bundle.appointments}
              customers={bundle.customers}
              onRefresh={() => refreshWorkspace(activeBusiness.id)}
            />
          ) : activeBusiness && tab === 'payments' ? (
            <PaymentsView
              user={user}
              business={activeBusiness}
              branches={bundle.branches}
              services={bundle.services}
              members={bundle.members}
              queueTickets={bundle.queueTickets}
              appointments={bundle.appointments}
              payments={bundle.payments}
              onRefresh={() => refreshWorkspace(activeBusiness.id)}
            />
          ) : activeBusiness && tab === 'customers' ? (
            <CustomersView
              business={activeBusiness}
              activeRole={activeRole}
              members={bundle.members}
              customers={bundle.customers}
              onRefresh={() => refreshWorkspace(activeBusiness.id)}
            />
          ) : activeBusiness && tab === 'closing' ? (
            <ClosingReportsView
              user={user}
              business={activeBusiness}
              branches={bundle.branches}
              members={bundle.members}
              queueTickets={bundle.queueTickets}
              appointments={bundle.appointments}
              payments={bundle.payments}
              reviews={bundle.reviews}
              onRefresh={() => refreshWorkspace(activeBusiness.id)}
            />
          ) : activeBusiness && tab === 'offers' ? (
            <OffersManagerView
              business={activeBusiness}
              branches={bundle.branches}
            />
          ) : activeBusiness && tab === 'billing' ? (
            <BillingView
              businessName={activeBusiness.name}
              activeBranchesCount={bundle.branches.filter((b) => b.status !== 'archived').length}
              activeStaffCount={bundle.members.filter((m) => m.status === 'active').length}
            />
          ) : activeBusiness && tab === 'branches' ? (
            <BranchesView
              user={user}
              business={activeBusiness}
              branches={bundle.branches}
              services={bundle.services}
              onRefresh={() => refreshWorkspace(activeBusiness.id)}
            />
          ) : activeBusiness && (tab === 'operations' || tab === 'storefront_settings') ? (
            <OperationsView
              user={user}
              business={activeBusiness}
              initialTab={tab === 'storefront_settings' ? 'storefront' : 'entry'}
              onRefresh={() => refreshWorkspace(activeBusiness.id)}
            />
          ) : activeBusiness && tab === 'orders' ? (
            <OrdersView user={user} business={activeBusiness} />
          ) : activeBusiness && tab === 'gallery' ? (
            <GalleryManagerView
              user={user}
              business={activeBusiness}
              activeRole={activeRole}
              branches={bundle.branches}
              services={bundle.services}
              members={bundle.members}
              onRefresh={() => refreshWorkspace(activeBusiness.id)}
            />
          ) : activeBusiness && tab === 'website' ? (
            <WebsiteEditorView
              user={user}
              business={activeBusiness}
              branches={bundle.branches}
              services={bundle.services}
              members={bundle.members}
              onRefresh={() => refreshWorkspace(activeBusiness.id)}
            />
          ) : activeBusiness && (tab === 'services' || tab === 'products') ? (
            <ServicesAndResourcesView
              user={user}
              business={activeBusiness}
              branches={bundle.branches}
              services={bundle.services}
              resourcesByBranch={bundle.resourcesByBranch}
              initialTab={tab === 'products' ? 'products' : 'services'}
              onRefresh={() => refreshWorkspace(activeBusiness.id)}
            />
          ) : activeBusiness && tab === 'team' ? (
            <TeamRolesView
              user={user}
              business={activeBusiness}
              branches={bundle.branches}
              members={bundle.members}
              onRefresh={() => refreshWorkspace(activeBusiness.id)}
            />
          ) : activeBusiness && tab === 'audit' ? (
            <AuditHistoryView logs={bundle.auditLogs} />
          ) : null}
        </main>
      </div>

      {/* Mobile-First Bottom Nav, Quick Actions Sheet & Soko AI Assistant */}
      {(() => {
        const isAccountant = activeRole === 'accountant';
        const canEditWebsite = activeRole === 'owner' || activeRole === 'business_manager';
        const storefrontTarget: WorkspaceTab = canEditWebsite ? 'website' : 'gallery';
        const businessNavItems: MobileNavItem[] = activeBusiness
          ? [
              {
                id: 'overview',
                label: 'Overview',
                icon: Home,
                active: tab === 'overview',
                onClick: () => setTab('overview'),
              },
              {
                id: isAccountant ? 'payments' : 'queue',
                label: isAccountant ? 'Ledger' : 'Operations',
                icon: isAccountant ? Banknote : Ticket,
                badge: isAccountant ? undefined : waitingCount,
                active: isAccountant
                  ? tab === 'payments'
                  : tab === 'queue' || tab === 'bookings' || tab === 'my_chair',
                onClick: () => setTab(isAccountant ? 'payments' : 'queue'),
              },
              {
                id: isAccountant ? 'orders' : 'customers',
                label: isAccountant ? 'Orders' : 'Customers',
                icon: isAccountant ? ShoppingBag : UserCheck,
                active: isAccountant ? tab === 'orders' : tab === 'customers',
                onClick: () => setTab(isAccountant ? 'orders' : 'customers'),
              },
              {
                id: isAccountant ? 'closing' : storefrontTarget,
                label: isAccountant ? 'Closing' : 'Storefront',
                icon: isAccountant ? DoorClosed : canEditWebsite ? LayoutTemplate : ImageIcon,
                active: isAccountant
                  ? tab === 'closing'
                  : tab === 'website' ||
                    tab === 'gallery' ||
                    tab === 'products' ||
                    tab === 'services' ||
                    tab === 'orders' ||
                    tab === 'storefront_settings',
                onClick: () => setTab(isAccountant ? 'closing' : storefrontTarget),
              },
              {
                id: 'more',
                label: 'More',
                icon: MoreHorizontal,
                active: mobileNavOpen,
                onClick: () => setMobileNavOpen(true),
              },
            ]
          : [
              {
                id: 'onboarding',
                label: 'Setup',
                icon: ClipboardList,
                active: tab === 'onboarding',
                onClick: () => setTab('onboarding'),
              },
              {
                id: 'hub',
                label: 'Hub',
                icon: LayoutGrid,
                onClick: () => navigate('/', 'hub'),
              },
              {
                id: 'salons',
                label: 'Salons',
                icon: Store,
                onClick: () => navigate('/app', 'customer'),
              },
              {
                id: 'support',
                label: 'Support',
                icon: LifeBuoy,
                active: tab === 'support',
                onClick: () => setTab('support'),
              },
            ];

        const businessQuickActions: QuickActionItem[] = activeBusiness
          ? [
              ...(!isAccountant
                ? [
                    {
                      id: 'qa-queue',
                      label: 'Live Queue',
                      description: `${waitingCount} waiting right now`,
                      icon: Ticket,
                      tone: 'brand' as const,
                      onClick: () => setTab('queue'),
                    },
                    {
                      id: 'qa-chair',
                      label: 'My Chair',
                      description: 'Availability & Quick-Block',
                      icon: Sparkles,
                      tone: 'dark' as const,
                      onClick: () => setTab('my_chair'),
                    },
                    {
                      id: 'qa-bookings',
                      label: 'Appointments',
                      description: `${activeAppointmentsCount} upcoming`,
                      icon: CalendarClock,
                      onClick: () => setTab('bookings'),
                    },
                  ]
                : []),
              ...(activeRole !== 'staff'
                ? [
                    {
                      id: 'qa-payments',
                      label: 'Payments',
                      description: 'Record MoMo, cash, card',
                      icon: Banknote,
                      onClick: () => setTab('payments'),
                    },
                  ]
                : []),
              ...(activeRole === 'owner' ||
              activeRole === 'business_manager' ||
              activeRole === 'branch_manager' ||
              activeRole === 'receptionist'
                ? [
                    {
                      id: 'qa-services',
                      label: 'Services & Rooms',
                      description: 'Pricing models & add-ons',
                      icon: Scissors,
                      onClick: () => setTab('services'),
                    },
                  ]
                : []),
              ...(!isAccountant
                ? [
                    {
                      id: 'qa-gallery',
                      label: 'Gallery',
                      description: 'Portfolio & consent',
                      icon: ImageIcon,
                      onClick: () => setTab('gallery'),
                    },
                  ]
                : []),
              ...(activeRole !== 'staff'
                ? [
                    {
                      id: 'qa-products',
                      label: 'Products',
                      description: 'Retail catalog & prices',
                      icon: ShoppingBag,
                      onClick: () => setTab('products'),
                    },
                    {
                      id: 'qa-orders',
                      label: 'Product Orders',
                      description: 'Retail checkout queue',
                      icon: Package,
                      onClick: () => setTab('orders'),
                    },
                  ]
                : []),
              ...(canEditWebsite
                ? [
                    {
                      id: 'qa-website',
                      label: 'Website Editor',
                      description: 'Templates, brand & sections',
                      icon: LayoutTemplate,
                      onClick: () => setTab('website'),
                    },
                    {
                      id: 'qa-storefront-settings',
                      label: 'Storefront Settings',
                      description: 'Domain, link & booking rules',
                      icon: Store,
                      onClick: () => setTab('storefront_settings'),
                    },
                  ]
                : []),
              ...(activeRole === 'owner' ||
              activeRole === 'business_manager' ||
              activeRole === 'branch_manager'
                ? [
                    {
                      id: 'qa-team',
                      label: 'Team & Roles',
                      description: 'Staff & branch access',
                      icon: Users,
                      onClick: () => setTab('team'),
                    },
                  ]
                : []),
              {
                id: 'qa-customer',
                label: 'Customer App',
                description: 'Preview public directory',
                icon: Globe,
                onClick: () => navigate('/app', 'customer'),
              },
              {
                id: 'qa-support',
                label: 'Support',
                description: 'Message SokoStyle team',
                icon: LifeBuoy,
                onClick: () => setTab('support'),
              },
            ]
          : [
              {
                id: 'qa-setup',
                label: 'Guided Setup',
                description: 'Launch your first branch',
                icon: ClipboardList,
                tone: 'brand',
                onClick: () => setTab('onboarding'),
              },
              {
                id: 'qa-hub',
                label: 'All Workspaces',
                description: 'Switch accounts',
                icon: LayoutGrid,
                onClick: () => navigate('/', 'hub'),
              },
            ];

        return (
          <>
            <MobileBottomNav items={businessNavItems} />
            <QuickActionsSheet
              title={activeBusiness ? `${activeBusiness.name}` : 'Quick Actions'}
              subtitle="One-tap workspace shortcuts"
              actions={businessQuickActions}
            />
            <SokoAssistant
              contextLabel={
                activeBusiness
                  ? `${activeBusiness.name} (${activeRole}) — ${activeTabLabel}`
                  : 'Business setup wizard'
              }
              suggestions={[
                'How do I claim or assign the next walk-in?',
                'How do I block time with Quick-Block?',
                'How do independent artists link a host salon?',
                'Help me prepare my daily closing report',
              ]}
            />
          </>
        );
      })()}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SokoStyleWorkspace />
    </ErrorBoundary>
  );
}
