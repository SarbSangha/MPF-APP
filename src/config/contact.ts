import { SALES_PHONE } from './home';

/**
 * Project screen actions (client question 13). One setting, chosen by the client:
 *
 * - `"direct"` (default for now): Call · WhatsApp · Enquire. Call dials the project's `ivrNo`,
 *   falling back to the sales line; WhatsApp opens a chat with the sales line, prefilled with the
 *   website's message and the project link.
 * - `"website"`: Expert Advice · Enquire, like the website's project page, where Expert Advice
 *   collects an OTP-verified lead before opening WhatsApp. Until the lead form ships (Sprint 3)
 *   Expert Advice opens the enquiry screen.
 *
 * Analytics events from these buttons carry the mode, so the two flows can be compared.
 * TODO(backend #15): move to the app config endpoint so it can change without a release.
 */
export type ProjectActionsMode = 'direct' | 'website';

export const PROJECT_ACTIONS: { readonly mode: ProjectActionsMode } = { mode: 'direct' };

/** WhatsApp number the website's project page uses (lib/projectExpertAdviceLead.js MPF_WHATSAPP_E164). */
export const WHATSAPP_E164 = SALES_PHONE.e164;

/**
 * Where "Apply by email" on the Careers page sends applications. The website uploads the CV to
 * the live API instead, which the app must not do.
 * TODO(client question 29): replace this placeholder with the real careers/HR address.
 */
export const CAREERS_EMAIL = 'social@mypropertyfact.com';
