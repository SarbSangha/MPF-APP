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
import { useCityStore } from '@/stores/city-store';
import { useTheme } from '@/theme';

import { CityPickerSheet, type CityPickerHandle } from './CityPickerSheet';
import {
  ExpertBlock,
  FeaturedLaunches,
  QuickLinks,
  RecentlyViewed,
  SocialVideos,
  LatestArticles,
  Testimonials,
  TopDevelopers,
  TopPicks,
} from './sections';

const LOGO = require('../../../assets/brand/logo-on-dark.webp');

function HomeHeader({ onPickCity }: { onPickCity: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const citySlug = useCityStore((state) => state.citySlug);
  const cityName = citySlug ? findCity(citySlug)?.name : undefined;

  return (
    <View
      style={{
        backgroundColor: theme.colors.header,
        paddingTop: insets.top + theme.spacing.xs,
        paddingHorizontal: theme.layout.screenPadding,
        paddingBottom: theme.spacing.md,
        gap: theme.spacing.md,
      }}
    >
      <View style={[styles.row, { gap: theme.spacing.md, minHeight: 48 }]}>
        <Image
          source={LOGO}
          style={{ width: 40, height: 36 }}
          contentFit="contain"
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <View style={styles.flex}>
          {/* Two lines at large text sizes rather than "My Property F…" */}
          <Text variant="title3" color="onHeader" accessibilityRole="header" numberOfLines={2}>
            {t('common.appName')}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('home.cityButton', { city: cityName ?? t('home.allCities') })}
            onPress={onPickCity}
            // 18 dp of text + 2 × 15 = 48 dp to tap
            hitSlop={{ top: 15, bottom: 15, left: 12, right: 12 }}
            style={[styles.row, { gap: theme.spacing.xxs }]}
          >
            <Icon name="location" size={16} color="onHeaderMuted" />
            <Text variant="label" color="onHeaderMuted" numberOfLines={1}>
              {cityName ?? t('home.chooseCity')}
            </Text>
            <Icon name="chevron-down" size={16} color="onHeaderMuted" />
          </Pressable>
        </View>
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

      {/* Looks like a search box; opens the Search tab, which focuses its field */}
      <Pressable
        accessibilityRole="search"
        accessibilityLabel={t('home.searchBar')}
        onPress={() => router.push('/search')}
        style={({ pressed }) => [
          styles.row,
          {
            minHeight: theme.layout.minTouch,
            borderRadius: theme.radius.md,
            paddingHorizontal: theme.spacing.md,
            gap: theme.spacing.sm,
            backgroundColor: pressed ? theme.colors.surfaceAlt : theme.colors.surface,
          },
        ]}
      >
        <Icon name="search" size={20} color="textMuted" />
        <Text variant="body" color="textSubtle" style={styles.flex}>
          {t('home.searchBar')}
        </Text>
      </Pressable>
    </View>
  );
}

/**
 * Home: city, search, category links, featured new launches, top picks, top developers,
 * testimonials, talk to an expert. Every section loads and fails independently.
 */
export function HomeScreen() {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const citySlug = useCityStore((state) => state.citySlug);
  const cityPicker = useRef<CityPickerHandle>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries({ type: 'active' });
    setRefreshing(false);
  };

  return (
    <View style={[styles.flex, { backgroundColor: theme.colors.background }]}>
      <HomeHeader onPickCity={() => cityPicker.current?.open()} />
      <ScrollView
        contentContainerStyle={{ paddingVertical: theme.spacing.xl, gap: theme.spacing.xxxl }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
          />
        }
      >
        <QuickLinks city={citySlug} />
        <RecentlyViewed />
        <FeaturedLaunches city={citySlug} />
        <TopPicks />
        <TopDevelopers />
        <Testimonials />
        <LatestArticles />
        <SocialVideos />
        <ExpertBlock />
        {__DEV__ ? (
          <View style={{ paddingHorizontal: theme.layout.screenPadding }}>
            <DevRouteLinks />
          </View>
        ) : null}
      </ScrollView>
      <CityPickerSheet ref={cityPicker} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
});
