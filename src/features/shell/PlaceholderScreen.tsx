import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Card, Header, Icon, Screen, Text, type IconName } from '@/components/ui';
import { useTheme } from '@/theme';

export interface PlaceholderScreenProps {
  title: string;
  subtitle?: string;
  /** Sprint that builds the real screen */
  sprint: number | string;
  /** What the screen will contain */
  summary: string;
  icon?: IconName;
  /** Route parameters, shown so deep links can be checked (e.g. slug: ace-hanei) */
  params?: Record<string, string | undefined>;
  /** Tab screens have no back button */
  showBack?: boolean;
  children?: React.ReactNode;
}

/** Sprint 0 shell: every route exists and shows what's coming, in the final visual style. */
export function PlaceholderScreen({
  title,
  subtitle,
  sprint,
  summary,
  icon = 'construct-outline',
  params,
  showBack = true,
  children,
}: PlaceholderScreenProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const entries = Object.entries(params ?? {}).filter(([, value]) => value);

  return (
    <Screen
      header={
        <Header
          title={title}
          subtitle={subtitle}
          onBack={
            showBack ? () => (router.canGoBack() ? router.back() : router.replace('/')) : undefined
          }
        />
      }
      bottomInset={showBack}
    >
      <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.xl }}>
        <Card style={{ gap: theme.spacing.md, alignItems: 'center' }}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: theme.colors.primarySoft, borderRadius: theme.radius.pill },
            ]}
          >
            <Icon name={icon} size={32} color="onPrimarySoft" />
          </View>
          <Text variant="title3" align="center" accessibilityRole="header">
            {t('common.comingSoon', { sprint })}
          </Text>
          <Text variant="body" color="textMuted" align="center">
            {summary}
          </Text>
          {entries.length ? (
            <View
              style={[
                styles.params,
                {
                  backgroundColor: theme.colors.surfaceAlt,
                  borderRadius: theme.radius.md,
                  padding: theme.spacing.md,
                  gap: theme.spacing.xs,
                },
              ]}
            >
              {entries.map(([key, value]) => (
                <Text key={key} variant="label" color="textMuted" testID={`param-${key}`}>
                  {key}: <Text variant="label">{value}</Text>
                </Text>
              ))}
            </View>
          ) : null}
        </Card>
        {children}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  iconCircle: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  params: { alignSelf: 'stretch' },
});
