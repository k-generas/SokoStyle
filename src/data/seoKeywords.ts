export type KeywordAudience = 'customer' | 'business_owner';

export type KeywordIntent =
  | 'local_discovery'
  | 'service_discovery'
  | 'price_research'
  | 'appointment_booking'
  | 'business_software_research'
  | 'problem_solving'
  | 'business_education'
  | 'product_discovery'
  | 'brand_discovery';

export type KeywordGroupId =
  | 'G1_GENERAL_DISCOVERY'
  | 'G2_BEAUTY_SERVICES'
  | 'G3_NAIL_BEAUTY_WELLNESS'
  | 'G4_PRICE_RESEARCH'
  | 'G5_BOOKING_CONVENIENCE'
  | 'G6_LOCATION_SPECIFIC'
  | 'G7_BUSINESS_MANAGEMENT'
  | 'G8_APPOINTMENT_QUEUE'
  | 'G9_STAFF_CUSTOMER'
  | 'G10_SALES_INVENTORY_GROWTH';

export type KeywordPageType =
  | 'marketplace'
  | 'category'
  | 'service_discovery'
  | 'pricing_discovery'
  | 'booking_discovery'
  | 'location'
  | 'business_hub'
  | 'business_feature'
  | 'guide';

export type KeywordPageStatus = 'published' | 'dynamic_data_gated' | 'draft';

export interface SeoKeywordRecord {
  id: string;
  keyword: string;
  groupId: KeywordGroupId;
  groupLabel: string;
  intent: KeywordIntent;
  audience: KeywordAudience;
  location: string;
  language: 'en' | 'rw' | 'fr';
  pageType: KeywordPageType;
  destinationUrl: string;
  tier: 'primary' | 'secondary';
  relatedKeywords: string[];
  /** Populated ONLY from verified Google Search Console / keyword API data. Never fabricated. */
  searchDemand: number | null;
  competition: string | null;
  rankingPosition: number | null;
  impressions: number | null;
  clicks: number | null;
  ctr: number | null;
  conversions: number | null;
  pageStatus: KeywordPageStatus;
  lastAuditDate: string;
}

const AUDIT_DATE = '2026-12-28';

export const KEYWORD_GROUP_LABELS: Record<KeywordGroupId, string> = {
  G1_GENERAL_DISCOVERY: 'Group 1: General Salon & Barber Discovery',
  G2_BEAUTY_SERVICES: 'Group 2: Specific Beauty Services',
  G3_NAIL_BEAUTY_WELLNESS: 'Group 3: Nail, Beauty & Wellness Services',
  G4_PRICE_RESEARCH: 'Group 4: Price-Related Searches',
  G5_BOOKING_CONVENIENCE: 'Group 5: Booking & Convenience Searches',
  G6_LOCATION_SPECIFIC: 'Group 6: Location-Specific Searches',
  G7_BUSINESS_MANAGEMENT: 'Group 7: Business Management Problems',
  G8_APPOINTMENT_QUEUE: 'Group 8: Appointment & Queue Problems',
  G9_STAFF_CUSTOMER: 'Group 9: Staff & Customer Management',
  G10_SALES_INVENTORY_GROWTH: 'Group 10: Sales, Inventory, Websites & Growth',
};

type RawKw = [
  number,
  string,
  KeywordGroupId,
  KeywordIntent,
  KeywordAudience,
  string,
  KeywordPageType,
  string,
  'primary' | 'secondary',
  KeywordPageStatus?,
];

const RAW_KEYWORDS: RawKw[] = [
  // GROUP 1: GENERAL SALON AND BARBER DISCOVERY (1–10)
  [1, 'Best hair salons in Kigali', 'G1_GENERAL_DISCOVERY', 'local_discovery', 'customer', 'Kigali', 'category', '/categories/hair-salons', 'primary'],
  [2, 'Best barbershops in Kigali', 'G1_GENERAL_DISCOVERY', 'local_discovery', 'customer', 'Kigali', 'category', '/categories/barbershops', 'primary'],
  [3, 'Beauty salons near me', 'G1_GENERAL_DISCOVERY', 'local_discovery', 'customer', 'Rwanda', 'category', '/categories/beauty-salons', 'primary'],
  [4, 'Barbers near me', 'G1_GENERAL_DISCOVERY', 'local_discovery', 'customer', 'Rwanda', 'category', '/categories/barbershops', 'secondary'],
  [5, 'Hair salons near me', 'G1_GENERAL_DISCOVERY', 'local_discovery', 'customer', 'Rwanda', 'category', '/categories/hair-salons', 'secondary'],
  [6, 'Best beauty salon in Rwanda', 'G1_GENERAL_DISCOVERY', 'local_discovery', 'customer', 'Rwanda', 'category', '/categories/beauty-salons', 'secondary'],
  [7, 'Best barber in Rwanda', 'G1_GENERAL_DISCOVERY', 'local_discovery', 'customer', 'Rwanda', 'category', '/categories/barbershops', 'secondary'],
  [8, 'Hairdressers in Kigali', 'G1_GENERAL_DISCOVERY', 'local_discovery', 'customer', 'Kigali', 'marketplace', '/explore', 'primary'],
  [9, 'Professional hairstylists in Kigali', 'G1_GENERAL_DISCOVERY', 'local_discovery', 'customer', 'Kigali', 'marketplace', '/explore', 'secondary'],
  [10, 'Affordable salons in Kigali', 'G1_GENERAL_DISCOVERY', 'price_research', 'customer', 'Kigali', 'marketplace', '/explore', 'secondary'],

  // GROUP 2: SPECIFIC BEAUTY SERVICES (11–20)
  [11, 'Hair braiding in Kigali', 'G2_BEAUTY_SERVICES', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/hair-braiding', 'primary'],
  [12, 'Box braids in Kigali', 'G2_BEAUTY_SERVICES', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/box-braids', 'primary'],
  [13, 'Knotless braids in Kigali', 'G2_BEAUTY_SERVICES', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/knotless-braids', 'primary'],
  [14, 'Hair extensions in Kigali', 'G2_BEAUTY_SERVICES', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/hair-extensions', 'primary'],
  [15, 'Hair treatment in Kigali', 'G2_BEAUTY_SERVICES', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/hair-treatment', 'primary'],
  [16, 'Hair coloring salons in Kigali', 'G2_BEAUTY_SERVICES', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/hair-coloring', 'primary'],
  [17, "Men's haircut in Kigali", 'G2_BEAUTY_SERVICES', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/mens-haircut', 'primary'],
  [18, 'Skin fade barber in Kigali', 'G2_BEAUTY_SERVICES', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/skin-fade', 'primary'],
  [19, 'Beard trimming in Kigali', 'G2_BEAUTY_SERVICES', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/beard-trimming', 'primary'],
  [20, "Children's haircut in Kigali", 'G2_BEAUTY_SERVICES', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/childrens-haircut', 'primary'],

  // GROUP 3: NAIL, BEAUTY AND WELLNESS SERVICES (21–30)
  [21, 'Nail salons in Kigali', 'G3_NAIL_BEAUTY_WELLNESS', 'local_discovery', 'customer', 'Kigali', 'category', '/categories/nail-studios', 'primary'],
  [22, 'Manicure and pedicure in Kigali', 'G3_NAIL_BEAUTY_WELLNESS', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/manicure-pedicure', 'primary'],
  [23, 'Gel nails in Kigali', 'G3_NAIL_BEAUTY_WELLNESS', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/gel-nails', 'primary'],
  [24, 'Acrylic nails in Kigali', 'G3_NAIL_BEAUTY_WELLNESS', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/acrylic-nails', 'primary'],
  [25, 'Makeup artists in Kigali', 'G3_NAIL_BEAUTY_WELLNESS', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/makeup', 'primary'],
  [26, 'Professional makeup services in Kigali', 'G3_NAIL_BEAUTY_WELLNESS', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/makeup', 'secondary'],
  [27, 'Eyebrow shaping in Kigali', 'G3_NAIL_BEAUTY_WELLNESS', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/eyebrow-shaping', 'primary'],
  [28, 'Eyelash extensions in Kigali', 'G3_NAIL_BEAUTY_WELLNESS', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/eyelash-extensions', 'primary'],
  [29, 'Facial treatment in Kigali', 'G3_NAIL_BEAUTY_WELLNESS', 'service_discovery', 'customer', 'Kigali', 'service_discovery', '/services/facial-treatment', 'primary'],
  [30, 'Massage and spa services in Kigali', 'G3_NAIL_BEAUTY_WELLNESS', 'local_discovery', 'customer', 'Kigali', 'category', '/categories/spas', 'primary'],

  // GROUP 4: PRICE-RELATED SEARCHES (31–40)
  [31, 'Affordable haircut in Kigali', 'G4_PRICE_RESEARCH', 'price_research', 'customer', 'Kigali', 'pricing_discovery', '/services/mens-haircut', 'secondary'],
  [32, 'Hair braiding prices in Kigali', 'G4_PRICE_RESEARCH', 'price_research', 'customer', 'Kigali', 'pricing_discovery', '/services/hair-braiding', 'secondary'],
  [33, 'How much does box braiding cost in Kigali?', 'G4_PRICE_RESEARCH', 'price_research', 'customer', 'Kigali', 'pricing_discovery', '/services/box-braids', 'secondary'],
  [34, 'Barber prices in Kigali', 'G4_PRICE_RESEARCH', 'price_research', 'customer', 'Kigali', 'pricing_discovery', '/categories/barbershops', 'secondary'],
  [35, "Men's haircut prices in Rwanda", 'G4_PRICE_RESEARCH', 'price_research', 'customer', 'Rwanda', 'pricing_discovery', '/services/mens-haircut', 'secondary'],
  [36, 'Nail prices in Kigali', 'G4_PRICE_RESEARCH', 'price_research', 'customer', 'Kigali', 'pricing_discovery', '/categories/nail-studios', 'secondary'],
  [37, 'Manicure prices in Kigali', 'G4_PRICE_RESEARCH', 'price_research', 'customer', 'Kigali', 'pricing_discovery', '/services/manicure-pedicure', 'secondary'],
  [38, 'Affordable beauty salons in Kigali', 'G4_PRICE_RESEARCH', 'price_research', 'customer', 'Kigali', 'pricing_discovery', '/categories/beauty-salons', 'secondary'],
  [39, 'Salon services and prices in Kigali', 'G4_PRICE_RESEARCH', 'price_research', 'customer', 'Kigali', 'pricing_discovery', '/services', 'primary'],
  [40, 'Best affordable spa in Kigali', 'G4_PRICE_RESEARCH', 'price_research', 'customer', 'Kigali', 'pricing_discovery', '/categories/spas', 'secondary'],

  // GROUP 5: BOOKING AND CONVENIENCE SEARCHES (41–50)
  [41, 'Book a haircut online in Kigali', 'G5_BOOKING_CONVENIENCE', 'appointment_booking', 'customer', 'Kigali', 'booking_discovery', '/explore?mode=book', 'primary'],
  [42, 'Book a salon appointment in Kigali', 'G5_BOOKING_CONVENIENCE', 'appointment_booking', 'customer', 'Kigali', 'booking_discovery', '/explore?mode=book', 'secondary'],
  [43, 'Book a barber online', 'G5_BOOKING_CONVENIENCE', 'appointment_booking', 'customer', 'Rwanda', 'booking_discovery', '/categories/barbershops', 'secondary'],
  [44, 'Salon appointments near me', 'G5_BOOKING_CONVENIENCE', 'appointment_booking', 'customer', 'Rwanda', 'booking_discovery', '/explore?mode=book', 'secondary'],
  [45, 'Hair salon open today in Kigali', 'G5_BOOKING_CONVENIENCE', 'appointment_booking', 'customer', 'Kigali', 'booking_discovery', '/explore?open=now', 'primary'],
  [46, 'Barbershop open now near me', 'G5_BOOKING_CONVENIENCE', 'appointment_booking', 'customer', 'Rwanda', 'booking_discovery', '/explore?open=now', 'secondary'],
  [47, 'Salon that accepts walk-ins in Kigali', 'G5_BOOKING_CONVENIENCE', 'appointment_booking', 'customer', 'Kigali', 'booking_discovery', '/explore?mode=walkin', 'primary'],
  [48, 'Book a nail appointment online', 'G5_BOOKING_CONVENIENCE', 'appointment_booking', 'customer', 'Rwanda', 'booking_discovery', '/categories/nail-studios', 'secondary'],
  [49, 'Find a hairstylist available today', 'G5_BOOKING_CONVENIENCE', 'appointment_booking', 'customer', 'Rwanda', 'booking_discovery', '/explore?open=now', 'secondary'],
  [50, 'Salon with online booking in Kigali', 'G5_BOOKING_CONVENIENCE', 'appointment_booking', 'customer', 'Kigali', 'booking_discovery', '/explore?mode=book', 'secondary'],

  // GROUP 6: LOCATION-SPECIFIC SEARCHES (51–60) — dynamic_data_gated until real businesses exist
  [51, 'Hair salons in Nyarugenge', 'G6_LOCATION_SPECIFIC', 'local_discovery', 'customer', 'Nyarugenge', 'location', '/locations/nyarugenge/hair-salons', 'primary', 'dynamic_data_gated'],
  [52, 'Barbershops in Nyarugenge', 'G6_LOCATION_SPECIFIC', 'local_discovery', 'customer', 'Nyarugenge', 'location', '/locations/nyarugenge/barbershops', 'primary', 'dynamic_data_gated'],
  [53, 'Hair salons in Gasabo', 'G6_LOCATION_SPECIFIC', 'local_discovery', 'customer', 'Gasabo', 'location', '/locations/gasabo/hair-salons', 'primary', 'dynamic_data_gated'],
  [54, 'Barbershops in Gasabo', 'G6_LOCATION_SPECIFIC', 'local_discovery', 'customer', 'Gasabo', 'location', '/locations/gasabo/barbershops', 'primary', 'dynamic_data_gated'],
  [55, 'Beauty salons in Kicukiro', 'G6_LOCATION_SPECIFIC', 'local_discovery', 'customer', 'Kicukiro', 'location', '/locations/kicukiro/beauty-salons', 'primary', 'dynamic_data_gated'],
  [56, 'Nail salons in Remera', 'G6_LOCATION_SPECIFIC', 'local_discovery', 'customer', 'Remera', 'location', '/locations/remera/nail-studios', 'primary', 'dynamic_data_gated'],
  [57, 'Barbers near Kimironko', 'G6_LOCATION_SPECIFIC', 'local_discovery', 'customer', 'Kimironko', 'location', '/locations/kimironko/barbershops', 'primary', 'dynamic_data_gated'],
  [58, 'Hair braiding in Nyamirambo', 'G6_LOCATION_SPECIFIC', 'local_discovery', 'customer', 'Nyamirambo', 'location', '/locations/nyamirambo', 'primary', 'dynamic_data_gated'],
  [59, 'Beauty salons near Kigali City Centre', 'G6_LOCATION_SPECIFIC', 'local_discovery', 'customer', 'Kigali City Centre', 'location', '/locations/kigali-city-centre/beauty-salons', 'primary', 'dynamic_data_gated'],
  [60, 'Best salons near [neighborhood]', 'G6_LOCATION_SPECIFIC', 'local_discovery', 'customer', 'Rwanda', 'location', '/locations', 'primary', 'published'],

  // GROUP 7: BUSINESS MANAGEMENT PROBLEMS (61–70)
  [61, 'Salon management software', 'G7_BUSINESS_MANAGEMENT', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/salon-management-software', 'primary'],
  [62, 'Best salon management system in Rwanda', 'G7_BUSINESS_MANAGEMENT', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/salon-management-software', 'secondary'],
  [63, 'Barbershop management software', 'G7_BUSINESS_MANAGEMENT', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/barbershop-management-software', 'primary'],
  [64, 'Beauty salon management software', 'G7_BUSINESS_MANAGEMENT', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/beauty-salon-management', 'primary'],
  [65, 'Spa management software', 'G7_BUSINESS_MANAGEMENT', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/spa-management', 'primary'],
  [66, 'Software to manage a hair salon', 'G7_BUSINESS_MANAGEMENT', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/salon-management-software', 'secondary'],
  [67, 'All-in-one salon management platform', 'G7_BUSINESS_MANAGEMENT', 'business_software_research', 'business_owner', 'Rwanda', 'business_hub', '/for-businesses', 'primary'],
  [68, 'Salon business management app', 'G7_BUSINESS_MANAGEMENT', 'business_software_research', 'business_owner', 'Rwanda', 'business_hub', '/for-businesses', 'secondary'],
  [69, 'How to manage a salon business', 'G7_BUSINESS_MANAGEMENT', 'business_education', 'business_owner', 'Rwanda', 'guide', '/resources/owner-guide', 'primary'],
  [70, 'Digital tools for beauty businesses in Rwanda', 'G7_BUSINESS_MANAGEMENT', 'business_software_research', 'business_owner', 'Rwanda', 'business_hub', '/for-businesses', 'secondary'],

  // GROUP 8: APPOINTMENT AND QUEUE PROBLEMS (71–80)
  [71, 'Salon appointment booking software', 'G8_APPOINTMENT_QUEUE', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/appointment-booking', 'primary'],
  [72, 'Online booking system for salons', 'G8_APPOINTMENT_QUEUE', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/appointment-booking', 'secondary'],
  [73, 'Barbershop booking software', 'G8_APPOINTMENT_QUEUE', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/appointment-booking', 'secondary'],
  [74, 'Software to manage salon appointments', 'G8_APPOINTMENT_QUEUE', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/appointment-booking', 'secondary'],
  [75, 'How to manage salon walk-in customers', 'G8_APPOINTMENT_QUEUE', 'problem_solving', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/queue-management', 'secondary'],
  [76, 'Barbershop queue management system', 'G8_APPOINTMENT_QUEUE', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/queue-management', 'primary'],
  [77, 'Salon waiting list management software', 'G8_APPOINTMENT_QUEUE', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/queue-management', 'secondary'],
  [78, 'How to reduce missed salon appointments', 'G8_APPOINTMENT_QUEUE', 'problem_solving', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/appointment-booking', 'secondary'],
  [79, 'Salon appointment reminder system', 'G8_APPOINTMENT_QUEUE', 'problem_solving', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/appointment-booking', 'secondary'],
  [80, 'Staff scheduling software for salons', 'G8_APPOINTMENT_QUEUE', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/staff-management', 'secondary'],

  // GROUP 9: STAFF AND CUSTOMER MANAGEMENT (81–90)
  [81, 'Salon staff management software', 'G9_STAFF_CUSTOMER', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/staff-management', 'primary'],
  [82, 'Barber commission tracking software', 'G9_STAFF_CUSTOMER', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/commission-management', 'primary'],
  [83, 'Software to calculate salon staff commissions', 'G9_STAFF_CUSTOMER', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/commission-management', 'secondary'],
  [84, 'Salon customer management system', 'G9_STAFF_CUSTOMER', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/customer-management', 'primary'],
  [85, 'Salon customer database software', 'G9_STAFF_CUSTOMER', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/customer-management', 'secondary'],
  [86, 'How to track customer visits in a salon', 'G9_STAFF_CUSTOMER', 'problem_solving', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/customer-management', 'secondary'],
  [87, 'Salon customer loyalty software', 'G9_STAFF_CUSTOMER', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/customer-management', 'secondary'],
  [88, 'How to manage salon employees', 'G9_STAFF_CUSTOMER', 'business_education', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/staff-management', 'secondary'],
  [89, 'Beauty business CRM software', 'G9_STAFF_CUSTOMER', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/customer-management', 'secondary'],
  [90, 'How to retain salon customers', 'G9_STAFF_CUSTOMER', 'business_education', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/business-growth', 'secondary'],

  // GROUP 10: SALES, INVENTORY, WEBSITES AND GROWTH (91–100)
  [91, 'Salon POS system in Rwanda', 'G10_SALES_INVENTORY_GROWTH', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/pos', 'primary'],
  [92, 'Barbershop payment tracking software', 'G10_SALES_INVENTORY_GROWTH', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/pos', 'secondary'],
  [93, 'Beauty salon inventory management software', 'G10_SALES_INVENTORY_GROWTH', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/inventory-management', 'primary'],
  [94, 'Salon stock management system', 'G10_SALES_INVENTORY_GROWTH', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/inventory-management', 'secondary'],
  [95, 'Salon online store builder', 'G10_SALES_INVENTORY_GROWTH', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/online-store', 'primary'],
  [96, 'Website builder for salons in Rwanda', 'G10_SALES_INVENTORY_GROWTH', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/website-builder', 'primary'],
  [97, 'How to create a website for a barbershop', 'G10_SALES_INVENTORY_GROWTH', 'business_education', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/website-builder', 'secondary'],
  [98, 'SEO for beauty salons in Rwanda', 'G10_SALES_INVENTORY_GROWTH', 'business_software_research', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/seo', 'primary'],
  [99, 'How to get more customers for a salon', 'G10_SALES_INVENTORY_GROWTH', 'business_education', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/business-growth', 'primary'],
  [100, 'How to grow a beauty salon business in Rwanda', 'G10_SALES_INVENTORY_GROWTH', 'business_education', 'business_owner', 'Rwanda', 'business_feature', '/for-businesses/business-growth', 'secondary'],
];

const relatedByDestination = new Map<string, string[]>();
for (const row of RAW_KEYWORDS) {
  const dest = row[7];
  const arr = relatedByDestination.get(dest) ?? [];
  arr.push(row[1]);
  relatedByDestination.set(dest, arr);
}

export const SEO_KEYWORDS_100: SeoKeywordRecord[] = RAW_KEYWORDS.map((row) => {
  const [num, keyword, groupId, intent, audience, location, pageType, destinationUrl, tier, status] = row;
  const peers = (relatedByDestination.get(destinationUrl) ?? []).filter((k) => k !== keyword).slice(0, 4);
  return {
    id: `KW-${String(num).padStart(3, '0')}`,
    keyword,
    groupId,
    groupLabel: KEYWORD_GROUP_LABELS[groupId],
    intent,
    audience,
    location,
    language: 'en',
    pageType,
    destinationUrl,
    tier,
    relatedKeywords: peers,
    searchDemand: null,
    competition: null,
    rankingPosition: null,
    impressions: null,
    clicks: null,
    ctr: null,
    conversions: null,
    pageStatus: status ?? 'published',
    lastAuditDate: AUDIT_DATE,
  };
});

export interface CannibalizationWarning {
  intentKey: string;
  keyword: string;
  competingUrls: string[];
  reason: string;
}

/**
 * Flags cases where multiple primary keywords with the same normalized intent + location
 * target different destination URLs, helping prevent internal keyword cannibalization.
 */
export function detectKeywordCannibalization(keywords: SeoKeywordRecord[] = SEO_KEYWORDS_100): CannibalizationWarning[] {
  const bucket = new Map<string, Map<string, string[]>>();
  for (const kw of keywords) {
    if (kw.tier !== 'primary') continue;
    const normalizedTopic = kw.keyword
      .toLowerCase()
      .replace(/^(best|top|how to|book a|find a)\s+/g, '')
      .replace(/\b(in kigali|in rwanda|near me|online|software|system|app|platform)\b/g, '')
      .replace(/[^a-z0-9\s]/g, '')
      .trim();
    const key = `${kw.audience}:${kw.intent}:${kw.location.toLowerCase()}:${normalizedTopic}`;
    const urlMap = bucket.get(key) ?? new Map<string, string[]>();
    const list = urlMap.get(kw.destinationUrl) ?? [];
    list.push(kw.keyword);
    urlMap.set(kw.destinationUrl, list);
    bucket.set(key, urlMap);
  }

  const warnings: CannibalizationWarning[] = [];
  for (const [key, urlMap] of bucket.entries()) {
    if (urlMap.size > 1) {
      const competingUrls = Array.from(urlMap.keys());
      const allKeywords = Array.from(urlMap.values()).flat();
      warnings.push({
        intentKey: key,
        keyword: allKeywords.join(' / '),
        competingUrls,
        reason: 'Multiple primary keywords share the same intent and location across different URLs.',
      });
    }
  }
  return warnings;
}

export interface DiscoveryCategoryDef {
  slug: string;
  businessCategory: 'barbershop' | 'hair_salon' | 'beauty_salon' | 'nail_studio' | 'spa';
  title: string;
  h1: string;
  shortLabel: string;
  metaTitle: string;
  metaDescription: string;
  intro: string;
  faq: Array<{ q: string; a: string }>;
}

export const DISCOVERY_CATEGORIES: DiscoveryCategoryDef[] = [
  {
    slug: 'barbershops',
    businessCategory: 'barbershop',
    title: 'Barbershops in Rwanda',
    h1: 'Barbershops in Kigali & Rwanda',
    shortLabel: 'Barbershops',
    metaTitle: 'Best Barbershops in Kigali & Rwanda — Prices & Live Queues | SokoStyle',
    metaDescription: 'Find real barbershops in Kigali and across Rwanda. Compare haircut and beard trim prices in RWF, check walk-in queues, or book a barber online.',
    intro: 'Browse active barbershops listed on SokoStyle with real RWF service menus, opening hours, walk-in queue access, and online appointment booking where enabled.',
    faq: [
      { q: 'Can I join a barbershop walk-in queue online?', a: 'Yes, where a barbershop enables live walk-in queues on SokoStyle, you can request a ticket code without creating an account first.' },
      { q: 'Are haircut prices shown in RWF?', a: 'Yes. Every listed barbershop displays the real RWF prices configured by the business owner, including starting-from or quotation rules where applicable.' },
    ],
  },
  {
    slug: 'hair-salons',
    businessCategory: 'hair_salon',
    title: 'Hair Salons in Rwanda',
    h1: 'Hair Salons in Kigali & Rwanda',
    shortLabel: 'Hair Salons',
    metaTitle: 'Best Hair Salons in Kigali & Rwanda — Braids, Styling & Prices | SokoStyle',
    metaDescription: 'Discover hair salons and professional hairstylists in Kigali and Rwanda. Browse real RWF prices, braiding portfolios, and book online.',
    intro: 'Explore hair salons offering braiding, extensions, wash and styling, treatments, and coloring with real portfolios and published RWF pricing.',
    faq: [
      { q: 'How do I check braiding or styling availability?', a: 'Open any salon storefront to view its active opening hours and choose an appointment slot if online booking is enabled.' },
      { q: 'Can I see real work before booking?', a: 'Yes. Salons that publish portfolio galleries display real photos with service and stylist details.' },
    ],
  },
  {
    slug: 'beauty-salons',
    businessCategory: 'beauty_salon',
    title: 'Beauty Salons in Rwanda',
    h1: 'Beauty Salons in Kigali & Rwanda',
    shortLabel: 'Beauty Salons',
    metaTitle: 'Beauty Salons in Kigali & Rwanda — Makeup, Skincare & Prices | SokoStyle',
    metaDescription: 'Compare beauty salons in Kigali and Rwanda for makeup, brows, lashes, skincare, and grooming. Real RWF prices and direct booking.',
    intro: 'Find registered beauty salons offering makeup, eyebrow shaping, lash extensions, skincare, and full grooming treatments across Rwanda.',
    faq: [
      { q: 'Do beauty salons require an account to book?', a: 'No. Customers can browse listings, check prices, and submit booking or queue requests directly using their name and phone number.' },
    ],
  },
  {
    slug: 'nail-studios',
    businessCategory: 'nail_studio',
    title: 'Nail Studios in Rwanda',
    h1: 'Nail Salons & Studios in Kigali & Rwanda',
    shortLabel: 'Nail Studios',
    metaTitle: 'Nail Salons in Kigali & Rwanda — Manicure, Pedicure & Gel Prices | SokoStyle',
    metaDescription: 'Discover nail studios in Kigali and Rwanda offering manicures, pedicures, gel nails, and acrylics with real RWF prices and online booking.',
    intro: 'Compare nail salons and technicians for manicures, pedicures, gel polish, and acrylic extensions using verified business listings.',
    faq: [
      { q: 'How are nail service prices set?', a: 'Each studio publishes its own real RWF pricing directly on SokoStyle. Some complex nail art services may show a starting-from price.' },
    ],
  },
  {
    slug: 'spas',
    businessCategory: 'spa',
    title: 'Spas & Wellness in Rwanda',
    h1: 'Massage & Spa Services in Kigali & Rwanda',
    shortLabel: 'Spas & Wellness',
    metaTitle: 'Massage & Spa Services in Kigali & Rwanda — Prices & Booking | SokoStyle',
    metaDescription: 'Find spas and wellness studios in Kigali and Rwanda for facials, massages, and relaxation treatments. Real RWF prices and direct booking.',
    intro: 'Browse day spas and wellness studios across Rwanda for facials, massage therapy, body treatments, and calm scheduled appointments.',
    faq: [
      { q: 'Should I book spa treatments in advance?', a: 'Most spas operate on timed appointments to prepare treatment rooms and therapists. Open any spa page to check its booking availability.' },
    ],
  },
];

export interface DiscoveryServiceDef {
  slug: string;
  label: string;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  intro: string;
  keywords: string[];
  matchTerms: string[];
  relatedCategorySlug: string;
}

export const DISCOVERY_SERVICES: DiscoveryServiceDef[] = [
  {
    slug: 'hair-braiding',
    label: 'Hair Braiding',
    h1: 'Hair Braiding in Kigali & Rwanda',
    metaTitle: 'Hair Braiding in Kigali — Real Prices & Salons | SokoStyle',
    metaDescription: 'Compare hair braiding salons and real RWF prices in Kigali and Rwanda. Browse portfolios and book online.',
    intro: 'Explore real salons in Rwanda listing hair braiding services, durations, and published RWF prices.',
    keywords: ['hair braiding', 'braids', 'cornrows'],
    matchTerms: ['braid', 'cornrow', 'tresse', 'ibisuko'],
    relatedCategorySlug: 'hair-salons',
  },
  {
    slug: 'box-braids',
    label: 'Box Braids',
    h1: 'Box Braids in Kigali & Rwanda',
    metaTitle: 'Box Braids in Kigali — Real Prices & Booking | SokoStyle',
    metaDescription: 'See how much box braids cost at real Kigali salons listed on SokoStyle. Compare real RWF pricing and book directly.',
    intro: 'See published box braid services, real RWF prices, and salon availability—no fabricated average prices.',
    keywords: ['box braids', 'box braiding'],
    matchTerms: ['box braid', 'braid'],
    relatedCategorySlug: 'hair-salons',
  },
  {
    slug: 'knotless-braids',
    label: 'Knotless Braids',
    h1: 'Knotless Braids in Kigali & Rwanda',
    metaTitle: 'Knotless Braids in Kigali — Salons & Real Prices | SokoStyle',
    metaDescription: 'Find Kigali hair salons offering knotless braids with published RWF prices, duration estimates, and portfolios.',
    intro: 'Discover salons offering knotless braiding with transparent RWF pricing set directly by each stylist.',
    keywords: ['knotless braids'],
    matchTerms: ['knotless', 'braid'],
    relatedCategorySlug: 'hair-salons',
  },
  {
    slug: 'hair-extensions',
    label: 'Hair Extensions',
    h1: 'Hair Extensions in Kigali & Rwanda',
    metaTitle: 'Hair Extensions in Kigali — Salons & RWF Prices | SokoStyle',
    metaDescription: 'Find salons offering weaves, installs, and hair extensions in Kigali with real pricing and online booking.',
    intro: 'Compare hair extension, weave, and install services listed by verified salons across Rwanda.',
    keywords: ['hair extensions', 'weave', 'install'],
    matchTerms: ['extension', 'weave', 'wig', 'install'],
    relatedCategorySlug: 'hair-salons',
  },
  {
    slug: 'hair-treatment',
    label: 'Hair Treatment',
    h1: 'Hair Treatment & Wash Care in Kigali',
    metaTitle: 'Hair Treatment in Kigali — Deep Conditioning & Prices | SokoStyle',
    metaDescription: 'Browse salons offering deep conditioning, scalp care, keratin, and wash treatments in Kigali with real RWF prices.',
    intro: 'Find hair treatment specialists across Rwanda offering wash, scalp care, steaming, and restorative treatments.',
    keywords: ['hair treatment', 'deep conditioning', 'scalp treatment'],
    matchTerms: ['treatment', 'wash', 'condition', 'steam', 'keratin', 'retwist'],
    relatedCategorySlug: 'hair-salons',
  },
  {
    slug: 'hair-coloring',
    label: 'Hair Coloring',
    h1: 'Hair Coloring Salons in Kigali & Rwanda',
    metaTitle: 'Hair Coloring Salons in Kigali — Dye, Highlights & Prices | SokoStyle',
    metaDescription: 'Discover hair coloring salons in Kigali for full color, highlights, and retouches with real RWF pricing.',
    intro: 'Browse salons listing hair coloring, dyeing, and highlight services with real durations and RWF prices.',
    keywords: ['hair coloring', 'hair dye', 'highlights'],
    matchTerms: ['color', 'colour', 'dye', 'highlight', 'tint'],
    relatedCategorySlug: 'hair-salons',
  },
  {
    slug: 'mens-haircut',
    label: "Men's Haircut",
    h1: "Men's Haircuts in Kigali & Rwanda",
    metaTitle: "Men's Haircut in Kigali — Real Barber Prices in RWF | SokoStyle",
    metaDescription: "Compare real men's haircut prices in RWF at barbershops across Kigali and Rwanda. Join a live queue or book online.",
    intro: "Find real barbershops offering men's haircuts, line-ups, and grooming with published RWF prices and queue status.",
    keywords: ["men's haircut", 'barber haircut'],
    matchTerms: ['haircut', 'cut', 'fade', 'trim', 'clipper', 'inyogosho'],
    relatedCategorySlug: 'barbershops',
  },
  {
    slug: 'skin-fade',
    label: 'Skin Fade',
    h1: 'Skin Fade Barbers in Kigali & Rwanda',
    metaTitle: 'Skin Fade Barber in Kigali — Prices & Walk-In Queues | SokoStyle',
    metaDescription: 'Find barbers offering clean skin fades, tapers, and line-ups in Kigali with real RWF prices.',
    intro: 'Compare barbershops listing skin fades, low/high tapers, and razor line-ups with transparent RWF pricing.',
    keywords: ['skin fade', 'taper fade'],
    matchTerms: ['fade', 'taper', 'haircut', 'cut'],
    relatedCategorySlug: 'barbershops',
  },
  {
    slug: 'beard-trimming',
    label: 'Beard Trimming',
    h1: 'Beard Trimming & Shaving in Kigali',
    metaTitle: 'Beard Trimming in Kigali — Barbers & RWF Prices | SokoStyle',
    metaDescription: 'Browse barbershops offering beard trims, shaping, and hot towel shaves in Kigali with real RWF prices.',
    intro: 'Find barbers offering beard sculpting, lining, and shaving with published RWF service menus.',
    keywords: ['beard trim', 'beard shaping', 'shave'],
    matchTerms: ['beard', 'shave', 'trim', 'razor'],
    relatedCategorySlug: 'barbershops',
  },
  {
    slug: 'childrens-haircut',
    label: "Children's Haircut",
    h1: "Children's Haircuts in Kigali & Rwanda",
    metaTitle: "Children's Haircut in Kigali — Family Barbers & Prices | SokoStyle",
    metaDescription: "Find family-friendly barbershops and salons offering children's haircuts in Kigali with real RWF prices.",
    intro: "Browse barbershops and salons listing kids' cuts and school trims with transparent RWF pricing.",
    keywords: ["children's haircut", 'kids haircut'],
    matchTerms: ['kid', 'child', 'boy', 'girl', 'school'],
    relatedCategorySlug: 'barbershops',
  },
  {
    slug: 'manicure-pedicure',
    label: 'Manicure & Pedicure',
    h1: 'Manicure & Pedicure in Kigali & Rwanda',
    metaTitle: 'Manicure & Pedicure in Kigali — Nail Studios & RWF Prices | SokoStyle',
    metaDescription: 'Compare manicure and pedicure services and real RWF prices at nail studios in Kigali and Rwanda.',
    intro: 'Discover nail studios offering classic manicures, spa pedicures, and nail care with published RWF prices.',
    keywords: ['manicure', 'pedicure'],
    matchTerms: ['manicure', 'pedicure', 'nail', 'mani', 'pedi'],
    relatedCategorySlug: 'nail-studios',
  },
  {
    slug: 'gel-nails',
    label: 'Gel Nails',
    h1: 'Gel Nails in Kigali & Rwanda',
    metaTitle: 'Gel Nails in Kigali — Nail Studios & Real Prices | SokoStyle',
    metaDescription: 'Find nail studios offering gel polish, builder gel, and soak-off services in Kigali with real RWF prices.',
    intro: 'Browse studios offering gel manicures and nail enhancements with transparent RWF service menus.',
    keywords: ['gel nails', 'gel polish'],
    matchTerms: ['gel', 'nail', 'polish'],
    relatedCategorySlug: 'nail-studios',
  },
  {
    slug: 'acrylic-nails',
    label: 'Acrylic Nails',
    h1: 'Acrylic Nails in Kigali & Rwanda',
    metaTitle: 'Acrylic Nails in Kigali — Nail Art & Real Prices | SokoStyle',
    metaDescription: 'Discover nail studios offering acrylic full sets, refills, and nail art in Kigali with real RWF prices.',
    intro: 'Compare acrylic nail sets, extensions, and refills from real registered studios in Rwanda.',
    keywords: ['acrylic nails', 'acrylic full set'],
    matchTerms: ['acrylic', 'nail', 'extension'],
    relatedCategorySlug: 'nail-studios',
  },
  {
    slug: 'makeup',
    label: 'Makeup Services',
    h1: 'Makeup Artists & Services in Kigali',
    metaTitle: 'Makeup Artists in Kigali — Bridal, Glam & RWF Prices | SokoStyle',
    metaDescription: 'Find professional makeup artists and beauty salons in Kigali for bridal, soft glam, and event makeup with real prices.',
    intro: 'Browse beauty studios and makeup artists publishing real event, bridal, and glam packages in RWF.',
    keywords: ['makeup', 'bridal makeup', 'glam'],
    matchTerms: ['makeup', 'make up', 'glam', 'bridal'],
    relatedCategorySlug: 'beauty-salons',
  },
  {
    slug: 'eyebrow-shaping',
    label: 'Eyebrow Shaping',
    h1: 'Eyebrow Shaping & Tinting in Kigali',
    metaTitle: 'Eyebrow Shaping in Kigali — Brows & Real Prices | SokoStyle',
    metaDescription: 'Discover beauty salons offering eyebrow shaping, threading, waxing, and tinting in Kigali with real RWF prices.',
    intro: 'Find beauty studios listing brow shaping, lamination, threading, and tinting with transparent pricing.',
    keywords: ['eyebrow shaping', 'brows'],
    matchTerms: ['brow', 'eyebrow', 'thread', 'wax'],
    relatedCategorySlug: 'beauty-salons',
  },
  {
    slug: 'eyelash-extensions',
    label: 'Eyelash Extensions',
    h1: 'Eyelash Extensions in Kigali & Rwanda',
    metaTitle: 'Eyelash Extensions in Kigali — Classic, Volume & Prices | SokoStyle',
    metaDescription: 'Browse beauty studios offering classic, hybrid, and volume eyelash extensions in Kigali with real RWF prices.',
    intro: 'Compare lash extension services, fills, and lift treatments published by beauty studios in Rwanda.',
    keywords: ['eyelash extensions', 'lashes'],
    matchTerms: ['lash', 'eyelash'],
    relatedCategorySlug: 'beauty-salons',
  },
  {
    slug: 'facial-treatment',
    label: 'Facial Treatment',
    h1: 'Facial Treatments & Skincare in Kigali',
    metaTitle: 'Facial Treatment in Kigali — Spas & Real RWF Prices | SokoStyle',
    metaDescription: 'Find spas and beauty salons offering facials, deep cleansing, and skincare treatments in Kigali with real prices.',
    intro: 'Explore facial and skincare services listed by active spas and beauty salons across Rwanda.',
    keywords: ['facial treatment', 'skincare'],
    matchTerms: ['facial', 'skin', 'cleanse', 'peel', 'spa'],
    relatedCategorySlug: 'spas',
  },
];

export interface DiscoveryLocationDef {
  slug: string;
  label: string;
  level: 'city' | 'district' | 'sector' | 'neighborhood';
  parent: string;
  matchTerms: string[];
  description: string;
}

export const DISCOVERY_LOCATIONS: DiscoveryLocationDef[] = [
  {
    slug: 'kigali',
    label: 'Kigali',
    level: 'city',
    parent: 'Rwanda',
    matchTerms: ['kigali', 'gasabo', 'nyarugenge', 'kicukiro', 'remera', 'kimironko', 'nyamirambo', 'kacyiru', 'gikondo'],
    description: 'Explore registered barbershops, hair salons, beauty studios, nail salons, and spas across Kigali.',
  },
  {
    slug: 'nyarugenge',
    label: 'Nyarugenge',
    level: 'district',
    parent: 'Kigali City',
    matchTerms: ['nyarugenge', 'nyamirambo', 'kigali city centre', 'city centre', 'muhima', 'nyabugogo'],
    description: 'Registered beauty and grooming businesses serving Nyarugenge District in Kigali.',
  },
  {
    slug: 'gasabo',
    label: 'Gasabo',
    level: 'district',
    parent: 'Kigali City',
    matchTerms: ['gasabo', 'remera', 'kimironko', 'kacyiru', 'kibagabaga', 'gisozi', 'kimihurura', 'nyarutarama'],
    description: 'Registered barbershops, salons, nail studios, and spas serving Gasabo District in Kigali.',
  },
  {
    slug: 'kicukiro',
    label: 'Kicukiro',
    level: 'district',
    parent: 'Kigali City',
    matchTerms: ['kicukiro', 'gikondo', 'kanombe', 'kagarama', 'niboye', 'sonatubes'],
    description: 'Registered beauty and grooming businesses serving Kicukiro District in Kigali.',
  },
  {
    slug: 'remera',
    label: 'Remera',
    level: 'sector',
    parent: 'Gasabo, Kigali',
    matchTerms: ['remera', 'gisimenti', 'amashyirahamwe', 'amahoro'],
    description: 'Beauty studios, nail salons, hair salons, and barbershops near Remera in Gasabo.',
  },
  {
    slug: 'kimironko',
    label: 'Kimironko',
    level: 'sector',
    parent: 'Gasabo, Kigali',
    matchTerms: ['kimironko'],
    description: 'Local barbershops, hair salons, and beauty studios near Kimironko in Gasabo.',
  },
  {
    slug: 'nyamirambo',
    label: 'Nyamirambo',
    level: 'sector',
    parent: 'Nyarugenge, Kigali',
    matchTerms: ['nyamirambo', '40'],
    description: 'Salons, braiding specialists, and barbershops around Nyamirambo in Nyarugenge.',
  },
  {
    slug: 'kigali-city-centre',
    label: 'Kigali City Centre',
    level: 'neighborhood',
    parent: 'Nyarugenge, Kigali',
    matchTerms: ['city centre', 'city center', 'cbd', 'downtown', 'nyarugenge', 'chm', 'kn '],
    description: 'Central Kigali beauty salons, barbershops, and grooming studios near Kigali City Centre.',
  },
  {
    slug: 'musanze',
    label: 'Musanze',
    level: 'district',
    parent: 'Northern Province',
    matchTerms: ['musanze', 'ruhengeri'],
    description: 'Salons and barbershops serving Musanze District in Rwanda’s Northern Province.',
  },
  {
    slug: 'huye',
    label: 'Huye',
    level: 'district',
    parent: 'Southern Province',
    matchTerms: ['huye', 'butare'],
    description: 'Salons and barbershops serving Huye District in Rwanda’s Southern Province.',
  },
  {
    slug: 'rubavu',
    label: 'Rubavu',
    level: 'district',
    parent: 'Western Province',
    matchTerms: ['rubavu', 'gisenyi'],
    description: 'Salons and barbershops serving Rubavu District in Rwanda’s Western Province.',
  },
];
