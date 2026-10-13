import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, Header, Screen, Text } from '@/components/ui';
import { env } from '@/lib/env';
import {
  getPushPermission,
  getPushToken,
  requestPushPermission,
  showLocalNotification,
} from '@/lib/push';
import type { NotificationTopic } from '@/stores/settings-store';
import { useTheme } from '@/theme';

const SAMPLES: { label: string; title: string; url: string; topic: NotificationTopic }[] = [
  {
    label: 'Project (website URL)',
    title: 'Price update: ACE Hanei',
    url: 'https://www.mypropertyfact.in/ace-hanei',
    topic: 'priceUpdates',
  },
  {
    label: 'City (website URL)',
    title: 'New launches in Noida',
    url: 'https://www.mypropertyfact.in/city/noida',
    topic: 'newProjects',
  },
  {
    label: 'Blog (website URL)',
    title: 'New on the blog',
    url: 'https://www.mypropertyfact.in/blog',
    topic: 'offers',
  },
  {
    label: 'My enquiries (app path)',
    title: 'We replied to your enquiry',
    url: '/my-enquiries',
    topic: 'enquiryUpdates',
  },
];

/**
 * Push test (mypropertyfact-dev://dev/push-test): shows local notifications with the same
 * `data` a server push carries, to check that a tap opens the right screen, and shows the Expo
 * push token for the Expo push tool. Not available in production builds. See docs/push.md.
 */
export default function PushTestRoute() {
  const theme = useTheme();
  const [status, setStatus] = useState('…');
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => {
    void getPushPermission().then((permission) => setStatus(permission.status));
    void getPushToken().then(setToken);
  }, []);
  if (env.appEnv === 'production') return <Redirect href="/" />;

  const send = async (sample: (typeof SAMPLES)[number]) => {
    const permission = await requestPushPermission();
    setStatus(permission.status);
    if (permission.status !== 'granted') return;
    await showLocalNotification({ ...sample, body: 'Tap to open' });
  };

  return (
    <Screen header={<Header title="Push test" onBack={() => router.back()} />}>
      <View style={{ gap: theme.spacing.md, paddingTop: theme.spacing.lg }}>
        <Text variant="body" testID="push-test-status">
          Permission: {status}
        </Text>
        <Text variant="label" color="textMuted" selectable testID="push-test-token">
          Expo push token: {token ?? 'none (FCM credentials are not in this build)'}
        </Text>
        {SAMPLES.map((sample, index) => (
          <Button
            key={sample.url}
            variant="secondary"
            label={sample.label}
            onPress={() => void send(sample)}
            testID={`push-test-${index}`}
          />
        ))}
      </View>
    </Screen>
  );
}
