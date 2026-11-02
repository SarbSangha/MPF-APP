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
  VideoReels,
  VideoViewer,
} from '@/components/ui';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useSocialVideos } from '@/hooks/useSocialVideos';
import { analytics } from '@/lib/analytics';
import { useTheme } from '@/theme';

import { BlogCard } from './BlogCard';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
const openBlog = (slug: string) => router.push(`/blog/${slug}` as Href);

/** The website's blog page shows 3 posts, then its social videos: here they follow post 3 */
export const SOCIAL_AFTER_POSTS = 3;
const SOCIAL_ROW = { kind: 'social' } as const;
type Row = BlogSummary | typeof SOCIAL_ROW;
const isSocial = (row: Row): row is typeof SOCIAL_ROW => row === SOCIAL_ROW;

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
  const data: Row[] = useMemo(
    () =>
      searching
        ? matches
        : posts.length
          ? [...posts.slice(0, SOCIAL_AFTER_POSTS), SOCIAL_ROW, ...posts.slice(SOCIAL_AFTER_POSTS)]
          : [],
    [searching, matches, posts],
  );
  const social = useSocialVideos('blog');

  const [refreshing, setRefreshing] = useState(false);
  const refetch = active.refetch;
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void refetch().finally(() => setRefreshing(false));
  }, [refetch]);

  const renderItem = useCallback(
    ({ item, index }: { item: Row; index: number }) =>
      isSocial(item) ? (
        <View style={{ gap: theme.spacing.md, paddingVertical: theme.spacing.sm }}>
          <Text variant="title2" accessibilityRole="header">
            {social.title}
          </Text>
          <VideoReels {...social.reels} edge="bleed" />
        </View>
      ) : (
        <BlogCard
          blog={item}
          // Numbered by post, not by row (the social row doesn't count)
          testID={`blog-card-${index > SOCIAL_AFTER_POSTS && !searching ? index - 1 : index}`}
          onPress={() => openBlog(item.slugUrl)}
        />
      ),
    [theme.spacing, social.title, social.reels, searching],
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
        keyExtractor={(item) => (isSocial(item) ? 'social' : item.slugUrl)}
        getItemType={(item) => (isSocial(item) ? 'social' : 'post')}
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
      <VideoViewer {...social.viewer} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
