import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ErrorState, Icon, Text } from '@/components/ui';
import { useTheme } from '@/theme';

export interface HomeSectionProps {
  title: string;
  /** "View all" link */
  onViewAll?: () => void;
  isPending?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** No data: the section hides itself rather than showing an empty box */
  isEmpty?: boolean;
  skeleton?: React.ReactNode;
  children: React.ReactNode;
  /** Replaces the plain title row (Top Picks has the website's larger header) */
  header?: React.ReactNode;
  testID?: string;
}

/**
 * One Home section that loads and fails on its own: a broken section shows a small inline error
 * with Try again, and never blanks the rest of Home.
 */
export function HomeSection({
  title,
  onViewAll,
  isPending,
  error,
  onRetry,
  isEmpty,
  skeleton,
  children,
  header,
  testID,
}: HomeSectionProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  if (!isPending && !error && isEmpty) return null;

  return (
    <View style={{ gap: theme.spacing.md }} testID={testID}>
      {header ?? (
        <View style={[styles.titleRow, { paddingHorizontal: theme.layout.screenPadding }]}>
          <Text variant="title2" accessibilityRole="header" style={styles.flex}>
            {title}
          </Text>
          {onViewAll ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t('home.viewAllLabel', { section: title })}
              onPress={onViewAll}
              hitSlop={8}
              style={[styles.viewAll, { minHeight: theme.layout.minTouch, gap: theme.spacing.xxs }]}
            >
              <Text variant="button" color="primary">
                {t('home.viewAll')}
              </Text>
              <Icon name="chevron-forward" size={16} color="primary" />
            </Pressable>
          ) : null}
        </View>
      )}
      {isPending ? (
        skeleton
      ) : error ? (
        <View style={{ paddingHorizontal: theme.layout.screenPadding }}>
          <ErrorState compact error={error} onRetry={onRetry} />
        </View>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  viewAll: { flexDirection: 'row', alignItems: 'center' },
});
