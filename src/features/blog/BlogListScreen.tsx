import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BLOG_SEARCH_MIN_LENGTH,
  blogCategories,
  blogsInCategory,
  searchBlogs,
} from '@/api/domain/blog';
import { blogQueries } from '@/api/queries';
import type { BlogSummary } from '@/api/schemas/content';
import {
  EmptyState,
  ErrorState,
  Header,
  Icon,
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

import { BLOG_IMAGE_RATIO, BlogCard } from './BlogCard';
import { BLOG_THUMB_WIDTH, BlogRow } from './BlogRow';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
const openBlog = (slug: string) => router.push(`/blog/${slug}` as Href);

/** The website's blog page shows 3 posts, then its social videos: here they follow post 3 */
export const SOCIAL_AFTER_POSTS = 3;
const SOCIAL_ROW = { kind: 'social' } as const;
type Row = BlogSummary | typeof SOCIAL_ROW;
const isSocial = (row: Row): row is typeof SOCIAL_ROW => row === SOCIAL_ROW;

/** A hairline between rows, as in 99acres' list */
function Separator() {
  const theme = useTheme();
  return <View style={{ height: theme.layout.hairline, backgroundColor: theme.colors.border }} />;
}

function BlogListSkeleton({ count = 4 }: { count?: number }) {
  const theme = useTheme();
  return (
    <SkeletonGroup>
      <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.md }}>
        {Array.from({ length: count }, (_, i) => (
          <View key={i} style={[styles.row, { gap: theme.spacing.md }]}>
            <Skeleton
              width={BLOG_THUMB_WIDTH}
              height={BLOG_THUMB_WIDTH / BLOG_IMAGE_RATIO}
              radius="sm"
            />
            <View style={[styles.flex, { gap: theme.spacing.sm }]}>
              <Skeleton height={12} width="30%" />
              <Skeleton height={18} width="95%" />
              <Skeleton height={18} width="70%" />
              <Skeleton height={12} width="35%" />
            </View>
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

/** All · Informative · Home Buying Tips …: underlined tabs, as on 99acres */
function CategoryTabs({
  categories,
  selected,
  onSelect,
}: {
  categories: { name: string; count: number }[];
  selected: string | undefined;
  onSelect: (category: string | undefined) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const tabs: { name: string | undefined; label: string }[] = [
    { name: undefined, label: t('blog.allCategories') },
    ...categories.map((item) => ({ name: item.name, label: item.name })),
  ];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      accessibilityLabel={t('blog.categories')}
      style={{ borderBottomColor: theme.colors.border, borderBottomWidth: theme.layout.hairline }}
      testID="blog-categories"
    >
      {tabs.map((tab) => {
        const active = tab.name === selected;
        return (
          <Pressable
            key={tab.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(tab.name)}
            style={[
              styles.center,
              {
                minHeight: theme.layout.minTouch,
                paddingHorizontal: theme.spacing.md,
                borderBottomWidth: theme.spacing.xxs,
                borderBottomColor: active ? theme.colors.primary : 'transparent',
              },
            ]}
          >
            <Text variant="button" color={active ? 'text' : 'textMuted'}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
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
  const [category, setCategory] = useState<string>();
  // Search and categories run on the device over the summary list (the API filters neither)
  const filtering = searching || category !== undefined;

  const pages = useInfiniteQuery(blogQueries.list());
  // Also loaded for the category tabs; cached, so it costs one request
  const summaries = useQuery(blogQueries.summaries());
  const active = filtering ? summaries : pages;
  const categories = useMemo(
    () => (summaries.data ? blogCategories(summaries.data) : []),
    [summaries.data],
  );

  const posts = useMemo(
    () => pages.data?.pages.flatMap((page) => page.content) ?? [],
    [pages.data],
  );
  const matches = useMemo(() => {
    if (!filtering || !summaries.data) return [];
    const inCategory = category ? blogsInCategory(summaries.data, category) : summaries.data;
    return searching ? searchBlogs(inCategory, term) : inCategory;
  }, [filtering, searching, category, summaries.data, term]);
  const data: Row[] = useMemo(
    () =>
      filtering
        ? matches
        : posts.length
          ? [...posts.slice(0, SOCIAL_AFTER_POSTS), SOCIAL_ROW, ...posts.slice(SOCIAL_AFTER_POSTS)]
          : [],
    [filtering, matches, posts],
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
      ) : index === 0 && !filtering ? (
        // The newest post leads, large
        <View style={{ paddingBottom: theme.spacing.md }}>
          <BlogCard blog={item} testID="blog-card-0" onPress={() => openBlog(item.slugUrl)} />
        </View>
      ) : (
        <BlogRow
          blog={item}
          // Numbered by post, not by row (the social row doesn't count)
          testID={`blog-card-${index > SOCIAL_AFTER_POSTS && !filtering ? index - 1 : index}`}
          onPress={() => openBlog(item.slugUrl)}
        />
      ),
    [theme.spacing, social.title, social.reels, filtering],
  );

  const empty = active.isPending ? (
    <BlogListSkeleton />
  ) : active.isError && !data.length ? (
    <ErrorState error={active.error} onRetry={() => void active.refetch()} />
  ) : filtering ? (
    <EmptyState
      icon="search"
      title={t('blog.noMatchTitle')}
      message={
        searching
          ? t('blog.noMatchMessage', { query: term })
          : t('blog.noCategoryMessage', { category: category ?? '' })
      }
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
        getItemType={(item, index) =>
          isSocial(item) ? 'social' : index === 0 && !filtering ? 'featured' : 'post'
        }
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
          if (!filtering && pages.hasNextPage && !pages.isFetchingNextPage) {
            void pages.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.6}
        ListHeaderComponent={
          <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.xl }}>
            {/* Intro, as 99acres' "News and Articles" */}
            <View style={[styles.center, { gap: theme.spacing.sm }]}>
              <View
                style={[
                  styles.center,
                  {
                    width: theme.spacing.huge + theme.spacing.lg,
                    height: theme.spacing.huge + theme.spacing.lg,
                    borderRadius: theme.radius.lg,
                    backgroundColor: theme.colors.primarySoft,
                  },
                ]}
              >
                <Icon name="newspaper-outline" size={32} color="primary" />
              </View>
              <Text variant="title1" align="center" accessibilityRole="header">
                {t('blog.heading')}
              </Text>
              <Text variant="body" color="textMuted" align="center">
                {t('blog.intro')}
              </Text>
            </View>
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
            {categories.length > 1 ? (
              <CategoryTabs categories={categories} selected={category} onSelect={setCategory} />
            ) : null}
            {filtering && summaries.data ? (
              <Text variant="label" color="textMuted" accessibilityLiveRegion="polite">
                {t('blog.resultCount', { count: matches.length })}
              </Text>
            ) : null}
          </View>
        }
        ListEmptyComponent={empty}
        ListFooterComponent={
          filtering || !posts.length ? null : pages.isFetchingNextPage ? (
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
  flex: { flex: 1 },
  row: { flexDirection: 'row' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
