import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect, type Href } from 'expo-router';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { blogTitle, formatBlogDate } from '@/api/domain/blog';
import { newestOwnerListings, ownerListingCard } from '@/api/domain/owner-listings';
import { findCity } from '@/api/domain/cities';
import { imageUrl } from '@/api/images';
import { ownerListingQueries } from '@/api/queries';
import type { ProjectSummary } from '@/api/schemas/project';
import {
  Button,
  ButtonRow,
  Card,
  Icon,
  Image,
  LoopCarousel,
  Marquee,
  OwnerListingCard,
  ProjectCard,
  ProjectMiniCard,
  QuoteMark,
  PROJECT_CARD_IMAGE_RATIO,
  Skeleton,
  SkeletonGroup,
  Text,
  TopPickCard,
  type IconName,
} from '@/components/ui';
import { DREAM_CITIES } from '@/config/dream-cities';
import { SALES_PHONE, TOP_DEVELOPERS } from '@/config/home';
import { SHORTS, SOCIAL_LINKS } from '@/config/social';
import { CLIENT_STORIES, CLIENT_STORY_RATING } from '@/config/testimonials';
import { topPickEditorial } from '@/config/top-picks-editorial';
import { TOOLS } from '@/config/tools';
import { useOpenProject } from '@/hooks/useOpenProject';
import { useOwnerCardLabels } from '@/hooks/useOwnerCardLabels';
import { useVerifiedContact } from '@/hooks/useVerifiedContact';
import { analytics } from '@/lib/analytics';
import { openLink } from '@/lib/links';
import { perf } from '@/lib/perf';
import { useRecentViewedStore } from '@/stores/recent-viewed-store';
import { useTheme } from '@/theme';

import { HomeSection } from './HomeSection';
import { useFeaturedLaunches, useLatestArticles, useTopPicks } from './hooks';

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
            <Skeleton aspectRatio={PROJECT_CARD_IMAGE_RATIO} radius="md" />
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
            builder={project.builder}
            status={project.status}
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
  key: 'buy' | 'newLaunch' | 'commercial' | 'plots' | 'tools' | 'all' | 'blog';
  icon: IconName;
  path: string;
  /** Listings open filtered to the chosen city; the blog has no city */
  byCity: boolean;
}[] = [
  { key: 'buy', icon: 'home-outline', path: '/projects/residential', byCity: true },
  { key: 'newLaunch', icon: 'sparkles-outline', path: '/projects/new-launches', byCity: true },
  { key: 'commercial', icon: 'storefront-outline', path: '/projects/commercial', byCity: true },
  { key: 'plots', icon: 'map-outline', path: '/projects/plots', byCity: true },
  // The website's header "Tools": Locate Score and the loan calculators
  { key: 'tools', icon: 'construct-outline', path: '/tools', byCity: false },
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

/** "01", "02": the website's slide counter */
const pad2 = (value: number) => String(value).padStart(2, '0');

/**
 * The website's "My Property Fact's Top Picks" spotlight: one big card at a time (swipe, or the
 * arrows, which go round from the last back to the first), with a counter and a progress bar.
 * Nothing moves by itself.
 */
export function TopPicks() {
  const openProject = useOpenProjectFrom();
  const theme = useTheme();
  const { t } = useTranslation();
  const { picks, isPending, error, refetch } = useTopPicks();
  const window = useWindowDimensions();
  const [width, setWidth] = useState(window.width);
  const [index, setIndex] = useState(0);
  const pager = useRef<ScrollView>(null);
  const total = picks.length;
  const current = Math.min(index, Math.max(total - 1, 0));

  const go = (next: number) => {
    const target = (next + total) % total;
    setIndex(target);
    pager.current?.scrollTo({ x: target * width, animated: true });
  };

  const header = (
    <View style={{ paddingHorizontal: theme.layout.screenPadding, gap: theme.spacing.xs }}>
      <Text variant="label" color="primary" style={styles.caps}>
        {t('home.topPicks.kicker')}
      </Text>
      <Text variant="title1" accessibilityRole="header">
        {t('home.topPicks.title')}
        <Text variant="title1" color="primary">
          {t('home.topPicks.titleAccent')}
        </Text>
      </Text>
      <Text variant="body" color="textMuted">
        {t('home.topPicks.subtitle')}
      </Text>
      {total > 1 ? (
        <View style={[styles.row, { gap: theme.spacing.md, marginTop: theme.spacing.xs }]}>
          <Text
            variant="title3"
            accessibilityLabel={t('home.topPicks.position', { current: current + 1, total })}
          >
            {pad2(current + 1)}
            <Text variant="title3" color="textMuted">
              {` / ${pad2(total)}`}
            </Text>
          </Text>
          <View
            style={[
              styles.flex,
              styles.track,
              { height: theme.spacing.xxs, backgroundColor: theme.colors.border },
            ]}
          >
            <View
              style={{
                width: `${((current + 1) / total) * 100}%`,
                height: '100%',
                backgroundColor: theme.colors.primary,
              }}
            />
          </View>
          <PickArrow
            icon="arrow-back"
            label={t('home.topPicks.previous')}
            onPress={() => go(current - 1)}
          />
          <PickArrow
            icon="arrow-forward"
            label={t('home.topPicks.next')}
            onPress={() => go(current + 1)}
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <HomeSection
      testID="home-top-picks"
      title={t('home.sections.topPicks')}
      header={header}
      isPending={isPending}
      error={error}
      onRetry={refetch}
      isEmpty={!total}
      skeleton={
        <View style={{ paddingHorizontal: theme.layout.screenPadding }}>
          <Skeleton aspectRatio={3 / 4} />
        </View>
      }
    >
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          accessibilityLabel={t('home.sections.topPicks')}
          onMomentumScrollEnd={(event) =>
            setIndex(Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1)))
          }
        >
          {picks.map((project, position) => (
            <View
              key={project.slugURL}
              style={{ width, paddingHorizontal: theme.layout.screenPadding }}
            >
              <TopPickCard
                project={project}
                editorial={topPickEditorial(project.slugURL)}
                onPress={() => openProject(project, 'home_top_picks', position)}
                testID={`top-pick-${project.slugURL}`}
              />
            </View>
          ))}
        </ScrollView>
      </View>
    </HomeSection>
  );
}

function PickArrow({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.center,
        {
          width: theme.layout.minTouch,
          height: theme.layout.minTouch,
          borderRadius: theme.radius.pill,
          borderWidth: theme.layout.hairline,
          borderColor: theme.colors.border,
          backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
        },
      ]}
    >
      <Icon name={icon} size={20} color="text" />
    </Pressable>
  );
}

// ---------- Properties by owners (the website's /properties) ----------

const OWNER_STRIP_COUNT = 6;

export function OwnerProperties() {
  const theme = useTheme();
  const { t } = useTranslation();
  const labels = useOwnerCardLabels();
  const query = useQuery(ownerListingQueries.list());
  const newest = newestOwnerListings(query.data ?? []).slice(0, OWNER_STRIP_COUNT);
  return (
    <HomeSection
      testID="home-owner-properties"
      title={t('ownerListings.title')}
      onViewAll={() => router.push('/properties' as Href)}
      isPending={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={!newest.length}
      skeleton={<CarouselSkeleton />}
    >
      <Carousel label={t('ownerListings.title')}>
        {newest.map((listing, index) => (
          <View key={listing.id} style={{ width: CARD_WIDTH, gap: theme.spacing.sm }}>
            <OwnerListingCard
              {...ownerListingCard(listing, labels)}
              onPress={() => router.push(`/properties/${encodeURIComponent(listing.id)}` as Href)}
              testID={`home-owner-${index}`}
            />
          </View>
        ))}
      </Carousel>
    </HomeSection>
  );
}

// ---------- Top developers ----------

const DEVELOPER_TILE_WIDTH = 128;

export function TopDevelopers() {
  const theme = useTheme();
  const { t } = useTranslation();
  // The strip stops while another screen or tab covers Home
  const focused = useHomeFocused();
  return (
    <HomeSection
      title={t('home.sections.developers')}
      onViewAll={() => router.push('/builders' as Href)}
    >
      {/* Scrolls by itself, like the website's strip; pause button, still with Reduce motion */}
      <Marquee
        data={TOP_DEVELOPERS}
        keyExtractor={(developer) => developer.slug}
        accessibilityLabel={t('home.sections.developers')}
        pauseLabel={t('home.marqueePause')}
        playLabel={t('home.marqueePlay')}
        active={focused}
        testID="home-developers"
        renderItem={(developer) => (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={developer.name}
            onPress={() => router.push(`/builder/${developer.slug}` as Href)}
            style={({ pressed }) => [
              styles.developer,
              {
                width: DEVELOPER_TILE_WIDTH,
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
        )}
      />
    </HomeSection>
  );
}

// ---------- Cities (the website's "Find your dream property in the city…" strip) ----------

const CITY_TILE_WIDTH = 104;
const CITY_CIRCLE = 84;
const CITY_ICON = 52;
/** How far the icons bob up and down as they drift past */
const CITY_WAVE = 10;

/** True when Home is the screen shown; the moving strips stop otherwise */
function useHomeFocused() {
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return focused;
}

export function DreamCities() {
  const theme = useTheme();
  const { t } = useTranslation();
  const focused = useHomeFocused();
  return (
    <HomeSection
      title={t('home.sections.dreamCities')}
      onViewAll={() => router.push('/projects/all' as Href)}
      testID="home-cities"
    >
      <Marquee
        data={DREAM_CITIES}
        keyExtractor={(city) => city.slug}
        accessibilityLabel={t('home.sections.dreamCities')}
        pauseLabel={t('home.citiesPause')}
        playLabel={t('home.citiesPlay')}
        active={focused}
        wave={CITY_WAVE}
        testID="home-cities-strip"
        renderItem={(city) => (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t('home.cityLink', { city: city.name })}
            onPress={() => router.push(`/city/${city.slug}` as Href)}
            style={[styles.city, { width: CITY_TILE_WIDTH, gap: theme.spacing.xs }]}
            testID={`home-city-${city.slug}`}
          >
            {({ pressed }) => (
              <>
                <View
                  style={[
                    styles.center,
                    {
                      width: CITY_CIRCLE,
                      height: CITY_CIRCLE,
                      borderRadius: theme.radius.pill,
                      borderWidth: theme.layout.hairline,
                      borderColor: pressed ? theme.colors.primary : theme.colors.border,
                      // The line-drawn icons are made for a light background, in both themes
                      backgroundColor: '#FFFFFF',
                      transform: [{ scale: pressed ? 0.96 : 1 }],
                    },
                  ]}
                >
                  <Image
                    uri={city.icon}
                    alt=""
                    contentFit="contain"
                    style={{ width: CITY_ICON, height: CITY_ICON, backgroundColor: 'transparent' }}
                  />
                </View>
                <Text
                  variant="label"
                  align="center"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                  color={pressed ? 'primary' : 'text'}
                >
                  {city.name}
                </Text>
              </>
            )}
          </Pressable>
        )}
      />
    </HomeSection>
  );
}

// ---------- Testimonials ----------

/** The website's "My Client's Stories": heading, story, who and where, five stars. */
export function Testimonials() {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <HomeSection testID="home-testimonials" title={t('home.sections.testimonials')}>
      {/* Swiped by hand with no end, like the website's slider (which wraps) */}
      <LoopCarousel
        data={CLIENT_STORIES}
        keyExtractor={(story) => story.id}
        itemWidth={CARD_WIDTH}
        accessibilityLabel={t('home.sections.testimonials')}
        testID="home-stories"
        renderItem={(story) => (
          <Card style={{ flex: 1, gap: theme.spacing.sm }}>
            <Icon name="chatbox-ellipses-outline" size={24} color="accentText" />
            {/* The website's heading row: the opening quote mark, then the story's heading */}
            <View style={[styles.row, styles.top, { gap: theme.spacing.sm }]}>
              <QuoteMark size={24} />
              <Text variant="title3" accessibilityRole="header" style={styles.flex}>
                {story.storyHeading}
              </Text>
            </View>
            <Text variant="body" color="textMuted">
              {story.testimonialText}
            </Text>
            <View style={{ marginTop: 'auto', gap: theme.spacing.xs }}>
              <Text variant="caption" color="textMuted">
                {'— '}
                <Text variant="caption" color="text">
                  {story.clientName}
                </Text>
                {', '}
                <Text variant="caption" color="textMuted" style={styles.italic}>
                  {story.clientLocation}
                </Text>
                {' / '}
                <Text variant="label" color="text">
                  {story.projectName}
                </Text>
              </Text>
              <View
                style={[styles.row, { gap: theme.spacing.xxs }]}
                accessible
                accessibilityRole="image"
                accessibilityLabel={t('home.rating', { count: CLIENT_STORY_RATING })}
              >
                {Array.from({ length: CLIENT_STORY_RATING }, (_, index) => (
                  <Icon key={index} name="star" size={16} color="accentText" />
                ))}
              </View>
            </View>
          </Card>
        )}
      />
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
export const SHORT_TILE_WIDTH = 144;
/** Portrait, like the shorts themselves (9:16) */
const SHORT_TILE_HEIGHT = (SHORT_TILE_WIDTH * 16) / 9;

/**
 * "MPF Shorts": the MPF videos and the Vastu reels as portrait tiles; a tile opens the full-screen
 * feed at that short.
 */
export function ShortsStrip() {
  const theme = useTheme();
  const { t } = useTranslation();
  const open = (id?: string) => router.push(id ? `/shorts?start=${id}` : '/shorts');
  return (
    <HomeSection testID="home-shorts" title={t('shorts.title')} onViewAll={() => open()}>
      <Carousel label={t('shorts.title')}>
        {SHORTS.map((short, index) => (
          <Pressable
            key={short.id}
            accessibilityRole="button"
            accessibilityLabel={short.caption}
            accessibilityHint={
              short.kind === 'video' ? t('shorts.playHint') : t('shorts.instagramHint')
            }
            onPress={() => open(short.id)}
            testID={`home-short-${index}`}
            style={({ pressed }) => ({
              width: SHORT_TILE_WIDTH,
              height: SHORT_TILE_HEIGHT,
              borderRadius: theme.radius.lg,
              overflow: 'hidden',
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Image uri={short.poster} alt="" style={StyleSheet.absoluteFill} />
            <View
              style={{
                position: 'absolute',
                top: theme.spacing.sm,
                right: theme.spacing.sm,
                width: theme.spacing.xxxl,
                height: theme.spacing.xxxl,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.photoScrim,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon
                name={short.kind === 'video' ? 'play' : 'logo-instagram'}
                size={16}
                color="onPhoto"
              />
            </View>
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                padding: theme.spacing.sm,
                backgroundColor: theme.colors.photoScrim,
              }}
            >
              <Text variant="caption" numberOfLines={3} style={{ color: theme.colors.onPhoto }}>
                {short.caption}
              </Text>
            </View>
          </Pressable>
        ))}
      </Carousel>
    </HomeSection>
  );
}

// ---------- Tools ----------

const TOOL_CARD_WIDTH = 216;

/** Locate Score and the loan calculators as cards (99acres' "Budget / EMI calculator" row) */
export function ToolsSection() {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <HomeSection
      testID="home-tools"
      title={t('tools.homeTitle')}
      onViewAll={() => router.push('/tools' as Href)}
    >
      <Carousel label={t('tools.homeTitle')}>
        {TOOLS.map((tool) => {
          const title = t(`tools.${tool.key}.title`);
          const description = t(`tools.${tool.key}.description`);
          return (
            <Pressable
              key={tool.key}
              accessibilityRole="button"
              accessibilityLabel={`${title}. ${description}`}
              onPress={() => {
                analytics.track({ name: 'tool_open', params: { tool: tool.key, source: 'home' } });
                router.push(tool.path as Href);
              }}
              testID={`home-tool-${tool.key}`}
              style={({ pressed }) => ({
                width: TOOL_CARD_WIDTH,
                gap: theme.spacing.md,
                padding: theme.spacing.lg,
                borderRadius: theme.radius.lg,
                borderWidth: theme.layout.hairline,
                borderColor: theme.colors.border,
                backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
              })}
            >
              <View
                style={[
                  styles.center,
                  {
                    width: theme.layout.minTouch,
                    height: theme.layout.minTouch,
                    borderRadius: theme.radius.pill,
                    backgroundColor: theme.colors.primarySoft,
                  },
                ]}
              >
                <Icon name={tool.icon} size={24} color="primary" />
              </View>
              <View style={{ gap: theme.spacing.xxs }}>
                <View style={[styles.row, { gap: theme.spacing.xs }]}>
                  <Text variant="title3" numberOfLines={1} style={{ flexShrink: 1 }}>
                    {title}
                  </Text>
                  <Icon name="arrow-forward" size={16} color="text" />
                </View>
                <Text variant="label" color="textMuted" numberOfLines={2}>
                  {description}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </Carousel>
    </HomeSection>
  );
}

// ---------- Talk to an expert ----------

export function ExpertBlock() {
  const theme = useTheme();
  const { t } = useTranslation();
  // A verified number first, then the call / chat and a lead for the sales team (no project)
  const contact = useVerifiedContact();
  const call = () => {
    analytics.track({ name: 'call_click', params: { source: 'home' } });
    contact('call', () => void Linking.openURL(`tel:${SALES_PHONE.e164}`));
  };
  const whatsapp = () => {
    analytics.track({ name: 'whatsapp_click', params: { source: 'home' } });
    const text = encodeURIComponent(t('home.expert.whatsappText'));
    contact(
      'whatsapp',
      () => void Linking.openURL(`https://wa.me/${SALES_PHONE.e164.replace('+', '')}?text=${text}`),
    );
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

// ---------- Footer (the website's: social links, disclaimer, copyright) ----------

export function HomeFooter() {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View
      style={{
        paddingHorizontal: theme.layout.screenPadding,
        paddingTop: theme.spacing.xl,
        gap: theme.spacing.lg,
        borderTopWidth: theme.layout.hairline,
        borderTopColor: theme.colors.border,
      }}
      testID="home-footer"
    >
      <View style={[styles.row, styles.centerRow, { gap: theme.spacing.md }]}>
        {SOCIAL_LINKS.map((link) => (
          <Pressable
            key={link.key}
            accessibilityRole="link"
            accessibilityLabel={t('home.footer.social', { network: link.label })}
            onPress={() => void openLink(link.url)}
            style={({ pressed }) => [
              styles.center,
              {
                width: theme.layout.minTouch,
                height: theme.layout.minTouch,
                borderRadius: theme.radius.pill,
                borderWidth: theme.layout.hairline,
                borderColor: theme.colors.border,
                backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
              },
            ]}
            testID={`home-social-${link.key}`}
          >
            <Icon name={link.icon} size={20} color="text" />
          </Pressable>
        ))}
      </View>
      <Text variant="caption" color="textMuted" align="center">
        {t('home.footer.disclaimer')}
      </Text>
      <Text variant="caption" color="textMuted" align="center">
        {t('home.footer.copyright', { year: new Date().getFullYear() })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  quickLink: { alignItems: 'center', justifyContent: 'center', padding: 8 },
  // Three per row: logos stay legible on 360 dp phones
  developer: { alignItems: 'center' },
  city: { alignItems: 'center' },
  centerRow: { justifyContent: 'center', flexWrap: 'wrap' },
  caps: { textTransform: 'uppercase' },
  top: { alignItems: 'flex-start' },
  track: { overflow: 'hidden' },
  italic: { fontStyle: 'italic' },
});
