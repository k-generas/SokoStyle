# SokoStyle — Master Pre-Launch Feature Checklist & Honest Code Audit (v1.0)

> **Audit Basis:** Directly inspected against current workspace source code (`src/`), database security rules (`firestore.rules`), and Firebase project configuration (`gen-lang-client-0148235673`, Firestore Spark plan).  
> **Audit Date:** 2026-12-26  
> **Release Rule:** *A feature is not complete because its page exists. It is complete only when its real workflow works, its data is correct, permissions are enforced, and connected parts of the system respond correctly.*

## Status Legend
- `[x]` — **Implemented & enforced in code/rules** (still requires manual end-to-end QA pass before launch).
- `[~]` — **Partial / manual fallback / client-only** (UI or partial logic exists, with a documented gap).
- `[ ]` — **Not yet built or blocked on server backend / external provider**.

---

## Executive Snapshot

| Bucket | Summary |
| :--- | :--- |
| **Strong Today (`[x]`)** | Universal personal identity (Email/Password + Google), guest browsing, tenant RBAC & owner/invite acceptance (`getAfter` in rules), **branch-level read isolation** (`canReadBranch` in rules + scoped client queries), atomic `assignNextAvailableAtomic` queue claim, **atomic `publicSlotLocks` booking lock for ALL users with masked slot labels**, **live storefront time-slot picker**, **multi-service booking & queue cart**, **zero-PII `BK-...` guest booking lookup**, **signed-in booking self-cancel & live status sync**, **owner-published live `/offers` campaigns**, **EN / RW / FR language switcher**, **honest one-tap `wa.me` WhatsApp share links**, **inline Service Configurator editor**, **dedicated mobile `My Chair` stylist view**, **Quick-Block & Daily Staff Timeline**, **independent artist host-salon linking**, **`left` / `no_show` outcomes**, **staff tips & commission tracking**, **custom date-range & multi-branch comparison analytics**, **CSV exports**, QR storefront link (`QRCodeSVG`), separate payment ledger & refund gating, verified ticket-linked reviews **with flagging & Admin moderation tab**, `Africa/Kigali` closing summaries, and honest Super Admin command center & immutable audit logs. |
| **Remaining Client-Side Gaps (`[~]` / `[ ]`)** | Anonymous guest self-cancel/reschedule (deliberately blocked until server-verified tokens exist) and manual browser end-to-end QA pass (Tests A–F). |
| **Server / Provider Blocked (`[ ]`)** | Live MTN MoMo / Airtel Money payment verification & webhooks, automated deposit holds & refunds, automated WhatsApp/SMS reminders (2-hr trigger, delivery logs/retries), phone OTP/SMS MFA, automated subscription billing & chair-quota enforcement, Firebase Storage image/logo uploads, server-rendered per-slug OG/SEO tags, cron jobs, server rate limiting / App Check & automated backup restore tests. |

---

## 1. Account Registration & Identity
- `[x]` Customer can browse without registering (`LandingView`, `/app`, `/b/:slug`, `publicBusinesses` rule allows public reads where `status == 'active'`).
- `[x]` User can register using supported authentication methods (Email/Password and Google Sign-In both enabled on Firebase Auth; dedicated `/login` & `/login?mode=signup` page).
- `[~]` Phone and email verification work — **Email** verification banner & send flow implemented (`email_verified == true` enforced in rules for invites & admin); **phone OTP/SMS verification is NOT implemented** (SMS MFA is disabled on Firebase Spark).
- `[x]` Login, logout, and password recovery work (`LoginPageView.tsx`, `authService.ts`).
- `[x]` One account can be a customer, employee, owner, or manager (`users/{uid}/memberships/{businessId}` + `WorkspaceHubView.tsx`).
- `[x]` One user can own multiple businesses (scoped by `ownerId` and workspace switcher in `App.tsx`).
- `[x]` Removing/revoking staff does not delete their personal identity (`firestore.rules` revokes access grant without touching `users/{uid}`).

## 2. Role-Based Access Control (RBAC) & Workspace Switching
- `[x]` Distinct business roles enforced (`owner`, `business_manager`, `branch_manager`, `receptionist`, `staff`, `accountant`) in `firestore.rules` & UI nav.
- `[x]` Explicit staff invitation workflow (`/invitations/{id}`) with `email_verified == true` and atomic `getAfter` acceptance check in `firestore.rules:917-918`.
- `[x]` Staff cannot refund payments (`canRefundPayments` excludes `receptionist` and `staff` in `firestore.rules:86-88`).
- `[x]` Staff cannot directly list business customer PII (`canAccessCustomerPii` excludes `staff` in `firestore.rules:90-92`).
- `[x]` Branch manager, receptionist & staff scoping — **Both writes and reads** on `queueTickets`, `appointments`, and `payments` are branch-scoped via `canReadBranch` in `firestore.rules` and `scopedBranchIds` queries in `firestoreService.ts` / `operationsService.ts`.
- `[x]` Workspace switcher lets multi-role users switch safely between personal Customer Portal, businesses they own/work at, and Super Admin (strictly gated to verified `generaskagiraneza9@gmail.com`).

## 3. Business Configuration & Templates
- `[x]` Industry templates exist with editable defaults (Barbershops, Hair Salons, Beauty Salons, Nail Studios, Spas & Wellness, Independent Artists in `src/data/templates.ts`).
- `[x]` Template diff preview & versioned `configVersion` updates enforced in `firestore.rules:897`.
- `[x]` Business currency (`RWF`) and timezone (`Africa/Kigali`) handled via `src/lib/dateUtils.ts` and `formatRwf`.
- `[~]` Business logo / banner / photo uploads — **No Firebase Storage upload** (`type="file"` / `getDownloadURL` absent from `src/`). Public cards currently use bundled category assets.

## 4. Branches & Resources
- `[x]` Multi-branch CRUD (`BranchesView.tsx`), hours, closures, overrides, and soft-archive (`status == 'archived'`, `allow delete: if false`).
- `[x]` Branch resources (chairs/stations/rooms) under `/businesses/{id}/branches/{branchId}/resources/{resourceId}`.
- `[x]` Branch open/close toggle in `ClosingReportsView.tsx` pauses new entries without auto-completing unfinished tickets.
- `[x]` Branch-level read isolation in `firestore.rules` (`canReadBranch` enforced on `queueTickets`, `appointments`, and `payments`, synced with client `where('branchId', 'in', ...)` queries).

## 5. Public Storefront, Discovery & Marketplace
- `[x]` Public directory of active salons (`/app`) and direct storefront route (`/b/:slug`) powered by zero-PII `publicBusinesses`.
- `[x]` Favorites saved to personal account (`users/{uid}/favorites/{businessId}` in `platformService.ts:462-490`).
- `[x]` Personal customer activity history (`CustomerPortalView.tsx` Activity tab).
- `[x]` Public navigation, Solutions pages (`/solutions/:slug`), Resources guides (`/resources/:slug`), Pricing (`/pricing`), and dedicated `/login` page.
- `[x]` **Live `/offers` campaigns** (`OffersManagerView.tsx` + `publicOffers/{offerId}` rules + live feed in `SolutionPageView.tsx` — zero fake coupons; owners publish/pause/delete real offers).
- `[x]` **EN / RW (Kinyarwanda) / FR language switcher** (`src/lib/i18n.tsx` persisted in `localStorage` across `PublicHeader`, `/offers`, and `CustomerPortalView`).
- `[ ]` Per-business dynamic SSR OpenGraph / SEO tags for `/b/:slug` links shared on WhatsApp/Instagram/TikTok (SPA serves static HTML meta tags).

## 6. Services & Pricing Catalogue
- `[x]` Shared business service catalogue (`ServicesAndResourcesView.tsx`) with duration, buffer minutes, price (`RWF`), resource requirement, and active/inactive status.
- `[x]` Branch-level service overrides supported in schema & rules (`serviceOverrides`).
- `[x]` **Multi-service booking & queue cart** (`CustomerPortalView.tsx` supports selecting 1+ services per visit, auto-summing duration and RWF price, and locking combined 30-min buckets atomically via `publicSlotLocks`).
- `[x]` **Inline Service Configurator** (`ServicesAndResourcesView.tsx` supports editing name, category with quick presets, description, duration, buffer, total calendar block time, RWF price, and resource requirement via `updateService`).

## 7. Staff, Schedules & Independent Artists
- `[x]` Staff profiles with role, assigned branches, qualified `serviceIds`, and live `availabilityStatus` (`available` / `serving` / break/offline updates allowed by linked staff member or manager).
- `[x]` **Stylist mobile portal (`My Chair` tab)** — `StylistChairView.tsx` provides live availability toggles, assigned queue ticket lifecycle controls, atomic ticket claiming, today's appointments, WhatsApp share links, and one-tap Quick-Block.
- `[x]` **Independent artist host-salon linking** — independent artists remain cleanly isolated standalone tenants with optional `hostSalonName`, `hostSalonSlug`, and private `chairRentalNote` fields in `OperationsView.tsx`, synced publicly as a zero-PII `"Hosted at ..."` badge on `CustomerPortalView.tsx`.

## 8. Appointment Booking Engine
- `[x]` Signed-in and guest appointment creation (`platformService.ts:324+`) writing to `/businesses/{id}/appointments/{id}`.
- `[x]` Customer can cancel their own signed-in appointment (`firestore.rules:1099-1102`).
- `[x]` **Double-booking / overlap prevention** — `createAppointment` (`platformService.ts`) uses a Firestore `runTransaction` with deterministic zero-PII `publicSlotLocks/{lockKey}` 30-minute buckets covering **both anonymous guests and signed-in users**. Cancelling or marking `no_show` deletes the lock docs so the slot immediately reopens.
- `[x]` Real-time available time-slot picker on the public storefront (`CustomerPortalView.tsx`), computed from branch opening hours (`publicBusinesses.branches[].hours`), closures, `slotIntervalMinutes`, service duration, and live `publicSlotLocks`.
- `[x]` Appointment `no_show` status added across types, `firestore.rules`, UI actions, and closing report tallies.
- `[x]` **Guest appointment status lookup (`BK-...`)** via zero-PII `publicBookings/{bookingCode}` (`allow list: if false` prevents scraping; no customer name/phone stored). `publicSlotLocks` now stores non-identifying `'booked_slot'` / `'blocked_slot'` labels so booking codes cannot be enumerated from calendar list queries.
- `[x]` **Signed-in customer booking cancellation & live status sync** (`cancelOwnAppointment` inside `CustomerPortalView.tsx` → `My Activity`, enforcing `customerUid == request.auth.uid` in `firestore.rules`). Anonymous guest self-cancel remains deliberately disabled until server-verified tokens exist.
- `[ ]` Automated temporary deposit-hold expiry during online MoMo checkout (requires server job + payment provider).

## 9. Dynamic Calendar & Collision Prevention
- `[x]` Interactive **Daily Staff Timeline** (`List | Daily timeline` toggle inside `QueueAndBookingsView.tsx`) showing bookings, Quick-Blocks, and tappable open slots.
- `[x]` **Quick-Block** one-tap offline slot blocker (`createQuickBlock` in `platformService.ts`) writing both a `BLK-...` record and `publicSlotLocks` (`status: 'blocked'`) atomically inside `runTransaction`.
- `[x]` Atomic client-side collision prevention across concurrent public & staff requests via Firestore transaction locks (`publicSlotLocks`).

## 10. Walk-In Queue Management
- `[x]` Public/staff/WhatsApp-assisted walk-in ticket creation with unique short code (`SS-...`) and zero-PII `publicTickets/{ticketCode}` mirror (`list: if false` prevents scraping).
- `[x]` Live queue status lifecycle (`waiting` → `called` → `in_service` → `completed` / `skipped` / `left` / `no_show` / `cancelled`).
- `[x]` Atomic assignment via Firestore `runTransaction` (`assignNextAvailableAtomic` in `operationsService.ts`) — prevents two staff from claiming the same `waiting` ticket, enforces `serviceIds` qualification, and marks staff `serving`.
- `[x]` Scannable QR code generation (`QRCodeSVG` in `QueueAndBookingsView.tsx`) linking straight to `/b/:slug`.
- `[x]` Explicit `left` and `no_show` queue outcomes enforced in `src/types/sokostyle.ts`, `firestore.rules`, `QueueAndBookingsView.tsx`, `CustomerPortalView.tsx`, and `ClosingReportsView.tsx`.

## 11. Customer Records & Retention
- `[x]` Business customer directory (`CustomersView.tsx`) scoped to PII-authorized roles.
- `[x]` Unique guest customer keys (`gst_...`) in `operationsService.ts` prevent unrelated guests with the same name from merging when phone has `< 8` digits.
- `[x]` Retention KPI (`visitsCount >= 2`) shown on Studio Overview in `App.tsx`.
- `[ ]` Automated rebooking nudges / lapsed-customer WhatsApp or SMS campaigns.

## 12. Verified Customer Reviews
- `[x]` Strict verified review rule in `firestore.rules:693-700`: creation requires an existing `publicTickets/{ticketCode}` with matching `businessId` and `status == 'completed'`.
- `[x]` Business owner reply flow in `ClosingReportsView.tsx` (rule restricts updates to `businessReply` & `updatedAt` only).
- `[x]` Customer review flagging/reporting (`flagPublicReview`) on storefronts & closing view + **Review Moderation** tab (`Hide` / `Restore`) inside `AdminConsoleView.tsx` with platform audit logging.

## 13. Payments, Deposits, Tips & Commissions
- `[x]` Strict financial separation: `payments` collection is separate from `queueTickets` and `appointments`.
- `[x]` Manual bookkeeping for `cash`, `mtn_momo` (manual ref), `airtel_money` (manual ref), `card`, and `bank_transfer` (`PaymentsView.tsx`).
- `[x]` Statuses `paid`, `partial`, `unpaid`, `refunded`, discounts, remaining balance calculation, and printable `.print-area` receipts (with separate tip line).
- `[x]` Refund action restricted by role in both UI and `firestore.rules` (`owner`, `business_manager`, `branch_manager`, `accountant`).
- `[ ]` **Live MTN MoMo / Airtel Money API integration & server webhook verification** (currently manual entry only, honestly labeled).
- `[ ]` Separate deposit hold records, automated deposit collection, and automated deposit refund rules.
- `[x]` **Tips tracking** (`tipRwf` kept strictly separate from service sales and commission in `PaymentRecord`, `PaymentsView.tsx`, receipts, and `ClosingReportsView.tsx`).
- `[x]` **Staff commission rates & calculations** (`commissionRatePercent` on `MemberRecord` in `TeamRolesView.tsx`, auto-filled in `PaymentsView.tsx`, persisted as `commissionRwf`, summarized per staff in `ClosingReportsView.tsx`).

## 14. WhatsApp & SMS Notifications
- `[x]` **Honest one-tap WhatsApp share links** (`src/lib/whatsappUtils.ts`, `wa.me/250...`) on queue rows, appointment rows, and printable queue tickets (manual send from staff device; never claims automated server delivery).
- `[ ]` Automated WhatsApp / SMS gateway dispatch (zero provider integration or server webhook).
- `[ ]` Automated 2-hour appointment reminders & queue-turn-next alerts.
- `[ ]` Automated delivery status logs, retries, and SMS credits ledger.

## 15. Reporting & Closing Operations
- `[x]` Daily Summary & Closing checklist (`ClosingReportsView.tsx`) using real `Africa/Kigali` dates (`Today`, `Last 7 days`, `Custom range`, `All recent`).
- `[x]` Service breakdown & **Staff workload, commissions & tips** tables.
- `[x]` Unpaid completed services check and unfinished-ticket safety warning on branch close.
- `[x]` **CSV exports** (`src/lib/exportUtils.ts` with formula-injection protection) for Staff, Branches, and Payments.
- `[x]` **Custom date-range picker & Multi-Branch Comparison** (`All branches` view in `ClosingReportsView.tsx` with proportional sales bars, missed/open counts, and branch CSV export — honestly labeled as computed from recent loaded records).

## 16. Platform Super Admin Console
- `[x]` Full-screen dedicated Command Center (`AdminConsoleView.tsx`) gated to verified `generaskagiraneza9@gmail.com`.
- `[x]` Live platform business list, read-only inspector, status management (`active`/`suspended`/etc.), support ticket resolution, template viewer, illustrative revenue calculator, and immutable `platformAuditLogs`.
- `[x]` Honest amber banner clearly stating client-only Firestore mode and pending server items.
- `[ ]` Granular platform sub-roles (support agent, operations, finance).
- `[x]` **Review Moderation** tab (`Hide` / `Restore` flagged reviews, logged in `platformAuditLogs`).

## 17. Subscriptions & Billing
- `[x]` Transparent 2×2 `RWF` pricing cards (`BillingView.tsx`) with 0% haircut commission honesty and clear *"Available when live billing launches"* notice.
- `[ ]` Live subscription checkout, recurring renewal, grace period handling, and invoicing.
- `[ ]` Hard enforcement of plan quotas (max chairs/staff/branches).

## 18. Social Distribution & QR Codes
- `[x]` Direct public storefront links (`/b/:slug`) and printable/scannable QR codes (`QRCodeSVG`).
- `[ ]` Dynamic server-rendered OpenGraph social preview images/titles per salon slug.
- `[ ]` Instagram / TikTok / WhatsApp bio link kit analytics (click/scan attribution).

## 19. Security, Privacy & Reliability
- `[x]` Firestore rules hardened (`allow delete: if false` on core business/ledger/audit records, strict key allow-lists, `request.time` server timestamps, verified email checks on invites/admin).
- `[x]` Zero PII exposed on `publicBusinesses` and `publicTickets` (`publicTickets` has `allow list: if false`).
- `[x]` Multi-tenant & branch-level read isolation — cross-business access and unauthorized cross-branch operational reads (`queueTickets`, `appointments`, `payments`) are blocked in `firestore.rules`.
- `[ ]` Server-side rate limiting, bot/spam protection (App Check / captcha) on anonymous public ticket & appointment creation.
- `[ ]` Automated backup & point-in-time restore testing / uptime monitoring.

## 20. Original Special Features (From Initial Proposal)
- `[x]` Public booking/join widget & QR code (`CustomerPortalView.tsx`, `QueueAndBookingsView.tsx`).
- `[x]` Owner dashboard & Platform Admin Command Center (`App.tsx`, `AdminConsoleView.tsx`).
- `[x]` Daily staff timeline & Quick-Block (`List | Daily timeline` toggle and atomic `Quick-Block` inside `QueueAndBookingsView.tsx`).
- `[ ]` Visual Service Configurator.
- `[x]` Commission & tips tracker (`TeamRolesView.tsx`, `PaymentsView.tsx`, receipts, CSV export, `ClosingReportsView.tsx`).
- `[ ]` Automated WhatsApp/SMS reminders & live Mobile Money deposits.
- `[x]` Independent artist host-salon chair-rental linking (`hostSalonName`, `hostSalonSlug`, private `chairRentalNote`).

## 21. Configurable Business Workflows
- `[x]` Template-driven config engine (`configEngine.ts`) with version history and audit logging (`AuditHistoryView.tsx`).
- `[x]` Configurable entry methods (`walk_in`, `staff_registration`, `public_booking_link`, `whatsapp_assisted`, `phone_registration`, `qr_code`).
- `[ ]` Automated rule engine triggers (e.g., auto-send SMS after `N` minutes or auto-expire unpaid deposit holds).

## 22. Internal Events & Automation Backbone
- `[x]` Immutable operational & platform audit logs (`auditLogs`, `platformAuditLogs`).
- `[ ]` Server-side internal event bus / Cloud Functions background workers / dead-letter retry queues.

---

## 23. End-to-End Acceptance Tests (A–G)

| Test | Scenario | Current Status | Evidence / Gap |
| :--- | :--- | :---: | :--- |
| **A** | Guest browses `/app` → opens `/b/:slug` → joins walk-in queue → receives `SS-...` code → tracks status live | **READY FOR QA (`[~]`)** | Works in code & rules; requires manual browser verification + spam/rate-limit protection before public launch. |
| **B** | Receptionist & Barber try to claim the same `waiting` ticket simultaneously | **ENFORCED (`[x]`)** | `assignNextAvailableAtomic` uses `runTransaction` in `operationsService.ts`. Verify with two live browser sessions. |
| **C** | Two guests book the same barber at the exact same date/time | **ENFORCED (`[x]`)** | `createAppointment` uses `runTransaction` over deterministic `publicSlotLocks` bucket docs for **all** users including anonymous guests. |
| **D** | Owner invites staff → staff verifies email → accepts invite → updates own availability → cannot issue refunds or view other businesses | **ENFORCED (`[x]`)** | Verified in `firestore.rules:86-88,917-918,1029-1037`. Verify with two live accounts. |
| **E** | Completed ticket receives verified review → owner replies publicly → fake/uncompleted ticket review is rejected | **ENFORCED (`[x]`)** | Verified in `firestore.rules`. Flagging + Admin moderation tab now live too. |
| **F** | Branch closes at end of day with unfinished waiting tickets → branch pauses new entries, tickets preserved, unpaid completed count shown | **IMPLEMENTED (`[x]`)** | Verified in `ClosingReportsView.tsx`. |
| **G** | Customer pays deposit online via MTN MoMo → webhook confirms payment → booking locks → reminder fires 2h prior | **BLOCKED (`[ ]`)** | No live MoMo gateway, webhook endpoint, or SMS/WhatsApp scheduler on client-only Spark plan. |

---

## 24. Release-Blocking Conditions (#1–#10)

| # | Release-Blocking Condition | Status | Notes |
| :---: | :--- | :---: | :--- |
| **1** | Transactional collision prevention for **all** bookings (including anonymous guests) | **ENFORCED** | Atomic `runTransaction` on `publicSlotLocks` deployed to Firestore. |
| **2** | Strict multi-tenant & branch-level authorization enforced in rules | **ENFORCED** | Cross-tenant isolation plus branch-level read & write scoping enforced via `canReadBranch` and `canEditBranch`. |
| **3** | Real-time available time-slot picker on public storefront | **ENFORCED** | Live slot grid in `CustomerPortalView.tsx` synced with branch hours & `publicSlotLocks`. |
| **4** | Automated Mobile Money (MTN/Airtel) deposit verification via webhooks | **BLOCKED** | Manual bookkeeping only; requires backend API + provider keys. |
| **5** | Automated WhatsApp / SMS notifications & 2-hour reminders | **BLOCKED** | Config UI only; requires backend cron + messaging provider. |
| **6** | Complete lifecycle outcomes (`left` / `no_show` on queue & bookings) | **ENFORCED** | Implemented across types, rules, queue, bookings, storefront tracker, and closing reports. |
| **7** | Abuse protection / rate limiting on anonymous ticket & booking writes | **BLOCKED** | Requires Firebase App Check / backend proxy rate limits. |
| **8** | Staff tips & commission calculations separated cleanly in ledger | **ENFORCED** | Separate `tipRwf`, `commissionRatePercent`, and `commissionRwf` across team, payments, receipts, CSV, and closing reports. |
| **9** | Dynamic Quick-Block & mobile stylist daily timeline | **ENFORCED** | `List | Daily timeline` view + atomic `Quick-Block` locking live in `QueueAndBookingsView.tsx`. |
| **10** | Production backup, restore test & live subscription quota enforcement | **BLOCKED** | Spark client-only mode; billing UI is honest preview only. |

---

## Recommended Next Steps (Honest Roadmap)

### Phase 1 — Close Client-Side & Firestore-Rule Gaps (Buildable Right Here)
1. **Atomic Booking Slot-Lock Docs**: Move appointment collision checking into a Firestore `runTransaction` using deterministic slot keys so **both** guests and signed-in users are blocked from double-booking.
2. **Real-Time Storefront Slot Picker**: Compute open slots dynamically from branch hours, closures, service duration, buffer minutes, and existing bookings.
3. **Complete Lifecycle Outcomes**: Add `left` and `no_show` to `QueueTicketStatus`, `no_show` to `AppointmentStatus`, update `firestore.rules`, UI actions, and closing report tallies.
4. **Quick-Block & Stylist Daily Timeline**: Add one-tap offline booking blocks and a clean mobile daily timeline for barbers/stylists.
5. **Tips & Commission Tracking**: Add optional tip amount and staff commission rate/calculation cleanly inside `PaymentRecord`, `PaymentsView`, and `ClosingReportsView`.
6. **CSV Export, Review Flagging & Admin Moderation Tab, Branch-Level Read Rules**.

### Phase 2 — Completed Client-Side & Firestore-Rule Enhancements
1. **Multi-Service Booking & Queue Cart** (`CustomerPortalView.tsx`): select 1+ services per visit, auto-summing duration & RWF price and locking combined 30-min buckets via `publicSlotLocks`.
2. **Zero-PII Guest Booking Lookup** (`publicBookings/{bookingCode}`): track `BK-...` booking codes (alongside `SS-...` queue tickets) without login; `allow list: if false` prevents scraping.
3. **Owner-Published Live Promotions** (`OffersManagerView.tsx` + `publicOffers/{offerId}`): real owner-managed promos rendered live on `/offers` (zero fake coupons).
4. **EN / RW / FR Language Switcher** (`src/lib/i18n.tsx`): persisted locale toggle wired into `PublicHeader`, `/offers`, and `CustomerPortalView`.
5. **Honest One-Tap WhatsApp Share Links** (`src/lib/whatsappUtils.ts`): pre-filled `wa.me/250...` message links on queue tickets, appointments, and printed ticket cards (manual device send).

### Phase 3 — Completed Security, Analytics & Configurator Enhancements
1. **Privacy Hardening on `publicSlotLocks`**: Replaced real `BK-...` booking codes on publicly-listable lock docs with non-identifying `'booked_slot'` / `'blocked_slot'` labels so booking codes cannot be enumerated.
2. **Signed-In Booking Self-Cancel & Live Booking Sync** (`CustomerPortalView.tsx` + `platformService.ts`): Signed-in customers now see live booking status updates in `My Activity` and can safely cancel `pending`/`confirmed` appointments with inline confirmation.
3. **Custom Date-Range Picker & Multi-Branch Comparison** (`ClosingReportsView.tsx` + `dateUtils.ts`): Added `Today | Last 7 days | Custom range | All recent` filters, `All branches` comparison table with proportional sales bars, and Branch CSV export.
4. **Inline Service Configurator** (`ServicesAndResourcesView.tsx`): Added inline editing for name, category (with quick presets), description, duration, buffer, total calendar block time, RWF price, and resource requirement.

### Phase 4 — Completed Client-Side & Firestore-Rule Hardening
1. **Branch-Level Read Isolation** (`firestore.rules` + `firestoreService.ts` + `operationsService.ts`): Added `canReadBranch` on `queueTickets`, `appointments`, and `payments` `get`/`list` rules, paired with index-free `where('branchId', 'in', scopedBranchIds)` client queries and descending `createdAt` sorting.
2. **Stylist Mobile `My Chair` View** (`src/components/StylistChairView.tsx` + `App.tsx`): Dedicated mobile-first view with live availability status toggles, assigned queue ticket controls, atomic ticket claiming, today's appointments, WhatsApp share links, and inline Quick-Block.
3. **Independent Artist Host-Salon Linking** (`OperationsView.tsx` + `CustomerPortalView.tsx` + `platformService.ts` + `firestore.rules`): Optional `hostSalonName`, `hostSalonSlug`, and private `chairRentalNote` fields with a zero-PII `"Hosted at ..."` badge on public storefront cards.

### Phase 5 — Server Backend & External Providers (Requires Blaze / Node Server + API Keys)
1. Live MTN MoMo / Airtel Money collection & webhook verification + automated deposit holds/refunds.
2. Automated WhatsApp / SMS reminder scheduler (2-hour trigger, delivery logs & retries).
3. Firebase App Check / API rate limiting on public booking & queue endpoints.
4. Live subscription billing, renewal webhooks, and quota enforcement.
5. Firebase Storage image/logo uploads & server-rendered per-slug OG social preview tags.
