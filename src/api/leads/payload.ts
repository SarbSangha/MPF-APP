import { normalizeIndianPhone } from '../domain/lead-validation';
import {
  LEAD_PURPOSES,
  leadPayloadSchema,
  type LeadInput,
  type LeadMetadata,
  type LeadPayload,
} from './types';

/** The website's Expert Advice lead has no email field; it sends this address (ProjectExpertAdviceModal.jsx). */
export const EXPERT_ADVICE_EMAIL = 'social@mypropertyfact.com';

export interface PayloadContext {
  /** Website base URL, e.g. https://www.mypropertyfact.in */
  webUrl: string;
  platform: string;
  appVersion: string;
}

const join = (base: string, slug: string) =>
  `${base.replace(/\/$/, '')}/${slug.replace(/^\/+/, '')}`;

/**
 * The purpose and floor plan go in front of the message: the API has no field for them
 * (client question 19). "Purpose: Book a Site Visit. Floor plan: 3 BHK. <message>"
 */
export function leadMessage(input: Pick<LeadInput, 'purpose' | 'plan' | 'message'>): string {
  const purpose = LEAD_PURPOSES.find((p) => p.key === input.purpose)?.label;
  return [
    purpose ? `Purpose: ${purpose}.` : '',
    input.plan ? `Floor plan: ${input.plan}.` : '',
    input.message.trim(),
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Website-equivalent enquiry body for a lead (popupform.js for enquiries,
 * ProjectExpertAdviceModal.jsx for Expert Advice). Validated before it leaves this function.
 */
export function buildLeadPayload(input: LeadInput, context: PayloadContext): LeadPayload {
  const phone = normalizeIndianPhone(input.phone);
  const project = input.project;
  const projectLink = project ? join(context.webUrl, project.slug) : context.webUrl;
  const expert = input.kind === 'expert-advice';
  const pageName = expert
    ? 'Project Detail - Expert Property Advice'
    : project
      ? 'Project Detail'
      : 'Home';

  const metadata: LeadMetadata = {
    source: 'app',
    platform: context.platform,
    appVersion: context.appVersion,
    page: pageName,
    projectLink,
    ...(project
      ? {
          property: {
            property_name: project.name,
            project: project.name,
            builder: project.builder,
            city: project.city,
            locality: project.locality,
          },
        }
      : {}),
  };

  const payload: LeadPayload = expert
    ? {
        id: 0,
        name: 'Expert Advice',
        email: EXPERT_ADVICE_EMAIL,
        phone,
        message: `Verified mobile enquiry for expert property advice on ${project?.name ?? 'a project'}. User opted to continue on WhatsApp.`,
        userLocation: '',
        enquiryFrom: `Expert Property Advice - ${project?.name ?? 'Project'}`,
        projectLink,
        pageName,
        status: 'PENDING',
        whatsapp: phone,
        metadataJson: JSON.stringify(metadata),
        ...(project?.id ? { propertyId: project.id } : {}),
      }
    : {
        id: 0,
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        phone,
        message: leadMessage(input),
        userLocation: '',
        enquiryFrom: project ? project.name || 'Project Detail' : 'Home Page',
        projectLink,
        pageName,
        metadataJson: JSON.stringify(metadata),
        ...(project?.id ? { propertyId: project.id } : {}),
      };
  return leadPayloadSchema.parse(payload);
}
