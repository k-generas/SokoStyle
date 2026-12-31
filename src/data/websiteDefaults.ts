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

export interface WebsiteTemplateDefinition {
  id: WebsiteTemplateId;
  name: string;
  tagline: string;
  previewImage?: string;
  recommendedFor: BusinessCategory[];
  audienceFit: 'all' | 'business' | 'individual';
  bestForLabel: string;
  themeMode: 'light' | 'dark';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  accentSecondaryColor?: string;
  accentTextColor: string;
  bgColor: string;
  surfaceColor: string;
  mutedTextColor: string;
  heroLayout: NonNullable<WebsiteConfig['heroLayout']>;
  serviceLayout: NonNullable<WebsiteConfig['serviceLayout']>;
  quickActionsBar: boolean;
  floatingBottomDock?: boolean;
  footerTheme: 'light' | 'dark';
  fontPairing: NonNullable<WebsiteConfig['fontPairing']>;
  buttonStyle: NonNullable<WebsiteConfig['buttonStyle']>;
  cardStyle: NonNullable<WebsiteConfig['cardStyle']>;
}

export const WEBSITE_TEMPLATES: WebsiteTemplateDefinition[] = [
  {
    id: 'glow_beauty',
    name: 'GlowBeauty Studio',
    tagline: 'Warm cream canvas, verified artist portrait badge, dark slate quick actions & gold highlights.',
    previewImage: '/assets/aistudio/image_63494215.png',
    recommendedFor: ['beauty_salon', 'hair_salon', 'other'],
    audienceFit: 'all',
    bestForLabel: 'Salons & Solo Makeup Artists',
    themeMode: 'light',
    primaryColor: '#272a2f',
    secondaryColor: '#f3ede5',
    accentColor: '#3b3f46',
    accentSecondaryColor: '#272a2f',
    accentTextColor: '#facc15',
    bgColor: '#f7f3ed',
    surfaceColor: '#ffffff',
    mutedTextColor: '#6b7280',
    heroLayout: 'card_sheet',
    serviceLayout: 'rows',
    quickActionsBar: true,
    footerTheme: 'dark',
    fontPairing: 'modern',
    buttonStyle: 'rounded',
    cardStyle: 'soft',
  },
  {
    id: 'salon_manifest',
    name: 'Salon Manifest',
    tagline: 'Crisp white sheet over full-bleed hero photo with forest emerald accents & lime-bordered service rows.',
    previewImage: '/assets/aistudio/image_e2bd1393.png',
    recommendedFor: ['hair_salon', 'spa', 'beauty_salon'],
    audienceFit: 'business',
    bestForLabel: 'Hair Salons & Wellness Studios',
    themeMode: 'light',
    primaryColor: '#0b1526',
    secondaryColor: '#f2f7ec',
    accentColor: '#006e51',
    accentSecondaryColor: '#058c65',
    accentTextColor: '#ffffff',
    bgColor: '#ffffff',
    surfaceColor: '#f8fbf5',
    mutedTextColor: '#52606d',
    heroLayout: 'card_sheet',
    serviceLayout: 'rows',
    quickActionsBar: true,
    footerTheme: 'dark',
    fontPairing: 'modern',
    buttonStyle: 'pill',
    cardStyle: 'bordered',
  },
  {
    id: 'sunset_beauty',
    name: 'Sunset Glow',
    tagline: 'Bright studio layout with warm orange-coral gradient CTAs, circular icon strip & specialist carousel.',
    previewImage: '/assets/aistudio/image_a76a5589.png',
    recommendedFor: ['beauty_salon', 'hair_salon', 'nail_studio'],
    audienceFit: 'business',
    bestForLabel: 'Beauty & Bridal Salons',
    themeMode: 'light',
    primaryColor: '#1f2937',
    secondaryColor: '#fff7ed',
    accentColor: '#ff7a18',
    accentSecondaryColor: '#ff4d6d',
    accentTextColor: '#ffffff',
    bgColor: '#ffffff',
    surfaceColor: '#ffffff',
    mutedTextColor: '#64748b',
    heroLayout: 'full_cover',
    serviceLayout: 'cards',
    quickActionsBar: true,
    footerTheme: 'dark',
    fontPairing: 'modern',
    buttonStyle: 'pill',
    cardStyle: 'soft',
  },
  {
    id: 'pro_barber_dark',
    name: 'Pro Barber Noir',
    tagline: 'High-contrast matte obsidian dark theme with electric yellow CTAs & sleek toggle-style service menu.',
    previewImage: '/assets/aistudio/image_a08bfda7.png',
    recommendedFor: ['barbershop', 'other'],
    audienceFit: 'all',
    bestForLabel: 'Barbershops & Independent Barbers',
    themeMode: 'dark',
    primaryColor: '#fafafa',
    secondaryColor: '#161618',
    accentColor: '#facc15',
    accentSecondaryColor: '#eab308',
    accentTextColor: '#0b0b0c',
    bgColor: '#0c0c0e',
    surfaceColor: '#18181b',
    mutedTextColor: '#a1a1aa',
    heroLayout: 'card_sheet',
    serviceLayout: 'toggle_list',
    quickActionsBar: false,
    footerTheme: 'dark',
    fontPairing: 'bold',
    buttonStyle: 'rounded',
    cardStyle: 'bordered',
  },
  {
    id: 'bond_navy',
    name: 'Bond Executive',
    tagline: 'Tailored white editorial storefront with classic navy highlights, 5 quick-action icons & specialist grid.',
    previewImage: '/assets/aistudio/image_2e02d90e.png',
    recommendedFor: ['hair_salon', 'barbershop', 'beauty_salon'],
    audienceFit: 'business',
    bestForLabel: 'Multi-Branch & Executive Salons',
    themeMode: 'light',
    primaryColor: '#1e3a5f',
    secondaryColor: '#f1f5f9',
    accentColor: '#1e3a5f',
    accentSecondaryColor: '#0f2744',
    accentTextColor: '#ffffff',
    bgColor: '#ffffff',
    surfaceColor: '#f8fafc',
    mutedTextColor: '#475569',
    heroLayout: 'full_cover',
    serviceLayout: 'rows',
    quickActionsBar: true,
    footerTheme: 'dark',
    fontPairing: 'modern',
    buttonStyle: 'rounded',
    cardStyle: 'bordered',
  },
  {
    id: 'viva_looks',
    name: 'VivaLooks Blush',
    tagline: 'Soft rose blush accents, airy rounded cards, Open status badge & calming gallery-first flow.',
    previewImage: '/assets/aistudio/image_0dc08d0c.png',
    recommendedFor: ['spa', 'hair_salon', 'nail_studio', 'beauty_salon'],
    audienceFit: 'all',
    bestForLabel: 'Spas, Hair & Self-Care Studios',
    themeMode: 'light',
    primaryColor: '#1f1c1d',
    secondaryColor: '#fdf2f2',
    accentColor: '#c98888',
    accentSecondaryColor: '#b56e6e',
    accentTextColor: '#ffffff',
    bgColor: '#ffffff',
    surfaceColor: '#fcf8f8',
    mutedTextColor: '#6b6466',
    heroLayout: 'full_cover',
    serviceLayout: 'cards',
    quickActionsBar: true,
    footerTheme: 'dark',
    fontPairing: 'modern',
    buttonStyle: 'pill',
    cardStyle: 'soft',
  },
  {
    id: 'lotus_pink',
    name: 'Lotus Pink',
    tagline: 'Bright feminine canvas with hot rose pink CTAs, pale pink highlight strip & visual 2-column menu.',
    previewImage: '/assets/aistudio/image_3b4c0585.png',
    recommendedFor: ['beauty_salon', 'nail_studio', 'spa'],
    audienceFit: 'all',
    bestForLabel: 'Beauty Bars & Nail Studios',
    themeMode: 'light',
    primaryColor: '#1e1b24',
    secondaryColor: '#fdf2f8',
    accentColor: '#ec2578',
    accentSecondaryColor: '#db2777',
    accentTextColor: '#ffffff',
    bgColor: '#ffffff',
    surfaceColor: '#fff9fc',
    mutedTextColor: '#6b5e68',
    heroLayout: 'split',
    serviceLayout: 'cards',
    quickActionsBar: false,
    footerTheme: 'dark',
    fontPairing: 'modern',
    buttonStyle: 'pill',
    cardStyle: 'soft',
  },
  {
    id: 'gold_atelier',
    name: 'Gold Atelier',
    tagline: 'Pitch-black luxury grooming house with antique gold accents & crisp hairline radio-list service menu.',
    previewImage: '/assets/aistudio/image_d24daf46.png',
    recommendedFor: ['barbershop', 'other'],
    audienceFit: 'all',
    bestForLabel: 'Luxury Barbers & Solo Fade Artists',
    themeMode: 'dark',
    primaryColor: '#f5f5f4',
    secondaryColor: '#121210',
    accentColor: '#d4af37',
    accentSecondaryColor: '#b89123',
    accentTextColor: '#0b0b0b',
    bgColor: '#090909',
    surfaceColor: '#141413',
    mutedTextColor: '#a8a29e',
    heroLayout: 'full_cover',
    serviceLayout: 'toggle_list',
    quickActionsBar: true,
    footerTheme: 'dark',
    fontPairing: 'editorial',
    buttonStyle: 'sharp',
    cardStyle: 'flat',
  },
  {
    id: 'terracotta_care',
    name: 'Terracotta Care',
    tagline: 'Warm white canvas, burnt terracotta pill buttons, clear opening hours table & floating dark nav dock.',
    previewImage: '/assets/aistudio/image_717d1faa.png',
    recommendedFor: ['barbershop', 'spa', 'hair_salon'],
    audienceFit: 'business',
    bestForLabel: 'Grooming Lounges & Unisex Spas',
    themeMode: 'light',
    primaryColor: '#111827',
    secondaryColor: '#fff6f1',
    accentColor: '#e67340',
    accentSecondaryColor: '#d95d2b',
    accentTextColor: '#ffffff',
    bgColor: '#fffcfb',
    surfaceColor: '#ffffff',
    mutedTextColor: '#6b7280',
    heroLayout: 'card_sheet',
    serviceLayout: 'rows',
    quickActionsBar: true,
    floatingBottomDock: true,
    footerTheme: 'dark',
    fontPairing: 'modern',
    buttonStyle: 'pill',
    cardStyle: 'soft',
  },
  {
    id: 'magenta_express',
    name: 'Magenta Express',
    tagline: 'Fast, scannable multi-service catalog with vibrant fuchsia Book Now buttons & multi-item summary.',
    previewImage: '/assets/aistudio/image_0faed8b2.png',
    recommendedFor: ['hair_salon', 'nail_studio', 'beauty_salon'],
    audienceFit: 'business',
    bestForLabel: 'High-Volume Salons & Nail Bars',
    themeMode: 'light',
    primaryColor: '#111827',
    secondaryColor: '#fff0f8',
    accentColor: '#e60099',
    accentSecondaryColor: '#c80085',
    accentTextColor: '#ffffff',
    bgColor: '#ffffff',
    surfaceColor: '#ffffff',
    mutedTextColor: '#64748b',
    heroLayout: 'split',
    serviceLayout: 'rows',
    quickActionsBar: false,
    footerTheme: 'dark',
    fontPairing: 'modern',
    buttonStyle: 'rounded',
    cardStyle: 'soft',
  },
  {
    id: 'urban_gold_dark',
    name: 'Urban Gold',
    tagline: 'Midnight slate dark mode with canary gold action buttons, artist showcase & horizontal quick-book rows.',
    previewImage: '/assets/aistudio/image_782ea15b.png',
    recommendedFor: ['barbershop', 'hair_salon', 'other'],
    audienceFit: 'all',
    bestForLabel: 'Urban Studios & Independent Stylists',
    themeMode: 'dark',
    primaryColor: '#f8fafc',
    secondaryColor: '#161a22',
    accentColor: '#facc15',
    accentSecondaryColor: '#eab308',
    accentTextColor: '#111317',
    bgColor: '#111317',
    surfaceColor: '#1b1f27',
    mutedTextColor: '#9ca3af',
    heroLayout: 'split',
    serviceLayout: 'rows',
    quickActionsBar: true,
    footerTheme: 'dark',
    fontPairing: 'bold',
    buttonStyle: 'rounded',
    cardStyle: 'bordered',
  },
  {
    id: 'lavender_studio',
    name: 'Lavender Studio',
    tagline: 'Soft cloud-lavender aesthetic with periwinkle indigo accents, tall floating cards & solo-artist focus.',
    previewImage: '/assets/aistudio/image_01ba420f.png',
    recommendedFor: ['hair_salon', 'beauty_salon', 'spa', 'other'],
    audienceFit: 'individual',
    bestForLabel: 'Independent Stylists & Makeup Pros',
    themeMode: 'light',
    primaryColor: '#1e1f32',
    secondaryColor: '#eef0ff',
    accentColor: '#6366f1',
    accentSecondaryColor: '#818cf8',
    accentTextColor: '#ffffff',
    bgColor: '#f6f7fd',
    surfaceColor: '#ffffff',
    mutedTextColor: '#646880',
    heroLayout: 'centered_editorial',
    serviceLayout: 'cards',
    quickActionsBar: true,
    footerTheme: 'dark',
    fontPairing: 'modern',
    buttonStyle: 'pill',
    cardStyle: 'soft',
  },
  {
    id: 'modern_salon',
    name: 'Modern Salon',
    tagline: 'Clean editorial header, warm cream section banners, photo-led cards.',
    recommendedFor: ['hair_salon', 'beauty_salon'],
    audienceFit: 'business',
    bestForLabel: 'Classic Hair Salons',
    themeMode: 'light',
    primaryColor: '#0b1526',
    secondaryColor: '#fdf4ee',
    accentColor: '#e11d48',
    accentTextColor: '#ffffff',
    bgColor: '#ffffff',
    surfaceColor: '#ffffff',
    mutedTextColor: '#64748b',
    heroLayout: 'split',
    serviceLayout: 'cards',
    quickActionsBar: false,
    footerTheme: 'dark',
    fontPairing: 'modern',
    buttonStyle: 'pill',
    cardStyle: 'soft',
  },
  {
    id: 'luxury_beauty',
    name: 'Luxury Beauty Studio',
    tagline: 'Refined plum & champagne palette with high-contrast serif headings.',
    recommendedFor: ['beauty_salon', 'spa'],
    audienceFit: 'business',
    bestForLabel: 'Luxury Spas & Salons',
    themeMode: 'light',
    primaryColor: '#1f1621',
    secondaryColor: '#faf5f2',
    accentColor: '#702b50',
    accentTextColor: '#ffffff',
    bgColor: '#fffdfb',
    surfaceColor: '#ffffff',
    mutedTextColor: '#6b5c6d',
    heroLayout: 'split',
    serviceLayout: 'cards',
    quickActionsBar: false,
    footerTheme: 'dark',
    fontPairing: 'editorial',
    buttonStyle: 'rounded',
    cardStyle: 'bordered',
  },
  {
    id: 'barbershop',
    name: 'Professional Barbershop',
    tagline: 'Sharp ink typography with bold emerald highlights and fast queue actions.',
    recommendedFor: ['barbershop'],
    audienceFit: 'all',
    bestForLabel: 'Barbershops & Walk-in Queues',
    themeMode: 'light',
    primaryColor: '#0b1526',
    secondaryColor: '#f1f5f9',
    accentColor: '#006e51',
    accentTextColor: '#ffffff',
    bgColor: '#ffffff',
    surfaceColor: '#ffffff',
    mutedTextColor: '#475569',
    heroLayout: 'split',
    serviceLayout: 'cards',
    quickActionsBar: false,
    footerTheme: 'dark',
    fontPairing: 'bold',
    buttonStyle: 'rounded',
    cardStyle: 'bordered',
  },
  {
    id: 'nail_studio',
    name: 'Nail & Beauty Studio',
    tagline: 'Bright minimalist canvas built for crisp close-up transformation photos.',
    recommendedFor: ['nail_studio'],
    audienceFit: 'all',
    bestForLabel: 'Nail Studios & Lash Bars',
    themeMode: 'light',
    primaryColor: '#1e1b2e',
    secondaryColor: '#fdf2f8',
    accentColor: '#be185d',
    accentTextColor: '#ffffff',
    bgColor: '#ffffff',
    surfaceColor: '#ffffff',
    mutedTextColor: '#64748b',
    heroLayout: 'split',
    serviceLayout: 'cards',
    quickActionsBar: false,
    footerTheme: 'dark',
    fontPairing: 'minimal',
    buttonStyle: 'pill',
    cardStyle: 'soft',
  },
  {
    id: 'independent_stylist',
    name: 'Independent Stylist',
    tagline: 'Personal portfolio layout spotlighting signature work and direct booking.',
    recommendedFor: ['other', 'hair_salon', 'barbershop'],
    audienceFit: 'individual',
    bestForLabel: 'Solo Artists & Freelancers',
    themeMode: 'light',
    primaryColor: '#1c1917',
    secondaryColor: '#f5f0ea',
    accentColor: '#b45309',
    accentTextColor: '#ffffff',
    bgColor: '#ffffff',
    surfaceColor: '#faf8f5',
    mutedTextColor: '#57534e',
    heroLayout: 'centered_editorial',
    serviceLayout: 'rows',
    quickActionsBar: true,
    footerTheme: 'dark',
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
  if (category === 'barbershop') return 'pro_barber_dark';
  if (category === 'nail_studio') return 'lotus_pink';
  if (category === 'spa') return 'viva_looks';
  if (category === 'other') return 'lavender_studio';
  if (category === 'beauty_salon') return 'glow_beauty';
  return 'salon_manifest';
}

export function getWebsiteTemplateById(id?: string): WebsiteTemplateDefinition {
  return WEBSITE_TEMPLATES.find((t) => t.id === id) ?? WEBSITE_TEMPLATES[0];
}

export function applyWebsiteTemplateTokens(
  prev: WebsiteConfig,
  tplId: WebsiteTemplateId,
): WebsiteConfig {
  const tpl = getWebsiteTemplateById(tplId);
  return {
    ...prev,
    templateId: tpl.id,
    primaryColor: tpl.primaryColor,
    secondaryColor: tpl.secondaryColor,
    accentColor: tpl.accentColor,
    accentSecondaryColor: tpl.accentSecondaryColor ?? tpl.accentColor,
    accentTextColor: tpl.accentTextColor,
    bgColor: tpl.bgColor,
    surfaceColor: tpl.surfaceColor,
    mutedTextColor: tpl.mutedTextColor,
    themeMode: tpl.themeMode,
    heroLayout: tpl.heroLayout,
    serviceLayout: tpl.serviceLayout,
    quickActionsBar: tpl.quickActionsBar,
    footerTheme: tpl.footerTheme,
    fontPairing: tpl.fontPairing,
    buttonStyle: tpl.buttonStyle,
    cardStyle: tpl.cardStyle,
  };
}

export function buildDefaultWebsiteConfig(business: Partial<BusinessRecord>): WebsiteConfig {
  const category = business.category ?? 'hair_salon';
  const tplId = getDefaultTemplateForCategory(category);
  const tpl = getWebsiteTemplateById(tplId);
  return {
    templateId: tpl.id,
    websiteTitle: business.name ?? '',
    primaryColor: tpl.primaryColor,
    secondaryColor: tpl.secondaryColor,
    accentColor: business.brandColor || tpl.accentColor,
    accentSecondaryColor: tpl.accentSecondaryColor ?? tpl.accentColor,
    accentTextColor: tpl.accentTextColor,
    bgColor: tpl.bgColor,
    surfaceColor: tpl.surfaceColor,
    mutedTextColor: tpl.mutedTextColor,
    themeMode: tpl.themeMode,
    heroLayout: tpl.heroLayout,
    serviceLayout: tpl.serviceLayout,
    quickActionsBar: tpl.quickActionsBar,
    audienceType: business.category === 'other' ? 'individual' : 'business',
    fontPairing: tpl.fontPairing,
    buttonStyle: tpl.buttonStyle,
    cardStyle: tpl.cardStyle,
    heroCollageEnabled: true,
    homepageServicesCount: 10,
    homepageProductsCount: 8,
    footerTheme: tpl.footerTheme,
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
  const tpl = config?.templateId ? getWebsiteTemplateById(config.templateId) : undefined;
  const base = buildDefaultWebsiteConfig({ category, brandColor });
  if (!config) return base;
  return {
    ...base,
    ...(tpl
      ? {
          themeMode: tpl.themeMode,
          surfaceColor: tpl.surfaceColor,
          mutedTextColor: tpl.mutedTextColor,
          accentTextColor: tpl.accentTextColor,
          heroLayout: tpl.heroLayout,
          serviceLayout: tpl.serviceLayout,
          quickActionsBar: tpl.quickActionsBar,
          footerTheme: tpl.footerTheme,
        }
      : {}),
    ...config,
    accentColor: config.accentColor || brandColor || tpl?.accentColor || base.accentColor,
    accentTextColor: config.accentTextColor || tpl?.accentTextColor || '#ffffff',
    themeMode: config.themeMode || tpl?.themeMode || 'light',
    surfaceColor: config.surfaceColor || tpl?.surfaceColor || '#ffffff',
    mutedTextColor: config.mutedTextColor || tpl?.mutedTextColor || '#64748b',
    heroLayout: config.heroLayout || tpl?.heroLayout || 'split',
    serviceLayout: config.serviceLayout || tpl?.serviceLayout || 'cards',
    quickActionsBar: config.quickActionsBar ?? tpl?.quickActionsBar ?? false,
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
