import { useEffect } from 'react';
import { router, type Href } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { blogTitle, formatBlogDate } from '@/api/domain/blog';
import { findCity } from '@/api/domain/cities';
import { imageUrl } from '@/api/images';
import type { ProjectSummary } from '@/api/schemas/project';
import {
  Button,
  ButtonRow,
  Card,
  Icon,
  Image,
  ProjectCard,
  ProjectMiniCard,
  PROJECT_CARD_IMAGE_HEIGHT,
  Skeleton,
  SkeletonGroup,
  Text,
  VideoReels,
  VideoViewer,
  type IconName,
} from '@/components/ui';
import { SALES_PHONE, TOP_DEVELOPERS } from '@/config/home';
import { useOpenProject } from '@/hooks/useOpenProject';
import { useSocialVideos } from '@/hooks/useSocialVideos';
import { analytics } from '@/lib/analytics';
import { perf } from '@/lib/perf';
import { useRecentViewedStore } from '@/stores/recent-viewed-store';
import { useTheme } from '@/theme';

import { HomeSection } from './HomeSection';
import { useFeaturedLaunches, useLatestArticles, useTestimonials, useTopPicks } from './hooks';

const CARD_WIDTH = 296;

/** Horizontal list with screen padding, used by the carousel sections. */
function Carousel({ children, label }: { children: React.ReactNode; label: string }) {
  const theme = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={label}
      contentContainerStyle={{
        paddingHorizontal: theme.layout.screenPadding,
        gap: theme.spacing.md,
      }}
    >
      {children}
    </ScrollView>
  );
}

function CarouselSkeleton() {
  const theme = useTheme();
  return (
    <SkeletonGroup>
      <View
        style={{
          flexDirection: 'row',
          gap: theme.spacing.md,
          paddingLeft: theme.layout.screenPadding,
        }}
      >
        {[0, 1].map((index) => (
          <Card
            key={index}
            style={{ width: CARD_WIDTH, padding: theme.spacing.md, gap: theme.spacing.sm }}
          >
            <Skeleton height={PROJECT_CARD_IMAGE_HEIGHT} radius="md" />
            <Skeleton width="70%" height={20} />
            <Skeleton width="45%" height={14} />
          </Card>
        ))}
      </View>
    </SkeletonGroup>
  );
}

function useOpenProjectFrom() {
  const open = useOpenProject();
  return (project: ProjectSummary, listName: string, index: number) => {
    analytics.track({
      name: 'select_item',
      params: { listName, projectSlug: project.slugURL, index },
    });
    open(project.slugURL);
  };
}

const withCity = (path: string, city: string | null) =>
  (city ? `${path}?city=${city}` : path) as Href;

// ---------- Recently viewed (on this device) ----------

/** Projects the user opened recently (last 20, MMKV). Hidden until there is one. */
export function RecentlyViewed() {
  const theme = useTheme();
  const { t } = useTranslation();
  const projects = useRecentViewedStore((state) => state.projects);
  const clear = useRecentViewedStore((state) => state.clear);
  const open = useOpenProject();
  if (!projects.length) return null;
  return (
    <View style={{ gap: theme.spacing.md }} testID="home-recently-viewed">
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: theme.layout.screenPadding,
        }}
      >
        <Text variant="title2" accessibilityRole="header" style={{ flex: 1 }}>
          {t('home.sections.recentlyViewed')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.clearRecentLabel')}
          onPress={clear}
          // 20 dp of text + 2 × 14 = 48 dp to tap
          hitSlop={{ top: 14, bottom: 14, left: 12, right: 12 }}
        >
          <Text variant="button" color="primary">
            {t('home.clearRecent')}
          </Text>
        </Pressable>
      </View>
      <Carousel label={t('home.sections.recentlyViewed')}>
        {projects.map((project, index) => (
          <ProjectMiniCard
            key={project.slug}
            layout="tile"
            name={project.name}
            image={project.image}
            locality={project.locality}
            price={project.price}
            testID={`recent-card-${index}`}
            onPress={() => {
              analytics.track({
                name: 'select_item',
                params: { listName: 'home_recently_viewed', projectSlug: project.slug, index },
              });
              open(project.slug);
            }}
          />
        ))}
      </Carousel>
    </View>
  );
}

// ---------- Category quick links ----------

const QUICK_LINKS: {
  key: 'buy' | 'newLaunch' | 'commercial' | 'plots' | 'all' | 'blog';
  icon: IconName;
  path: string;
  /** Listings open filtered to the chosen city; the blog has no city */
  byCity: boolean;
}[] = [
  { key: 'buy', icon: 'home-outline', path: '/projects/residential', byCity: true },
  { key: 'newLaunch', icon: 'sparkles-outline', path: '/projects/new-launches', byCity: true },
  { key: 'commercial', icon: 'storefront-outline', path: '/projects/commercial', byCity: true },
  { key: 'plots', icon: 'map-outline', path: '/projects/plots', byCity: true },
  { key: 'all', icon: 'grid-outline', path: '/projects/all', byCity: true },
  // The website's header links its blog; here it was only at the bottom of Home
  { key: 'blog', icon: 'newspaper-outline', path: '/blog', byCity: false },
];

export function QuickLinks({ city }: { city: string | null }) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: theme.layout.screenPadding,
        gap: theme.spacing.sm,
      }}
      testID="home-quick-links"
    >
      {QUICK_LINKS.map((link) => (
        <Pressable
          key={link.key}
          accessibilityRole="link"
          accessibilityLabel={t(`home.quickLinks.${link.key}`)}
          onPress={() => router.push(withCity(link.path, link.byCity ? city : null))}
          style={({ pressed }) => [
            styles.quickLink,
            {
              minWidth: 88,
              minHeight: 88,
              paddingHorizontal: theme.spacing.md,
              gap: theme.spacing.sm,
              borderRadius: theme.radius.lg,
              borderWidth: theme.layout.hairline,
              borderColor: theme.colors.border,
              backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
            },
          ]}
        >
          <View
            style={[
              styles.center,
              {
                width: 40,
                height: 40,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.primarySoft,
              },
            ]}
          >
            <Icon name={link.icon} size={20} color="onPrimarySoft" />
          </View>
          <Text variant="label" align="center" numberOfLines={2}>
            {t(`home.quickLinks.${link.key}`)}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// ---------- Featured new launches ----------

export function FeaturedLaunches({ city }: { city: string | null }) {
  const openProject = useOpenProjectFrom();
  const { t } = useTranslation();
  const query = useFeaturedLaunches(city);
  const hasContent = Boolean(query.data?.length);
  useEffect(() => {
    if (hasContent) perf.mark('home_content');
  }, [hasContent]);
  const cityName = city ? findCity(city)?.name : undefined;
  const title = cityName
    ? t('home.sections.featuredIn', { city: cityName })
    : t('home.sections.featured');
  return (
    <HomeSection
      testID="home-featured"
      title={title}
      onViewAll={() => router.push(withCity('/projects/new-launches', city))}
      isPending={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={!query.data?.length}
      skeleton={<CarouselSkeleton />}
    >
      <Carousel label={title}>
        {query.data?.map((project, index) => (
          <View key={project.slugURL} style={{ width: CARD_WIDTH }}>
            <ProjectCard
              project={project}
              testID={`featured-card-${index}`}
              fill
              onPress={() => openProject(project, 'home_featured', index)}
            />
          </View>
        ))}
      </Carousel>
    </HomeSection>
  );
}

// ---------- Top picks ----------

export function TopPicks() {
  const openProject = useOpenProjectFrom();
  const theme = useTheme();
  const { t } = useTranslation();
  const { picks, isPending, error, refetch } = useTopPicks();
  return (
    <HomeSection
      testID="home-top-picks"
      title={t('home.sections.topPicks')}
      isPending={isPending}
      error={error}
      onRetry={refetch}
      isEmpty={!picks.length}
      skeleton={<CarouselSkeleton />}
    >
      {picks.length === 1 ? (
        <View style={{ paddingHorizontal: theme.layout.screenPadding }}>
          <ProjectCard
            project={picks[0]!}
            onPress={() => openProject(picks[0]!, 'home_top_picks', 0)}
          />
        </View>
      ) : (
        <Carousel label={t('home.sections.topPicks')}>
          {picks.map((project, index) => (
            <View key={project.slugURL} style={{ width: CARD_WIDTH }}>
              <ProjectCard
                project={project}
                fill
                onPress={() => openProject(project, 'home_top_picks', index)}
              />
            </View>
          ))}
        </Carousel>
      )}
    </HomeSection>
  );
}

// ---------- Top developers ----------

export function TopDevelopers() {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <HomeSection
      title={t('home.sections.developers')}
      onViewAll={() => router.push('/builders' as Href)}
    >
      <View
        style={[
          styles.grid,
          { paddingHorizontal: theme.layout.screenPadding, gap: theme.spacing.sm },
        ]}
      >
        {TOP_DEVELOPERS.map((developer) => (
          <Pressable
            key={developer.slug}
            accessibilityRole="link"
            accessibilityLabel={developer.name}
            onPress={() => router.push(`/builder/${developer.slug}` as Href)}
            style={({ pressed }) => [
              styles.developer,
              {
                padding: theme.spacing.sm,
                gap: theme.spacing.xs,
                borderRadius: theme.radius.md,
                borderWidth: theme.layout.hairline,
                borderColor: theme.colors.border,
                // Logos are designed for white backgrounds, in both themes
                backgroundColor: pressed ? theme.colors.surfacePressed : '#FFFFFF',
              },
            ]}
          >
            <Image
              uri={imageUrl({ type: 'builder', builderSlug: developer.slug, file: developer.logo })}
              alt=""
              contentFit="contain"
              style={{ height: 48, width: '100%', backgroundColor: 'transparent' }}
            />
            <Text variant="caption" align="center" numberOfLines={1} style={{ color: '#374151' }}>
              {developer.name}
            </Text>
          </Pressable>
        ))}
      </View>
    </HomeSection>
  );
}

// ---------- Testimonials ----------

export function Testimonials() {
  const theme = useTheme();
  const { t } = useTranslation();
  const query = useTestimonials();
  return (
    <HomeSection
      testID="home-testimonials"
      title={t('home.sections.testimonials')}
      isPending={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={!query.data?.length}
      skeleton={<CarouselSkeleton />}
    >
      <Carousel label={t('home.sections.testimonials')}>
        {query.data?.map((item) => (
          <Card key={item.id} style={{ width: CARD_WIDTH, gap: theme.spacing.sm }}>
            <Icon name="chatbox-ellipses-outline" size={24} color="accentText" />
            <Text variant="body" numberOfLines={7}>
              {item.testimonialText.trim()}
            </Text>
            <View style={{ marginTop: 'auto', gap: theme.spacing.xxs }}>
              <Text variant="bodyStrong">{item.clientName}</Text>
              <Text variant="caption" color="textMuted" numberOfLines={1}>
                {[item.clientRole, item.projectName].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </Card>
        ))}
      </Carousel>
    </HomeSection>
  );
}

// ---------- Latest articles ----------

const ARTICLE_WIDTH = 264;

/** The website Home's blog strip: its 3 newest posts. */
export function LatestArticles() {
  const theme = useTheme();
  const { t } = useTranslation();
  const query = useLatestArticles();
  const title = t('blog.homeTitle');
  return (
    <HomeSection
      testID="home-articles"
      title={title}
      onViewAll={() => router.push('/blog' as Href)}
      isPending={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={!query.data?.length}
      skeleton={<CarouselSkeleton />}
    >
      <Carousel label={title}>
        {query.data?.map((blog, index) => {
          const name = blogTitle(blog.blogTitle);
          const date = formatBlogDate(blog.createdAt, 'medium');
          return (
            <Card
              key={blog.slugUrl}
              onPress={() => router.push(`/blog/${blog.slugUrl}` as Href)}
              accessibilityLabel={[name, date].filter(Boolean).join('. ')}
              accessibilityHint={t('blog.readHint')}
              testID={`home-article-${index}`}
              style={{ width: ARTICLE_WIDTH, padding: theme.spacing.md, gap: theme.spacing.sm }}
            >
              <Image
                uri={imageUrl({ type: 'blog', file: blog.blogImage })}
                alt=""
                style={{ height: 128, borderRadius: theme.radius.md }}
              />
              <Text variant="bodyStrong" numberOfLines={3}>
                {name}
              </Text>
              {date ? (
                <Text variant="label" color="textMuted">
                  {date}
                </Text>
              ) : null}
            </Card>
          );
        })}
      </Carousel>
    </HomeSection>
  );
}

// ---------- MPF social videos ----------

/** The website Home's "Social Feeds from MPF on Instagram" (after its blog strip). */
export function SocialVideos() {
  const social = useSocialVideos('home');
  return (
    <HomeSection testID="home-social" title={social.title}>
      <VideoReels {...social.reels} edge="inset" />
      <VideoViewer {...social.viewer} />
    </HomeSection>
  );
}

// ---------- Talk to an expert ----------

export function ExpertBlock() {
  const theme = useTheme();
  const { t } = useTranslation();
  const call = () => {
    analytics.track({ name: 'call_click', params: { source: 'home' } });
    void Linking.openURL(`tel:${SALES_PHONE.e164}`);
  };
  const whatsapp = () => {
    analytics.track({ name: 'whatsapp_click', params: { source: 'home' } });
    const text = encodeURIComponent(t('home.expert.whatsappText'));
    void Linking.openURL(`https://wa.me/${SALES_PHONE.e164.replace('+', '')}?text=${text}`);
  };
  return (
    <View style={{ paddingHorizontal: theme.layout.screenPadding }}>
      <Card style={{ gap: theme.spacing.md }}>
        <View style={{ gap: theme.spacing.xs }}>
          <Text variant="title2" accessibilityRole="header">
            {t('home.expert.title')}
          </Text>
          <Text variant="body" color="textMuted">
            {t('home.expert.message')}
          </Text>
          <Text variant="label" color="textMuted">
            {SALES_PHONE.display}
          </Text>
        </View>
        <ButtonRow
          items={[
            {
              key: 'call',
              label: t('home.expert.call'),
              icon: 'call',
              variant: 'secondary',
              onPress: call,
            },
            {
              key: 'whatsapp',
              label: t('home.expert.whatsapp'),
              shortLabel: t('home.expert.whatsappShort'),
              accessibilityLabel: t('home.expert.whatsappA11y'),
              icon: 'logo-whatsapp',
              variant: 'secondary',
              onPress: whatsapp,
            },
          ]}
          testID="home-expert-actions"
        />
        <Button
          label={t('home.expert.enquire')}
          icon="chatbubble-ellipses"
          variant="accent"
          onPress={() => {
            analytics.track({ name: 'enquiry_start', params: { source: 'home' } });
            router.push('/enquiry');
          }}
          fullWidth
        />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  quickLink: { alignItems: 'center', justifyContent: 'center', padding: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  // Three per row: logos stay legible on 360 dp phones
  developer: { width: '31.5%', alignItems: 'center' },
});
