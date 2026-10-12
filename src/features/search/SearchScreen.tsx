import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { findCity } from '@/api/domain/cities';
import {
  Button,
  Chip,
  EmptyState,
  ErrorState,
  HighlightedText,
  Icon,
  SearchField,
  Skeleton,
  SkeletonGroup,
  Text,
  type IconName,
} from '@/components/ui';
import { analytics } from '@/lib/analytics';
import { useRecentSearchStore } from '@/stores/recent-search-store';
import { useTheme } from '@/theme';

import { POPULAR_CITY_SLUGS, type Suggestion, type SuggestionKind } from './suggestions';
import { useSearchSuggestions } from './useSearchSuggestions';

const ICONS: Record<SuggestionKind, IconName> = {
  project: 'business-outline',
  builder: 'construct-outline',
  locality: 'location-outline',
  city: 'map-outline',
};

function Row({
  icon,
  children,
  onPress,
  accessibilityLabel,
  trailing,
  action,
}: {
  icon: IconName;
  children: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  /** Non-interactive content at the end of the row (e.g. a count) */
  trailing?: React.ReactNode;
  /** A second button (e.g. remove). Rendered beside the row, not inside it, so screen readers
   * can reach both. */
  action?: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [
          styles.row,
          styles.flex,
          {
            minHeight: 56,
            gap: theme.spacing.md,
            paddingHorizontal: theme.spacing.sm,
            borderRadius: theme.radius.md,
            backgroundColor: pressed ? theme.colors.surfacePressed : 'transparent',
          },
        ]}
      >
        <Icon name={icon} size={20} color="textMuted" />
        <View style={styles.flex}>{children}</View>
        {trailing}
      </Pressable>
      {action}
    </View>
  );
}

function PopularCities({ onSelect }: { onSelect: (slug: string) => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <Text variant="label" color="textMuted" accessibilityRole="header">
        {t('search.popularCities')}
      </Text>
      <View style={[styles.wrap, { gap: theme.spacing.sm }]}>
        {POPULAR_CITY_SLUGS.map((slug) => (
          <Chip
            key={slug}
            label={findCity(slug)?.name ?? slug}
            icon="location-outline"
            onPress={() => onSelect(slug)}
          />
        ))}
      </View>
      <View style={[styles.wrap, { paddingTop: theme.spacing.md }]}>
        <Chip
          label={t('builders.browseAll')}
          icon="business-outline"
          onPress={() => router.push('/builders' as Href)}
          testID="search-browse-builders"
        />
      </View>
    </View>
  );
}

/** Search tab: one box for project, builder, locality or city; recent searches; popular cities. */
export function SearchScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const input = useRef<TextInput>(null);
  const [query, setQuery] = useState('');
  const recent = useRecentSearchStore((state) => state.terms);
  const addRecent = useRecentSearchStore((state) => state.add);
  const removeRecent = useRecentSearchStore((state) => state.remove);
  const clearRecent = useRecentSearchStore((state) => state.clear);
  const search = useSearchSuggestions(query);

  // Focus the box whenever the tab opens (after the transition, so the keyboard animates in)
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => input.current?.focus(), 250);
      return () => clearTimeout(timer);
    }, []),
  );

  const open = (href: string, term: string, resultCount?: number) => {
    addRecent(term);
    analytics.track({ name: 'search', params: { query: term, resultCount } });
    input.current?.blur();
    router.push(href as Href);
  };

  const seeAll = () => {
    const term = query.trim();
    if (term.length < 2) return;
    open(`/projects/all?q=${encodeURIComponent(term)}`, term, search.total);
  };

  const openCity = (slug: string) => {
    analytics.track({ name: 'city_change', params: { city: slug, source: 'search' } });
    router.push(`/projects/all?city=${slug}` as Href);
  };

  const hasQuery = query.trim().length >= 2;
  const noResults =
    hasQuery && !search.isTyping && !search.isLoading && !search.error && search.total === 0;

  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      <View
        style={{
          backgroundColor: theme.colors.header,
          paddingTop: insets.top + theme.spacing.sm,
          paddingBottom: theme.spacing.md,
          paddingHorizontal: theme.layout.screenPadding,
        }}
      >
        <SearchField
          ref={input}
          onHeader
          value={query}
          onChangeText={setQuery}
          placeholder={t('search.placeholder')}
          onSubmitEditing={seeAll}
        />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          padding: theme.layout.screenPadding,
          gap: theme.spacing.xl,
          maxWidth: theme.layout.maxContentWidth,
          width: '100%',
          alignSelf: 'center',
        }}
      >
        {!hasQuery ? (
          <>
            {recent.length ? (
              <View style={{ gap: theme.spacing.xs }}>
                <View style={styles.row}>
                  <Text
                    variant="label"
                    color="textMuted"
                    style={styles.flex}
                    accessibilityRole="header"
                  >
                    {t('search.recent')}
                  </Text>
                  <Button label={t('search.clearRecent')} variant="ghost" onPress={clearRecent} />
                </View>
                {recent.map((term) => (
                  <Row
                    key={term}
                    icon="time-outline"
                    accessibilityLabel={term}
                    onPress={() => setQuery(term)}
                    action={
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('search.removeRecent', { term })}
                        onPress={() => removeRecent(term)}
                        hitSlop={8}
                        style={[
                          styles.center,
                          { width: theme.layout.minTouch, height: theme.layout.minTouch },
                        ]}
                      >
                        <Icon name="close" size={20} color="textMuted" />
                      </Pressable>
                    }
                  >
                    <Text variant="body" numberOfLines={1}>
                      {term}
                    </Text>
                  </Row>
                ))}
              </View>
            ) : null}
            <PopularCities onSelect={openCity} />
          </>
        ) : search.error && !search.groups.length ? (
          <ErrorState error={search.error} onRetry={search.retry} />
        ) : noResults ? (
          <>
            <EmptyState
              title={t('search.noResultsTitle', { query: query.trim() })}
              message={t('search.noResultsMessage')}
            />
            <PopularCities onSelect={openCity} />
          </>
        ) : (
          <View style={{ gap: theme.spacing.lg }}>
            <Row
              icon="search"
              accessibilityLabel={t('search.seeAll', { query: query.trim() })}
              onPress={seeAll}
              trailing={
                search.total !== undefined ? (
                  <Text variant="label" color="textMuted">
                    {t('search.seeAllCount', { count: search.total })}
                  </Text>
                ) : undefined
              }
            >
              <Text variant="bodyStrong" color="primary" numberOfLines={1}>
                {t('search.seeAll', { query: query.trim() })}
              </Text>
            </Row>

            {search.isLoading ? (
              <SkeletonGroup label={t('search.loading')}>
                <View style={{ gap: theme.spacing.md }}>
                  {[0, 1, 2, 3].map((index) => (
                    <View key={index} style={[styles.row, { gap: theme.spacing.md }]}>
                      <Skeleton width={20} height={20} radius="sm" />
                      <View style={[styles.flex, { gap: theme.spacing.xs }]}>
                        <Skeleton width="60%" height={16} />
                        <Skeleton width="40%" height={12} />
                      </View>
                    </View>
                  ))}
                </View>
              </SkeletonGroup>
            ) : (
              search.groups.map((group) => (
                <View key={group.kind} style={{ gap: theme.spacing.xs }}>
                  <Text variant="label" color="textMuted" accessibilityRole="header">
                    {t(`search.groups.${group.kind}`)}
                  </Text>
                  {group.items.map((item: Suggestion) => (
                    <Row
                      key={item.id}
                      icon={ICONS[item.kind]}
                      accessibilityLabel={[item.label, item.meta].filter(Boolean).join(', ')}
                      onPress={() => open(item.href, query.trim(), search.total)}
                    >
                      <HighlightedText text={item.label} match={item.match} numberOfLines={1} />
                      {item.meta ? (
                        <Text variant="caption" color="textMuted" numberOfLines={1}>
                          {item.meta}
                        </Text>
                      ) : null}
                    </Row>
                  ))}
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
