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
    ? `\nVisit code: ${params.code.trim().toUpperCase()}`
    : '';
  return `${greeting}, thank you ${visitText}! Could you take 10 seconds to leave a verified rating?${codeLine}\n${params.reviewUrl}`;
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
