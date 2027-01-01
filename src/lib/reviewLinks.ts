import { buildStorefrontUrl } from './domainConfig';
import { buildWhatsAppUrl } from './integrations';

export interface ReviewLinkTarget {
  slug: string;
  customDomain?: string;
  customDomainStatus?: string;
}

export function buildBusinessReviewUrl(target: ReviewLinkTarget, code?: string): string {
  const base = buildStorefrontUrl(target.slug, {
    customDomain: target.customDomain,
    customDomainActive: target.customDomainStatus === 'active',
  });
  const cleanCode = (code ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}review=${encodeURIComponent(cleanCode || '1')}`;
}

export interface ReviewMessageTemplate {
  id: string;
  label: string;
  text: string;
  minRating: number;
  maxRating: number;
}

export const REVIEW_MESSAGE_TEMPLATES: ReviewMessageTemplate[] = [
  {
    id: 'pos_friendly',
    label: 'Friendly & great service',
    text: 'Great service and very friendly team. Definitely coming back!',
    minRating: 4,
    maxRating: 5,
  },
  {
    id: 'pos_clean_fast',
    label: 'Clean & fast',
    text: 'Clean shop, fast service, and I loved the final result.',
    minRating: 4,
    maxRating: 5,
  },
  {
    id: 'pos_pro_price',
    label: 'Professional & fair price',
    text: 'Professional work and fair prices. Highly recommend!',
    minRating: 4,
    maxRating: 5,
  },
  {
    id: 'pos_walkin',
    label: 'Great walk-in',
    text: 'Quick walk-in service, no long wait, awesome quality!',
    minRating: 4,
    maxRating: 5,
  },
  {
    id: 'pos_worth',
    label: 'Best experience',
    text: "Worth every franc — best service I've had in a while.",
    minRating: 4,
    maxRating: 5,
  },
  {
    id: 'pos_listen',
    label: 'Careful & attentive',
    text: 'Relaxing experience and they really listen to what you want.',
    minRating: 4,
    maxRating: 5,
  },
  {
    id: 'mid_wait',
    label: 'Good, slight wait',
    text: 'Good service overall, though wait time could be shorter.',
    minRating: 3,
    maxRating: 3,
  },
  {
    id: 'mid_decent',
    label: 'Decent experience',
    text: 'Decent result and polite staff. Room to improve a bit.',
    minRating: 3,
    maxRating: 3,
  },
  {
    id: 'mid_fair',
    label: 'Fair for the price',
    text: 'Fair experience for the price.',
    minRating: 3,
    maxRating: 3,
  },
  {
    id: 'low_wait',
    label: 'Long wait time',
    text: 'Wait time was longer than expected today.',
    minRating: 1,
    maxRating: 2,
  },
  {
    id: 'low_result',
    label: 'Result missed mark',
    text: "Result wasn't quite what I asked for — hope it improves next time.",
    minRating: 1,
    maxRating: 2,
  },
  {
    id: 'low_rushed',
    label: 'Felt rushed',
    text: 'Service felt a bit rushed, please take more care with clients.',
    minRating: 1,
    maxRating: 2,
  },
];

export function buildReviewInviteMessage(params: {
  businessName: string;
  reviewUrl: string;
  customerName?: string;
  serviceName?: string;
  code?: string;
}): string {
  const greeting = params.customerName?.trim()
    ? `Hi ${params.customerName.trim()}`
    : 'Hello';
  const visitText = params.serviceName?.trim()
    ? `for your ${params.serviceName.trim()} visit at ${params.businessName}`
    : `for visiting ${params.businessName}`;
  const codeLine = params.code?.trim()
    ? `\nVisit code (optional): ${params.code.trim().toUpperCase()}`
    : '';
  return `${greeting}, thank you ${visitText}! Could you take 10 seconds to leave a quick rating?${codeLine}\n${params.reviewUrl}`;
}

export function buildReviewWhatsAppUrl(
  phone: string | undefined,
  params: {
    businessName: string;
    reviewUrl: string;
    customerName?: string;
    serviceName?: string;
    code?: string;
  },
): string | null {
  return buildWhatsAppUrl(phone, buildReviewInviteMessage(params));
}
