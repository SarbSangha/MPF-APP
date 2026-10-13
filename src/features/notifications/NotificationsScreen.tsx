import { FlashList } from '@shopify/flash-list';
import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, EmptyState, Header, PermissionCard, Text } from '@/components/ui';
import { usePushPermission } from '@/hooks/usePushPermission';
import { PUSH_CHANNELS } from '@/lib/push';
import { usePushStore } from '@/stores/push-sync';
import { useTheme } from '@/theme';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (at: number) => {
  const date = new Date(at);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

/** Shown while notifications are off: "Turn on", or "Open Settings" when refused for good. */
export function PushPermissionNotice() {
  const { t } = useTranslation();
  const push = usePushPermission();
  if (!push.off) return null;
  return (
    <PermissionCard
      title={t('push.offTitle')}
      message={push.blocked ? t('push.blockedMessage') : t('push.offMessage')}
      actionLabel={push.blocked ? t('push.openSettings') : t('push.turnOn')}
      actionIcon={push.blocked ? 'settings-outline' : 'notifications-outline'}
      onAction={push.blocked ? push.openSettings : push.turnOn}
      testID="push-permission"
    />
  );
}

/**
 * Notifications received on this phone, newest first; tapping one opens its screen. There is no
 * server inbox, so the list starts when notifications are turned on.
 */
export function NotificationsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const inbox = usePushStore((state) => state.inbox);
  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <Header
        title={t('push.title')}
        onBack={back}
        actions={[
          {
            icon: 'settings-outline',
            accessibilityLabel: t('push.preferences'),
            onPress: () => router.push('/settings'),
          },
        ]}
      />
      <FlashList
        data={inbox}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          padding: theme.layout.screenPadding,
          paddingBottom: insets.bottom + theme.spacing.xxl,
        }}
        ItemSeparatorComponent={() => <View style={{ height: theme.spacing.md }} />}
        ListHeaderComponent={
          <View style={{ paddingBottom: theme.spacing.md }}>
            <PushPermissionNotice />
          </View>
        }
        renderItem={({ item, index }) => (
          <Card
            onPress={() => router.push(item.route as Href)}
            accessibilityLabel={[item.title, item.body, day(item.receivedAt)]
              .filter(Boolean)
              .join('. ')}
            style={{ gap: theme.spacing.xs }}
            testID={`notification-${index}`}
          >
            <Text variant="caption" color="primary">
              {PUSH_CHANNELS[item.topic].name} · {day(item.receivedAt)}
            </Text>
            {item.title ? <Text variant="bodyStrong">{item.title}</Text> : null}
            {item.body ? (
              <Text variant="body" color="textMuted">
                {item.body}
              </Text>
            ) : null}
          </Card>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="notifications-outline"
            title={t('push.emptyTitle')}
            message={t('push.emptyMessage')}
          />
        }
        testID="notifications-list"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
