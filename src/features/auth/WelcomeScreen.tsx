import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Screen, Text } from '@/components/ui';
import { analytics } from '@/lib/analytics';
import { useVerifiedPhoneStore } from '@/stores/verified-phone-store';
import { useTheme } from '@/theme';

import { PhoneVerify } from './PhoneVerify';

const LOGO = require('../../../assets/brand/logo-on-dark.webp');
const HERO = require('../../../assets/images/home-hero.webp');

const POINTS = ['verified', 'experts', 'free'] as const;

/**
 * First launch (99acres-style): what the app offers, then "Login to get started" with the phone
 * number and an SMS code, or "Do it later". Either way it isn't shown again; browsing never
 * needs a login (App Store 5.1.1(v)), Call and WhatsApp ask for the number when tapped.
 */
export function WelcomeScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const finishWelcome = useVerifiedPhoneStore((state) => state.finishWelcome);

  useEffect(() => {
    analytics.track({ name: 'phone_verify', params: { step: 'shown', reason: 'welcome' } });
    // Leaving it any way (Android Back too) answers it: it isn't shown at every launch
    return () => finishWelcome();
  }, [finishWelcome]);

  // Back to where it was opened from (Home at first launch, or Profile); Home if nothing is behind
  const done = () => {
    finishWelcome();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <Screen
      keyboard
      padded={false}
      bottomInset={false}
      // A green strip behind the status bar, so its light icons stay readable while scrolling
      header={<View style={{ height: insets.top, backgroundColor: theme.colors.header }} />}
      testID="welcome"
    >
      <View
        style={{
          backgroundColor: theme.colors.header,
          paddingTop: theme.spacing.md,
          paddingHorizontal: theme.layout.screenPadding,
          paddingBottom: theme.spacing.xxxl + theme.spacing.lg,
          gap: theme.spacing.md,
          alignItems: 'center',
        }}
      >
        <Image
          source={LOGO}
          style={{ width: 48, height: 44 }}
          contentFit="contain"
          accessibilityLabel={t('common.appName')}
        />
        <Image
          source={HERO}
          style={[styles.hero, { borderRadius: theme.radius.xl }]}
          contentFit="cover"
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
        <View style={{ gap: theme.spacing.xs, alignItems: 'center' }}>
          <Text variant="title2" color="onHeader" align="center" accessibilityRole="header">
            {t('welcome.title')}
          </Text>
          <Text variant="body" color="onHeaderMuted" align="center">
            {t('welcome.subtitle')}
          </Text>
        </View>
        <View style={{ gap: theme.spacing.xs, alignSelf: 'stretch' }}>
          {POINTS.map((point) => (
            <View key={point} style={[styles.row, { gap: theme.spacing.sm }]}>
              <Icon name="checkmark-circle" size={20} color="onHeader" />
              <Text variant="label" color="onHeader" style={styles.flex}>
                {t(`welcome.points.${point}`)}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* The login card overlaps the green area, like a sheet */}
      <View
        style={{
          marginTop: -theme.spacing.xxxl,
          borderTopLeftRadius: theme.radius.xl,
          borderTopRightRadius: theme.radius.xl,
          backgroundColor: theme.colors.background,
          paddingHorizontal: theme.layout.screenPadding,
          paddingTop: theme.spacing.lg,
          paddingBottom: insets.bottom + theme.spacing.lg,
          gap: theme.spacing.md,
          width: '100%',
          maxWidth: theme.layout.maxContentWidth,
          alignSelf: 'center',
        }}
      >
        <Text variant="title3" align="center" accessibilityRole="header">
          {t('welcome.loginTitle')}
        </Text>
        <PhoneVerify
          reason="welcome"
          onVerified={done}
          onSkip={done}
          skipLabel={t('welcome.later')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // A wide crop of the Home banner: the skyline without the empty sky
  hero: { width: '100%', aspectRatio: 2.6 },
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
