import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { findCity } from '@/api/domain/cities';
import { STATIC_CITIES } from '@/api/domain/static-cities';
import { Header, Icon, Input, Screen, Text } from '@/components/ui';
import { menuSections, type MenuGroup, type MenuItem, type MenuSection } from '@/config/menu';
import { useTheme } from '@/theme';

import { AccountCard } from './AccountCard';

/** The rail is narrow enough to leave two tile columns on a 360 dp phone */
const RAIL_WIDTH = 96;
const TILE_MIN_HEIGHT = 88;
const ICON_CIRCLE = 44;

/**
 * The Menu tab ("All categories", after 99acres): sections down the left, the chosen section's
 * groups of tiles on the right. Every tile opens an existing screen (src/config/menu.ts). The
 * last section is the reader's own: who's using the app, saved, enquiries, help and settings.
 */
export function MenuScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const sections = useMemo(() => menuSections(), []);
  // 99acres opens on its first section; ours is Buy Residential when posting is off
  const [selected, setSelected] = useState<MenuSection['key']>(
    sections.find((section) => section.key === 'residential')?.key ?? sections[0]!.key,
  );
  const section = sections.find((item) => item.key === selected) ?? sections[0]!;
  const [cityQuery, setCityQuery] = useState('');
  const groups = section.key === 'cities' ? cityGroups(section.groups, cityQuery) : section.groups;

  return (
    <Screen header={<Header title={t('menu.title')} />} padded={false} testID="menu">
      <View style={[styles.row, styles.flex]}>
        <ScrollView
          style={{
            width: RAIL_WIDTH,
            flexGrow: 0,
            backgroundColor: theme.colors.surfaceAlt,
            borderRightWidth: theme.layout.hairline,
            borderRightColor: theme.colors.border,
          }}
          accessibilityRole="tablist"
          testID="menu-rail"
        >
          {sections.map((item) => (
            <RailItem
              key={item.key}
              section={item}
              active={item.key === section.key}
              onPress={() => setSelected(item.key)}
            />
          ))}
        </ScrollView>
        <ScrollView
          style={styles.flex}
          // A city in the results opens with one tap, keyboard still up
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.xl }}
          testID={`menu-pane-${section.key}`}
        >
          {section.key === 'account' ? <AccountCard /> : null}
          {section.key === 'cities' ? (
            <Input
              label={t('menu.citySearch')}
              placeholder={t('menu.citySearchPlaceholder')}
              value={cityQuery}
              onChangeText={setCityQuery}
              autoCorrect={false}
              returnKeyType="search"
              testID="menu-city-search"
            />
          ) : null}
          {section.key === 'cities' && cityQuery.trim() && !groups.length ? (
            <Text variant="body" color="textMuted">
              {t('home.noCityMatch', { query: cityQuery.trim() })}
            </Text>
          ) : null}
          {groups.map((group) => (
            <View key={group.key} style={{ gap: theme.spacing.md }}>
              <Text variant="label" color="textMuted" accessibilityRole="header">
                {t(`menu.groups.${group.key}`)}
              </Text>
              <View style={[styles.row, styles.wrap, { gap: theme.spacing.sm }]}>
                {group.items.map((item) => (
                  <Tile key={item.key} item={item} />
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    </Screen>
  );
}

const cityItem = (slug: string): MenuItem => ({
  key: `city:${slug}`,
  icon: 'location-outline',
  href: `/city/${slug}`,
});

/** Cities pane: popular cities, then every city A–Z; while searching, only the matches
 * (name or state, as Home's city picker matches them) */
function cityGroups(popular: MenuGroup[], query: string): MenuGroup[] {
  const q = query.trim().toLowerCase();
  if (q) {
    const matches = STATIC_CITIES.filter(
      (city) => city.name.toLowerCase().includes(q) || city.state.toLowerCase().includes(q),
    );
    return matches.length
      ? [{ key: 'cityMatches', items: matches.map((city) => cityItem(city.slug)) }]
      : [];
  }
  const all = [...STATIC_CITIES]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((city) => cityItem(city.slug));
  return [...popular, { key: 'allCities', items: all }];
}

function RailItem({
  section,
  active,
  onPress,
}: {
  section: MenuSection;
  active: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const label = t(`menu.sections.${section.key}`);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={section.free ? `${label}, ${t('home.free')}` : label}
      onPress={onPress}
      testID={`menu-section-${section.key}`}
      style={({ pressed }) => [
        styles.center,
        {
          minHeight: TILE_MIN_HEIGHT + theme.spacing.lg,
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.xs,
          gap: theme.spacing.xs,
          borderBottomWidth: theme.layout.hairline,
          borderBottomColor: theme.colors.border,
          borderLeftWidth: theme.spacing.xxs,
          borderLeftColor: active ? theme.colors.primary : 'transparent',
          backgroundColor: active
            ? theme.colors.background
            : pressed
              ? theme.colors.surfacePressed
              : 'transparent',
        },
      ]}
    >
      <View
        style={[
          styles.center,
          {
            width: ICON_CIRCLE,
            height: ICON_CIRCLE,
            // Exactly half, and clipped: without it Android drew this one square
            borderRadius: ICON_CIRCLE / 2,
            overflow: 'hidden',
            backgroundColor: active ? theme.colors.primarySoft : 'transparent',
          },
        ]}
      >
        <Icon
          name={active ? section.activeIcon : section.icon}
          size={24}
          color={active ? 'onPrimarySoft' : 'textMuted'}
        />
      </View>
      {section.free ? (
        <View
          style={{
            paddingHorizontal: theme.spacing.xs,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.primary,
          }}
        >
          <Text variant="caption" color="onPrimary">
            {t('home.free')}
          </Text>
        </View>
      ) : null}
      <Text
        variant={active ? 'label' : 'caption'}
        color={active ? 'text' : 'textMuted'}
        align="center"
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Tile({ item }: { item: MenuItem }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const label = item.key.startsWith('city:')
    ? (findCity(item.key.slice(5))?.name ?? item.key.slice(5))
    : t(`menu.items.${item.key as Exclude<MenuItem['key'], `city:${string}`>}`);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={() => router.push(item.href as Href)}
      testID={`menu-item-${item.key}`}
      style={({ pressed }) => [
        styles.tile,
        {
          minHeight: TILE_MIN_HEIGHT,
          padding: theme.spacing.md,
          gap: theme.spacing.sm,
          borderRadius: theme.radius.lg,
          backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.primarySoft,
        },
      ]}
    >
      <Icon name={item.icon} size={24} color="onPrimarySoft" />
      <Text variant="label" numberOfLines={3}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  wrap: { flexWrap: 'wrap' },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  // Two per row in the pane (the gap takes the rest)
  tile: { flexBasis: '47%', flexGrow: 1 },
});
