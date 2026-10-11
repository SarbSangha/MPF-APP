import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

/** Placeholder until the enquiry form (Sprint 3). `plan` pre-selects a floor plan ("Get price"). */
export default function EnquiryRoute() {
  const { t } = useTranslation();
  const { project, plan } = useLocalSearchParams<{ project?: string; plan?: string }>();
  return (
    <PlaceholderScreen
      title={t('screens.enquiry.title')}
      subtitle={[project, plan].filter(Boolean).join(' · ')}
      sprint={3}
      summary={t('screens.enquiry.summary')}
      icon="chatbubble-ellipses-outline"
      params={{ project, plan }}
    />
  );
}
