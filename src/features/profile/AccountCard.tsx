import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatIndianPhone } from '@/api/domain/lead-validation';
import { Button, Card, Icon, Skeleton, Text } from '@/components/ui';
import { AUTH } from '@/config/auth';
import { FEATURES } from '@/config/features';
import { useAuthStore } from '@/stores/auth-store';
import { useVerifiedPhoneStore } from '@/stores/verified-phone-store';
import { useTheme } from '@/theme';

/**
 * Who's using the app, at the top of the Menu's "Activity & support" (and the More screen).
 * - Builds without accounts (production v1.0): the number verified at launch, before Call /
 *   WhatsApp or here, with Change; otherwise "Login to get started".
 * - Builds with accounts: the signed-in person (opens the profile), or Login.
 */
export function AccountCard() {
  const theme = useTheme();
  const { t } = useTranslation();
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);

  if (FEATURES.accounts) {
    if (status === 'loading') return <Skeleton height={88} radius="lg" />;
    if (user) {
      const role = user.userType ? t(`ownerAuth.persona.${user.userType}.title`) : null;
      return (
        <Card
          onPress={() => router.push('/account' as Href)}
          accessibilityLabel={`${user.name || t('profile.noName')}, ${formatIndianPhone(user.phone)}`}
          accessibilityHint={t('menu.openProfile')}
          style={[styles.row, { gap: theme.spacing.md }]}
          testID="menu-account"
        >
          <Avatar />
          <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
            <Text variant="title3" numberOfLines={1}>
              {user.name || t('profile.noName')}
            </Text>
            <Text variant="label" color="textMuted">
              {[role, formatIndianPhone(user.phone)].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <Icon name="chevron-forward" size={20} color="textMuted" />
        </Card>
      );
    }
  }

  // Development (mock accounts): one account for everything, as before
  if (FEATURES.accounts && AUTH.service === 'mock') {
    return (
      <Card style={{ gap: theme.spacing.md }} testID="menu-login">
        <View style={{ gap: theme.spacing.xs }}>
          <Text variant="title3" accessibilityRole="header">
            {t('profile.guestTitle')}
          </Text>
          <Text variant="body" color="textMuted">
            {t('profile.guestMessage')}
          </Text>
        </View>
        <Button
          label={t('profile.login')}
          fullWidth
          onPress={() => router.push('/login')}
          testID="profile-login"
        />
      </Card>
    );
  }

  // Buyers verify their number; owners and brokers sign in to post (real accounts)
  return (
    <View style={{ gap: theme.spacing.md }}>
      <BuyerCard />
      {FEATURES.accounts && FEATURES.postProperty ? (
        <Card
          onPress={() => router.push('/login')}
          accessibilityLabel={`${t('menu.ownerTitle')}. ${t('menu.ownerMessage')}`}
          style={[styles.row, { gap: theme.spacing.md }]}
          testID="menu-owner-login"
        >
          <Icon name="key-outline" size={24} color="primary" />
          <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
            <Text variant="bodyStrong">{t('menu.ownerTitle')}</Text>
            <Text variant="caption" color="textMuted">
              {t('menu.ownerMessage')}
            </Text>
          </View>
          <Icon name="chevron-forward" size={20} color="textMuted" />
        </Card>
      ) : null}
    </View>
  );
}

/** The number verified at launch or before Call / WhatsApp, or "Login to get started" */
function BuyerCard() {
  const theme = useTheme();
  const { t } = useTranslation();
  const verifiedPhone = useVerifiedPhoneStore((state) => state.phone);
  const forgetPhone = useVerifiedPhoneStore((state) => state.forget);

  if (verifiedPhone) {
    return (
      <Card style={[styles.row, { gap: theme.spacing.md }]} testID="profile-verified">
        <Avatar />
        <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
          <Text variant="title3" testID="profile-verified-phone">
            {formatIndianPhone(verifiedPhone)}
          </Text>
          <View style={[styles.row, { gap: theme.spacing.xxs }]}>
            <Icon name="shield-checkmark" size={16} color="primary" />
            <Text variant="label" color="primary">
              {t('verify.verifiedAs')}
            </Text>
          </View>
        </View>
        <Button
          variant="ghost"
          dense
          label={t('verify.changeShort')}
          accessibilityHint={t('verify.change')}
          onPress={() => {
            forgetPhone();
            router.push('/welcome');
          }}
          testID="profile-change-number"
        />
      </Card>
    );
  }

  return (
    <Card style={{ gap: theme.spacing.md }} testID="profile-verify">
      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="title3" accessibilityRole="header">
          {t('verify.rowLabel')}
        </Text>
        <Text variant="body" color="textMuted">
          {t('verify.rowHint')}
        </Text>
      </View>
      <Button
        label={t('welcome.loginTitle')}
        icon="phone-portrait-outline"
        fullWidth
        onPress={() => router.push('/welcome')}
        testID="profile-verify-phone"
      />
    </Card>
  );
}

function Avatar() {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.avatar,
        { backgroundColor: theme.colors.primarySoft, borderRadius: theme.radius.pill },
      ]}
    >
      <Icon name="person" size={24} color="onPrimarySoft" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  avatar: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
});
