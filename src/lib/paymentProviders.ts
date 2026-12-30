/**
 * Country-aware payment provider registry for SokoStyle.
 * Honest boundary:
 *   - Rwanda currently supports manual ledger recording (cash, MTN MoMo, Airtel Money, Card, Bank Transfer).
 *   - Automated online checkout/webhooks for MoMo, Airtel Money, M-Pesa, and EFT require external merchant
 *     API credentials and are clearly marked "credentials_required". Never simulate successful payments.
 */
import type { CountryCode, CurrencyCode } from './countriesConfig';

export type ProviderStatus = 'manual_recording_live' | 'credentials_required';

export interface PaymentProviderDef {
  id: string;
  label: string;
  countries: CountryCode[];
  currencies: CurrencyCode[];
  status: ProviderStatus;
  supportsWebhooks: boolean;
  note: string;
}

export const PAYMENT_PROVIDERS: PaymentProviderDef[] = [
  {
    id: 'mtn_momo',
    label: 'MTN Mobile Money (Rwanda)',
    countries: ['RW'],
    currencies: ['RWF'],
    status: 'manual_recording_live',
    supportsWebhooks: false,
    note: 'Manual confirmation & ledger recording live. Automated MoMo API checkout requires merchant credentials.',
  },
  {
    id: 'airtel_money',
    label: 'Airtel Money (Rwanda)',
    countries: ['RW'],
    currencies: ['RWF'],
    status: 'manual_recording_live',
    supportsWebhooks: false,
    note: 'Manual confirmation & ledger recording live. Automated Airtel API checkout requires merchant credentials.',
  },
  {
    id: 'cash',
    label: 'Cash at Counter',
    countries: ['RW', 'KE', 'UG', 'ZA'],
    currencies: ['RWF', 'KES', 'UGX', 'ZAR'],
    status: 'manual_recording_live',
    supportsWebhooks: false,
    note: 'Recorded directly inside POS and Daily Closing reports.',
  },
  {
    id: 'card',
    label: 'Debit / Credit Card',
    countries: ['RW', 'KE', 'UG', 'ZA'],
    currencies: ['RWF', 'KES', 'UGX', 'ZAR'],
    status: 'manual_recording_live',
    supportsWebhooks: false,
    note: 'Manual POS terminal entry live. Online card gateway requires provider API keys.',
  },
  {
    id: 'bank_transfer',
    label: 'Bank Transfer',
    countries: ['RW', 'KE', 'UG'],
    currencies: ['RWF', 'KES', 'UGX'],
    status: 'manual_recording_live',
    supportsWebhooks: false,
    note: 'Manual bank reference recording inside Payments & Ledger.',
  },
  {
    id: 'mpesa',
    label: 'M-Pesa (Kenya)',
    countries: ['KE'],
    currencies: ['KES'],
    status: 'credentials_required',
    supportsWebhooks: true,
    note: 'Prepared for Kenya expansion. Requires Safaricom Daraja credentials before activation.',
  },
  {
    id: 'ug_mtn_momo',
    label: 'MTN MoMo (Uganda)',
    countries: ['UG'],
    currencies: ['UGX'],
    status: 'credentials_required',
    supportsWebhooks: true,
    note: 'Prepared for Uganda expansion. Requires Uganda MoMo API credentials before activation.',
  },
  {
    id: 'ug_airtel_money',
    label: 'Airtel Money (Uganda)',
    countries: ['UG'],
    currencies: ['UGX'],
    status: 'credentials_required',
    supportsWebhooks: true,
    note: 'Prepared for Uganda expansion. Requires Uganda Airtel API credentials before activation.',
  },
  {
    id: 'eft',
    label: 'Instant EFT (South Africa)',
    countries: ['ZA'],
    currencies: ['ZAR'],
    status: 'credentials_required',
    supportsWebhooks: true,
    note: 'Prepared for South Africa expansion. Requires local PSP credentials before activation.',
  },
];

export function getProvidersForCountry(countryCode: CountryCode): PaymentProviderDef[] {
  return PAYMENT_PROVIDERS.filter((p) => p.countries.includes(countryCode));
}

export function isCurrencyCompatibleWithProvider(providerId: string, currency: CurrencyCode): boolean {
  const provider = PAYMENT_PROVIDERS.find((p) => p.id === providerId);
  if (!provider) return false;
  return provider.currencies.includes(currency);
}
