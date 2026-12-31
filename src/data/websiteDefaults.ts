import type {
  BusinessCategory,
  BusinessRecord,
  PublicBusinessServiceSummary,
  ServicePricingModel,
  ServiceRecord,
  StorePageKey,
  WebsiteConfig,
  WebsiteNavItemConfig,
  WebsiteSectionConfig,
  WebsiteSectionId,
  WebsiteTemplateId,
} from '../types/sokostyle';
import { formatRwf } from './templates';
import { formatCurrencyAmount } from '../lib/countriesConfig';

export const DEFAULT_GALLERY_CATEGORIES: Record<BusinessCategory, string[]> = {
  barbershop: ['Haircuts', 'Fades', 'Beard Grooming', 'Hair Designs', "Children's Haircuts"],
  hair_salon: [
    'Braids',
    'Weaves',
    'Hair Extensions',
    'Natural Hairstyles',
    'Hair Treatments',
    'Bridal Hairstyles',
    'Hair Coloring',
  ],
  nail_studio: ['Manicure', 'Pedicure', 'Nail Art', 'Nail Extensions'],
  beauty_salon: ['Makeup', 'Skincare', 'Eyebrows', 'Lashes', 'Other Treatments'],
  spa: ['Facials', 'Massage', 'Body Treatments', 'Wellness'],
  other: ['Featured Work', 'Transformations', 'Before & After'],
};

export const DEFAULT_SERVICE_CATEGORIES: Record<BusinessCategory, string[]> = {
  barbershop: ['Haircuts', 'Fades', 'Beard & Shave', 'Kids', 'Packages'],
  hair_salon: ['Braids', 'Weaves', 'Silk Press & Blowout', 'Treatments', 'Color', 'Bridal'],
  nail_studio: ['Manicure', 'Pedicure', 'Gel & Acrylics', 'Nail Art'],
  beauty_salon: ['Makeup', 'Lashes & Brows', 'Skincare', 'Waxing', 'Packages'],
  spa: ['Massage', 'Facials', 'Body Scrubs', 'Packages'],
  other: ['General', 'Premium', 'Packages'],
};

export const WEBSITE_TEMPLATES: Array<{
  id: WebsiteTemplateId;
  name: string;
  tagline: string;
  recommendedFor: BusinessCategory[];
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  bgColor: string;
  fontPairing: NonNullable<WebsiteConfig['fontPairing']>;
  buttonStyle: NonNullable<WebsiteConfig['buttonStyle']>;
  cardStyle: NonNullable<WebsiteConfig['cardStyle']>;
}> = [
  {
    id: 'modern_salon',
    name: 'Modern Salon',
    tagline: 'Clean editorial header, warm cream section banners, photo-led cards.',
    recommendedFor: ['hair_salon', 'beauty_salon'],
    primaryColor: '#0b1526',
    secondaryColor: '#fdf4ee',
    accentColor: '#e11d48',
    bgColor: '#ffffff',
    fontPairing: 'modern',
    buttonStyle: 'pill',
    cardStyle: 'soft',
  },
  {
    id: 'luxury_beauty',
    name: 'Luxury Beauty Studio',
    tagline: 'Refined plum & champagne palette with high-contrast serif headings.',
    recommendedFor: ['beauty_salon', 'spa'],
    primaryColor: '#1f1621',
    secondaryColor: '#faf5f2',
    accentColor: '#702b50',
    bgColor: '#fffdfb',
    fontPairing: 'editorial',
    buttonStyle: 'rounded',
    cardStyle: 'bordered',
  },
  {
    id: 'barbershop',
    name: 'Professional Barbershop',
    tagline: 'Sharp ink typography with bold emerald highlights and fast queue actions.',
    recommendedFor: ['barbershop'],
    primaryColor: '#0b1526',
    secondaryColor: '#f1f5f9',
    accentColor: '#006e51',
    bgColor: '#ffffff',
    fontPairing: 'bold',
    buttonStyle: 'rounded',
    cardStyle: 'bordered',
  },
  {
    id: 'nail_studio',
    name: 'Nail & Beauty Studio',
    tagline: 'Bright minimalist canvas built for crisp close-up transformation photos.',
    recommendedFor: ['nail_studio'],
    primaryColor: '#1e1b2e',
    secondaryColor: '#fdf2f8',
    accentColor: '#be185d',
    bgColor: '#ffffff',
    fontPairing: 'minimal',
    buttonStyle: 'pill',
    cardStyle: 'soft',
  },
  {
    id: 'independent_stylist',
    name: 'Independent Stylist',
    tagline: 'Personal portfolio layout spotlighting signature work and direct booking.',
    recommendedFor: ['other', 'hair_salon', 'barbershop'],
    primaryColor: '#1c1917',
    secondaryColor: '#f5f0ea',
    accentColor: '#b45309',
    bgColor: '#ffffff',
    fontPairing: 'editorial',
    buttonStyle: 'pill',
    cardStyle: 'flat',
  },
];

export const DEFAULT_SECTION_META: Record<
  WebsiteSectionId,
  { label: string; defaultTitle: string; defaultSubtitle: string }
> = {
  hero: {
    label: 'Hero Banner',
    defaultTitle: '',
    defaultSubtitle: 'Book online or join our live queue with transparent RWF pricing.',
  },
  intro: {
    label: 'Introduction / About',
    defaultTitle: 'Crafted care for every visit',
    defaultSubtitle: 'Dedicated professionals delivering consistent results in Kigali.',
  },
  services: {
    label: 'Featured Services',
    defaultTitle: 'Our services',
    defaultSubtitle: 'Clear pricing and duration before you book.',
  },
  gallery: {
    label: 'Transformation Gallery',
    defaultTitle: 'Our work',
    defaultSubtitle: 'Real customer transformations performed by our team.',
  },
  products: {
    label: 'Featured Products Shop',
    defaultTitle: 'Shop hair & care products',
    defaultSubtitle: 'Order salon-approved products for pickup or delivery.',
  },
  team: {
    label: 'Team & Stylists',
    defaultTitle: 'Meet our professionals',
    defaultSubtitle: 'Skilled barbers, stylists, and specialists.',
  },
  offers: {
    label: 'Promotions & Offers',
    defaultTitle: 'Current offers',
    defaultSubtitle: 'Limited-time specials available right now.',
  },
  reviews: {
    label: 'Customer Reviews',
    defaultTitle: 'Verified client reviews',
    defaultSubtitle: 'Real feedback tied to completed visits.',
  },
  hours: {
    label: 'Opening Hours',
    defaultTitle: 'Opening hours',
    defaultSubtitle: 'Pulled directly from your branch schedule.',
  },
  location: {
    label: 'Branch Locations',
    defaultTitle: 'Visit us',
    defaultSubtitle: 'Addresses pulled directly from branch management.',
  },
  contact: {
    label: 'Contact Details',
    defaultTitle: 'Get in touch',
    defaultSubtitle: 'Call or message us on WhatsApp.',
  },
  socials: {
    label: 'Social Media Links',
    defaultTitle: 'Follow our studio',
    defaultSubtitle: 'Stay updated with fresh looks every week.',
  },
  why_choose: {
    label: 'Why Choose Us (Icon Grid)',
    defaultTitle: 'Why clients choose us',
    defaultSubtitle: 'What keeps clients coming back.',
  },
  cta_banner: {
    label: 'Gradient CTA Banner',
    defaultTitle: 'Ready to look your best?',
    defaultSubtitle: 'Book your appointment in seconds — quick and easy, right here.',
  },
  custom_info: {
    label: 'Custom Info Section',
    defaultTitle: 'Before your appointment',
    defaultSubtitle: '',
  },
};

export const DEFAULT_WHY_CHOOSE_ITEMS: Array<{ icon: string; title: string; description: string }> = [
  { icon: 'award', title: 'Experienced specialists', description: 'Consistent craftsmanship across every cut, style, and treatment.' },
  { icon: 'wallet', title: 'Transparent prices', description: 'Clear prices before you sit in the chair — MoMo, Airtel Money & cash welcome.' },
  { icon: 'heart', title: 'Clean, welcoming space', description: 'Calm, hygienic chairs where every client feels valued.' },
  { icon: 'shield', title: 'Private & comfortable', description: 'Relaxed studio experience built around comfort and trust.' },
  { icon: 'calendar', title: 'Easy online booking', description: 'Reserve your slot or join our walk-in queue in seconds.' },
  { icon: 'sparkles', title: 'Salon-grade products', description: 'Trusted care products used in-chair and available to take home.' },
];

export function getSafeMapEmbedUrl(customUrl: string | undefined, queryParts: Array<string | undefined>): string {
  const trimmed = (customUrl ?? '').trim();
  if (trimmed) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' && (parsed.hostname.includes('google.') || parsed.hostname.includes('openstreetmap.org'))) {
        return trimmed;
      }
    } catch {
      // Fall back to search embed query
    }
  }
  const q = encodeURIComponent(queryParts.filter(Boolean).join(', '));
  return q ? `https://maps.google.com/maps?q=${q}&t=&z=15&ie=UTF8&iwloc=&output=embed` : '';
}

export const DEFAULT_STORE_NAVIGATION: WebsiteNavItemConfig[] = [
  { page: 'home', label: 'Home', visible: true },
  { page: 'services', label: 'Services', visible: true },
  { page: 'gallery', label: 'Gallery', visible: true },
  { page: 'about', label: 'About', visible: true },
  { page: 'team', label: 'Team', visible: true },
  { page: 'reviews', label: 'Reviews', visible: true },
  { page: 'products', label: 'Shop', visible: true },
  { page: 'offers', label: 'Offers', visible: false },
  { page: 'contact', label: 'Contact', visible: true },
];

export const DEFAULT_CATEGORY_HIGHLIGHTS: Record<BusinessCategory, string[]> = {
  barbershop: ['Haircut & fade portfolio', 'Barber profiles & specialties', 'Walk-in queue & booking', 'Beard & grooming care'],
  hair_salon: ['Hairstyles & braiding gallery', 'Treatment & styling menu', 'Stylist profiles', 'Online booking & hair shop'],
  nail_studio: ['Nail art & design gallery', 'Manicure & pedicure menu', 'Nail technician profiles', 'Packages & appointment booking'],
  beauty_salon: ['Makeup & skincare portfolio', 'Lash & brow services', 'Beauty specialist profiles', 'Transparent pricing & booking'],
  spa: ['Treatment & wellness menu', 'Therapist profiles', 'Packages & relaxation care', 'Consultations & appointments'],
  other: ['Featured portfolio work', 'Clear service pricing', 'Team profiles', 'Direct booking & WhatsApp contact'],
};

export const DEFAULT_SECTIONS_ORDER: WebsiteSectionConfig[] = [
  { id: 'hero', enabled: true },
  { id: 'services', enabled: true },
  { id: 'products', enabled: true },
  { id: 'reviews', enabled: true },
  { id: 'gallery', enabled: true },
  { id: 'why_choose', enabled: true },
  { id: 'team', enabled: true },
  { id: 'location', enabled: true },
  { id: 'cta_banner', enabled: true },
  { id: 'hours', enabled: true },
  { id: 'contact', enabled: true },
];

export function getDefaultTemplateForCategory(category: BusinessCategory): WebsiteTemplateId {
  if (category === 'barbershop') return 'barbershop';
  if (category === 'nail_studio') return 'nail_studio';
  if (category === 'spa') return 'luxury_beauty';
  if (category === 'other') return 'independent_stylist';
  return 'modern_salon';
}

export function buildDefaultWebsiteConfig(business: Partial<BusinessRecord>): WebsiteConfig {
  const category = business.category ?? 'hair_salon';
  const tplId = getDefaultTemplateForCategory(category);
  const tpl = WEBSITE_TEMPLATES.find((t) => t.id === tplId) ?? WEBSITE_TEMPLATES[0];
  return {
    templateId: tpl.id,
    websiteTitle: business.name ?? '',
    primaryColor: tpl.primaryColor,
    secondaryColor: tpl.secondaryColor,
    accentColor: business.brandColor || tpl.accentColor,
    bgColor: tpl.bgColor,
    fontPairing: tpl.fontPairing,
    buttonStyle: tpl.buttonStyle,
    cardStyle: tpl.cardStyle,
    heroCollageEnabled: true,
    homepageServicesCount: 10,
    homepageProductsCount: 8,
    footerTheme: 'dark',
    sections: DEFAULT_SECTIONS_ORDER.map((s) => ({ ...s })),
    navigation: DEFAULT_STORE_NAVIGATION.map((n) => ({ ...n })),
    pageHeaders: {},
  };
}

export function resolveWebsiteConfig(
  config: WebsiteConfig | undefined,
  category: BusinessCategory,
  brandColor?: string,
): WebsiteConfig {
  const base = buildDefaultWebsiteConfig({ category, brandColor });
  if (!config) return base;
  return {
    ...base,
    ...config,
    accentColor: config.accentColor || brandColor || base.accentColor,
    sections:
      Array.isArray(config.sections) && config.sections.length > 0
        ? config.sections
        : base.sections,
    navigation:
      Array.isArray(config.navigation) && config.navigation.length > 0
        ? config.navigation
        : base.navigation,
  };
}

export function getButtonRadiusClass(style?: WebsiteConfig['buttonStyle']): string {
  if (style === 'sharp') return 'rounded-md';
  if (style === 'rounded') return 'rounded-xl';
  return 'rounded-full';
}

export function getCardStyleClass(style?: WebsiteConfig['cardStyle']): string {
  if (style === 'flat') return 'bg-transparent border-b border-slate-200 rounded-none';
  if (style === 'bordered') return 'bg-white border border-slate-200 rounded-2xl';
  return 'bg-white border border-slate-100 rounded-3xl shadow-[0_6px_28px_rgba(11,21,38,0.06)]';
}

export function getFontClass(pairing?: WebsiteConfig['fontPairing']): string {
  if (pairing === 'editorial') return 'font-serif';
  if (pairing === 'bold') return 'font-display tracking-[-0.03em]';
  if (pairing === 'minimal') return 'font-sans tracking-[-0.015em]';
  return 'font-display tracking-[-0.025em]';
}

export function getPricingModelLabel(model?: ServicePricingModel): string {
  switch (model) {
    case 'starting_from':
      return 'Starting from';
    case 'range':
      return 'Price range';
    case 'variable':
      return 'Variable by options';
    case 'consultation':
      return 'Consultation required';
    case 'custom_quote':
      return 'Custom quotation';
    default:
      return 'Fixed price';
  }
}

export function formatServicePrice(
  service: Pick<ServiceRecord | PublicBusinessServiceSummary, 'priceRwf' | 'priceMaxRwf' | 'pricingModel'>,
  currencyCode?: string | null,
): string {
  const fmt = (val: number) =>
    currencyCode ? formatCurrencyAmount(val, currencyCode) : formatRwf(val);
  const model = service.pricingModel ?? 'fixed';
  if (model === 'consultation') return 'Consultation';
  if (model === 'custom_quote') return 'Custom quote';
  if (model === 'starting_from' || model === 'variable') {
    return `From ${fmt(service.priceRwf)}`;
  }
  if (model === 'range' && service.priceMaxRwf && service.priceMaxRwf > service.priceRwf) {
    return `${fmt(service.priceRwf)} – ${fmt(service.priceMaxRwf)}`;
  }
  return fmt(service.priceRwf);
}

export const MANDATORY_STORE_PAGES: StorePageKey[] = ['home', 'services', 'contact'];
