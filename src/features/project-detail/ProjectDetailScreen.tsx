import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { analytics } from '@/lib/analytics';
import { perf } from '@/lib/perf';
import { useRecentViewedStore } from '@/stores/recent-viewed-store';
import { useTheme } from '@/theme';

import { FloorPlansSection, GallerySection, KeyFacts, OverviewSection } from './sections';
import { useProjectActions } from './useProjectActions';
import { useProjectDetail } from './useProjectDetail';

type SectionKey = 'overview' | 'floorPlans' | 'gallery';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Project detail, part 1 (Sprint 2): photo hero, key facts, sticky tabs (Overview, Floor plans,
 * Gallery — empty ones hidden), full-screen gallery, and the sticky action bar. Part 2 (Sprint 3)
 * adds amenities, location, builder, FAQs, similar projects and the real enquiry form.
 */
export function ProjectDetailScreen({ slug }: { slug: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { query, project, derived, notFound, offline } = useProjectDetail(slug);
  const actions = useProjectActions(project, derived?.snapshot);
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
  const sections: { key: SectionKey; label: string }[] = [
    ...(project.projectWalkthroughDescription?.trim()
      ? [{ key: 'overview' as const, label: t('project.tabs.overview') }]
      : []),
    ...(derived.floorPlanGroups.length
      ? [{ key: 'floorPlans' as const, label: t('project.tabs.floorPlans') }]
      : []),
    ...(derived.gallery.length
      ? [{ key: 'gallery' as const, label: t('project.tabs.gallery') }]
      : []),
  ];

  const openViewer = (index: number) => setViewerIndex(index);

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
        onGetPrice={actions.getPrice}
      />
      {actions.mode === 'website' ? (
        <StickyActionBar
          onExpertAdvice={() => actions.enquire('expert_advice')}
          onEnquire={() => actions.enquire()}
          expertAdviceLabel={t('project.expertAdvice')}
          enquireLabel={t('project.enquire')}
        />
      ) : (
        <StickyActionBar
          onCall={() => void actions.call()}
          onWhatsApp={() => void actions.whatsApp()}
          onEnquire={() => actions.enquire()}
          callLabel={t('project.call')}
          whatsAppLabel={t('project.whatsapp')}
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
  onGetPrice,
}: {
  project: Project;
  derived: Derived;
  sections: { key: SectionKey; label: string }[];
  offline: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onOpenViewer: (index: number) => void;
  saved: boolean;
  onToggleSave: () => void;
  onShare: () => void;
  onGetPrice: (planType: string) => void;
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
          images={derived.photos.map((photo) => photo.url)}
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
            {sections.some((s) => s.key === 'overview') ? (
              <View onLayout={measureSection('overview')}>
                <OverviewSection html={project.projectWalkthroughDescription ?? ''} />
              </View>
            ) : null}
            {derived.floorPlanGroups.length ? (
              <View onLayout={measureSection('floorPlans')}>
                <FloorPlansSection
                  projectSlug={project.slugURL}
                  onGetPrice={(plan) => onGetPrice(plan.planType)}
                  description={project.floorPlanDesc}
                  groups={derived.floorPlanGroups}
                />
              </View>
            ) : null}
            {derived.gallery.length ? (
              <View onLayout={measureSection('gallery')}>
                <GallerySection
                  items={derived.gallery}
                  onOpen={onOpenViewer}
                  name={project.projectName}
                  total={derived.photos.length}
                />
              </View>
            ) : null}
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
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t('project.tabs.label')}
      style={[
        styles.tabs,
        {
          backgroundColor: theme.colors.background,
          borderBottomColor: theme.colors.border,
          borderBottomWidth: theme.layout.hairline,
          paddingHorizontal: theme.layout.screenPadding,
        },
      ]}
    >
      {sections.map((section) => {
        const selected = section.key === active;
        return (
          <Pressable
            key={section.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onSelect(section.key)}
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
    </View>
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
  tabs: { flexDirection: 'row' },
  tab: { alignItems: 'center', justifyContent: 'center' },
  heroButton: { alignItems: 'center', justifyContent: 'center' },
  goBack: { position: 'absolute' },
});
