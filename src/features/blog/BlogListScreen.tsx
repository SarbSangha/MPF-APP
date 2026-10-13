import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BLOG_SEARCH_MIN_LENGTH, searchBlogs } from '@/api/domain/blog';
import { blogQueries } from '@/api/queries';
import type { BlogSummary } from '@/api/schemas/content';
import {
  EmptyState,
  ErrorState,
  Header,
  SearchField,
  Skeleton,
  SkeletonGroup,
  Text,
} from '@/components/ui';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { analytics } from '@/lib/analytics';
import { useTheme } from '@/theme';

import { BlogCard } from './BlogCard';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
const openBlog = (slug: string) => router.push(`/blog/${slug}` as Href);

function Separator() {
  const theme = useTheme();
  return <View style={{ height: theme.spacing.md }} />;
}

function BlogListSkeleton({ count = 3 }: { count?: number }) {
  const theme = useTheme();
  return (
    <SkeletonGroup>
      <View style={{ gap: theme.spacing.lg }}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={{ gap: theme.spacing.sm }}>
            <Skeleton height={172} radius="md" />
            <Skeleton height={20} width="90%" />
            <Skeleton height={14} width="50%" />
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

/**
 * The website's /blog: posts newest first (infinite scroll here instead of 3 per page) and its
 * search. Search matches title and description on the device over the summary list, because the
 * API's `search` param does not filter (see getAllBlogSummaries).
 */
export function BlogListScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const term = useDebouncedValue(search, 250).trim();
  const searching = term.length >= BLOG_SEARCH_MIN_LENGTH;

  const pages = useInfiniteQuery(blogQueries.list());
  const summaries = useQuery({ ...blogQueries.summaries(), enabled: searching });
  const active = searching ? summaries : pages;

  const posts = useMemo(
    () => pages.data?.pages.flatMap((page) => page.content) ?? [],
    [pages.data],
  );
  const matches = useMemo(
    () => (searching && summaries.data ? searchBlogs(summaries.data, term) : []),
    [searching, summaries.data, term],
  );
  const data = searching ? matches : posts;

  const [refreshing, setRefreshing] = useState(false);
  const refetch = active.refetch;
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void refetch().finally(() => setRefreshing(false));
  }, [refetch]);

  const renderItem = useCallback(
    ({ item, index }: { item: BlogSummary; index: number }) => (
      <BlogCard blog={item} testID={`blog-card-${index}`} onPress={() => openBlog(item.slugUrl)} />
    ),
    [],
  );

  const empty = active.isPending ? (
    <BlogListSkeleton />
  ) : active.isError && !data.length ? (
    <ErrorState error={active.error} onRetry={() => void active.refetch()} />
  ) : searching ? (
    <EmptyState
      icon="search"
      title={t('blog.noMatchTitle')}
      message={t('blog.noMatchMessage', { query: term })}
    />
  ) : (
    <EmptyState
      icon="newspaper-outline"
      title={t('blog.emptyTitle')}
      message={t('blog.emptyMessage')}
    />
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Header title={t('blog.title')} onBack={back} />
      <FlashList
        data={data}
        keyExtractor={(item) => item.slugUrl}
        renderItem={renderItem}
        ItemSeparatorComponent={Separator}
        // When a refresh brings a newer post, show it at the top instead of holding the old
        // first card in place (which pushed the heading and search off screen)
        maintainVisibleContentPosition={{ disabled: true }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingHorizontal: theme.layout.screenPadding,
          paddingBottom: insets.bottom + theme.spacing.xxxl,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        onEndReached={() => {
          if (!searching && pages.hasNextPage && !pages.isFetchingNextPage) {
            void pages.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.6}
        ListHeaderComponent={
          <View style={{ gap: theme.spacing.md, paddingVertical: theme.spacing.md }}>
            <SearchField
              value={search}
              onChangeText={setSearch}
              onSubmitEditing={() => {
                if (searching) {
                  analytics.track({
                    name: 'search',
                    params: { query: term, resultCount: matches.length },
                  });
                }
              }}
              placeholder={t('blog.search')}
              accessibilityLabel={t('blog.search')}
              testID="blog-search"
            />
            {searching ? (
              summaries.data ? (
                <Text variant="label" color="textMuted" accessibilityLiveRegion="polite">
                  {t('blog.resultCount', { count: matches.length })}
                </Text>
              ) : null
            ) : (
              <Text variant="title2" accessibilityRole="header">
                {t('blog.heading')}
              </Text>
            )}
          </View>
        }
        ListEmptyComponent={empty}
        ListFooterComponent={
          searching || !posts.length ? null : pages.isFetchingNextPage ? (
            <View style={{ paddingTop: theme.spacing.md }}>
              <BlogListSkeleton count={1} />
            </View>
          ) : !pages.hasNextPage ? (
            <Text
              variant="label"
              color="textSubtle"
              align="center"
              style={{ paddingTop: theme.spacing.xl }}
            >
              {t('blog.endOfList')}
            </Text>
          ) : null
        }
        testID="blog-list"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
