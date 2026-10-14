import { z } from 'zod';

import { assertWriteAllowed } from '../write-guard';
import { LeadError, leadPayloadSchema, type LeadPayload } from './types';

/**
 * Real enquiries, the way the website sends them (popupform.js, ProjectExpertAdviceModal.jsx):
 *
 *   POST {apiUrl}enquiry/post   LeadPayload (JSON)   → 200 { isSuccess: 1, message }
 *                                                     | { isSuccess: 0, message } | 4xx/5xx
 *
 * This creates a real lead in the client's CRM. It is OFF in every build
 * (LEADS.realEnquiriesByEnv) until the user approves real leads, and the write guard allows this
 * one URL only while it is on. The website verifies the phone with its OTP first and so does the
 * app (WebsiteOtpLeadService); enquiry/post itself does not check it (backend #3).
 */
export const ENQUIRY_POST_PATH = 'enquiry/post';

const responseSchema = z.object({
  isSuccess: z.union([z.number(), z.boolean()]),
  message: z.string().nullish(),
});

const TIMEOUT_MS = 30_000;
const SERVER = 'Something went wrong on our side. Please try again.';

type Fetch = typeof fetch;

export class EnquiryPostSubmitter {
  readonly url: string;

  constructor(
    apiUrl: string,
    private readonly fetchImpl: Fetch = (input, init) => fetch(input, init),
  ) {
    this.url = `${apiUrl.replace(/\/?$/, '/')}${ENQUIRY_POST_PATH}`;
  }

  async submit(payload: LeadPayload): Promise<{ reference: string }> {
    const body = leadPayloadSchema.safeParse(payload);
    if (!body.success) {
      throw new LeadError('validation', 'Some details are missing. Please check the form.');
    }
    // Layer 1 of the write guard (the fetch wrapper is layer 2)
    assertWriteAllowed('POST', this.url);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let response: Response;
    try {
      response = await this.fetchImpl(this.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body.data),
        redirect: 'error',
        signal: controller.signal,
      });
    } catch (error) {
      // No answer in time: the lead may have arrived, so don't invite a duplicate straight away
      if (controller.signal.aborted) {
        throw new LeadError(
          'server',
          'This is taking too long. Please check your enquiries later.',
        );
      }
      if (error instanceof Error && /redirect/i.test(error.message)) {
        throw new LeadError('server', SERVER);
      }
      throw new LeadError('network', 'No internet connection. Your details are saved; try again.');
    } finally {
      clearTimeout(timer);
    }
    const parsed = responseSchema.safeParse(await response.json().catch(() => null));
    const ok =
      response.ok &&
      parsed.success &&
      (parsed.data.isSuccess === 1 || parsed.data.isSuccess === true);
    if (!ok) {
      throw new LeadError('server', (parsed.success && parsed.data.message) || SERVER);
    }
    return { reference: parsed.data.message ?? '' };
  }
}
