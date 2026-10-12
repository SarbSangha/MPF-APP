import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { builderDirectory, type DirectoryBuilder } from '@/api/domain/builders';
import { builderQueries } from '@/api/queries';
import {
  EmptyState,
  ErrorState,
  Header,
  Icon,
  SearchField,
  Skeleton,
  SkeletonGroup,
  Text,
} from '@/components/ui';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useTheme } from '@/theme';

import { BuilderLogo } from './BuilderIntro';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Builders A–Z with search, from the light list (builder/get-all, 43 KB, cached for a day).
 * Logos come from a build-time map (src/config/builder-logos.generated.ts); others show initials.
 */
export function BuildersDirectoryScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const query = useQuery(builderQueries.list());
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search, 150);
  const sections = useMemo(
    () => (query.data ? builderDirectory(query.data, debounced) : []),
    [query.data, debounced],
  );
  const total = sections.reduce((sum, section) => sum + section.data.length, 0);

  const header = (
    <View style={{ gap: theme.spacing.md, paddingVertical: theme.spacing.md }}>
      <SearchField
        value={search}
        onChangeText={setSearch}
        placeholder={t('builders.search')}
        accessibilityLabel={t('builders.search')}
        testID="builders-search"
      />
      {query.data ? (
        <Text variant="label" color="textMuted" accessibilityLiveRegion="polite">
          {t('builders.count', { count: total })}
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Header title={t('builders.title')} onBack={back} />
      {query.isPending ? (
        <View style={{ padding: theme.layout.screenPadding, gap: theme.spacing.md }}>
          <SkeletonGroup>
            <View style={{ gap: theme.spacing.md }}>
              {Array.from({ length: 8 }, (_, i) => (
                <Skeleton key={i} height={56} radius="md" />
              ))}
            </View>
          </SkeletonGroup>
        </View>
      ) : query.isError && !query.data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => String(item.id)}
          stickySectionHeadersEnabled
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListHeaderComponent={header}
          contentContainerStyle={{
            paddingHorizontal: theme.layout.screenPadding,
            paddingBottom: insets.bottom + theme.spacing.xxxl,
          }}
          renderSectionHeader={({ section }) => (
            <View
              style={{
                backgroundColor: theme.colors.background,
                paddingVertical: theme.spacing.xs,
              }}
            >
              <Text variant="label" color="primary" accessibilityRole="header">
                {section.title}
              </Text>
            </View>
          )}
          renderItem={({ item }) => <BuilderRow builder={item} />}
          ListEmptyComponent={
            <EmptyState
              icon="search"
              title={t('builders.emptyTitle')}
              message={t('builders.emptyMessage', { query: search.trim() })}
            />
          }
          testID="builders-list"
        />
      )}
    </View>
  );
}

function BuilderRow({ builder }: { builder: DirectoryBuilder }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={builder.name}
      onPress={() => router.push(`/builder/${builder.slug}` as Href)}
      testID={`builder-row-${builder.slug}`}
      style={({ pressed }) => [
        styles.row,
        {
          gap: theme.spacing.md,
          minHeight: theme.layout.minTouch + theme.spacing.md,
          paddingVertical: theme.spacing.xs,
          backgroundColor: pressed ? theme.colors.surfacePressed : 'transparent',
        },
      ]}
    >
      <BuilderLogo slug={builder.slug} name={builder.name} size={44} />
      <Text variant="body" style={styles.flex} numberOfLines={2}>
        {builder.name}
      </Text>
      <Icon name="chevron-forward" size={20} color="textSubtle" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
