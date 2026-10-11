/**
 * Call and WhatsApp rules for project screens (client question 13).
 *
 * - Call: the project's `ivrNo` (every project sampled on 12 Oct 2026 has 8920024793, the sales
 *   line), falling back to the sales line when it's missing or not a phone number.
 * - WhatsApp: the website's exact message and number (lib/projectExpertAdviceLead.js
 *   buildExpertAdviceWhatsAppMessage / buildExpertAdviceWhatsAppUrl).
 */

/** "8920024793", "+91 89200-24793", "918920024793" → "+918920024793"; anything else → null. */
export function toIndianE164(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return `+${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    return `+91${digits.slice(1)}`;
  }
  return null;
}

/** Number the Call button dials. */
export function projectCallNumber(ivrNo: string | null | undefined, fallbackE164: string): string {
  return toIndianE164(ivrNo) ?? fallbackE164;
}

/** The project's page on the website: {webUrl}/{slug} (website buildProjectDetailPublicUrl). */
export function projectWebUrl(webUrl: string, slug: string): string {
  return `${webUrl.replace(/\/$/, '')}/${slug.replace(/^\/+/, '')}`;
}

/** The website's WhatsApp message for a project, word for word. */
export function projectWhatsAppMessage(
  projectName: string | null | undefined,
  url: string,
): string {
  const name = projectName?.trim() || 'a project';
  return `Hi, I'm interested in ${name} and would like expert property advice. Project link: ${url}`;
}

export function whatsAppUrl(e164: string, message: string): string {
  return `https://wa.me/${e164.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}
