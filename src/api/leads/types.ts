import { z } from 'zod';

/** Purposes the website lists next to its project enquiry form (propertypageV3.js "Get in Touch"). */
export const LEAD_PURPOSES = [
  { key: 'site-visit', label: 'Book a Site Visit' },
  { key: 'brochure', label: 'Ask For a Brochure' },
  { key: 'representative', label: 'Speak to a Representative' },
  { key: 'quotation', label: 'Ask for a Quotation' },
] as const;
export type LeadPurpose = (typeof LEAD_PURPOSES)[number]['key'];

/**
 * enquiry: the website's popup form (CommonPopUpform). expert-advice: the website's Expert
 * Advice modal (phone + OTP, then WhatsApp).
 */
export type LeadKind = 'enquiry' | 'expert-advice';

/** Project facts a lead carries (the website's `property` metadata). No personal data. */
export interface LeadProject {
  id: number;
  slug: string;
  name: string;
  city: string | null;
  locality: string | null;
  builder: string | null;
}

/** What the user entered, plus where the form was opened from. */
export interface LeadInput {
  kind: LeadKind;
  name: string;
  phone: string;
  email: string;
  message: string;
  purpose?: LeadPurpose;
  /** Floor plan type, from "Get price" */
  plan?: string;
  project?: LeadProject;
}

/**
 * The website's enquiry/post body (popupform.js + buildEnquirySubmitData). The app sends the
 * same fields so the CRM needs no changes; `metadataJson` carries the app's minimal metadata
 * (client question 21: no GPS, IP or browsing history).
 */
export const leadPayloadSchema = z.object({
  id: z.literal(0),
  name: z.string().min(2),
  /** Empty only when LEADS.emailRequired is false (client question 22) */
  email: z.string(),
  phone: z.string().regex(/^[6-9]\d{9}$/),
  message: z.string(),
  userLocation: z.string(),
  enquiryFrom: z.string().min(1),
  projectLink: z.string().url(),
  pageName: z.string().min(1),
  propertyId: z.number().int().positive().optional(),
  status: z.literal('PENDING').optional(),
  whatsapp: z
    .string()
    .regex(/^[6-9]\d{9}$/)
    .optional(),
  metadataJson: z.string(),
});
export type LeadPayload = z.infer<typeof leadPayloadSchema>;

export interface LeadMetadata {
  source: 'app';
  platform: string;
  appVersion: string;
  page: string;
  projectLink: string;
  property?: {
    property_name: string;
    project: string;
    builder: string | null;
    city: string | null;
    locality: string | null;
  };
}

export type LeadErrorKind =
  | 'validation'
  | 'invalid-code'
  | 'expired-code'
  | 'too-many-attempts'
  | 'resend-too-soon'
  | 'network'
  | 'server'
  | 'not-configured';

export class LeadError extends Error {
  readonly kind: LeadErrorKind;
  /** For resend-too-soon */
  readonly retryAfterSeconds?: number;
  constructor(kind: LeadErrorKind, message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'LeadError';
    this.kind = kind;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export const isLeadError = (error: unknown): error is LeadError => error instanceof LeadError;

/**
 * Sends OTPs, verifies them, and submits OTP-verified leads. The UI only talks to this, so the
 * real backend (ApiLeadService) replaces the mock without UI changes.
 */
export interface LeadService {
  /** Where submit() goes */
  readonly kind: 'mock' | 'api';
  /** Where codes come from: "mock" codes are the fixed test code (shown as a hint outside production) */
  readonly otpSource: 'mock' | 'website' | 'api';
  sendOtp(phone: string): Promise<void>;
  /** Returns a token proving the phone was verified; submit() requires it. */
  verifyOtp(phone: string, code: string): Promise<{ token: string }>;
  submit(payload: LeadPayload, token: string): Promise<{ reference: string }>;
  /**
   * A token for a phone this device verified earlier (the verified-phone store), so a Call or
   * Chat lead doesn't need a fresh code each time. One token, one lead.
   */
  tokenForVerifiedPhone(phone: string): { token: string };
}
