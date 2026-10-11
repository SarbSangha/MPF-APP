import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  activeChips,
  activeFilterCount,
  paramsFromFilters,
  STATUS_OPTIONS,
} from '@/api/domain/listing';
import { Chip, ErrorState, Icon, OfflineBanner, Text } from '@/components/ui';
import { useTheme } from '@/theme';

import { useListing, useLocalPool } from './listing-store';

export interface ListingHeaderProps {
  total: number | undefined;
  quickFilterCounts: Record<string, number> | undefined;
  onOpenFilters: () => void;
  onOpenSort: () => void;
  onChanged: () => void;
  offline: boolean;
  /** Refresh failed (not offline) while results are shown */
  refreshError: unknown;
  onRetry: () => void;
}

function ToolbarButton({
  icon,
  label,
  accessibilityLabel,
  onPress,
  badge,
}: {
  icon: 'options-outline' | 'swap-vertical';
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  badge?: number;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.toolButton,
        {
          minHeight: theme.layout.minTouch,
          paddingHorizontal: theme.spacing.md,
          borderRadius: theme.radius.md,
          borderColor: theme.colors.borderStrong,
          borderWidth: theme.layout.hairline,
          backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
          gap: theme.spacing.xs,
        },
      ]}
    >
      <Icon name={icon} size={20} color="primary" />
      <Text variant="button" color="primary">
        {label}
      </Text>
      {badge ? (
        <View
          style={[
            styles.badge,
            { backgroundColor: theme.colors.primary, borderRadius: theme.radius.pill },
          ]}
        >
          <Text variant="caption" color="onPrimary">
            {badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Result count, Sort / Filters buttons, quick status chips with counts, active filter chips. */
export function ListingHeader({
  total,
  quickFilterCounts,
  onOpenFilters,
  onOpenSort,
  onChanged,
  offline,
  refreshError,
  onRetry,
}: ListingHeaderProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const filters = useListing((state) => state.filters);
  const setFilter = useListing((state) => state.setFilter);
  const clear = useListing((state) => state.clear);
  const base = useListing((state) => state.base);
  const locked = useListing((state) => state.locked);
  const pool = useLocalPool();
  const chips = activeChips(filters, locked);
  const activeCount = activeFilterCount(filters, locked);

  return (
    <View
      style={{
        gap: theme.spacing.md,
        paddingTop: theme.spacing.md,
        paddingBottom: theme.spacing.sm,
      }}
    >
      <View style={[styles.row, { gap: theme.spacing.sm }]}>
        <Text
          variant="title3"
          style={styles.flex}
          accessibilityLiveRegion="polite"
          accessibilityRole="header"
        >
          {total === undefined ? t('listing.counting') : t('listing.count', { count: total })}
        </Text>
        <ToolbarButton icon="swap-vertical" label={t('listing.sort')} onPress={onOpenSort} />
        <ToolbarButton
          icon="options-outline"
          label={t('listing.filters')}
          accessibilityLabel={
            activeCount ? t('listing.filtersActive', { count: activeCount }) : t('listing.filters')
          }
          onPress={onOpenFilters}
          badge={activeCount || undefined}
        />
      </View>

      {pool?.localities.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: theme.spacing.sm }}
          accessibilityLabel={t('listing.sections.locality')}
          testID="locality-chips"
        >
          {pool.localities.map((option) => (
            <Chip
              key={option.name}
              label={`${option.name} · ${option.count}`}
              accessibilityLabel={t('listing.localityChip', {
                locality: option.name,
                count: option.count,
              })}
              selected={filters.locality === option.name}
              testID={`locality-${option.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
              onPress={() => {
                setFilter('locality', filters.locality === option.name ? undefined : option.name);
                onChanged();
              }}
            />
          ))}
        </ScrollView>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: theme.spacing.sm }}
        accessibilityLabel={t('listing.sections.status')}
      >
        {STATUS_OPTIONS.map((option) => {
          const count = quickFilterCounts?.[option.key];
          // The website hides quick filters with no matching projects
          if (count === 0 && filters.status !== option.key) return null;
          return (
            <Chip
              key={option.key}
              label={count === undefined ? option.label : `${option.label} · ${count}`}
              selected={filters.status === option.key}
              onPress={() => {
                setFilter('status', filters.status === option.key ? undefined : option.key);
                onChanged();
              }}
            />
          );
        })}
      </ScrollView>

      {chips.length ? (
        <View style={[styles.chips, { gap: theme.spacing.sm }]}>
          {chips.map((chip) => (
            <Chip
              key={chip.key}
              label={chip.label}
              onRemove={() => {
                setFilter(chip.key, undefined);
                onChanged();
              }}
            />
          ))}
          {chips.length > 1 &&
          JSON.stringify(paramsFromFilters(filters)) !== JSON.stringify(paramsFromFilters(base)) ? (
            <Chip
              label={t('listing.clearAll')}
              icon="close-circle-outline"
              onPress={() => {
                clear();
                onChanged();
              }}
            />
          ) : null}
        </View>
      ) : null}

      {offline ? (
        <OfflineBanner
          message={t('listing.offline')}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
        />
      ) : refreshError ? (
        <ErrorState compact error={refreshError} onRetry={onRetry} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  toolButton: { flexDirection: 'row', alignItems: 'center' },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
