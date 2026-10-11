import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, Header, Icon, Screen, Text } from '@/components/ui';
import { DevRouteLinks } from '@/features/shell/DevRouteLinks';
import { useTheme } from '@/theme';

const LOGO = require('../../../assets/brand/logo-on-dark.webp');

export default function HomeTab() {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <Screen
      bottomInset={false}
      header={
        <Header
          title={t('screens.home.title')}
          subtitle={t('screens.home.subtitle')}
          leading={
            <Image
              source={LOGO}
              style={{ width: 40, height: 36 }}
              contentFit="contain"
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          }
        />
      }
    >
      <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.xl }}>
        <Card style={{ gap: theme.spacing.md, alignItems: 'center' }}>
          <Icon name="home-outline" size={32} color="primary" />
          <Text variant="title3" align="center" accessibilityRole="header">
            {t('common.comingSoon', { sprint: 1 })}
          </Text>
          <Text variant="body" color="textMuted" align="center">
            {t('screens.home.summary')}
          </Text>
        </Card>
        <DevRouteLinks />
      </View>
    </Screen>
  );
}
