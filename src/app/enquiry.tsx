import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { PlaceholderScreen } from '@/features/shell/PlaceholderScreen';

export default function EnquiryRoute() {
  const { t } = useTranslation();
  const { project } = useLocalSearchParams<{ project?: string }>();
  return (
    <PlaceholderScreen
      title={t('screens.enquiry.title')}
      subtitle={[project].filter(Boolean).join(' · ')}
      sprint={3}
      summary={t('screens.enquiry.summary')}
      icon="chatbubble-ellipses-outline"
      params={{ project }}
    />
  );
}
