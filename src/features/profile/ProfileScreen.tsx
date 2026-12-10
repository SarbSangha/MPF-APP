import { router, type Href } from 'expo-router';
import { portalPersona } from '@/api/domain/portal';
import { AUTH } from '@/config/auth';
import { FEATURES } from '@/config/features';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatIndianPhone } from '@/api/domain/lead-validation';
import {
  Badge,
  Button,
  Card,
  ConfirmSheet,
  Header,
  Icon,
  Screen,
  Skeleton,
  SkeletonGroup,
  Text,
  useToast,
  type ConfirmSheetHandle,
  type IconName,
} from '@/components/ui';
import { env } from '@/lib/env';
import { authSession, useAuthStore } from '@/stores/auth-store';
import { useEnquiryStore } from '@/stores/enquiry-store';
import { useLeadStore } from '@/stores/lead-store';
import { useSavedStore } from '@/stores/saved-store';
import { useTheme } from '@/theme';

import { AccountCard } from './AccountCard';

/** Up to two initials for the avatar; a person icon when there is no name yet. */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

function Row({
  icon,
  label,
  value,
  onPress,
  danger = false,
  accessibilityHint,
  testID,
}: {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  accessibilityHint?: string;
  testID: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityHint={accessibilityHint}
      disabled={!onPress}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.row,
        {
          gap: theme.spacing.md,
          minHeight: theme.layout.minTouch + theme.spacing.sm,
          paddingHorizontal: theme.spacing.lg,
          backgroundColor: pressed ? theme.colors.surfacePressed : 'transparent',
        },
      ]}
    >
      <Icon name={icon} size={24} color={danger ? 'danger' : 'textMuted'} />
      <Text variant="body" color={danger ? 'danger' : 'text'} style={styles.flex}>
        {label}
      </Text>
      {value ? (
        <Text variant="label" color="textMuted">
          {value}
        </Text>
      ) : null}
      {onPress ? <Icon name="chevron-forward" size={20} color="textSubtle" /> : null}
    </Pressable>
  );
}

function Divider() {
  const theme = useTheme();
  return <View style={{ height: theme.layout.hairline, backgroundColor: theme.colors.border }} />;
}

/**
 * Profile tab. Signed out: why to sign in, Login, Settings. Signed in: who you are, edit profile,
 * saved projects, enquiries (later), listings, settings, delete account (2 taps from here, a
 * store requirement) and log out.
 */
export function ProfileScreen({ onBack }: { onBack?: () => void } = {}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const savedCount = useSavedStore((state) => state.projects.length);
  const [loggingOut, setLoggingOut] = useState(false);

  const enquiryCount = useEnquiryStore((state) => state.sent.length);
  const waitingCount = useLeadStore((state) => Object.keys(state.pending).length);
  const logoutSheet = useRef<ConfirmSheetHandle>(null);

  const logout = () => {
    setLoggingOut(true);
    void authSession()
      .signOut()
      .then(() => toast({ message: t('profile.loggedOut'), kind: 'success' }))
      .finally(() => setLoggingOut(false));
  };

  const enquiriesRow = (
    <Row
      icon="chatbubble-ellipses-outline"
      label={t('profile.enquiries')}
      value={
        waitingCount
          ? t('profile.enquiriesWaiting', { count: waitingCount })
          : enquiryCount
            ? String(enquiryCount)
            : undefined
      }
      onPress={() => router.push('/my-enquiries' as Href)}
      testID="profile-enquiries"
    />
  );

  // Locate Score and the loan calculators (the website's header "Tools")
  const calculatorsRow = (
    <Row
      icon="construct-outline"
      label={t('tools.profileRow')}
      onPress={() => router.push('/tools' as Href)}
      testID="profile-calculators"
    />
  );

  // Calculators and Blog: shown in every variant (the website's header links its blog)
  const toolsRows = (
    <>
      {calculatorsRow}
      <Divider />
      <Row
        icon="newspaper-outline"
        label={t('profile.blog')}
        onPress={() => router.push('/blog' as Href)}
        testID="profile-blog"
      />
    </>
  );

  const header = <Header title={t('profile.title')} onBack={onBack} />;

  // Builds without accounts (production v1.0): the "More" tab, no login
  if (!FEATURES.accounts) {
    return (
      <Screen scroll header={<Header title={t('profile.moreTitle')} onBack={onBack} />}>
        <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }} testID="profile-more">
          {/* Who's using the app: the number verified at launch, before Call / WhatsApp or
              here ("logged in" until the backend has accounts) */}
          <AccountCard />
          <Card padded={false}>
            <Row
              icon="heart-outline"
              label={t('profile.saved')}
              value={t('profile.savedCount', { count: savedCount })}
              onPress={() => router.push('/saved')}
              testID="profile-saved"
            />
            <Divider />
            {enquiriesRow}
            <Divider />
            {toolsRows}
            <Divider />
            <Row
              icon="settings-outline"
              label={t('profile.settings')}
              onPress={() => router.push('/settings')}
              testID="profile-settings"
            />
          </Card>
        </View>
      </Screen>
    );
  }

  if (status === 'loading') {
    return (
      <Screen header={header}>
        <SkeletonGroup>
          <View style={{ gap: theme.spacing.md, paddingTop: theme.spacing.lg }}>
            <Skeleton height={72} radius="lg" />
            <Skeleton height={200} radius="lg" />
          </View>
        </SkeletonGroup>
      </Screen>
    );
  }

  if (!user) {
    return (
      <Screen scroll header={header}>
        <View
          style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          testID="profile-guest"
        >
          <Card style={{ gap: theme.spacing.lg }}>
            <View style={{ gap: theme.spacing.xs }}>
              <Text variant="title2" accessibilityRole="header">
                {t('profile.guestTitle')}
              </Text>
              <Text variant="body" color="textMuted">
                {t('profile.guestMessage')}
              </Text>
            </View>
            <View style={{ gap: theme.spacing.md }}>
              {(
                [
                  ['heart-outline', 'saved'],
                  ['chatbubble-ellipses-outline', 'enquiries'],
                  ['add-circle-outline', 'listings'],
                ] as const
              ).map(([icon, key]) => (
                <View key={key} style={[styles.row, { gap: theme.spacing.md }]}>
                  <Icon name={icon} size={24} color="primary" />
                  <Text variant="body" style={styles.flex}>
                    {t(`profile.benefits.${key}`)}
                  </Text>
                </View>
              ))}
            </View>
            <Button
              label={t('profile.login')}
              size="lg"
              fullWidth
              onPress={() => router.push('/login')}
              testID="profile-login"
            />
          </Card>
          <Card padded={false}>
            {enquiriesRow}
            <Divider />
            {toolsRows}
            <Divider />
            <Row
              icon="settings-outline"
              label={t('profile.settings')}
              onPress={() => router.push('/settings')}
              testID="profile-settings"
            />
          </Card>
        </View>
      </Screen>
    );
  }

  const letters = initials(user.name);
  return (
    <Screen scroll header={header}>
      <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }} testID="profile-user">
        <Card style={[styles.row, { gap: theme.spacing.md }]}>
          <View
            style={[
              styles.avatar,
              { backgroundColor: theme.colors.primarySoft, borderRadius: theme.radius.pill },
            ]}
          >
            {letters ? (
              <Text variant="title3" color="primary">
                {letters}
              </Text>
            ) : (
              <Icon name="person" size={24} color="onPrimarySoft" />
            )}
          </View>
          <View style={[styles.flex, { gap: theme.spacing.xs }]}>
            <Text variant="title3" numberOfLines={1} testID="profile-name">
              {user.name || t('profile.noName')}
            </Text>
            <Text variant="label" color="textMuted" testID="profile-phone">
              {formatIndianPhone(user.phone)}
            </Text>
            {user.email ? (
              <Text variant="label" color="textMuted" numberOfLines={1}>
                {user.email}
              </Text>
            ) : null}
            <View style={{ alignSelf: 'flex-start' }}>
              <Badge
                label={t(`ownerAuth.persona.${portalPersona(user.userType)}.title`)}
                kind="readyToMove"
              />
            </View>
          </View>
        </Card>

        <Card padded={false}>
          {/* Real owner / broker accounts: the portal's profile (details, rating, edit) */}
          <Row
            icon="create-outline"
            label={t(AUTH.service === 'mock' ? 'profile.edit' : 'ownerProfile.title')}
            onPress={() =>
              router.push((AUTH.service === 'mock' ? '/edit-profile' : '/owner-profile') as Href)
            }
            testID="profile-edit"
          />
          <Divider />
          <Row
            icon="heart-outline"
            label={t('profile.saved')}
            value={t('profile.savedCount', { count: savedCount })}
            onPress={() => router.push('/saved')}
            testID="profile-saved"
          />
          <Divider />
          {enquiriesRow}
          <Divider />
          <Row
            icon="grid-outline"
            label={t('portal.dashboard')}
            onPress={() => router.push('/post-property')}
            testID="profile-listings"
          />
          <Divider />
          <Row
            icon="people-outline"
            label={t('portal.leads')}
            onPress={() => router.push('/leads' as Href)}
            testID="profile-leads"
          />
        </Card>

        <Card padded={false}>
          {toolsRows}
          <Divider />
          <Row
            icon="settings-outline"
            label={t('profile.settings')}
            onPress={() => router.push('/settings')}
            testID="profile-settings"
          />
          <Divider />
          <Row
            icon="trash-outline"
            label={t('profile.deleteAccount')}
            danger
            onPress={() => router.push('/delete-account')}
            testID="profile-delete"
          />
        </Card>

        <Button
          variant="secondary"
          label={t('profile.logout')}
          icon="log-out-outline"
          loading={loggingOut}
          onPress={() => logoutSheet.current?.open()}
          fullWidth
          testID="profile-logout"
        />
        {authSession().serviceKind === 'mock' && env.appEnv !== 'production' ? (
          <Text variant="caption" color="textMuted" align="center">
            {t('profile.testAccount')}
          </Text>
        ) : null}
      </View>
      <ConfirmSheet
        ref={logoutSheet}
        title={t('profile.logoutTitle')}
        message={t('profile.logoutMessage')}
        confirmLabel={t('profile.logout')}
        cancelLabel={t('profile.cancel')}
        destructive
        onConfirm={logout}
        testIDPrefix="logout"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  avatar: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
});
