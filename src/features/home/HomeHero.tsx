import { router } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { findCity } from '@/api/domain/cities';
import { Icon, Image, Text } from '@/components/ui';
import { useCityStore } from '@/stores/city-store';
import { useTheme } from '@/theme';

/** The website's mobile hero (public/static/banners/hero-mobile-458x2181.webp), 1910 × 910 */
const HERO = require('../../../assets/images/home-hero.webp');
const HERO_RATIO = 910 / 1910;
/** How much of the backdrop token dims the photo: enough for white text over lit towers */
const SCRIM_OPACITY = 0.7;

/**
 * Home hero (website and 99acres style): the website's skyline banner and headline, with a search
 * card overlapping its bottom edge that opens the Search tab. Categories stay in the quick-link
 * row below, one tap each, so the card has no tabs of its own.
 */
export function HomeHero() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const citySlug = useCityStore((state) => state.citySlug);
  const cityName = citySlug ? findCity(citySlug)?.name : undefined;
  // Tablets: keep the banner a banner, not half the screen
  const height = Math.min(width, theme.layout.maxContentWidth) * HERO_RATIO;

  return (
    <View testID="home-hero">
      <View style={{ height }}>
        <Image uri={HERO} alt="" style={StyleSheet.absoluteFill} contentFit="cover" />
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: theme.colors.backdrop, opacity: SCRIM_OPACITY },
          ]}
        />
        <View
          style={{
            paddingHorizontal: theme.layout.screenPadding,
            paddingTop: theme.spacing.xl,
            gap: theme.spacing.xs,
            maxWidth: theme.layout.maxContentWidth,
          }}
        >
          <Text variant="title2" color="onHeader" accessibilityRole="header" numberOfLines={2}>
            {cityName ? t('home.hero.titleCity', { city: cityName }) : t('home.hero.titleIndia')}
          </Text>
          <Text variant="label" color="onHeader" numberOfLines={2}>
            {t('home.hero.subtitle')}
          </Text>
        </View>
      </View>

      <View
        style={[
          theme.elevation.floating,
          {
            marginTop: -theme.spacing.xxxl,
            marginHorizontal: theme.layout.screenPadding,
            maxWidth: theme.layout.maxContentWidth,
            alignSelf: width > theme.layout.maxContentWidth ? 'center' : 'auto',
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.lg,
            padding: theme.spacing.sm,
          },
        ]}
      >
        <Pressable
          accessibilityRole="search"
          accessibilityLabel={t('home.hero.search')}
          onPress={() => router.push('/search')}
          testID="hero-search"
          style={({ pressed }) => [
            styles.row,
            {
              minHeight: theme.layout.minTouch,
              paddingHorizontal: theme.spacing.md,
              gap: theme.spacing.sm,
              borderRadius: theme.radius.md,
              backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
            },
          ]}
        >
          <Icon name="search" size={24} color="primary" />
          <Text variant="body" color="textSubtle" numberOfLines={1} style={styles.flex}>
            {t('home.hero.search')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
