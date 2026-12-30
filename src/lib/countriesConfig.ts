/**
 * Centralized multi-country configuration for SokoStyle.
 * Rwanda (RW) remains the active launch market; Kenya (KE), Uganda (UG), and
 * South Africa (ZA) are structurally prepared without claiming commercial launch.
 */
import type { AppLang } from './i18n';

export type CountryCode = 'RW' | 'KE' | 'UG' | 'ZA';
export type CurrencyCode = 'RWF' | 'KES' | 'UGX' | 'ZAR';
export type CountryAvailability = 'live' | 'beta' | 'coming_soon';

export interface CountryConfig {
  code: CountryCode;
  urlPrefix: string;
  name: string;
  flag: string;
  availability: CountryAvailability;
  defaultCurrency: CurrencyCode;
  supportedCurrencies: CurrencyCode[];
  currencySymbol: string;
  currencyDecimals: number;
  defaultLanguage: AppLang;
  supportedLanguages: AppLang[];
  timezone: string;
  phoneDialCode: string;
  phonePlaceholder: string;
  /** Flexible administrative levels — never forces Rwanda's hierarchy on other countries. */
  geoLevels: string[];
  popularCitiesOrDistricts: string[];
  availablePaymentMethodIds: string[];
  seoTitle: string;
  seoDescription: string;
}

export const COUNTRY_CONFIGS: Record<CountryCode, CountryConfig> = {
  RW: {
    code: 'RW',
    urlPrefix: 'rw',
    name: 'Rwanda',
    flag: '🇷🇼',
    availability: 'live',
    defaultCurrency: 'RWF',
    supportedCurrencies: ['RWF'],
    currencySymbol: 'RWF',
    currencyDecimals: 0,
    defaultLanguage: 'en',
    supportedLanguages: ['en', 'rw', 'fr'],
    timezone: 'Africa/Kigali',
    phoneDialCode: '+250',
    phonePlaceholder: '+250 788 123 456',
    geoLevels: ['Province', 'District', 'Sector', 'Cell', 'Village'],
    popularCitiesOrDistricts: [
      'Gasabo (Kigali)',
      'Nyarugenge (Kigali)',
      'Kicukiro (Kigali)',
      'Remera',
      'Kimironko',
      'Nyamirambo',
      'Musanze',
      'Huye',
      'Rubavu',
    ],
    availablePaymentMethodIds: ['mtn_momo', 'airtel_money', 'cash', 'card', 'bank_transfer'],
    seoTitle: 'SokoStyle Rwanda — Salons, Barbershops & Beauty Software (RWF)',
    seoDescription:
      'Discover hair salons, barbershops, nail studios, and spas in Kigali and Rwanda with real RWF prices, live queues, and online booking.',
  },
  KE: {
    code: 'KE',
    urlPrefix: 'ke',
    name: 'Kenya',
    flag: '🇰🇪',
    availability: 'coming_soon',
    defaultCurrency: 'KES',
    supportedCurrencies: ['KES'],
    currencySymbol: 'KES',
    currencyDecimals: 0,
    defaultLanguage: 'en',
    supportedLanguages: ['en', 'sw'],
    timezone: 'Africa/Nairobi',
    phoneDialCode: '+254',
    phonePlaceholder: '+254 712 345 678',
    geoLevels: ['County', 'Sub-County', 'Ward', 'Neighborhood'],
    popularCitiesOrDistricts: ['Nairobi', 'Westlands', 'Kilimani', 'Mombasa', 'Kisumu', 'Nakuru'],
    availablePaymentMethodIds: ['mpesa', 'cash', 'card', 'bank_transfer'],
    seoTitle: 'SokoStyle Kenya — Salons, Barbershops & Beauty Studios (KES)',
    seoDescription:
      'Multi-country beauty and grooming marketplace expanding to Kenya. Businesses can prepare KES profiles ahead of launch.',
  },
  UG: {
    code: 'UG',
    urlPrefix: 'ug',
    name: 'Uganda',
    flag: '🇺🇬',
    availability: 'coming_soon',
    defaultCurrency: 'UGX',
    supportedCurrencies: ['UGX'],
    currencySymbol: 'UGX',
    currencyDecimals: 0,
    defaultLanguage: 'en',
    supportedLanguages: ['en', 'sw'],
    timezone: 'Africa/Kampala',
    phoneDialCode: '+256',
    phonePlaceholder: '+256 772 123 456',
    geoLevels: ['Region', 'District', 'Division', 'Parish'],
    popularCitiesOrDistricts: ['Kampala', 'Kololo', 'Ntinda', 'Entebbe', 'Jinja', 'Mbarara'],
    availablePaymentMethodIds: ['ug_mtn_momo', 'ug_airtel_money', 'cash', 'card', 'bank_transfer'],
    seoTitle: 'SokoStyle Uganda — Salons, Barbershops & Beauty Studios (UGX)',
    seoDescription:
      'Multi-country beauty and grooming marketplace expanding to Uganda. Prepare UGX salon menus and booking profiles.',
  },
  ZA: {
    code: 'ZA',
    urlPrefix: 'za',
    name: 'South Africa',
    flag: '🇿🇦',
    availability: 'coming_soon',
    defaultCurrency: 'ZAR',
    supportedCurrencies: ['ZAR'],
    currencySymbol: 'R',
    currencyDecimals: 2,
    defaultLanguage: 'en',
    supportedLanguages: ['en'],
    timezone: 'Africa/Johannesburg',
    phoneDialCode: '+27',
    phonePlaceholder: '+27 82 123 4567',
    geoLevels: ['Province', 'Municipality', 'Suburb'],
    popularCitiesOrDistricts: ['Johannesburg', 'Sandton', 'Cape Town', 'Durban', 'Pretoria'],
    availablePaymentMethodIds: ['card', 'eft', 'cash'],
    seoTitle: 'SokoStyle South Africa — Salons, Barbers & Beauty Studios (ZAR)',
    seoDescription:
      'Multi-country beauty and grooming marketplace expanding to South Africa with ZAR pricing support.',
  },
};

export const SUPPORTED_COUNTRIES: CountryConfig[] = Object.values(COUNTRY_CONFIGS);

export function getCountryConfig(raw?: string | null): CountryConfig {
  const code = (raw ?? 'RW').trim().toUpperCase() as CountryCode;
  return COUNTRY_CONFIGS[code] ?? COUNTRY_CONFIGS.RW;
}

export function getCountryFromPath(pathname: string): CountryCode | null {
  const first = pathname.replace(/^\/+/, '').split('/')[0]?.toUpperCase();
  if (first === 'RW' || first === 'KE' || first === 'UG' || first === 'ZA') {
    return first;
  }
  return null;
}

/**
 * Formats an amount in its exact stored currency. Never converts currencies silently.
 */
export function formatCurrencyAmount(amount: number, currencyCode?: string | null): string {
  const code = (currencyCode || 'RWF').trim().toUpperCase();
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    if (code === 'RWF') return `${Math.round(safe).toLocaleString('en-US')} RWF`;
    if (code === 'KES') return `KES ${Math.round(safe).toLocaleString('en-US')}`;
    if (code === 'UGX') return `UGX ${Math.round(safe).toLocaleString('en-US')}`;
    if (code === 'ZAR') {
      return `R ${safe.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return `${safe.toLocaleString('en-US')} ${code}`;
  } catch {
    return `${Math.round(safe)} ${code}`;
  }
}

export function formatLocalizedDate(dateInput: Date | string, lang: AppLang = 'en', timezone = 'Africa/Kigali'): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '';
  const localeMap: Record<AppLang, string> = {
    en: 'en-GB',
    rw: 'rw-RW',
    fr: 'fr-FR',
    sw: 'sw-KE',
  };
  try {
    return new Intl.DateTimeFormat(localeMap[lang] || 'en-GB', {
      timeZone: timezone,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
