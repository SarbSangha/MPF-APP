import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  blogAuthor,
  blogFaq,
  blogKeywords,
  blogReadMinutes,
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
  Accordion,
  AccordionItem,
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
import { openExternal } from '@/lib/links';
import { logger } from '@/lib/logger';
import { useTheme } from '@/theme';

import { BLOG_IMAGE_RATIO } from './BlogCard';
import { BlogRow } from './BlogRow';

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
  // Once the article's own title has scrolled away, the header shows it (as 99acres does)
  const [titleInHeader, setTitleInHeader] = useState(false);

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
        title={post && titleInHeader ? blogTitle(post.blogTitle) : t('blog.title')}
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
        <PostBody
          post={post}
          bottomInset={insets.bottom}
          onTitleScrolledAway={setTitleInHeader}
          onShare={share}
        />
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

/**
 * How far through the article the reader is, as a bar under the header: 0 at the top, full when
 * the article's last paragraph is on screen (Topics, the enquiry card and Related Blogs come
 * after the article and don't count). Runs on the UI thread; screen readers skip it.
 */
export function readingProgress(scrollY: number, articleEnd: number, viewport: number): number {
  'worklet';
  const distance = articleEnd - viewport;
  if (distance <= 0) return articleEnd > 0 ? 1 : 0;
  return Math.min(Math.max(scrollY / distance, 0), 1);
}

function ReadingProgress({ progress }: { progress: SharedValue<number> }) {
  const theme = useTheme();
  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  return (
    <View
      // The header's bottom edge, filling in its light text colour: a primary-green fill under the
      // green header read as part of the header
      style={{ height: theme.spacing.xs, backgroundColor: theme.colors.header }}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      testID="blog-progress"
    >
      <Animated.View style={[styles.fill, { backgroundColor: theme.colors.onHeaderMuted }, fill]} />
    </View>
  );
}

function PostBody({
  post,
  bottomInset,
  onTitleScrolledAway,
  onShare,
}: {
  post: BlogDetail;
  bottomInset: number;
  onShare: () => void;
  onTitleScrolledAway: (away: boolean) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(0);
  const viewport = useSharedValue(0);
  const articleEnd = useSharedValue(0);
  const titleBottom = useSharedValue(0);
  const progress = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
    progress.set(readingProgress(scrollY.get(), articleEnd.get(), viewport.get()));
  });
  useAnimatedReaction(
    () => titleBottom.get() > 0 && scrollY.get() > titleBottom.get(),
    (away, before) => {
      if (away !== before) runOnJS(onTitleScrolledAway)(away);
    },
  );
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
    <>
      <ReadingProgress progress={progress} />
      <Animated.ScrollView
        ref={scroll}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onLayout={(event) => {
          viewport.set(event.nativeEvent.layout.height);
          progress.set(readingProgress(scrollY.get(), articleEnd.get(), viewport.get()));
        }}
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
          <View
            style={{ gap: theme.spacing.sm }}
            onLayout={(event) => {
              titleBottom.set(event.nativeEvent.layout.y + event.nativeEvent.layout.height);
            }}
          >
            <Text variant="title1" accessibilityRole="header" testID="blog-post-title">
              {title}
            </Text>
            <Text variant="label" color="textMuted">
              {t('blog.by', { author: blogAuthor(post, 'My Property Fact') })}
              {date ? ` · ${date}` : ''}
              {` · ${t('blog.readTime', { count: blogReadMinutes(post.blogDescription) })}`}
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
              const { y, height } = event.nativeEvent.layout;
              bodyTop.current = y;
              articleEnd.set(y + height);
              progress.set(readingProgress(scrollY.get(), articleEnd.get(), viewport.get()));
            }}
            testID="blog-body"
          >
            {sections.map((section, index) => {
              const faq = blogFaq(section);
              return (
                <View
                  key={index}
                  onLayout={(event) => {
                    sectionTops.current[index] = event.nativeEvent.layout.y;
                  }}
                >
                  {faq ? (
                    // Questions open in place instead of a wall of bold text
                    <View style={{ gap: theme.spacing.md }} testID="blog-faq">
                      <Text variant="title2" accessibilityRole="header">
                        {faq.title}
                      </Text>
                      <RichText html={faq.introHtml} variant="reading" />
                      <Accordion>
                        {faq.items.map((item, position) => (
                          <AccordionItem
                            key={position}
                            title={item.question}
                            initiallyOpen={position === 0}
                          >
                            <RichText html={item.answerHtml} />
                          </AccordionItem>
                        ))}
                      </Accordion>
                    </View>
                  ) : (
                    <RichText html={section.html} variant="reading" />
                  )}
                </View>
              );
            })}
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

          <View
            style={[
              styles.shareRow,
              {
                gap: theme.spacing.sm,
                paddingVertical: theme.spacing.md,
                borderTopWidth: theme.layout.hairline,
                borderBottomWidth: theme.layout.hairline,
                borderColor: theme.colors.border,
              },
            ]}
            testID="blog-share-row"
          >
            <Text variant="title3" style={styles.flex} accessibilityRole="header">
              {t('blog.shareTitle')}
            </Text>
            <Button
              label={t('blog.shareWhatsApp')}
              icon="logo-whatsapp"
              variant="secondary"
              dense
              onPress={() => {
                analytics.track({ name: 'whatsapp_click', params: { source: 'blog' } });
                const message = t('blog.shareMessage', {
                  title,
                  url: blogWebUrl(env.webUrl, post.slugUrl),
                });
                void openExternal(`https://wa.me/?text=${encodeURIComponent(message)}`);
              }}
              testID="blog-share-whatsapp"
            />
            <Button
              label={t('blog.shareShort')}
              icon="share-social-outline"
              variant="secondary"
              dense
              onPress={onShare}
              testID="blog-share-more"
            />
          </View>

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
      </Animated.ScrollView>
    </>
  );
}

/** "Related Blogs" on the website are simply the 3 newest posts. */
function RelatedBlogs({ currentSlug }: { currentSlug: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  // One extra, so the post being read can be left out and three remain
  const query = useQuery(blogQueries.latest(RELATED_COUNT + 1));
  const related = (query.data ?? [])
    .filter((blog) => blog.slugUrl !== currentSlug)
    .slice(0, RELATED_COUNT);
  if (!related.length) return null;
  return (
    <View testID="blog-related">
      <Text variant="title2" accessibilityRole="header">
        {t('blog.related')}
      </Text>
      {related.map((blog, index) => (
        <View
          key={blog.slugUrl}
          style={{
            borderTopWidth: index ? theme.layout.hairline : 0,
            borderTopColor: theme.colors.border,
          }}
        >
          <BlogRow
            blog={blog}
            testID={`blog-related-${index}`}
            onPress={() => router.push(`/blog/${blog.slugUrl}` as Href)}
          />
        </View>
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
  fill: { height: '100%' },
  shareRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  flex: { flex: 1 },
  capped: { width: '100%', alignSelf: 'center' },
  tocRow: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
});
