import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { BUDGETS } from '@/api/domain/budget';
import {
  BHK_OPTIONS,
  COMMERCIAL_OPTIONS,
  STATUS_OPTIONS,
  TAB_OPTIONS,
  updateFilters,
  type ListingFilters,
} from '@/api/domain/listing';
import { STATIC_CITIES } from '@/api/domain/static-cities';
import { BottomSheet, Chip, Text, type BottomSheetHandle } from '@/components/ui';
import { analytics } from '@/lib/analytics';
import { useTheme } from '@/theme';

import { useListingCount } from './hooks';
import { useListing } from './listing-store';

export interface FiltersSheetHandle {
  open: () => void;
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{ gap: theme.spacing.sm }}
      accessibilityRole="radiogroup"
      accessibilityLabel={title}
    >
      <Text variant="label" color="textMuted">
        {title}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {children}
      </View>
    </View>
  );
}

/**
 * All filters in one sheet. Edits a draft; the live "Show N projects" count comes from a one-row
 * request; Apply commits the draft (and the screen scrolls to top). One value per group.
 */
export const FiltersSheet = forwardRef<FiltersSheetHandle, { onApplied: () => void }>(
  function FiltersSheet({ onApplied }, ref) {
    const theme = useTheme();
    const { t } = useTranslation();
    const sheet = useRef<BottomSheetHandle>(null);
    const filters = useListing((state) => state.filters);
    const base = useListing((state) => state.base);
    const replace = useListing((state) => state.replace);
    const locked = useListing((state) => state.locked);
    const [draft, setDraft] = useState<ListingFilters>(filters);
    const [open, setOpen] = useState(false);
    const count = useListingCount(draft, open);

    useImperativeHandle(ref, () => ({
      open: () => {
        setDraft(filters);
        setOpen(true);
        sheet.current?.present();
      },
    }));

    const toggle = <K extends keyof ListingFilters>(key: K, value: ListingFilters[K]) =>
      setDraft((current) =>
        updateFilters(current, key, current[key] === value ? undefined : value),
      );

    const apply = () => {
      for (const key of ['city', 'budget', 'bhk', 'config', 'status', 'tab'] as const) {
        if (draft[key] !== filters[key] && draft[key]) {
          analytics.track({
            name: 'filter_apply',
            params: { filter: key, value: String(draft[key]) },
          });
        }
      }
      replace(draft);
      sheet.current?.dismiss();
      onApplied();
    };

    const total = count.data;
    const showLabel =
      total === undefined
        ? t('listing.showResultsPending')
        : t('listing.showResults', { count: total });

    return (
      <BottomSheet
        ref={sheet}
        title={t('listing.filters')}
        onDismiss={() => setOpen(false)}
        headerAction={{ label: t('listing.clearAll'), onPress: () => setDraft(base) }}
        footerAction={{
          label: showLabel,
          onPress: apply,
          loading: count.isFetching && total === undefined,
        }}
      >
        <View style={{ gap: theme.spacing.xl }}>
          <Group title={t('listing.sections.type')}>
            {TAB_OPTIONS.map((option) => (
              <Chip
                key={option.key}
                label={option.label}
                selected={draft.tab === option.key}
                testID={`filter-tab-${option.key}`}
                onPress={() => setDraft((current) => updateFilters(current, 'tab', option.key))}
              />
            ))}
          </Group>

          <Group title={t('listing.sections.status')}>
            {STATUS_OPTIONS.map((option) => (
              <Chip
                key={option.key}
                label={option.label}
                selected={draft.status === option.key}
                testID={`filter-status-${option.key}`}
                onPress={() => toggle('status', option.key)}
              />
            ))}
          </Group>

          <Group title={t('listing.sections.budget')}>
            {BUDGETS.map((option) => (
              <Chip
                key={option.key}
                label={option.label}
                selected={draft.budget === option.key}
                testID={`filter-budget-${option.key}`}
                onPress={() => toggle('budget', option.key)}
              />
            ))}
          </Group>

          {draft.tab !== 'commercial' ? (
            <Group title={t('listing.sections.bhk')}>
              {BHK_OPTIONS.map((option) => (
                <Chip
                  key={option.key}
                  label={option.label}
                  selected={draft.bhk === option.key}
                  testID={`filter-bhk-${option.key}`}
                  onPress={() => toggle('bhk', option.key)}
                />
              ))}
            </Group>
          ) : null}

          {draft.tab !== 'residential' ? (
            <Group title={t('listing.sections.commercial')}>
              {COMMERCIAL_OPTIONS.map((option) => (
                <Chip
                  key={option.key}
                  label={option.label}
                  selected={draft.config === option.key}
                  testID={`filter-config-${option.key}`}
                  onPress={() => toggle('config', option.key)}
                />
              ))}
            </Group>
          ) : null}

          {locked.includes('city') ? null : (
            <Group title={t('listing.sections.city')}>
              {STATIC_CITIES.map((city) => (
                <Chip
                  key={city.slug}
                  label={city.name}
                  selected={draft.city === city.slug}
                  testID={`filter-city-${city.slug}`}
                  onPress={() => toggle('city', city.slug)}
                />
              ))}
            </Group>
          )}
        </View>
      </BottomSheet>
    );
  },
);
