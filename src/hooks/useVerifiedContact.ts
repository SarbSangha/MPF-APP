import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useCallback } from 'react';
import { Platform } from 'react-native';

import { buildContactLeadPayload, leadService, type LeadProject } from '@/api/leads';
import { analytics } from '@/lib/analytics';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import { isOffline } from '@/lib/network';
import {
  contactLeadKey,
  contactLeadSentRecently,
  setAfterVerify,
  useVerifiedPhoneStore,
  type ContactChannel,
} from '@/stores/verified-phone-store';

/**
 * Sends the CRM lead for a Call / WhatsApp tap by a verified number: once per project and
 * channel a day, never while offline (the next tap tries again), never blocking the call.
 * Approved by the user on 3 Dec 2026; real leads only where LEADS.realEnquiries is on.
 */
export async function sendContactLead(
  channel: ContactChannel,
  phone: string,
  project: LeadProject | undefined,
): Promise<'sent' | 'skipped' | 'failed'> {
  const key = contactLeadKey(channel, project?.slug);
  if (contactLeadSentRecently(key) || (await isOffline())) return 'skipped';
  try {
    const service = leadService();
    const { token } = service.tokenForVerifiedPhone(phone);
    const payload = buildContactLeadPayload(channel, phone, project, {
      webUrl: env.webUrl,
      platform: Platform.OS,
      appVersion: Constants.expoConfig?.version ?? 'unknown',
    });
    await service.submit(payload, token);
    useVerifiedPhoneStore.getState().recordContactLead(key);
    analytics.track({
      name: 'contact_lead',
      params: { channel, projectSlug: project?.slug, result: 'sent' },
    });
    return 'sent';
  } catch (error) {
    logger.warn('[contact-lead] not sent', error);
    analytics.track({
      name: 'contact_lead',
      params: { channel, projectSlug: project?.slug, result: 'failed' },
    });
    return 'failed';
  }
}

/**
 * Call and WhatsApp ask for a verified number first (user decision, 3 Dec 2026). Verified: the
 * dialer / WhatsApp opens at once and the lead goes out in the background. Not yet: the verify
 * screen opens, and the tap completes after the code.
 */
export function useVerifiedContact() {
  return useCallback((channel: ContactChannel, open: () => void, project?: LeadProject) => {
    const proceed = (phone: string) => {
      open();
      void sendContactLead(channel, phone, project);
    };
    const phone = useVerifiedPhoneStore.getState().phone;
    if (phone) {
      proceed(phone);
      return;
    }
    setAfterVerify(() => {
      const verified = useVerifiedPhoneStore.getState().phone;
      if (verified) proceed(verified);
    });
    router.push(`/verify-phone?reason=${channel}` as Href);
  }, []);
}
