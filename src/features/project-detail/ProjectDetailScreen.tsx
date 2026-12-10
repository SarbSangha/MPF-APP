import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  EmptyState,
  ErrorState,
  GalleryViewer,
  Header,
  Icon,
  OfflineBanner,
  ProjectHero,
  PROJECT_HERO_HEIGHT,
  Skeleton,
  StickyActionBar,
  Text,
  type IconName,
} from '@/components/ui';
import { priceInCrores } from '@/api/domain/city-projects';
import { whyBullets } from '@/api/domain/project-sections';
import { catalogQueries } from '@/api/queries';
import { useOpenProject } from '@/hooks/useOpenProject';
import { analytics } from '@/lib/analytics';
import { perf } from '@/lib/perf';
import { useRecentViewedStore } from '@/stores/recent-viewed-store';
import { useTheme } from '@/theme';

import { FloorPlansSection, GallerySection, KeyFacts, OverviewSection } from './sections';
import {
  AmenitiesSection,
  BrochureCard,
  EmiCard,
  BuilderSection,
  FaqSection,
  LocationSection,
  ProjectCarousel,
  WhySection,
} from './sections-more';
import { useRelatedProjects } from './useRelatedProjects';
import { useProjectActions } from './useProjectActions';
import { useProjectDetail } from './useProjectDetail';

type SectionKey =
  'overview' | 'amenities' | 'floorPlans' | 'gallery' | 'location' | 'builder' | 'faqs';

/** One tab and its content. Built only when the section has something to show. */
interface DetailSection {
  key: SectionKey;
  label: string;
  render: () => ReactNode;
}

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Project detail: photo hero, key facts, sticky tabs in the website's order (Overview, Amenities,
 * Floor plans, Gallery, Location, About the builder, FAQs; empty ones hidden), brochure, projects
 * in the same price range, similar projects, full-screen gallery and the sticky action bar.
 */
export function ProjectDetailScreen({ slug }: { slug: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { query, project, derived, notFound, offline } = useProjectDetail(slug);
  const actions = useProjectActions(project, derived?.snapshot);
  const related = useRelatedProjects(project);
  const nearbyCatalog = useQuery(catalogQueries.nearbyBenefits()).data ?? [];
  const openProject = useOpenProject();
  const addRecent = useRecentViewedStore((state) => state.add);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  // Viewed: analytics + recently viewed, once per project
  const snapshot = derived?.snapshot;
  const viewedSlug = useRef<string | null>(null);
  useEffect(() => {
    if (!project || !snapshot || viewedSlug.current === project.slugURL) return;
    perf.mark('project_content', project.slugURL);
    viewedSlug.current = project.slugURL;
    addRecent(snapshot);
    analytics.track({
      name: 'view_item',
      params: {
        projectSlug: project.slugURL,
        city: project.city ?? undefined,
        builder: project.builder?.slugURL ?? undefined,
      },
    });
  }, [project, snapshot, addRecent]);

  if (!project || !derived) {
    if (query.isPending) return <DetailSkeleton />;
    return (
      <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
        <Header title={t('screens.project.title')} onBack={goBack} />
        {notFound ? (
          <EmptyState
            icon="business-outline"
            title={t('project.notFoundTitle')}
            message={t('project.notFoundMessage')}
            actionLabel={t('project.browse')}
            onAction={() => router.replace('/projects/all')}
          />
        ) : (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        )}
      </View>
    );
  }

  const photoUrls = derived.photos.map((photo) => photo.url);
  const openViewer = (index: number) => setViewerIndex(index);
  const why = whyBullets(project.projectWalkthroughDescription);
  const builder = project.builder;
  const sections: DetailSection[] = [];
  if (project.projectWalkthroughDescription?.trim()) {
    sections.push({
      key: 'overview',
      label: t('project.tabs.overview'),
      render: () => (
        <View style={{ gap: theme.spacing.lg }}>
          <OverviewSection html={project.projectWalkthroughDescription ?? ''} />
          {why.length ? <WhySection bullets={why} /> : null}
        </View>
      ),
    });
  }
  if (project.amenities.length) {
    sections.push({
      key: 'amenities',
      label: t('project.tabs.amenities'),
      render: () => (
        <AmenitiesSection amenities={project.amenities} description={project.amenityDesc} />
      ),
    });
  }
  if (derived.floorPlanGroups.length) {
    sections.push({
      key: 'floorPlans',
      label: t('project.tabs.floorPlans'),
      render: () => (
        <FloorPlansSection
          projectSlug={project.slugURL}
          onGetPrice={(plan) => actions.getPrice(plan.planType)}
          description={project.floorPlanDesc}
          groups={derived.floorPlanGroups}
        />
      ),
    });
  }
  if (derived.gallery.length) {
    sections.push({
      key: 'gallery',
      label: t('project.tabs.gallery'),
      render: () => (
        <GallerySection
          items={derived.gallery}
          onOpen={openViewer}
          name={project.projectName}
          total={derived.photos.length}
        />
      ),
    });
  }
  if (project.locationBenefits.length || project.locationMap || project.locationDesc?.trim()) {
    sections.push({
      key: 'location',
      label: t('project.tabs.location'),
      render: () => <LocationSection project={project} nearbyCatalog={nearbyCatalog} />,
    });
  }
  if (builder?.builderName) {
    sections.push({
      key: 'builder',
      label: t('project.tabs.builder'),
      render: () => <BuilderSection builder={builder} />,
    });
  }
  if (project.faqs.length) {
    sections.push({
      key: 'faqs',
      label: t('project.tabs.faqs'),
      render: () => <FaqSection faqs={project.faqs} />,
    });
  }

  const cityHref = related.citySlug ? (`/city/${related.citySlug}` as Href) : null;
  const after = (
    <>
      <BrochureCard projectName={project.projectName} onPress={actions.brochure} />
      <EmiCard
        onPress={() => {
          const crores = priceInCrores(project.projectPrice);
          const query = [
            crores ? `price=${Math.round(crores * 1e7)}` : '',
            `project=${encodeURIComponent(project.projectName)}`,
            'source=project',
          ]
            .filter(Boolean)
            .join('&');
          router.push(`/calculator?${query}` as Href);
        }}
      />
      {related.priceRange.length ? (
        <ProjectCarousel
          title={t('project.priceRangeTitle')}
          projects={related.priceRange}
          onOpen={(item) => openProject(item.slugURL)}
          testID="price-range-projects"
        />
      ) : null}
      {related.similar.length ? (
        <ProjectCarousel
          title={t('project.similarTitle')}
          projects={related.similar}
          onOpen={(item) => openProject(item.slugURL)}
          testID="similar-projects"
          action={
            cityHref
              ? { label: t('home.viewAll'), onPress: () => router.push(cityHref) }
              : undefined
          }
        />
      ) : null}
    </>
  );

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <DetailBody
        project={project}
        derived={derived}
        sections={sections}
        offline={offline}
        refreshing={query.isRefetching}
        onRefresh={() => void query.refetch()}
        onOpenViewer={openViewer}
        saved={actions.saved}
        onToggleSave={actions.toggleSave}
        onShare={() => void actions.share()}
        after={after}
      />
      {actions.mode === 'website' ? (
        <StickyActionBar
          onExpertAdvice={() => actions.enquire('expert_advice')}
          onEnquire={() => actions.enquire()}
          expertAdviceLabel={t('project.expertAdvice')}
          expertAdviceShortLabel={t('project.expertAdviceShort')}
          enquireLabel={t('project.enquire')}
        />
      ) : (
        <StickyActionBar
          onCall={() => void actions.call()}
          onWhatsApp={() => void actions.whatsApp()}
          onEnquire={() => actions.enquire()}
          callLabel={t('project.call')}
          whatsAppLabel={t('project.whatsapp')}
          whatsAppShortLabel={t('project.whatsappShort')}
          whatsAppAccessibilityLabel={t('project.whatsappA11y')}
          enquireLabel={t('project.enquire')}
        />
      )}
      <GalleryViewer
        images={photoUrls}
        index={viewerIndex}
        onClose={() => setViewerIndex(null)}
        title={project.projectName}
        closeLabel={t('project.closeGallery')}
      />
    </View>
  );
}

type Derived = NonNullable<ReturnType<typeof useProjectDetail>['derived']>;
type Project = NonNullable<ReturnType<typeof useProjectDetail>['project']>;

function DetailBody({
  project,
  derived,
  sections,
  offline,
  refreshing,
  onRefresh,
  onOpenViewer,
  saved,
  onToggleSave,
  onShare,
  after,
}: {
  project: Project;
  derived: Derived;
  sections: DetailSection[];
  offline: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onOpenViewer: (index: number) => void;
  saved: boolean;
  onToggleSave: () => void;
  onShare: () => void;
  /** Blocks after the tabbed sections (brochure, related projects) */
  after: ReactNode;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);

  // Positions inside the scroll content, measured on layout
  const [tabsY, setTabsY] = useState(0);
  const [bodyY, setBodyY] = useState(0);
  const [sectionY, setSectionY] = useState<Partial<Record<SectionKey, number>>>({});
  const [barHeight, setBarHeight] = useState(0);
  const [tabsHeight, setTabsHeight] = useState(0);
  const [pastHero, setPastHero] = useState(false);
  const [pastTabs, setPastTabs] = useState(false);
  const [active, setActive] = useState<SectionKey | undefined>(sections[0]?.key);
  const heroHeight = PROJECT_HERO_HEIGHT + insets.top;
  const compactHeight = barHeight || insets.top + theme.layout.minTouch + theme.spacing.md;

  const offsets = useMemo(
    () =>
      sections
        .map((section) => ({ key: section.key, y: sectionY[section.key] }))
        .filter((entry): entry is { key: SectionKey; y: number } => entry.y !== undefined)
        .map((entry) => ({ key: entry.key, y: bodyY + entry.y - compactHeight - tabsHeight })),
    [sections, sectionY, bodyY, compactHeight, tabsHeight],
  );

  // A tab press keeps its tab active while the page scrolls there (and when a short page can't
  // scroll the section to the top); dragging hands control back to the scroll position
  const pressed = useRef<SectionKey | null>(null);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
      const y = contentOffset.y;
      // Before the hero text reaches the status bar (it sits on the photo's lower part)
      setPastHero(y > heroHeight * 0.45);
      setPastTabs(tabsY > 0 && y > tabsY - compactHeight);
      // After a tab press the pressed tab stays active until the user drags the page
      if (pressed.current) return;
      const atBottom = y + layoutMeasurement.height >= contentSize.height - theme.spacing.sm;
      let current = offsets[0]?.key;
      for (const entry of offsets) if (y >= entry.y - theme.spacing.sm) current = entry.key;
      if (atBottom) current = offsets[offsets.length - 1]?.key ?? current;
      setActive(current);
    },
    [heroHeight, compactHeight, tabsY, offsets, theme.spacing.sm],
  );

  const scrollToSection = (key: SectionKey) => {
    const target = offsets.find((entry) => entry.key === key);
    pressed.current = key;
    if (target) scroll.current?.scrollTo({ y: Math.max(0, target.y), animated: true });
    setActive(key);
  };

  const measureSection = (key: SectionKey) => (event: LayoutChangeEvent) => {
    const y = event.nativeEvent.layout.y;
    setSectionY((current) => (current[key] === y ? current : { ...current, [key]: y }));
  };

  const heroButtons = (
    <>
      <HeroButton icon="arrow-back" label={t('project.back')} onPress={goBack} testID="hero-back" />
      <View style={[styles.row, { gap: theme.spacing.xs }]}>
        <HeroButton
          icon="share-social-outline"
          label={t('project.share')}
          onPress={onShare}
          testID="hero-share"
        />
        <HeroButton
          icon={saved ? 'heart' : 'heart-outline'}
          label={saved ? t('project.unsave') : t('project.save')}
          onPress={onToggleSave}
          selected={saved}
          testID="hero-save"
        />
      </View>
    </>
  );

  const tabs = <DetailTabs sections={sections} active={active} onSelect={scrollToSection} />;

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scroll}
        onScroll={onScroll}
        onScrollBeginDrag={() => {
          pressed.current = null;
        }}
        scrollEventThrottle={32}
        contentContainerStyle={{ paddingBottom: theme.spacing.xxxl }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
            progressViewOffset={insets.top}
          />
        }
        testID="project-scroll"
      >
        <ProjectHero
          images={derived.heroPhotos.map((photo) => photo.url)}
          name={project.projectName}
          place={derived.place}
          price={project.projectPrice ?? null}
          overlay={heroButtons}
          onImagePress={onOpenViewer}
          openGalleryHint={t('project.openGallery')}
        />
        <View style={[styles.capped, { maxWidth: theme.layout.maxContentWidth }]}>
          <View style={{ padding: theme.layout.screenPadding, gap: theme.spacing.lg }}>
            {offline ? (
              <OfflineBanner
                message={t('project.offline')}
                onRetry={onRefresh}
                retryLabel={t('common.retry')}
              />
            ) : null}
            <KeyFacts project={project} status={derived.status} />
          </View>
          {sections.length > 1 ? (
            <View
              onLayout={(event) => {
                setTabsY(event.nativeEvent.layout.y + heroHeight);
                setTabsHeight(event.nativeEvent.layout.height);
              }}
            >
              {tabs}
            </View>
          ) : null}
          <View
            onLayout={(event) => setBodyY(event.nativeEvent.layout.y + heroHeight)}
            style={{
              paddingHorizontal: theme.layout.screenPadding,
              paddingTop: theme.spacing.lg,
              gap: theme.spacing.xxl,
            }}
          >
            {sections.map((section) => (
              <View key={section.key} onLayout={measureSection(section.key)}>
                {section.render()}
              </View>
            ))}
            {after}
          </View>
        </View>
      </ScrollView>

      {/* Compact header once the photo has scrolled away; tabs stick under it */}
      {pastHero ? (
        <Animated.View
          entering={FadeIn.duration(theme.motion.duration.fast)}
          exiting={FadeOut.duration(theme.motion.duration.fast)}
          style={styles.overlay}
        >
          <View onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}>
            <Header
              title={project.projectName}
              onBack={goBack}
              actions={[
                {
                  icon: 'share-social-outline',
                  accessibilityLabel: t('project.share'),
                  onPress: onShare,
                },
                {
                  icon: saved ? 'heart' : 'heart-outline',
                  accessibilityLabel: saved ? t('project.unsave') : t('project.save'),
                  onPress: onToggleSave,
                },
              ]}
            />
          </View>
          {pastTabs && sections.length > 1 ? (
            <View style={[styles.capped, { maxWidth: theme.layout.maxContentWidth }]}>{tabs}</View>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

function DetailTabs({
  sections,
  active,
  onSelect,
}: {
  sections: { key: SectionKey; label: string }[];
  active: SectionKey | undefined;
  onSelect: (key: SectionKey) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const bar = useRef<ScrollView>(null);
  const positions = useRef<Partial<Record<SectionKey, number>>>({});

  // Seven tabs don't fit a phone: the bar scrolls and keeps the active tab in view
  useEffect(() => {
    const x = active ? positions.current[active] : undefined;
    if (x !== undefined)
      bar.current?.scrollTo({ x: Math.max(0, x - theme.spacing.xxl), animated: true });
  }, [active, theme.spacing.xxl]);

  return (
    <ScrollView
      ref={bar}
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      accessibilityLabel={t('project.tabs.label')}
      style={{
        backgroundColor: theme.colors.background,
        borderBottomColor: theme.colors.border,
        borderBottomWidth: theme.layout.hairline,
      }}
      contentContainerStyle={{ paddingHorizontal: theme.layout.screenPadding }}
    >
      {sections.map((section) => {
        const selected = section.key === active;
        return (
          <Pressable
            key={section.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onSelect(section.key)}
            onLayout={(event) => {
              positions.current[section.key] = event.nativeEvent.layout.x;
            }}
            testID={`tab-${section.key}`}
            style={[
              styles.tab,
              {
                minHeight: theme.layout.minTouch,
                paddingHorizontal: theme.spacing.md,
                borderBottomWidth: 2,
                borderBottomColor: selected ? theme.colors.primary : 'transparent',
              },
            ]}
          >
            <Text variant="button" color={selected ? 'primary' : 'textMuted'}>
              {section.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function HeroButton({
  icon,
  label,
  onPress,
  selected,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  selected?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'togglebutton'}
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.heroButton,
        {
          width: theme.layout.minTouch,
          height: theme.layout.minTouch,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.photoScrim,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Icon name={icon} size={24} tint={theme.colors.onPhoto} />
    </Pressable>
  );
}

function DetailSkeleton() {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      accessible
      accessibilityLabel={t('project.loading')}
      testID="project-skeleton"
    >
      <Skeleton height={PROJECT_HERO_HEIGHT + insets.top} radius="sm" />
      <View style={{ padding: theme.layout.screenPadding, gap: theme.spacing.md }}>
        <Skeleton width="40%" height={20} />
        <Skeleton width="70%" height={28} />
        <Skeleton height={16} />
        <Skeleton height={16} />
        <Skeleton width="60%" height={16} />
      </View>
      <View style={[styles.goBack, { top: insets.top + theme.spacing.xs, left: theme.spacing.xs }]}>
        <HeroButton icon="arrow-back" label={t('project.back')} onPress={goBack} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  capped: { width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0 },
  tab: { alignItems: 'center', justifyContent: 'center' },
  heroButton: { alignItems: 'center', justifyContent: 'center' },
  goBack: { position: 'absolute' },
});
