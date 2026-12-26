/**
 * Honest WhatsApp share link builder (opens real WhatsApp app/web from the user's device;
 * does not claim automated server delivery).
 */
export function normalizeRwandaPhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('250') && digits.length >= 12) return digits.slice(0, 15);
  if (digits.startsWith('07') && digits.length === 10) return `250${digits.slice(1)}`;
  if (digits.startsWith('7') && digits.length === 9) return `250${digits}`;
  return digits.slice(0, 15);
}

export function buildWhatsAppShareUrl(phone: string, message: string): string | null {
  const cleanDigits = normalizeRwandaPhoneDigits(phone);
  if (cleanDigits.length < 9) return null;
  return `https://wa.me/${cleanDigits}?text=${encodeURIComponent(message.slice(0, 800))}`;
}

export function buildQueueWhatsAppMessage(input: {
  businessName: string;
  branchName: string;
  ticketCode: string;
  serviceName: string;
  status: string;
  trackUrl?: string;
}): string {
  return [
    `SokoStyle · ${input.businessName} (${input.branchName})`,
    `Ticket: ${input.ticketCode}`,
    `Service: ${input.serviceName}`,
    `Status: ${input.status.replace('_', ' ')}`,
    input.trackUrl ? `Track live: ${input.trackUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildBookingWhatsAppMessage(input: {
  businessName: string;
  branchName: string;
  bookingCode: string;
  serviceName: string;
  scheduledDate: string;
  scheduledTime: string;
  staffName: string;
  trackUrl?: string;
}): string {
  return [
    `SokoStyle Reminder · ${input.businessName} (${input.branchName})`,
    `Booking: ${input.bookingCode}`,
    `Service: ${input.serviceName}`,
    `When: ${input.scheduledDate} at ${input.scheduledTime}`,
    `Staff: ${input.staffName}`,
    input.trackUrl ? `Track / manage: ${input.trackUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
