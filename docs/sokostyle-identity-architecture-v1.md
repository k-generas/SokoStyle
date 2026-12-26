# SokoStyle — Identity Architecture: One Account, Multiple Purposes

Architecture specification v1.0 · Confirmed Decision

## Core Principle
One personal SokoStyle account supports multiple purposes without creating separate login credentials for owner, employee, barber, manager, customer, or administrator capabilities.

Four strictly separated layers:
1. **Personal Identity** — Who is this person? (`users/{uid}`)
2. **Business Membership** — Which businesses do they belong to? (`users/{uid}/memberships/{businessId}` + `businesses/{businessId}/members/{memberId}`)
3. **Role & Permissions** — What can they do in each business? (`businesses/{businessId}/access/{uid}`)
4. **Active Workspace** — Which part of SokoStyle are they currently using? (Customer App, Business A as Owner, Business B as Barber, Platform Admin)

## Lifecycle Rules
- **Membership revocation ≠ account deletion**: Revoking a staff member's access removes their business membership and access grant while preserving their personal account, customer history, and other business memberships.
- **Explicit invitation acceptance**: Invitations never silently grant business access. The invited person must explicitly accept the pending invitation addressed to their verified identity.
- **Guest ticket linking requires explicit verification**: Never auto-merge guest activity by name or phone number.
- **Separate platform administration**: Platform admin privileges live outside business memberships and are never publicly registrable. Every admin action is logged in `platformAuditLogs`.

## URL Routing Scheme
- `/` — Landing / Sign-in / Guest browse entry
- `/app` — Customer discovery, queue tracking, bookings, favorites, activity, support
- `/b/:slug` — Direct public business storefront & QR landing page
- `/business/:businessId` — Active business workspace (role-aware)
- `/admin` — Platform Admin Console (strictly gated to verified platform administrators)
