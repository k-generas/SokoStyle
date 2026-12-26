# SokoStyle — Complete User Features & Access Specification

Product requirements v1.0 · All three user groups
Saved from the user's attached specification for ongoing reference across SokoStyle modules.

## 1. Core Identity & Access Architecture
- **One shared identity, multiple capabilities**: One personal SokoStyle login identity can own a business, work as staff at another branch/business, and visit other salons as a customer.
- **Three distinct application experiences** over one shared auth foundation:
  1. **Platform Admin Console** (`/admin`) — operates SokoStyle itself (never publicly registrable).
  2. **Business Application** (`/business/:businessId/...`) — owners, business managers, branch managers, receptionists, barbers/stylists, and accountants.
  3. **Customer Application & Public Pages** (`/app/...`, `/b/:publicBusinessSlug`) — discovery, guest or signed-in walk-in queue joining, appointment booking, history, favorites, profile, and support.
- **Authorization Formula**: `Access = f(User, Role, Permission, Business, Branch, Resource)` — enforced strictly on backend / Firestore security rules, never frontend-only.

## 2. User Group A — Platform Administrators
- Roles: Superadmin, Platform support, Platform operations, Finance administrator, Platform analyst.
- No public admin registration button on the login screen.
- Features:
  - Platform dashboard computed from actual records (total/active/closed/suspended businesses, users, customers, support requests, category distribution).
  - Business management: search, filter, inspect branches/config (read-only troubleshooting), suspend/reinstate with authorized reason.
  - User & customer support management (scoped to support tasks).
  - Platform configuration: categories, templates, defaults.
  - Support & dispute management: track status, assign, add resolution notes.
  - Security & audit logs (even superadmin actions are logged).

## 3. User Group B — Business Owners & Business Teams
- Roles: Business owner, Co-owner, Business manager, Branch manager, Receptionist, Barber/stylist, Accountant.
- Workspace selector when belonging to multiple businesses or branches.
- Dashboard adapts to business operational configuration (appointments hidden when disabled).
- Role-specific views:
  - **Owner / Business Manager**: Full KPIs, branches, operations, services/pricing, staff/roles, queue, bookings, customers, audit history.
  - **Branch Manager**: Assigned branch dashboard, queue, appointments, staff, local hours/overrides.
  - **Receptionist**: Walk-in, phone, and WhatsApp registration; ticket creation; call next; check-in; arrival management.
  - **Barber / Stylist**: Personal queue, next customer, start service, mark completed, schedule/availability.
  - **Accountant**: Authorized payment & summary records only.
- Staff onboarding via invitation/activation — owners never create and share employee passwords.

## 4. User Group C — Customers (End Users)
- Three access methods: browse without account, register/log in as customer, or open a business's public link / QR code directly.
- Guest access supported for browsing, viewing services/prices/hours, joining queues, and optional guest booking — with unguessable lookup codes (never predictable sequential URLs).
- Queue statuses visible to customers: `Waiting`, `Called`, `In service`, `Completed`, `Skipped`, `Cancelled`.
- Customer dashboard sections: Home, My Queue, My Bookings, Discover, Favorites, History, Notifications, Profile & Security, Support.

## 5. Non-Negotiable Security Requirements
1. Enforce permissions on backend / Firestore security rules.
2. Strict business and branch tenant scoping.
3. Log all sensitive configuration, lifecycle, and admin actions in append-only audit logs.
4. Isolate PII (phones, emails, profiles).
5. Use non-predictable tracking codes for guest queue and booking lookups.
6. Separate account status lifecycle from business membership lifecycle.

## 6. Release Scope Roadmap
- **Release 1 (Essential)**: Admin dashboard, business owner auth, business/branch creation, templates & config, staff roles, services, live walk-in queue, guest queue registration & tracking, customer accounts, RBAC, audit logs.
- **Release 2 (Expansion)**: Appointments, advanced staff scheduling, customer history, WhatsApp/SMS notifications, payments, reviews, analytics.
- **Release 3 (Advanced)**: Loyalty/rewards, marketing campaigns, multi-branch reports, subscription billing, advanced workstation scheduling.
