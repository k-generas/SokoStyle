/**
 * Future External API Integration Slots & Ready-to-Send WhatsApp Helper.
 *
 * All automated API integrations below (MTN MoMo, Airtel Money, M-Pesa, Email, SMS,
 * and automated WhatsApp Business API) remain intentionally NOT connected until real
 * merchant/provider credentials are supplied in server environment variables.
 *
 * Until WhatsApp Business API is connected, use `buildWhatsAppUrl` to generate
 * pre-filled, ready-to-send WhatsApp messages for both customers and business owners.
 */

export type ExternalIntegrationId =
  | 'mtn_momo_api'
  | 'airtel_money_api'
  | 'mpesa_api'
  | 'email_api'
  | 'sms_api'
  | 'whatsapp_business_api';

export interface ExternalIntegrationSlot {
  id: ExternalIntegrationId;
  name: string;
  category: 'payments' | 'messaging';
  status: 'not_connected';
  requiredEnvKeys: string[];
  currentFallback: string;
}

export const EXTERNAL_INTEGRATION_SLOTS: ExternalIntegrationSlot[] = [
  {
    id: 'mtn_momo_api',
    name: 'MTN MoMo Collection API (Rwanda)',
    category: 'payments',
    status: 'not_connected',
    requiredEnvKeys: ['MTN_MOMO_API_USER', 'MTN_MOMO_API_KEY', 'MTN_MOMO_SUBSCRIPTION_KEY', 'MTN_MOMO_WEBHOOK_SECRET'],
    currentFallback: 'Manual payment ledger recording & manual subscription upgrade requests.',
  },
  {
    id: 'airtel_money_api',
    name: 'Airtel Money Collection API (Rwanda / UG)',
    category: 'payments',
    status: 'not_connected',
    requiredEnvKeys: ['AIRTEL_MONEY_CLIENT_ID', 'AIRTEL_MONEY_CLIENT_SECRET', 'AIRTEL_MONEY_WEBHOOK_SECRET'],
    currentFallback: 'Manual payment ledger recording.',
  },
  {
    id: 'mpesa_api',
    name: 'Safaricom M-Pesa Daraja API (Kenya)',
    category: 'payments',
    status: 'not_connected',
    requiredEnvKeys: ['MPESA_CONSUMER_KEY', 'MPESA_CONSUMER_SECRET', 'MPESA_SHORTCODE', 'MPESA_PASSKEY'],
    currentFallback: 'Country marked coming soon; manual ledger only.',
  },
  {
    id: 'email_api',
    name: 'Transactional Email / SMTP API',
    category: 'messaging',
    status: 'not_connected',
    requiredEnvKeys: ['EMAIL_PROVIDER_API_KEY', 'EMAIL_FROM_ADDRESS'],
    currentFallback: 'In-app status updates & manual closing report downloads.',
  },
  {
    id: 'sms_api',
    name: 'SMS Reminder Gateway',
    category: 'messaging',
    status: 'not_connected',
    requiredEnvKeys: ['SMS_API_KEY', 'SMS_SENDER_ID'],
    currentFallback: 'Live queue/booking/order code tracking & ready-to-send WhatsApp messages.',
  },
  {
    id: 'whatsapp_business_api',
    name: 'WhatsApp Business Cloud API',
    category: 'messaging',
    status: 'not_connected',
    requiredEnvKeys: ['WHATSAPP_CLOUD_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_WEBHOOK_VERIFY_TOKEN'],
    currentFallback: 'One-tap pre-filled WhatsApp messages (wa.me) ready to send immediately.',
  },
];

/**
 * Normalizes African mobile numbers (e.g. Rwanda 07XXXXXXXX -> 2507XXXXXXXX)
 * and strips all non-digit characters for wa.me links.
 */
export function normalizeWhatsAppDigits(rawPhone?: string | null, defaultCountryDial = '250'): string {
  const digits = (rawPhone ?? '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) {
    return `${defaultCountryDial}${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Generates a ready-to-send WhatsApp deep link with a pre-filled message.
 * Works immediately without requiring WhatsApp Business API credentials.
 */
export function buildWhatsAppUrl(
  rawPhone: string | null | undefined,
  message: string,
  defaultCountryDial = '250',
): string | null {
  const digits = normalizeWhatsAppDigits(rawPhone, defaultCountryDial);
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
