import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { maskIndianPhone } from '@/api/domain/lead-validation';
import { Button, Card, EmptyState, Header, Icon, OtpStep, Screen, Text } from '@/components/ui';
import { LEADS } from '@/config/leads';
import { analytics } from '@/lib/analytics';
import { env } from '@/lib/env';
import { authSession, useAuthStore } from '@/stores/auth-store';
import { useTheme } from '@/theme';

import { useOtpFlow } from './useOtpFlow';

const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
const DELETED = ['profile', 'saved', 'listings', 'device'] as const;

/**
 * In-app account deletion (a Play and App Store requirement): what is deleted, what is kept,
 * then a fresh code sent to the account's number confirms it. Afterwards the account, the session
 * and everything user-specific on the phone are gone.
 */
export function DeleteAccountScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const session = authSession();
  const user = useAuthStore((state) => state.user);
  // The number is read once: after deletion the user is gone but this screen still shows "done"
  const [phone] = useState(user?.phone ?? '');
  const [step, setStep] = useState<'explain' | 'otp' | 'done'>('explain');

  const send = useCallback(() => session.sendOtp(phone), [session, phone]);
  const verify = useCallback(
    async (code: string) => {
      await session.deleteAccount(code);
      analytics.track({ name: 'delete_account', params: {} });
      setStep('done');
    },
    [session],
  );
  const { otp, sendCode, setCode } = useOtpFlow({ send, verify });

  const header = <Header title={t('deleteAccount.title')} onBack={back} />;

  if (step === 'done') {
    return (
      <Screen header={header}>
        <EmptyState
          icon="checkmark-circle-outline"
          title={t('deleteAccount.done')}
          message={t('deleteAccount.doneMessage')}
          actionLabel={t('deleteAccount.backHome')}
          onAction={() => router.replace('/')}
        />
      </Screen>
    );
  }

  if (!user) {
    return (
      <Screen header={header}>
        <EmptyState
          icon="person-outline"
          title={t('deleteAccount.signedOutTitle')}
          message={t('deleteAccount.signedOutMessage')}
          actionLabel={t('profile.login')}
          onAction={() => router.push('/login')}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll header={header}>
      {step === 'explain' ? (
        <View
          style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }}
          testID="delete-explain"
        >
          <View style={{ gap: theme.spacing.xs }}>
            <Text variant="title2" accessibilityRole="header">
              {t('deleteAccount.heading')}
            </Text>
            <Text variant="body" color="textMuted">
              {t('deleteAccount.intro')}
            </Text>
          </View>
          <Card style={{ gap: theme.spacing.md }}>
            <Text variant="title3" accessibilityRole="header">
              {t('deleteAccount.whatTitle')}
            </Text>
            {DELETED.map((key) => (
              <View key={key} style={[styles.row, { gap: theme.spacing.md }]}>
                <Icon name="close-circle-outline" size={24} color="danger" />
                <Text variant="body" style={styles.flex}>
                  {t(`deleteAccount.what.${key}`)}
                </Text>
              </View>
            ))}
          </Card>
          <Card style={{ gap: theme.spacing.sm }}>
            <Text variant="title3" accessibilityRole="header">
              {t('deleteAccount.keptTitle')}
            </Text>
            <Text variant="body" color="textMuted">
              {t('deleteAccount.kept')}
            </Text>
          </Card>
          {otp.error ? (
            <Text variant="label" color="danger" accessibilityLiveRegion="assertive">
              {otp.error.message}
            </Text>
          ) : null}
          <Button
            variant="danger"
            size="lg"
            fullWidth
            label={t('deleteAccount.confirm')}
            loading={otp.status === 'sending'}
            onPress={() => {
              void (async () => {
                // A code sent moments ago is still valid; don't resend inside the cooldown
                if (otp.status !== 'idle' || (await sendCode())) setStep('otp');
              })();
            }}
            testID="delete-send"
          />
          <Button
            variant="ghost"
            label={t('profile.cancel')}
            onPress={back}
            testID="delete-cancel"
          />
        </View>
      ) : (
        <OtpStep
          title={t('deleteAccount.otpTitle')}
          message={t('otp.sentTo', { length: LEADS.otpLength, phone: maskIndianPhone(phone) })}
          otp={otp}
          onCode={setCode}
          onResend={() => void sendCode()}
          hint={
            session.serviceKind === 'mock' && env.appEnv !== 'production'
              ? t('otp.mockHint', { code: LEADS.mockOtpCode })
              : undefined
          }
          testIDPrefix="delete"
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
});
