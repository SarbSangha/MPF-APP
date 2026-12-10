import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { AuthUser } from '@/api/auth';
import { formatIndianPhone } from '@/api/domain/lead-validation';
import {
  greetingKey,
  portalDisplayName,
  portalInitials,
  portalPersona,
  recentActivity,
  timeAgo,
} from '@/api/domain/portal';
import type { MyListing } from '@/api/listings';
import { portalService } from '@/api/portal';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Icon,
  Skeleton,
  SkeletonGroup,
  Text,
  type IconName,
} from '@/components/ui';
import { authSession } from '@/stores/auth-store';
import { useTheme } from '@/theme';

/** The dashboard numbers, per account (not kept between launches: account data) */
export const dashboardStatsKey = (userId: string | undefined) =>
  ['owner-dashboard', userId ?? 'guest'] as const;

export function useDashboardStats(userId: string | undefined) {
  return useQuery({
    queryKey: dashboardStatsKey(userId),
    queryFn: () => authSession().withAuth((token) => portalService().stats(token)),
    enabled: Boolean(userId),
    staleTime: 60_000,
    gcTime: 0,
  });
}

const ICON_SIZE = 40;

/** The website's dashboard hero: avatar, greeting, name, persona, contact, Add / Leads */
export function DashboardHero({ user }: { user: AuthUser }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const name = portalDisplayName(user) || t('portal.fallbackName');
  // The time when the screen opened (render stays pure)
  const [hour] = useState(() => new Date().getHours());
  const persona = portalPersona(user.userType);
  return (
    <Card style={{ gap: theme.spacing.md }} testID="portal-hero">
      <View style={[styles.row, { gap: theme.spacing.md }]}>
        <View
          style={[
            styles.center,
            styles.avatar,
            { borderRadius: theme.radius.pill, backgroundColor: theme.colors.primarySoft },
          ]}
        >
          <Text variant="title3" color="onPrimarySoft">
            {portalInitials(name) || '?'}
          </Text>
        </View>
        <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
          <Text variant="caption" color="textMuted">
            {t(`portal.greeting.${greetingKey(hour)}`)}
          </Text>
          <Text variant="title2" numberOfLines={1} accessibilityRole="header">
            {name}
          </Text>
          <View style={[styles.row, styles.wrap, { gap: theme.spacing.sm }]}>
            <Badge label={t(`ownerAuth.persona.${persona}.title`)} kind="readyToMove" />
            <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.shrink}>
              {user.email || formatIndianPhone(user.phone)}
            </Text>
          </View>
        </View>
      </View>
      <View style={[styles.row, { gap: theme.spacing.sm }]}>
        <View style={styles.flex}>
          <Button
            label={t('portal.addProperty')}
            icon="add-circle-outline"
            fullWidth
            onPress={() => router.push('/post-listing' as Href)}
            testID="portal-add"
          />
        </View>
        <View style={styles.flex}>
          <Button
            variant="secondary"
            label={t('portal.leads')}
            icon="people-outline"
            fullWidth
            onPress={() => router.push('/leads' as Href)}
            testID="portal-leads"
          />
        </View>
      </View>
    </Card>
  );
}

function StatCard({
  icon,
  label,
  value,
  note,
  onPress,
  testID,
}: {
  icon: IconName;
  label: string;
  value: number;
  note: string;
  onPress: () => void;
  testID: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}. ${note}`}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.stat,
        {
          gap: theme.spacing.xs,
          padding: theme.spacing.md,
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
            width: ICON_SIZE,
            height: ICON_SIZE,
            borderRadius: ICON_SIZE / 2,
            backgroundColor: theme.colors.primarySoft,
          },
        ]}
      >
        <Icon name={icon} size={20} color="onPrimarySoft" />
      </View>
      <Text variant="caption" color="textMuted" style={styles.caps}>
        {label}
      </Text>
      <Text variant="display">{value}</Text>
      <Text variant="caption" color="textMuted" numberOfLines={2}>
        {note}
      </Text>
    </Pressable>
  );
}

/**
 * "My Portfolio" (the four numbers), "Portfolio Coverage", and the first-listing prompt, from
 * user/dashboard-stats. `onShowListings` filters My listings below.
 */
export function PortfolioStats({
  userId,
  onShowListings,
}: {
  userId: string;
  onShowListings: (status: 'all' | 'APPROVED' | 'PENDING') => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const stats = useDashboardStats(userId);

  if (stats.isPending) {
    return (
      <SkeletonGroup>
        <View style={[styles.row, styles.wrap, { gap: theme.spacing.sm }]}>
          {[0, 1, 2, 3].map((key) => (
            <View key={key} style={styles.stat}>
              <Skeleton height={140} radius="lg" />
            </View>
          ))}
        </View>
      </SkeletonGroup>
    );
  }
  if (stats.isError) {
    return <ErrorState compact error={stats.error} onRetry={() => void stats.refetch()} />;
  }
  const data = stats.data;
  const coverage: [IconName, string, number][] = [
    ['location-outline', t('portal.coverage.cities'), data.cityCount],
    ['business-outline', t('portal.coverage.builders'), data.builderCount],
    ['layers-outline', t('portal.coverage.amenities'), data.amenityCount],
    ['grid-outline', t('portal.coverage.types'), data.propertyTypeCount],
  ];
  return (
    <View style={{ gap: theme.spacing.lg }} testID="portal-stats">
      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="caption" color="primary" style={styles.caps}>
          {t('portal.overview')}
        </Text>
        <Text variant="title2" accessibilityRole="header">
          {t('portal.portfolio')}
        </Text>
      </View>
      <View style={[styles.row, styles.wrap, { gap: theme.spacing.sm }]}>
        <StatCard
          icon="albums-outline"
          label={t('portal.stats.total')}
          value={data.totalListings}
          note={
            data.addedThisMonth
              ? t('portal.stats.addedThisMonth', { count: data.addedThisMonth })
              : t('portal.stats.totalNote')
          }
          onPress={() => onShowListings('all')}
          testID="portal-stat-total"
        />
        <StatCard
          icon="checkmark-circle-outline"
          label={t('portal.stats.live')}
          value={data.liveListings}
          note={t('portal.stats.liveNote')}
          onPress={() => onShowListings('APPROVED')}
          testID="portal-stat-live"
        />
        <StatCard
          icon="time-outline"
          label={t('portal.stats.pending')}
          value={data.pendingListings}
          note={t('portal.stats.pendingNote')}
          onPress={() => onShowListings('PENDING')}
          testID="portal-stat-pending"
        />
        <StatCard
          icon="chatbubbles-outline"
          label={t('portal.stats.enquiries')}
          value={data.enquiryCount}
          note={t('portal.stats.enquiriesNote')}
          onPress={() => router.push('/leads' as Href)}
          testID="portal-stat-enquiries"
        />
      </View>
      <Card style={{ gap: theme.spacing.md }}>
        <View style={{ gap: theme.spacing.xxs }}>
          <Text variant="title3" accessibilityRole="header">
            {t('portal.coverage.title')}
          </Text>
          <Text variant="caption" color="textMuted">
            {t('portal.coverage.subtitle')}
          </Text>
        </View>
        <View style={[styles.row, styles.wrap, { gap: theme.spacing.lg }]}>
          {coverage.map(([icon, label, value]) => (
            <View
              key={label}
              accessible
              accessibilityLabel={`${label}: ${value}`}
              style={[styles.row, styles.coverage, { gap: theme.spacing.sm }]}
            >
              <Icon name={icon} size={20} color="primary" />
              <View>
                <Text variant="bodyStrong">{value}</Text>
                <Text variant="caption" color="textMuted">
                  {label}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Card>
      {data.totalListings === 0 ? (
        <Card
          style={[styles.row, { gap: theme.spacing.md, backgroundColor: theme.colors.primarySoft }]}
          testID="portal-first"
        >
          <Icon name="sparkles-outline" size={24} color="onPrimarySoft" />
          <View style={[styles.flex, { gap: theme.spacing.xs }]}>
            <Text variant="bodyStrong">{t('portal.first.title')}</Text>
            <Text variant="caption">{t('portal.first.message')}</Text>
            <View style={styles.start}>
              <Button
                dense
                label={t('portal.first.action')}
                onPress={() => router.push('/post-listing' as Href)}
                testID="portal-first-add"
              />
            </View>
          </View>
        </Card>
      ) : null}
    </View>
  );
}

/** "Recent Activity": what last happened to each listing (built from My listings) */
export function RecentActivity({ listings }: { listings: MyListing[] }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const items = recentActivity(listings);
  const [now] = useState(() => Date.now());
  const when = (at: number) => {
    const ago = timeAgo(at, now);
    if (ago.unit === 'now') return t('portal.time.now');
    if (ago.unit === 'date') return new Date(ago.value).toLocaleDateString('en-IN');
    return t(`portal.time.${ago.unit}`, { count: ago.value });
  };
  return (
    <Card style={{ gap: theme.spacing.md }} testID="portal-activity">
      <View style={{ gap: theme.spacing.xxs }}>
        <Text variant="title3" accessibilityRole="header">
          {t('portal.activity.title')}
        </Text>
        <Text variant="caption" color="textMuted">
          {t('portal.activity.subtitle')}
        </Text>
      </View>
      {items.length ? (
        items.map((item) => (
          <View key={item.id} style={[styles.row, { gap: theme.spacing.sm }]}>
            <Icon
              name="ellipse"
              size={16}
              color={item.status === 'APPROVED' ? 'primary' : 'textMuted'}
            />
            <Text variant="label" style={styles.flex} numberOfLines={2}>
              {t(`portal.activity.${item.status}`, { title: item.title })}
            </Text>
            <Text variant="caption" color="textMuted">
              {when(item.at)}
            </Text>
          </View>
        ))
      ) : (
        <Text variant="body" color="textMuted">
          {t('portal.activity.empty')}
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  start: { alignItems: 'flex-start' },
  center: { alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 56, height: 56 },
  caps: { textTransform: 'uppercase' },
  // Two per row
  stat: { flexBasis: '47%', flexGrow: 1 },
  coverage: { flexBasis: '40%', flexGrow: 1 },
});
