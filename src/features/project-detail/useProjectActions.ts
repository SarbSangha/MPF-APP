import { router, type Href } from 'expo-router';
import { useCallback } from 'react';
import { Share } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  projectCallNumber,
  projectWebUrl,
  projectWhatsAppMessage,
  whatsAppUrl,
} from '@/api/domain/contact';
import type { ProjectDetail } from '@/api/schemas/project';
import { useToast } from '@/components/ui';
import { PROJECT_ACTIONS, WHATSAPP_E164 } from '@/config/contact';
import { SALES_PHONE } from '@/config/home';
import { analytics } from '@/lib/analytics';
import { env } from '@/lib/env';
import { openExternal } from '@/lib/links';
import { logger } from '@/lib/logger';
import type { ProjectSnapshot } from '@/stores/project-snapshot';
import { suggestPushPermission } from '@/stores/push-sync';
import { useIsSaved, useSavedStore } from '@/stores/saved-store';

const SOURCE = 'project_detail';

/**
 * Everything the project screen's buttons do: Call, WhatsApp, Enquire / Expert Advice (per
 * PROJECT_ACTIONS.mode), Share and Save. Each sends its analytics event with the mode.
 */
export function useProjectActions(
  project: Pick<ProjectDetail, 'slugURL' | 'projectName' | 'ivrNo'> | undefined,
  snapshot: ProjectSnapshot | undefined,
) {
  const { t } = useTranslation();
  const toast = useToast();
  const slug = project?.slugURL ?? '';
  const mode = PROJECT_ACTIONS.mode;
  const saved = useIsSaved(slug);
  const toggleSaved = useSavedStore((state) => state.toggle);
  const url = projectWebUrl(env.webUrl, slug);

  const call = useCallback(async () => {
    if (!project) return;
    analytics.track({ name: 'call_click', params: { projectSlug: slug, source: SOURCE, mode } });
    const number = projectCallNumber(project.ivrNo, SALES_PHONE.e164);
    if (!(await openExternal(`tel:${number}`)))
      toast({ message: t('project.callFailed'), kind: 'error' });
  }, [project, slug, mode, toast, t]);

  const whatsApp = useCallback(async () => {
    if (!project) return;
    analytics.track({
      name: 'whatsapp_click',
      params: { projectSlug: slug, source: SOURCE, mode },
    });
    const link = whatsAppUrl(WHATSAPP_E164, projectWhatsAppMessage(project.projectName, url));
    if (!(await openExternal(link))) toast({ message: t('project.whatsappFailed'), kind: 'error' });
  }, [project, slug, mode, url, toast, t]);

  /** Opens the lead form (src/features/leads) for this project. */
  const openLeadForm = useCallback(
    (params: Record<string, string | undefined>) => {
      const query = Object.entries({ project: slug, ...params })
        .filter((entry): entry is [string, string] => Boolean(entry[1]))
        .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
        .join('&');
      router.push(`/enquiry?${query}` as Href);
    },
    [slug],
  );

  /** Enquire, or Expert Advice in website mode (phone + OTP, then WhatsApp). */
  const enquire = useCallback(
    (kind?: 'expert_advice') => {
      analytics.track({
        name: 'enquiry_open',
        params: { projectSlug: slug, source: SOURCE, mode, ...(kind ? { kind } : {}) },
      });
      openLeadForm(
        kind
          ? { kind: 'expert-advice', source: 'project_expert_advice' }
          : { source: 'project_sticky' },
      );
    },
    [slug, mode, openLeadForm],
  );

  /** "Get price" on a floor plan: the lead form with that plan pre-selected. */
  const getPrice = useCallback(
    (planType: string) => {
      analytics.track({
        name: 'floorplan_price_request',
        params: { projectSlug: slug, planType, mode },
      });
      openLeadForm({ plan: planType, purpose: 'quotation', source: 'floor_plan' });
    },
    [slug, mode, openLeadForm],
  );

  /** Lead-gated brochure, as on the website (no brochure files: client question 8). */
  const brochure = useCallback(() => {
    openLeadForm({ purpose: 'brochure', source: 'brochure' });
  }, [openLeadForm]);

  const share = useCallback(async () => {
    if (!project) return;
    try {
      const result = await Share.share({
        message: t('project.shareMessage', { name: project.projectName, url }),
        url,
        title: project.projectName,
      });
      if (result.action === Share.sharedAction) {
        analytics.track({ name: 'share', params: { contentType: 'project', id: slug } });
      }
    } catch (error) {
      logger.warn('[share]', error);
    }
  }, [project, slug, url, t]);

  const toggleSave = useCallback(() => {
    if (!snapshot) return;
    const nowSaved = toggleSaved(snapshot);
    // A good moment to offer notifications (price changes on saved projects)
    if (nowSaved) void suggestPushPermission();
    analytics.track({ name: 'save_item', params: { projectSlug: slug, saved: nowSaved } });
    toast({ message: nowSaved ? t('project.saved') : t('project.removed'), kind: 'success' });
  }, [snapshot, toggleSaved, slug, toast, t]);

  return { mode, call, whatsApp, enquire, getPrice, brochure, share, saved, toggleSave };
}
