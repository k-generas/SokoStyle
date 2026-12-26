# SokoStyle — The Complete Real-Life Business Model (v1.0)

Saved reference from user specification.

## Core Economic Test
SokoStyle is a business operating system participating in the daily economic life of a salon or barbershop:
1. Does the owner get more organized customers and earn more?
2. Does the receptionist spend less time managing confusion?
3. Does the barber serve customers efficiently and earn their agreed income?
4. Does the customer receive a better experience and want to return?
5. Does SokoStyle earn revenue without making the business regret subscribing?

## Key Rules
- The business earns from delivering services; SokoStyle earns from subscriptions (never compulsory commission on every haircut).
- Never charge simply for registering. Never delete business records if a subscription expires.
- Do not claim live MoMo payment settlement until a verified payment-provider integration and callback are tested.
- Queue ticket ≠ payment record. Always distinguish requested, started, completed, charged, received, payment method, refund/adjustment, and balance.
- Walk-in customers never need to download an app. QR entry is an optional alternative alongside reception desk registration.
- Staff availability states: `available`, `serving`, `on_break`, `unavailable`, `off_duty`.
- Queue assignment uses server-side atomic Firestore transactions checking availability and service qualifications.
- Closing a branch inspects unfinished tickets, appointments, unpaid services, and active staff—never auto-completes unfinished services.
- Verified reviews link to a genuine completed ticket code.

## Proposed Validation Pricing (RWF/month)
- **Free**: 0 RWF — 1 branch, basic catalogue, limited queue, basic dashboard.
- **Starter**: 5,000 RWF/mo — 1 branch, up to 3 staff accounts, full queue, QR entry, customer records, daily reports.
- **Growth**: 15,000 RWF/mo — up to 10 staff accounts, appointments, customer history, reviews, performance reports, custom branding options.
- **Business / Multi-Branch**: 35,000 RWF/mo starting — multiple branches, cross-branch reporting, branch managers, centralized services.
- **Enterprise**: Custom pricing.
