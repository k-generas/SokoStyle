import {
  BARBERSHOP_IMAGE,
  HAIR_SALON_IMAGE,
  HERO_IMAGE,
  SPA_NAILS_IMAGE,
} from './templates';

export type SolutionKind = 'category' | 'capability';

export interface SolutionPageData {
  slug: string;
  kind: SolutionKind;
  eyebrow: string;
  title: string;
  shortLabel: string;
  tagline: string;
  summary: string;
  imageUrl?: string;
  highlights: string[];
  workflowSteps: Array<{ step: string; title: string; detail: string }>;
  configuredDefaults: Array<{ label: string; value: string }>;
  honestyNote?: string;
}

export interface ResourceGuideData {
  slug: string;
  title: string;
  eyebrow: string;
  summary: string;
  sections: Array<{ heading: string; body: string; bullets?: string[] }>;
}

export const BUSINESS_CATEGORY_SOLUTIONS: SolutionPageData[] = [
  {
    slug: 'barbershops',
    kind: 'category',
    eyebrow: 'For Barbershops',
    title: 'Built for Fast Walk-Ins, Crisp Queues & Busy Barber Chairs',
    shortLabel: 'Barbershops',
    tagline: 'Walk-in queues, barber allocation, bookings, menus & daily ops.',
    summary:
      'Keep every walk-in fair and transparent without shouting across the shop. SokoStyle runs the same flexible platform configured specifically for barbershop speed—live FIFO or next-available allocation, barber availability status, service menus in RWF, and clean daily closing summaries.',
    imageUrl: BARBERSHOP_IMAGE,
    highlights: [
      'Walk-in registration with printable entrance QR codes and ticket codes',
      'Atomic assign-next-available button so two receptionists never double-assign a chair',
      'Optional barber preference alongside fast shared FIFO queues',
      'Service menus, pricing overrides per branch, and daily cash/MoMo recording',
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Customer walks in or scans QR',
        detail: 'Reception logs name + optional phone, or the customer joins directly via your entrance QR poster.',
      },
      {
        step: '02',
        title: 'Next available barber is assigned',
        detail: 'Staff tap Available, Serving, or On Break so tickets move cleanly to the right chair.',
      },
      {
        step: '03',
        title: 'Record payment & close the day',
        detail: 'Log cash, MTN MoMo, or Airtel Money manually and review totals in Africa/Kigali time.',
      },
    ],
    configuredDefaults: [
      { label: 'Default mode', value: 'Walk-ins + Optional Bookings' },
      { label: 'Queue order', value: 'Shared FIFO / Next Available' },
      { label: 'Entry channels', value: 'Desk, QR Poster, Public Link' },
      { label: 'Currency & Timezone', value: 'RWF · Africa/Kigali' },
    ],
  },
  {
    slug: 'hair-salons',
    kind: 'category',
    eyebrow: 'For Hair Salons',
    title: 'Coordinate Stylist Calendars, Long Treatments & Walk-Ins',
    shortLabel: 'Hair Salons',
    tagline: 'Stylist calendars, appointments, walk-ins, catalogues & history.',
    summary:
      'Hair salons balance quick trims with multi-hour braiding, coloring, and wash treatments. SokoStyle combines timed appointments and live walk-in queues inside one shared system so stylists know who is next and owners see every visit.',
    imageUrl: HAIR_SALON_IMAGE,
    highlights: [
      'Hybrid mode combining scheduled appointments and live walk-in tickets',
      'Clear service durations and buffer times for braiding, retwists, and treatments',
      'Customer visit history, preferred stylist notes, and repeat retention tracking',
      'Multi-branch support if you operate more than one salon location',
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Organize services & durations',
        detail: 'List every cut, braid, wash, or styling service with accurate minutes and RWF prices.',
      },
      {
        step: '02',
        title: 'Accept bookings and walk-ins together',
        detail: 'Customers book open slots online while reception manages walk-in arrivals cleanly.',
      },
      {
        step: '03',
        title: 'Keep customers returning',
        detail: 'Track repeat customers, preferences, and verified post-service reviews from your dashboard.',
      },
    ],
    configuredDefaults: [
      { label: 'Default mode', value: 'Appointments + Walk-ins (Hybrid)' },
      { label: 'Slot interval', value: '30 min with buffer time' },
      { label: 'Customer profiles', value: 'Name, Phone, Stylist Notes' },
      { label: 'Multi-branch', value: 'Supported under one owner' },
    ],
  },
  {
    slug: 'beauty-salons',
    kind: 'category',
    eyebrow: 'For Beauty Salons',
    title: 'Structured Scheduling, Specialist Roles & Client Retention',
    shortLabel: 'Beauty Salons',
    tagline: 'Appointments, service selection, staff roles, deposits & profiles.',
    summary:
      'From makeup sessions to full skincare and hair packages, beauty salons rely on organized specialist schedules and attentive client care. SokoStyle gives you one clean place to manage services, staff permissions, recorded payments, and repeat customer notes.',
    imageUrl: HERO_IMAGE,
    highlights: [
      'Service selection paired with specialist roles and explicit staff permissions',
      'Customer preference profiles and visit counters for repeat client care',
      'Deposit policy configuration and manual payment tracking per booking',
      'Role-scoped visibility so staff see their work without raw financial ledger access',
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Configure your service menu & team',
        detail: 'Invite specialists by email with scoped permissions for their branch and role.',
      },
      {
        step: '02',
        title: 'Schedule sessions with zero overlap',
        detail: 'Overlap checks help prevent double-booking signed-in customer appointment slots.',
      },
      {
        step: '03',
        title: 'Track revenue & client feedback',
        detail: 'Record payments separately from tickets and reply publicly to verified reviews.',
      },
    ],
    configuredDefaults: [
      { label: 'Default mode', value: 'Hybrid Booking & Desk Entry' },
      { label: 'Role access', value: 'Owner, Manager, Reception, Staff' },
      { label: 'Deposit policy', value: 'Configurable % policy per branch' },
      { label: 'Reviews', value: 'Verified completed tickets only' },
    ],
    honestyNote:
      'Booking deposit policies can be configured today; automated MTN MoMo / Airtel payment gateway callbacks are not yet connected.',
  },
  {
    slug: 'nail-studios',
    kind: 'category',
    eyebrow: 'For Nail Studios',
    title: 'Time Slots Matched to Nail Technicians & Stations',
    shortLabel: 'Nail Studios',
    tagline: 'Service durations, technician availability, slots & repeat visits.',
    summary:
      'Keep manicures, gel extensions, pedicures, and nail art running smoothly on time. Configure stations, service durations, and technician availability inside SokoStyle so customers know when to arrive and technicians never feel rushed.',
    imageUrl: SPA_NAILS_IMAGE,
    highlights: [
      'Exact durations and cleanup buffer minutes for gel, acrylic, and pedicure services',
      'Station and chair resource configuration per branch',
      'Technician availability toggles for live walk-in nail bars',
      'Customer preferences notes for favorite colors, shapes, and repeat schedules',
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Set stations & service durations',
        detail: 'Add manicure tables or pedicure chairs and connect compatible services.',
      },
      {
        step: '02',
        title: 'Book timed appointments cleanly',
        detail: 'Share your public SokoStyle link so clients pick their service and preferred time.',
      },
      {
        step: '03',
        title: 'Build loyal repeat clients',
        detail: 'Save shade notes and review visit frequency right inside your customer list.',
      },
    ],
    configuredDefaults: [
      { label: 'Default mode', value: 'Appointments + Walk-ins' },
      { label: 'Resources', value: 'Stations & Pedicure Chairs' },
      { label: 'Duration control', value: 'Minutes + Cleanup Buffer' },
      { label: 'Public page', value: 'Shareable link + QR poster' },
    ],
  },
  {
    slug: 'spas-wellness',
    kind: 'category',
    eyebrow: 'For Spas & Wellness',
    title: 'Coordinate Treatment Rooms, Therapists & Calm Scheduling',
    shortLabel: 'Spas & Wellness',
    tagline: 'Treatment scheduling, room availability, deposits & retention.',
    summary:
      'Spas depend on pairing the right therapist with the right quiet treatment room. SokoStyle validates your configuration before activation—preventing impossible setups like room-required treatments with no configured rooms.',
    imageUrl: SPA_NAILS_IMAGE,
    highlights: [
      'Room and equipment resource management separated per branch',
      'Validation safeguards before activating room-required services',
      'Quiet appointment-only or hybrid scheduling workflows',
      'Branch closing controls so customers cannot join queues when closed',
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Map treatment rooms & durations',
        detail: 'Define massage, facial, and wellness rooms with prep/turnaround buffer windows.',
      },
      {
        step: '02',
        title: 'Receive organized bookings',
        detail: 'Customers request services online while reception confirms timing and rooms.',
      },
      {
        step: '03',
        title: 'Review closing summaries daily',
        detail: 'Check completed sessions, payment methods, and guest reviews at day end.',
      },
    ],
    configuredDefaults: [
      { label: 'Default mode', value: 'Appointments Only / Hybrid' },
      { label: 'Room safeguards', value: 'Checked before branch activation' },
      { label: 'Buffer time', value: 'Room turnaround supported' },
      { label: 'Branch controls', value: 'Open / Temporarily Closed toggle' },
    ],
    honestyNote:
      'Deposit policy rules can be configured today; automated online deposit checkout is planned when MoMo callbacks are connected.',
  },
  {
    slug: 'independent-artists',
    kind: 'category',
    eyebrow: 'For Independent Artists',
    title: 'A Clean Personal Storefront Without Building a Website',
    shortLabel: 'Independent Artists',
    tagline: 'Personal storefronts, catalogues, calendars & simple tracking.',
    summary:
      'Solo barbers, braiders, makeup artists, and mobile stylists deserve real business tools without paying for heavy software. One SokoStyle account gives you a shareable booking/queue link, clear RWF price list, client notes, and simple sales recording—starting free.',
    imageUrl: HAIR_SALON_IMAGE,
    highlights: [
      'Start free with 1 studio profile, public link, QR code, and 0% haircut commission',
      'One login stays yours even if you also work inside another salon as staff',
      'Record cash, MTN MoMo, and Airtel Money receipts cleanly from your phone',
      'Share your link straight on Instagram, WhatsApp, or your studio wall',
    ],
    workflowSteps: [
      {
        step: '01',
        title: 'Create your free personal account',
        detail: 'Sign up with email, phone, or Google and set up your solo business profile.',
      },
      {
        step: '02',
        title: 'Share your SokoStyle link & QR',
        detail: 'Let clients check your RWF prices, join your list, or leave verified reviews.',
      },
      {
        step: '03',
        title: 'Grow when you are ready',
        detail: 'Invite a teammate or open a second branch later inside the exact same account.',
      },
    ],
    configuredDefaults: [
      { label: 'Starting plan', value: 'Free (0 RWF · 0% commission)' },
      { label: 'Identity model', value: 'One personal login' },
      { label: 'Storefront URL', value: 'sokostyle /b/your-slug' },
      { label: 'Payment logging', value: 'Cash, MTN MoMo, Airtel, Bank' },
    ],
  },
];

export const PRODUCT_CAPABILITY_SOLUTIONS: SolutionPageData[] = [
  {
    slug: 'online-booking',
    kind: 'capability',
    eyebrow: 'Business Solution · Platform Capability',
    title: 'Online Booking & Scheduling',
    shortLabel: 'Online Booking & Scheduling',
    tagline: 'Service selection, stylist selection and available time slots.',
    summary:
      'Let customers pick a branch, service, preferred stylist, and time slot right from your public SokoStyle link—powered by the exact same business catalogue and rules your desk team uses.',
    imageUrl: HAIR_SALON_IMAGE,
    highlights: [
      'Configurable booking modes: Disabled (walk-ins only), Appointments Only, or Hybrid',
      'Service duration, slot intervals, advance booking limits, and buffer windows',
      'Branch-level overrides so different locations can operate different rules',
      'Conflict overlap checks for signed-in bookings',
    ],
    workflowSteps: [
      { step: '01', title: 'Select branch & service', detail: 'Customers browse clear durations and RWF prices without needing an account.' },
      { step: '02', title: 'Choose date & time', detail: 'Slots follow your branch schedule and booking mode.' },
      { step: '03', title: 'Manage from Appointments', detail: 'Confirm, check in, complete, or cancel bookings from one live view.' },
    ],
    configuredDefaults: [
      { label: 'Modes', value: 'Walk-ins / Appointments / Hybrid' },
      { label: 'Guest booking', value: 'Supported without account' },
      { label: 'Branch overrides', value: 'Per-location workflow' },
    ],
    honestyNote: 'Automated SMS & WhatsApp booking reminders require provider API integration before going live.',
  },
  {
    slug: 'queue-management',
    kind: 'capability',
    eyebrow: 'Business Solution · Platform Capability',
    title: 'Walk-in Queue Management',
    shortLabel: 'Walk-in Queue Management',
    tagline: 'Walk-in registration, ticketing and barber allocation.',
    summary:
      'Replace paper notebooks and waiting-room confusion with real-time queue tickets, atomic next-available staff assignment, live availability controls, and printable tickets or QR check-in posters.',
    imageUrl: BARBERSHOP_IMAGE,
    highlights: [
      'Instant ticket codes customers can track live on their phone',
      'Atomic assign-next-available transaction prevents double-assigning busy staff',
      'Real lifecycle timestamps: Created → Called → Started → Completed',
      'Printable walk-in ticket slips and scannable entrance QR posters',
    ],
    workflowSteps: [
      { step: '01', title: 'Register or scan in', detail: 'Add walk-ins at the desk or let them scan the entrance QR code.' },
      { step: '02', title: 'Assign available staff', detail: 'Use FIFO or assign-next-available based on live staff status.' },
      { step: '03', title: 'Track to completion', detail: 'Mark tickets called, in service, completed, skipped, or cancelled.' },
    ],
    configuredDefaults: [
      { label: 'Queue styles', value: 'Shared, Per-Staff, or Per-Service' },
      { label: 'Allocation', value: 'FIFO, Next Available, or Manual' },
      { label: 'Closed branch guard', value: 'Blocks new entries when closed' },
    ],
  },
  {
    slug: 'digital-storefronts',
    kind: 'capability',
    eyebrow: 'Business Solution · Platform Capability',
    title: 'Digital Storefronts',
    shortLabel: 'Digital Storefronts',
    tagline: 'Public business pages, services, prices and QR codes.',
    summary:
      'Every active SokoStyle business publishes a clean public storefront page in seconds—showing branches, open/closed status, RWF service prices, staff names, verified customer reviews, and direct queue or booking actions.',
    imageUrl: HERO_IMAGE,
    highlights: [
      'Shareable public URL (`/b/your-slug`) ready for WhatsApp & Instagram bios',
      'Automatic branch status display (blocks queue join when temporarily closed)',
      'Verified customer reviews tied strictly to completed tickets',
      'Built-in printable QR entrance poster generator',
    ],
    workflowSteps: [
      { step: '01', title: 'Set up your profile & services', detail: 'Your public page mirrors your active services and branch hours.' },
      { step: '02', title: 'Click Sync Discover', detail: 'Publish or update your live storefront listing anytime.' },
      { step: '03', title: 'Print & share your QR', detail: 'Display at reception so walk-ins scan straight into your queue.' },
    ],
    configuredDefaults: [
      { label: 'Public URL', value: '/b/:slug' },
      { label: 'Customer login', value: 'Optional (guests welcome)' },
      { label: 'QR poster', value: 'Print-ready modal built in' },
    ],
  },
  {
    slug: 'staff-management',
    kind: 'capability',
    eyebrow: 'Business Solution · Platform Capability',
    title: 'Staff & Branch Management',
    shortLabel: 'Staff & Branch Management',
    tagline: 'Invitations, roles, calendars and permissions.',
    summary:
      'One personal SokoStyle login can own one shop, work as a barber at another, and visit salons as a customer. Invitations, explicit roles, multi-branch assignments, and hardened backend rules keep every workspace strictly isolated.',
    imageUrl: HAIR_SALON_IMAGE,
    highlights: [
      '6 explicit roles: Owner, Business Manager, Branch Manager, Receptionist, Staff, Accountant',
      'Staff only access authorized businesses after accepting an invitation',
      'Live availability status (Available, Serving, On Break, Off Duty)',
      'Locked business-level rules cannot be broken by branch overrides',
    ],
    workflowSteps: [
      { step: '01', title: 'Invite team members', detail: 'Send a scoped invitation assigning role and allowed branches.' },
      { step: '02', title: 'Acceptance activates access', detail: 'Employees keep their own personal account and switch workspaces easily.' },
      { step: '03', title: 'Audit every major change', detail: 'Track configuration changes and revocations in Audit History.' },
    ],
    configuredDefaults: [
      { label: 'Identity model', value: 'One account, multiple roles' },
      { label: 'Security', value: 'Firestore RBAC enforced server-side' },
      { label: 'Multi-branch', value: 'Shared catalogue + overrides' },
    ],
  },
  {
    slug: 'customer-management',
    kind: 'capability',
    eyebrow: 'Business Solution · Platform Capability',
    title: 'Customer Management & Retention',
    shortLabel: 'Customer Management & Retention',
    tagline: 'Customer profiles, history, reviews and loyalty.',
    summary:
      'Remember every returning guest without relying on memory. SokoStyle tracks visit counts, preferred staff, personal notes, verified reviews, and repeat-visitor rates—with role-scoped privacy protecting customer phone numbers.',
    imageUrl: SPA_NAILS_IMAGE,
    highlights: [
      'Automatic returning-customer autocomplete when registering walk-ins',
      'Saved stylist preferences, visit counts, and repeat percentage on overview',
      'Verified public reviews tied to completed tickets with owner replies',
      'Unique guest IDs prevent merging unrelated customers who share a name',
    ],
    workflowSteps: [
      { step: '01', title: 'Record visits automatically', detail: 'Completed tickets and bookings keep repeat counts accurate.' },
      { step: '02', title: 'Save helpful preference notes', detail: 'Track favorite haircut styles, nail shades, or allergies.' },
      { step: '03', title: 'Protect customer privacy', detail: 'Regular staff cannot browse raw customer PII lists across the whole business.' },
    ],
    configuredDefaults: [
      { label: 'Privacy', value: 'Role-scoped PII protection' },
      { label: 'Reviews', value: 'Verified ticket codes only' },
      { label: 'Retention metric', value: 'Live % on Studio Overview' },
    ],
  },
  {
    slug: 'payments-deposits',
    kind: 'capability',
    eyebrow: 'Business Solution · Platform Capability',
    title: 'Payments & Deposits',
    shortLabel: 'Payments & Deposits',
    tagline: 'Mobile Money, payment tracking and booking deposits.',
    summary:
      'Financial records stay cleanly separate from service tickets so owners never confuse "haircut completed" with "money received." Record Cash, MTN MoMo, Airtel Money, Card, or Bank Transfer payments, track partial balances, issue printable receipts, and handle refunds with role restrictions.',
    imageUrl: HERO_IMAGE,
    highlights: [
      'Separate payment ledger supporting Paid, Partial, Unpaid, and Refunded states',
      'Manual recording for Cash, MTN MoMo, Airtel Money, Card, and Bank Transfer',
      'Printable receipt view cleanly formatted for desktop or counter printers',
      'Refund actions restricted to Owner / Manager / Accountant roles (never regular staff)',
    ],
    workflowSteps: [
      { step: '01', title: 'Complete service ticket', detail: 'Track operational completion separately from financial collection.' },
      { step: '02', title: 'Record payment received', detail: 'Choose method, enter amount or discount, and save a printable receipt.' },
      { step: '03', title: 'Reconcile daily closing', detail: 'View Today (Africa/Kigali) totals inside Closing & Reviews.' },
    ],
    configuredDefaults: [
      { label: 'Methods supported', value: 'Cash, MTN MoMo, Airtel, Card, Bank' },
      { label: 'Commission', value: '0% cut on haircuts' },
      { label: 'Live gateway', value: 'Manual recording active today' },
    ],
    honestyNote:
      'Live automated MTN MoMo and Airtel Money checkout callbacks are not connected yet. All payments recorded today are verified manual entries.',
  },
];

export const ALL_SOLUTIONS: SolutionPageData[] = [
  ...BUSINESS_CATEGORY_SOLUTIONS,
  ...PRODUCT_CAPABILITY_SOLUTIONS,
];

export function getSolutionBySlug(slug: string): SolutionPageData | undefined {
  return ALL_SOLUTIONS.find((s) => s.slug === slug);
}

export const RESOURCE_GUIDES: ResourceGuideData[] = [
  {
    slug: 'how-it-works',
    title: 'How SokoStyle Works',
    eyebrow: 'Platform Overview',
    summary:
      'One configurable platform powering public discovery, walk-in queues, appointments, staff permissions, recorded payments, and multi-branch operations.',
    sections: [
      {
        heading: 'One Personal Account, Multiple Purposes',
        body: 'You never need separate emails to be a business owner, a barber working at another shop, and a customer visiting salons. SokoStyle separates your personal identity from business memberships, scoped roles, and your active workspace.',
      },
      {
        heading: 'Configurable Templates, Not Separate Apps',
        body: 'Whether you run a fast walk-in barbershop or a room-based spa, you use the same reliable SokoStyle engine. Starting templates simply pre-fill sensible defaults that you can customize or lock at the business or branch level.',
        bullets: [
          'Platform defaults → Category template → Business policy → Branch override',
          'Core operations included without hidden per-haircut commission',
          'Hardened backend security rules keep every business strictly isolated',
        ],
      },
    ],
  },
  {
    slug: 'getting-started',
    title: 'Getting Started Guide',
    eyebrow: 'Quickstart',
    summary: 'Launch your business profile, service menu, queue QR poster, and public page in minutes.',
    sections: [
      {
        heading: 'Step 1 — Create Your Personal Account',
        body: 'Sign up using your email, phone number, or Google account. Verify your email address to accept staff invitations and protect account recovery.',
      },
      {
        heading: 'Step 2 — Complete Guided Onboarding',
        body: 'Choose your category template (Barbershop, Hair Salon, Beauty Salon, Nail Studio, Spa, or Custom), add your first branch, set opening hours, and enter RWF service prices.',
      },
      {
        heading: 'Step 3 — Publish & Print Your QR',
        body: 'Click Sync Discover from your Studio Overview so customers can find your salon, then print your entrance QR code directly from the Live Queue tab.',
      },
    ],
  },
  {
    slug: 'owner-guide',
    title: 'Business Owner Guide',
    eyebrow: 'For Owners & Managers',
    summary: 'Best practices for multi-branch rules, daily closing checks, staff roles, and payment separation.',
    sections: [
      {
        heading: 'Separate Operations from Finance',
        body: 'Always track service completion in Live Queue / Appointments and money collection inside Payments & Ledger. Use Closing & Reviews every evening to check Africa/Kigali totals and open tickets before switching a branch closed.',
      },
      {
        heading: 'Protect Data with Scoped Roles',
        body: 'Give receptionists queue and payment-recording access without giving them refund permissions. Keep regular staff scoped to their own availability and assigned tickets so raw customer phone lists stay private.',
      },
    ],
  },
  {
    slug: 'staff-guide',
    title: 'Staff Guide',
    eyebrow: 'For Barbers, Stylists & Technicians',
    summary: 'Accept invitations, toggle availability accurately, and keep assigned tickets moving smoothly.',
    sections: [
      {
        heading: 'Accepting a Workspace Invitation',
        body: 'When an owner invites your email address, sign in to your own SokoStyle account and open All Workspaces. Review the role and branch scope, then accept—your personal account remains yours.',
      },
      {
        heading: 'Live Availability & Queue Status',
        body: 'Keep your availability updated (Available, Serving, On Break, Off Duty) so receptionists and the assign-next-available button route waiting customers fairly.',
      },
    ],
  },
  {
    slug: 'customer-guide',
    title: 'Customer Guide',
    eyebrow: 'For Customers',
    summary: 'Discover salons, join walk-in queues without creating an account, track ticket codes, and leave verified reviews.',
    sections: [
      {
        heading: 'No Account Required to Join a Queue',
        body: 'Open Discover or scan a salon’s entrance QR code to browse RWF services and request a walk-in ticket. Save your ticket code to check your live status anytime.',
      },
      {
        heading: 'Optional Personal Account',
        body: 'Create a free personal account to save favorite salons, link guest ticket codes into your history, and view all your visits in one place.',
      },
    ],
  },
  {
    slug: 'help-center',
    title: 'Help Center',
    eyebrow: 'FAQ & Troubleshooting',
    summary: 'Clear answers to common questions about pricing, payments, privacy, and multi-branch setup.',
    sections: [
      {
        heading: 'Does SokoStyle take a percentage of every haircut?',
        body: 'No. SokoStyle uses predictable RWF subscription plans starting from Free (0 RWF), with 0% commission on your service sales.',
      },
      {
        heading: 'Is automated MTN MoMo / Airtel Money billing live yet?',
        body: 'No. Today you can record Cash, MTN MoMo, Airtel Money, Card, and Bank payments manually in the ledger. Automated mobile money callbacks are planned for a future backend release.',
      },
      {
        heading: 'What happens to my business data if I stop paying?',
        body: 'Your completed service history, customer records, and audit logs are never deleted.',
      },
    ],
  },
  {
    slug: 'contact-support',
    title: 'Contact Support',
    eyebrow: 'Help & Operations',
    summary: 'Need help configuring branches, inviting staff, or troubleshooting an account?',
    sections: [
      {
        heading: 'In-App Support Queue',
        body: 'Sign in to your SokoStyle account and open the Support tab from your Business Dashboard or Customer App. Every submitted ticket is logged directly in the platform support queue for review.',
      },
      {
        heading: 'What to Include for Faster Help',
        body: 'Include your business name, branch name, ticket or booking code (if relevant), and a short description of what happened.',
      },
    ],
  },
];

export function getResourceBySlug(slug: string): ResourceGuideData | undefined {
  return RESOURCE_GUIDES.find((r) => r.slug === slug);
}
