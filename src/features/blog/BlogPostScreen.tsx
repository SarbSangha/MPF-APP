import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  blogAuthor,
  blogKeywords,
  blogSections,
  blogTitle,
  blogToc,
  blogWebUrl,
  formatBlogDate,
} from '@/api/domain/blog';
import { isApiError } from '@/api/errors';
import { imageUrl } from '@/api/images';
import { blogQueries } from '@/api/queries';
import type { BlogDetail } from '@/api/schemas/content';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Header,
  Image,
  ProjectCard,
  RichText,
  Skeleton,
  SkeletonGroup,
  Text,
} from '@/components/ui';
import { useOpenProject } from '@/hooks/useOpenProject';
import { analytics } from '@/lib/analytics';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import { useTheme } from '@/theme';

import { BlogCard, BLOG_IMAGE_RATIO } from './BlogCard';

const RELATED_COUNT = 3;

const back = () => (router.canGoBack() ? router.back() : router.replace('/blog' as Href));

function PostSkeleton() {
  const theme = useTheme();
  return (
    <View style={{ padding: theme.layout.screenPadding }}>
      <SkeletonGroup>
        <View style={{ gap: theme.spacing.md }}>
          <Skeleton height={180} radius="md" />
          <Skeleton height={28} width="95%" />
          <Skeleton height={28} width="70%" />
          <Skeleton height={14} width="45%" />
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} height={16} width={i % 3 === 2 ? '80%' : '100%'} />
          ))}
        </View>
      </SkeletonGroup>
    </View>
  );
}

/**
 * The website's /blog/{slug}: featured image, title, author and date, table of contents (from
 * the body's H2s), the article, its keywords, Related Blogs (the 3 newest posts), Latest Property
 * and an enquiry prompt that opens the app's one lead form.
 */
export function BlogPostScreen({ slug }: { slug: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const query = useQuery(blogQueries.detail(slug));
  const post = query.data;
  const notFound = isApiError(query.error) && query.error.kind === 'not-found';

  const share = useCallback(async () => {
    if (!post) return;
    const url = blogWebUrl(env.webUrl, post.slugUrl);
    const title = blogTitle(post.blogTitle);
    try {
      const result = await Share.share({
        message: t('blog.shareMessage', { title, url }),
        url,
        title,
      });
      if (result.action === Share.sharedAction) {
        analytics.track({ name: 'share', params: { contentType: 'blog', id: post.slugUrl } });
      }
    } catch (error) {
      logger.warn('[share]', error);
    }
  }, [post, t]);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Header
        title={t('blog.title')}
        onBack={back}
        actions={
          post
            ? [
                {
                  icon: 'share-social-outline',
                  accessibilityLabel: t('blog.share'),
                  onPress: share,
                },
              ]
            : []
        }
      />
      {post ? (
        <PostBody post={post} bottomInset={insets.bottom} />
      ) : notFound ? (
        <EmptyState
          icon="newspaper-outline"
          title={t('blog.notFoundTitle')}
          message={t('blog.notFoundMessage')}
          actionLabel={t('blog.browse')}
          onAction={() => router.replace('/blog' as Href)}
        />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <PostSkeleton />
      )}
    </View>
  );
}

function PostBody({ post, bottomInset }: { post: BlogDetail; bottomInset: number }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const scroll = useRef<ScrollView>(null);
  const bodyTop = useRef(0);
  const sectionTops = useRef<Record<number, number>>({});

  const sections = useMemo(() => blogSections(post.blogDescription), [post.blogDescription]);
  const toc = useMemo(() => blogToc(sections), [sections]);
  const keywords = useMemo(() => blogKeywords(post.blogKeywords), [post.blogKeywords]);
  const title = blogTitle(post.blogTitle);
  const date = formatBlogDate(post.createdAt, 'long');
  const uri = imageUrl({ type: 'blog', file: post.blogImage });

  const goToSection = (index: number) => {
    const top = sectionTops.current[index];
    if (top === undefined) return;
    scroll.current?.scrollTo({ y: bodyTop.current + top, animated: true });
  };

  return (
    <ScrollView
      ref={scroll}
      contentContainerStyle={{ paddingBottom: bottomInset + theme.spacing.xxxl }}
      testID="blog-post"
    >
      <View
        style={[
          styles.capped,
          {
            maxWidth: theme.layout.maxContentWidth,
            padding: theme.layout.screenPadding,
            gap: theme.spacing.lg,
          },
        ]}
      >
        {uri ? (
          <Image
            uri={uri}
            alt={title}
            style={{ aspectRatio: BLOG_IMAGE_RATIO, borderRadius: theme.radius.md }}
          />
        ) : null}
        <View style={{ gap: theme.spacing.sm }}>
          <Text variant="title1" accessibilityRole="header" testID="blog-post-title">
            {title}
          </Text>
          <Text variant="label" color="textMuted">
            {t('blog.by', { author: blogAuthor(post, 'My Property Fact') })}
            {date ? ` · ${date}` : ''}
          </Text>
        </View>

        {toc.length ? (
          <Card style={{ gap: theme.spacing.xs }} testID="blog-toc">
            <Text variant="title3" accessibilityRole="header">
              {t('blog.toc')}
            </Text>
            {toc.map((item, position) => (
              <Pressable
                key={item.index}
                accessibilityRole="link"
                accessibilityLabel={`${position + 1}. ${item.text}`}
                onPress={() => goToSection(item.index)}
                testID={`blog-toc-${position}`}
                style={({ pressed }) => [
                  styles.tocRow,
                  {
                    gap: theme.spacing.sm,
                    minHeight: theme.layout.minTouch,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Text variant="body" color="textMuted">
                  {position + 1}.
                </Text>
                <Text variant="body" color="primary" style={styles.flex}>
                  {item.text}
                </Text>
              </Pressable>
            ))}
          </Card>
        ) : null}

        <View
          style={{ gap: theme.spacing.lg }}
          onLayout={(event) => {
            bodyTop.current = event.nativeEvent.layout.y;
          }}
          testID="blog-body"
        >
          {sections.map((section, index) => (
            <View
              key={index}
              onLayout={(event) => {
                sectionTops.current[index] = event.nativeEvent.layout.y;
              }}
            >
              <RichText html={section.html} />
            </View>
          ))}
        </View>

        {keywords.length ? (
          <View style={{ gap: theme.spacing.sm }}>
            <Text variant="title3" accessibilityRole="header">
              {t('blog.topics')}
            </Text>
            <View style={[styles.chips, { gap: theme.spacing.sm }]}>
              {keywords.map((keyword) => (
                <Chip key={keyword} label={keyword} />
              ))}
            </View>
          </View>
        ) : null}

        <Card style={{ gap: theme.spacing.md }}>
          <View style={{ gap: theme.spacing.xs }}>
            <Text variant="title3" accessibilityRole="header">
              {t('blog.enquireTitle')}
            </Text>
            <Text variant="body" color="textMuted">
              {t('blog.enquireMessage')}
            </Text>
          </View>
          <Button
            label={t('blog.enquire')}
            icon="chatbubble-ellipses"
            variant="accent"
            fullWidth
            onPress={() => {
              analytics.track({ name: 'enquiry_start', params: { source: 'blog' } });
              router.push('/enquiry?source=blog' as Href);
            }}
            testID="blog-enquire"
          />
        </Card>

        <RelatedBlogs currentSlug={post.slugUrl} />
        <LatestProperty />
      </View>
    </ScrollView>
  );
}

/** "Related Blogs" on the website are simply the 3 newest posts. */
function RelatedBlogs({ currentSlug }: { currentSlug: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const query = useQuery(blogQueries.latest(RELATED_COUNT));
  if (!query.data?.length) return null;
  return (
    <View style={{ gap: theme.spacing.md }} testID="blog-related">
      <Text variant="title2" accessibilityRole="header">
        {t('blog.related')}
      </Text>
      {query.data.map((blog, index) => (
        <BlogCard
          key={blog.slugUrl}
          blog={blog}
          compact
          testID={`blog-related-${index}`}
          onPress={() => {
            if (blog.slugUrl !== currentSlug) router.push(`/blog/${blog.slugUrl}` as Href);
          }}
        />
      ))}
    </View>
  );
}

function LatestProperty() {
  const theme = useTheme();
  const { t } = useTranslation();
  const openProject = useOpenProject();
  // Read once per visit so the 10-day rotation can't change while the post is open
  const [now] = useState(() => Date.now());
  const query = useQuery(blogQueries.latestProperty(now));
  const project = query.data;
  if (!project) return null;
  return (
    <View style={{ gap: theme.spacing.md }} testID="blog-latest-property">
      <Text variant="title2" accessibilityRole="header">
        {t('blog.latestProperty')}
      </Text>
      <ProjectCard project={project} onPress={() => openProject(project.slugURL)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  capped: { width: '100%', alignSelf: 'center' },
  tocRow: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
});
