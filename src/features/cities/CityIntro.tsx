import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { cleanCityDescription } from '@/api/domain/city-content';
import { findCity } from '@/api/domain/cities';
import { imageUrl } from '@/api/images';
import { Button, ErrorState, Image, RichText, Skeleton, Text } from '@/components/ui';
import { useTheme } from '@/theme';

import type { CityPage } from './useCityPage';

export const CITY_BANNER_HEIGHT = 180;

/**
 * City header (website CityHeroBanner): monument photo with a scrim, "Property in {city}",
 * monument · state, and the project count. The static city list supplies the photo instantly;
 * city/get replaces it when it arrives.
 */
export function CityBanner({ slug, page }: { slug: string; page: CityPage }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { city, name, state, pool } = page;
  const file = city?.monumentImage ?? findCity(slug)?.image ?? null;
  const monument = city?.monumentName?.trim();
  const same = (value: string | undefined) =>
    Boolean(value) && value!.trim().toLowerCase() === name.trim().toLowerCase();
  const subtitle = [monument && !same(monument) ? monument : '', state && !same(state) ? state : '']
    .filter(Boolean)
    .join(' · ');
  const count = pool.projects.length;

  return (
    <View
      style={[styles.banner, { height: CITY_BANNER_HEIGHT, borderRadius: theme.radius.lg }]}
      testID="city-banner"
    >
      <Image
        uri={file ? imageUrl({ type: 'city', file }) : null}
        alt={monument ? `${monument}, ${name}` : t('city.landmark', { city: name })}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.scrim,
          {
            backgroundColor: theme.colors.photoScrim,
            padding: theme.spacing.lg,
            gap: theme.spacing.xxs,
          },
        ]}
      >
        <Text variant="title1" color="onPhoto" accessibilityRole="header" numberOfLines={2}>
          {t('city.heading', { city: name })}
        </Text>
        {subtitle ? (
          <Text variant="label" color="onPhoto" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
        {pool.isPending ? (
          <Skeleton width={96} height={16} />
        ) : count > 0 ? (
          <Text variant="bodyStrong" color="onPhoto">
            {t('listing.count', { count })}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** "Property in {city}: Your Complete Guide" (website CityGuideSection), collapsed. */
export function CityGuide({ page }: { page: CityPage }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { city, name } = page;
  const html = useMemo(
    () => cleanCityDescription(city?.cityDescription, city?.cityName),
    [city?.cityDescription, city?.cityName],
  );

  return (
    <View style={{ gap: theme.spacing.sm }} testID="city-guide">
      <Text variant="title2" accessibilityRole="header">
        {t('city.guideTitle', { city: name })}
      </Text>
      {page.query.isPending ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Skeleton height={14} />
          <Skeleton height={14} />
          <Skeleton height={14} width="70%" />
        </View>
      ) : html ? (
        <RichText html={html} collapsedLines={4} testID="city-description" />
      ) : (
        <Text variant="body">{t('city.guideFallback', { city: name })}</Text>
      )}
      <View style={[styles.cta, { gap: theme.spacing.sm, paddingTop: theme.spacing.xs }]}>
        <Text variant="label" color="textMuted" style={styles.flex}>
          {t('city.expertPrompt', { city: name })}
        </Text>
        <Button
          variant="secondary"
          label={t('city.expert')}
          icon="chatbubbles-outline"
          onPress={() => router.push('/contact')}
        />
      </View>
    </View>
  );
}

/** Everything above the city's listing toolbar. */
export function CityIntro({ slug, page }: { slug: string; page: CityPage }) {
  const theme = useTheme();
  const failed = page.query.isError && !page.city;
  return (
    <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }}>
      <CityBanner slug={slug} page={page} />
      {failed ? (
        <ErrorState compact error={page.query.error} onRetry={() => void page.query.refetch()} />
      ) : (
        <CityGuide page={page} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { overflow: 'hidden', justifyContent: 'flex-end' },
  scrim: {},
  cta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  flex: { flexGrow: 1, flexBasis: 160 },
});
