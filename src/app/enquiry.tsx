import { useLocalSearchParams } from 'expo-router';

import { LEAD_PURPOSES, type LeadPurpose } from '@/api/leads';
import { LeadFormScreen } from '@/features/leads/LeadFormScreen';

/**
 * /enquiry?project=slug&plan=3BHK&purpose=brochure&kind=expert-advice&source=floor_plan
 * The lead form for every entry point (opened as a modal; see _layout.tsx).
 */
export default function EnquiryRoute() {
  const params = useLocalSearchParams<{
    project?: string;
    plan?: string;
    purpose?: string;
    kind?: string;
    source?: string;
  }>();
  const purpose = LEAD_PURPOSES.find((p) => p.key === params.purpose)?.key as
    LeadPurpose | undefined;
  return (
    <LeadFormScreen
      kind={params.kind === 'expert-advice' ? 'expert-advice' : 'enquiry'}
      projectSlug={params.project || undefined}
      plan={params.plan || undefined}
      purpose={purpose}
      source={params.source || 'unknown'}
    />
  );
}
