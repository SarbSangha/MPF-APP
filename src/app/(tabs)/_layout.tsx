import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Text } from '@/components/ui';
import { FEATURES } from '@/config/features';
import { useTheme } from '@/theme';

type IoniconName = keyof typeof Ionicons.glyphMap;

const TABS: {
  name: string;
  labelKey: `tabs.${string}`;
  /** Shorter visible label when the full one doesn't fit */
  shortKey?: `tabs.${string}`;
  icon: IoniconName;
  activeIcon: IoniconName;
}[] = [
  { name: 'index', labelKey: 'tabs.home', icon: 'home-outline', activeIcon: 'home' },
  { name: 'search', labelKey: 'tabs.search', icon: 'search-outline', activeIcon: 'search' },
  {
    name: 'shorts',
    labelKey: 'tabs.shorts',
    icon: 'play-circle-outline',
    activeIcon: 'play-circle',
  },
  { name: 'saved', labelKey: 'tabs.saved', icon: 'heart-outline', activeIcon: 'heart' },
  {
    name: 'post-property',
    labelKey: 'tabs.postProperty',
    shortKey: 'tabs.postPropertyShort',
    icon: 'add-circle-outline',
    activeIcon: 'add-circle',
  },
  // Without accounts (production v1.0) the Profile tab is "More": saved, enquiries, settings
  // The Menu (99acres-style "All categories"); the account lives in its last section
  { name: 'profile', labelKey: 'tabs.menu', icon: 'menu-outline', activeIcon: 'menu' },
];

/** Tabs this build leaves out (src/config/features.ts) */
const HIDDEN = new Set(FEATURES.postProperty ? [] : ['post-property']);

/** Bottom tabs: Home, Search, Shorts, Saved, Post Property, Profile. Each tab keeps its own state. */
export default function TabLayout() {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.tabActive,
        tabBarInactiveTintColor: theme.colors.tabInactive,
        tabBarStyle: {
          backgroundColor: theme.colors.tabBar,
          borderTopColor: theme.colors.border,
        },
        // Whole labels at any font size: capped growth, and a slight shrink rather than "…"
        tabBarLabel: ({ color, children }) => (
          <Text
            variant="caption"
            style={{ color }}
            numberOfLines={1}
            maxFontSizeMultiplier={theme.layout.maxTabLabelScale}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {children}
          </Text>
        ),
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t((tab.shortKey ?? tab.labelKey) as 'tabs.home'),
            tabBarAccessibilityLabel: t(tab.labelKey as 'tabs.home'),
            tabBarButtonTestID: `tab-${tab.name}`,
            // null hides the tab (the route redirects Home)
            ...(HIDDEN.has(tab.name) ? { href: null } : {}),
            tabBarIcon: ({ color, focused, size }) => (
              <Ionicons name={focused ? tab.activeIcon : tab.icon} color={color} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
