import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, Icon, Text } from '@/components/ui';
import { useTheme } from '@/theme';

/** Every Sprint 0 route with sample params, for manual checks and Maestro. Development only. */
const ROUTES: { label: string; href: Href }[] = [
  { label: 'Design system / style guide', href: '/dev/components' },
  { label: 'Project · ace-hanei', href: '/project/ace-hanei' },
  { label: 'Builder · ace', href: '/builder/ace' },
  { label: 'City · noida', href: '/city/noida' },
  { label: 'Listing · flats in noida', href: '/listing/flats-in-noida' },
  { label: 'Projects · residential', href: '/projects/residential' },
  { label: 'Blog', href: '/blog' },
  { label: 'Blog post', href: '/blog/commercial-real-estate-consultants-noida-investors' },
  { label: 'Enquiry', href: '/enquiry' },
  { label: 'Login', href: '/login' },
  { label: 'About us', href: '/about' },
  { label: 'Careers', href: '/careers' },
  { label: 'Contact us', href: '/contact' },
  { label: 'Privacy policy', href: '/privacy' },
  { label: 'Settings', href: '/settings' },
  { label: 'Notifications', href: '/notifications' },
  { label: 'Delete account', href: '/delete-account' },
];

export function DevRouteLinks() {
  const theme = useTheme();
  if (!__DEV__) return null;
  return (
    <Card padded={false}>
      <View style={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.sm }}>
        <Text variant="title3">Developer: all screens</Text>
        <Text variant="caption" color="textMuted">
          Development builds only
        </Text>
      </View>
      {ROUTES.map((route) => (
        <Pressable
          key={route.label}
          accessibilityRole="link"
          onPress={() => router.push(route.href)}
          style={({ pressed }) => [
            styles.row,
            {
              minHeight: theme.layout.minTouch,
              paddingHorizontal: theme.spacing.lg,
              borderTopColor: theme.colors.border,
              borderTopWidth: theme.layout.hairline,
              backgroundColor: pressed ? theme.colors.surfacePressed : 'transparent',
            },
          ]}
        >
          <Text variant="body" style={styles.flex}>
            {route.label}
          </Text>
          <Icon name="chevron-forward" size={20} color="textMuted" />
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
