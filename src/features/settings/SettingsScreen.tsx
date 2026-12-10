import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useRef } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  Card,
  ConfirmSheet,
  Header,
  ListDivider,
  ListRow,
  PermissionCard,
  RadioList,
  Screen,
  Text,
  ToggleRow,
  useToast,
  type ConfirmSheetHandle,
  type IconName,
} from '@/components/ui';
import { APP_LINKS } from '@/config/app-links';
import { usePushPermission } from '@/hooks/usePushPermission';
import { clearDownloadedData } from '@/lib/cache';
import { useAuthStore } from '@/stores/auth-store';
import { useRecentSearchStore } from '@/stores/recent-search-store';
import { useRecentViewedStore } from '@/stores/recent-viewed-store';
import { FEATURES } from '@/config/features';
import { NOTIFICATION_TOPICS, useSettingsStore } from '@/stores/settings-store';
import { useTheme, useThemePreference, type SchemePreference } from '@/theme';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
const THEMES: readonly SchemePreference[] = ['system', 'light', 'dark'];
const THEME_ICONS: Record<SchemePreference, IconName> = {
  system: 'phone-portrait-outline',
  light: 'sunny-outline',
  dark: 'moon-outline',
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <Text variant="label" color="textMuted" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** "1.0.0 (12)": the version users see and the store build number, when the build has one. */
export function appVersionLabel(): string {
  const version = Constants.expoConfig?.version ?? '';
  const build = Constants.nativeBuildVersion;
  return build ? `${version} (${build})` : version;
}

/**
 * Settings, from Profile: appearance, which notifications to receive, privacy (usage statistics,
 * clearing what is stored on the phone), about (version, licences, policy, contact, rate) and
 * the account's delete entry. Language is hidden until a second language is enabled.
 */
export function SettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { preference, setPreference } = useThemePreference();
  const notifications = useSettingsStore((state) => state.notifications);
  const setNotification = useSettingsStore((state) => state.setNotification);
  const analyticsEnabled = useSettingsStore((state) => state.analyticsEnabled);
  const setAnalyticsEnabled = useSettingsStore((state) => state.setAnalyticsEnabled);
  const signedIn = useAuthStore((state) => state.status === 'signedIn');
  const confirmHistory = useRef<ConfirmSheetHandle>(null);
  const push = usePushPermission();
  const storeUrl = Platform.OS === 'ios' ? APP_LINKS.storeUrl.ios : APP_LINKS.storeUrl.android;

  const clearCache = async () => {
    await clearDownloadedData();
    queryClient.clear();
    toast({ message: t('settings.cacheCleared'), kind: 'success' });
  };

  const clearHistory = () => {
    useRecentSearchStore.getState().clear();
    useRecentViewedStore.getState().clear();
    toast({ message: t('settings.historyCleared'), kind: 'success' });
  };

  return (
    <Screen header={<Header title={t('settings.title')} onBack={back} />} testID="settings">
      <View style={{ gap: theme.spacing.xl, paddingTop: theme.spacing.lg }}>
        <Section title={t('settings.appearance')}>
          {/* Same inset on every side: the selected row's highlight sits evenly in the card */}
          <Card padded={false} style={{ padding: theme.spacing.sm }}>
            <RadioList
              accessibilityLabel={t('settings.appearance')}
              options={THEMES.map((value) => ({
                value,
                label: t(`settings.theme.${value}`),
                icon: THEME_ICONS[value],
              }))}
              value={preference}
              onChange={setPreference}
            />
          </Card>
        </Section>

        {FEATURES.push ? (
          <Section title={t('settings.notifications')}>
            {push.off ? (
              <PermissionCard
                title={t('push.offTitle')}
                message={push.blocked ? t('push.blockedMessage') : t('push.offMessage')}
                actionLabel={push.blocked ? t('push.openSettings') : t('push.turnOn')}
                actionIcon={push.blocked ? 'settings-outline' : 'notifications-outline'}
                onAction={push.blocked ? push.openSettings : push.turnOn}
                testID="push-permission"
              />
            ) : null}
            <Card padded={false}>
              {NOTIFICATION_TOPICS.map((topic, index) => (
                <View key={topic}>
                  {index ? <ListDivider /> : null}
                  <ToggleRow
                    label={t(`settings.topics.${topic}.label`)}
                    description={t(`settings.topics.${topic}.description`)}
                    value={notifications[topic]}
                    onValueChange={(value) => setNotification(topic, value)}
                    testID={`settings-notify-${topic}`}
                  />
                </View>
              ))}
            </Card>
          </Section>
        ) : null}

        <Section title={t('settings.privacy')}>
          <Card padded={false}>
            <ToggleRow
              label={t('settings.analytics.label')}
              description={t('settings.analytics.description')}
              value={analyticsEnabled}
              onValueChange={setAnalyticsEnabled}
              testID="settings-analytics"
            />
            <ListDivider />
            <ListRow
              icon="time-outline"
              label={t('settings.clearHistory')}
              onPress={() => confirmHistory.current?.open()}
              testID="settings-clear-history"
            />
            <ListDivider />
            <ListRow
              icon="cloud-download-outline"
              label={t('settings.clearCache')}
              onPress={() => void clearCache()}
              testID="settings-clear-cache"
            />
          </Card>
        </Section>

        <Section title={t('settings.about')}>
          <Card padded={false}>
            <ListRow
              icon="business-outline"
              label={t('info.about')}
              onPress={() => router.push('/about')}
              testID="settings-about"
            />
            <ListDivider />
            <ListRow
              icon="briefcase-outline"
              label={t('info.careers')}
              onPress={() => router.push('/careers')}
              testID="settings-careers"
            />
            <ListDivider />
            <ListRow
              icon="shield-checkmark-outline"
              label={t('settings.privacyPolicy')}
              onPress={() => router.push('/privacy')}
              testID="settings-privacy"
            />
            {APP_LINKS.termsEnabled ? (
              <>
                <ListDivider />
                <ListRow
                  icon="document-text-outline"
                  label={t('settings.terms')}
                  onPress={() => router.push('/terms' as Href)}
                  testID="settings-terms"
                />
              </>
            ) : null}
            <ListDivider />
            <ListRow
              icon="call-outline"
              label={t('settings.contact')}
              onPress={() => router.push('/contact')}
              testID="settings-contact"
            />
            {storeUrl ? (
              <>
                <ListDivider />
                <ListRow
                  icon="star-outline"
                  label={t('settings.rate')}
                  external
                  onPress={() => void Linking.openURL(storeUrl)}
                  testID="settings-rate"
                />
              </>
            ) : null}
            <ListDivider />
            <ListRow
              icon="code-slash-outline"
              label={t('settings.licences')}
              onPress={() => router.push('/licences' as Href)}
              testID="settings-licences"
            />
            <ListDivider />
            <ListRow
              icon="information-circle-outline"
              label={t('settings.version')}
              value={appVersionLabel()}
              testID="settings-version"
            />
          </Card>
        </Section>

        {signedIn ? (
          <Section title={t('settings.account')}>
            <Card padded={false}>
              <ListRow
                icon="trash-outline"
                label={t('profile.deleteAccount')}
                danger
                onPress={() => router.push('/delete-account')}
                testID="settings-delete"
              />
            </Card>
          </Section>
        ) : null}
      </View>
      <ConfirmSheet
        ref={confirmHistory}
        title={t('settings.clearHistoryTitle')}
        message={t('settings.clearHistoryMessage')}
        confirmLabel={t('settings.clearHistory')}
        cancelLabel={t('profile.cancel')}
        destructive
        onConfirm={clearHistory}
        testIDPrefix="clear-history"
      />
    </Screen>
  );
}
