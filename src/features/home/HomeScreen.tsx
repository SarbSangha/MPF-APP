import { useQueryClient } from '@tanstack/react-query';
import { FEATURES } from '@/config/features';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { findCity } from '@/api/domain/cities';
import { Icon, Text } from '@/components/ui';
import { DevRouteLinks } from '@/features/shell/DevRouteLinks';
import { useBackfillSnapshots } from '@/hooks/useBackfillSnapshots';
import { useCityStore } from '@/stores/city-store';
import { fontFamily, useTheme } from '@/theme';

import { CityPickerSheet, type CityPickerHandle } from './CityPickerSheet';
import { HomeHero } from './HomeHero';
import {
  DreamCities,
  ExpertBlock,
  FeaturedLaunches,
  HomeFooter,
  OwnerProperties,
  QuickLinks,
  RecentlyViewed,
  ShortsStrip,
  ToolsSection,
  LatestArticles,
  Testimonials,
  TopDevelopers,
  TopPicks,
} from './sections';

const LOGO = require('../../../assets/brand/logo-on-dark.webp');

function HomeHeader({ onPickCity }: { onPickCity: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const citySlug = useCityStore((state) => state.citySlug);
  const cityName = citySlug ? findCity(citySlug)?.name : undefined;

  return (
    <View
      style={{
        backgroundColor: theme.colors.header,
        paddingTop: theme.spacing.xs,
        paddingHorizontal: theme.layout.screenPadding,
        paddingBottom: theme.spacing.md,
        gap: theme.spacing.md,
      }}
    >
      <View style={[styles.row, { gap: theme.spacing.md, minHeight: 48 }]}>
        {/* With the Post Property button there's no room for the name as text too: the logo (which
            carries the name) is then the heading screen readers announce */}
        <Image
          source={LOGO}
          style={{ width: 40, height: 36 }}
          contentFit="contain"
          {...(FEATURES.postProperty
            ? {
                accessible: true,
                accessibilityRole: 'header',
                accessibilityLabel: t('common.appName'),
              }
            : { accessibilityElementsHidden: true, importantForAccessibility: 'no' })}
        />
        <View style={styles.flex}>
          {FEATURES.postProperty ? null : (
            // Two lines at large text sizes rather than "My Property F…"
            <Text variant="title3" color="onHeader" accessibilityRole="header" numberOfLines={2}>
              {t('common.appName')}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('home.cityButton', { city: cityName ?? t('home.allCities') })}
            onPress={onPickCity}
            // 18 dp of text + 2 × 15 = 48 dp to tap
            hitSlop={{ top: 15, bottom: 15, left: 12, right: 12 }}
            // Never wider than its column, so the arrow can't slide under the Post Property button
            style={[styles.row, styles.cityButton, { gap: theme.spacing.xxs }]}
          >
            <Icon name="location" size={16} color="onHeaderMuted" />
            {/* A long name ("Greater Noida") shortens with "…"; the arrow always shows */}
            <Text variant="label" color="onHeaderMuted" numberOfLines={1} style={styles.shrink}>
              {cityName ?? t('home.chooseCity')}
            </Text>
            <Icon name="chevron-down" size={16} color="onHeaderMuted" />
          </Pressable>
        </View>
        {/* 99acres' header button; only where Post Property is switched on (src/config/features) */}
        {FEATURES.postProperty ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('home.postPropertyLabel')}
            onPress={() => router.push('/post-property')}
            // 36 dp pill, 48 dp to tap
            hitSlop={{ top: 6, bottom: 6 }}
            testID="home-post-property"
            style={({ pressed }) => [
              styles.row,
              {
                height: theme.spacing.xxxl + theme.spacing.xs,
                paddingLeft: theme.spacing.md,
                paddingRight: theme.spacing.xs,
                gap: theme.spacing.xs,
                borderRadius: theme.radius.pill,
                backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
              },
            ]}
          >
            <Text variant="label" color="primary" numberOfLines={1} style={styles.bold}>
              {t('home.postProperty')}
            </Text>
            <View
              style={{
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: theme.spacing.xxs,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.primary,
              }}
            >
              <Text variant="caption" color="onPrimary" style={styles.bold}>
                {t('home.free')}
              </Text>
            </View>
          </Pressable>
        ) : null}
        {FEATURES.push ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('home.notifications')}
            onPress={() => router.push('/notifications')}
            style={[styles.center, { width: theme.layout.minTouch, height: theme.layout.minTouch }]}
          >
            <Icon name="notifications-outline" size={24} color="onHeader" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Home: city, hero banner with the search card, category links, featured new launches, top picks, top developers,
 * testimonials, talk to an expert. Every section loads and fails independently.
 * The header scrolls away with the content (the hero's search card opens the Search tab); only a strip
 * behind the status bar stays fixed, so the light status-bar icons stay readable.
 */
export function HomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const citySlug = useCityStore((state) => state.citySlug);
  const cityPicker = useRef<CityPickerHandle>(null);
  useBackfillSnapshots();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries({ type: 'active' });
    setRefreshing(false);
  };

  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      <View style={{ height: insets.top, backgroundColor: theme.colors.header }} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: theme.spacing.xl }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
          />
        }
      >
        <HomeHeader onPickCity={() => cityPicker.current?.open()} />
        <HomeHero />
        <View style={{ paddingTop: theme.spacing.xl, gap: theme.spacing.xxxl }}>
          <QuickLinks city={citySlug} />
          <RecentlyViewed />
          <FeaturedLaunches city={citySlug} />
          <ToolsSection />
          <DreamCities />
          <TopPicks />
          <OwnerProperties />
          <TopDevelopers />
          <Testimonials />
          <LatestArticles />
          <ShortsStrip />
          <ExpertBlock />
          <HomeFooter />
          {__DEV__ ? (
            <View style={{ paddingHorizontal: theme.layout.screenPadding }}>
              <DevRouteLinks />
            </View>
          ) : null}
        </View>
      </ScrollView>
      <CityPickerSheet ref={cityPicker} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  bold: { fontFamily: fontFamily.semibold },
  cityButton: { alignSelf: 'flex-start', maxWidth: '100%' },
  shrink: { flexShrink: 1 },
});
