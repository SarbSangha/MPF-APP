import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { isApiError } from '@/api/errors';
import { useTheme } from '@/theme';
import { errorMessageKey } from '@/utils/error-message';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  /** Inline banner above cached content instead of a full block */
  compact?: boolean;
}

function iconFor(error: unknown): IconName {
  if (!isApiError(error)) return 'alert-circle-outline';
  if (error.kind === 'network' || error.kind === 'timeout') return 'cloud-offline-outline';
  if (error.kind === 'not-found') return 'help-circle-outline';
  return 'alert-circle-outline';
}

/** Plain-language message for the error type, with Try again. */
export function ErrorState({ error, onRetry, compact = false }: ErrorStateProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const message = t(errorMessageKey(error));
  const canRetry = Boolean(onRetry) && !(isApiError(error) && error.kind === 'not-found');

  if (compact) {
    return (
      <View
        accessibilityRole="alert"
        style={[
          styles.banner,
          {
            backgroundColor: theme.colors.dangerSoft,
            borderRadius: theme.radius.md,
            padding: theme.spacing.md,
            gap: theme.spacing.sm,
          },
        ]}
      >
        <Icon name={iconFor(error)} size={20} color="onDangerSoft" />
        <Text variant="label" color="onDangerSoft" style={styles.flex}>
          {message}
        </Text>
        {canRetry ? <Button label={t('common.retry')} variant="ghost" onPress={onRetry} /> : null}
      </View>
    );
  }

  return (
    <View
      accessibilityRole="alert"
      style={[styles.block, { padding: theme.spacing.xxl, gap: theme.spacing.md }]}
    >
      <Icon name={iconFor(error)} size={32} color="textMuted" />
      <Text variant="body" align="center">
        {message}
      </Text>
      {canRetry ? (
        <Button label={t('common.retry')} variant="primary" icon="refresh" onPress={onRetry} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center' },
  block: { alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
