import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { BottomSheet, Button, Chip, Text, type BottomSheetHandle } from '@/components/ui';
import { POPULAR_CITY_SLUGS } from '@/config/popular-cities';
import { analytics } from '@/lib/analytics';
import { useTheme } from '@/theme';

import { useListingCount } from './hooks';
import { useListing } from './listing-store';

/** Toolbar dropdowns open the sheet on one group (Budget ▾ shows only budgets) */
export type FilterSection = 'type' | 'budget' | 'bhk' | 'commercial';

export interface FiltersSheetHandle {
  /** Without a section: every filter */
  open: (section?: FilterSection) => void;
}

/**
 * One filter section: a heading with the value chosen so far on the right ("1 – 3 Cr"), then its
 * chips. Sections after the first are separated by a hairline.
 */
function Group({
  title,
  value,
  hideTitle = false,
  divider = false,
  children,
}: {
  title: string;
  /** Label of the chosen option, shown beside the heading */
  value?: string;
  /** The sheet already shows it as its title (opened on one section) */
  hideTitle?: boolean;
  divider?: boolean;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        gap: theme.spacing.md,
        ...(divider && {
          paddingTop: theme.spacing.xl,
          borderTopWidth: theme.layout.hairline,
          borderTopColor: theme.colors.border,
        }),
      }}
      accessibilityRole="radiogroup"
      accessibilityLabel={value ? `${title}: ${value}` : title}
    >
      {hideTitle ? null : (
        <View style={[styles.row, { gap: theme.spacing.sm }]}>
          <Text variant="title3" accessibilityRole="header" style={styles.flex}>
            {title}
          </Text>
          {value ? (
            <Text variant="label" color="primary" numberOfLines={1}>
              {value}
            </Text>
          ) : null}
        </View>
      )}
      <View style={[styles.wrap, { gap: theme.spacing.sm }]}>{children}</View>
    </View>
  );
}

const labelOf = <K extends string>(
  options: readonly { key: K; label: string }[],
  key: K | undefined,
): string | undefined => (key ? options.find((option) => option.key === key)?.label : undefined);

const POPULAR_CITIES = POPULAR_CITY_SLUGS.flatMap((slug) => {
  const city = STATIC_CITIES.find((item) => item.slug === slug);
  return city ? [city] : [];
});

const SECTION_KEY = {
  type: 'tab',
  budget: 'budget',
  bhk: 'bhk',
  commercial: 'config',
} as const satisfies Record<FilterSection, keyof ListingFilters>;

/**
 * All filters in one sheet. Edits a draft; the live "Show N projects" count comes from a one-row
 * request; Apply commits the draft (and the screen scrolls to top). One value per group.
 * Opened on one section, it shows only that group and "Clear" resets only that filter.
 * Order: what people filter by most first (type, budget, size), then status and city; the city
 * list starts with the popular cities and expands to all of them.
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
    const [only, setOnly] = useState<FilterSection>();
    const [allCities, setAllCities] = useState(false);
    const count = useListingCount(draft, open);

    useImperativeHandle(ref, () => ({
      open: (section) => {
        setDraft(filters);
        setOnly(section);
        setAllCities(false);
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

    const show = (section: FilterSection) => !only || only === section;
    // Popular cities first; the chosen city stays visible even when it isn't one of them
    const chosenCity = STATIC_CITIES.find((city) => city.slug === draft.city);
    const cities = allCities
      ? STATIC_CITIES
      : chosenCity && !POPULAR_CITIES.includes(chosenCity)
        ? [...POPULAR_CITIES, chosenCity]
        : POPULAR_CITIES;
    const total = count.data;
    const showLabel =
      total === undefined
        ? t('listing.showResultsPending')
        : t('listing.showResults', { count: total });

    return (
      <BottomSheet
        ref={sheet}
        title={only ? t(`listing.sections.${only}`) : t('listing.filters')}
        onDismiss={() => setOpen(false)}
        headerAction={
          only
            ? {
                label: t('listing.clear'),
                onPress: () =>
                  setDraft((current) =>
                    updateFilters(current, SECTION_KEY[only], base[SECTION_KEY[only]]),
                  ),
              }
            : { label: t('listing.clearAll'), onPress: () => setDraft(base) }
        }
        footerAction={{
          label: showLabel,
          onPress: apply,
          loading: count.isFetching && total === undefined,
        }}
      >
        <View style={{ gap: theme.spacing.xl }}>
          {show('type') ? (
            <Group
              title={t('listing.sections.type')}
              value={draft.tab !== 'all' ? labelOf(TAB_OPTIONS, draft.tab) : undefined}
              hideTitle={Boolean(only)}
            >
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
          ) : null}

          {show('budget') ? (
            <Group
              title={t('listing.sections.budget')}
              value={labelOf(BUDGETS, draft.budget)}
              hideTitle={Boolean(only)}
              divider={!only}
            >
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
          ) : null}

          {show('bhk') && draft.tab !== 'commercial' ? (
            <Group
              title={t('listing.sections.bhk')}
              value={labelOf(BHK_OPTIONS, draft.bhk)}
              hideTitle={Boolean(only)}
              divider={!only}
            >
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

          {show('commercial') && draft.tab !== 'residential' ? (
            <Group
              title={t('listing.sections.commercial')}
              value={labelOf(COMMERCIAL_OPTIONS, draft.config)}
              hideTitle={Boolean(only)}
              divider={!only}
            >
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

          {only ? null : (
            <Group
              title={t('listing.sections.status')}
              value={labelOf(STATUS_OPTIONS, draft.status)}
              divider
            >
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
          )}

          {only || locked.includes('city') ? null : (
            <Group
              title={t('listing.sections.city')}
              value={STATIC_CITIES.find((city) => city.slug === draft.city)?.name}
              divider
            >
              {cities.map((city) => (
                <Chip
                  key={city.slug}
                  label={city.name}
                  selected={draft.city === city.slug}
                  testID={`filter-city-${city.slug}`}
                  onPress={() => toggle('city', city.slug)}
                />
              ))}
              <Button
                variant="ghost"
                dense
                icon={allCities ? 'chevron-up' : 'chevron-down'}
                label={
                  allCities
                    ? t('listing.fewerCities')
                    : t('listing.allCities', { count: STATIC_CITIES.length })
                }
                onPress={() => setAllCities((value) => !value)}
                testID="filter-city-toggle"
              />
            </Group>
          )}
        </View>
      </BottomSheet>
    );
  },
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  flex: { flex: 1 },
});
