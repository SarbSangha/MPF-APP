import { StyleSheet, View } from 'react-native';

import type { ProjectStatusKey } from '@/api/domain/status';
import { useTheme, type ColorTokens } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type BadgeKind = keyof ColorTokens['badge'];

export interface BadgeProps {
  label: string;
  kind?: BadgeKind;
  icon?: IconName;
  /** Screen-reader text when it should say more than the visible label */
  accessibilityLabel?: string;
}

/** Status and trust labels. Always text + colour, never colour alone. */
export function Badge({ label, kind = 'neutral', icon, accessibilityLabel }: BadgeProps) {
  const theme = useTheme();
  const colors = theme.colors.badge[kind];
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.badge,
        {
          backgroundColor: colors.bg,
          borderRadius: theme.radius.sm,
          paddingHorizontal: theme.spacing.sm,
          paddingVertical: theme.spacing.xs,
          gap: theme.spacing.xs,
        },
      ]}
    >
      {icon ? <Icon name={icon} size={16} tint={colors.fg} /> : null}
      <Text variant="label" style={{ color: colors.fg }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Badge kind for a project status (from domain/status). */
export function badgeKindForStatus(key: ProjectStatusKey | undefined): BadgeKind {
  switch (key) {
    case 'new-launch':
      return 'newLaunch';
    case 'under-construction':
      return 'underConstruction';
    case 'ready-to-move':
    case 'completed':
      return 'readyToMove';
    case 'ultra-luxury':
      return 'ultraLuxury';
    default:
      return 'neutral';
  }
}

/** RERA trust badge. Says "not available" rather than hiding when the API has no number. */
export function ReraBadge({
  reraNo,
  showNumber = false,
}: {
  reraNo: string | null | undefined;
  /** Project detail: "RERA: UPRERAPRJ…" like the website; cards keep the short label */
  showNumber?: boolean;
}) {
  const registered = Boolean(reraNo?.trim());
  return registered ? (
    <Badge
      kind="rera"
      icon="shield-checkmark"
      label={showNumber ? `RERA: ${reraNo!.trim()}` : 'RERA registered'}
      accessibilityLabel={`RERA registered, number ${reraNo}`}
    />
  ) : (
    <Badge kind="neutral" icon="shield-outline" label="RERA: not available" />
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
});
