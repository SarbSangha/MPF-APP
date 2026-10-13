import { router, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { maskIndianPhone, validateLeadPhone } from '@/api/domain/lead-validation';
import {
  Button,
  Checkbox,
  Header,
  Icon,
  Input,
  OtpStep,
  Screen,
  Text,
  useToast,
} from '@/components/ui';
import { LEADS } from '@/config/leads';
import { analytics } from '@/lib/analytics';
import { env } from '@/lib/env';
import { authSession } from '@/stores/auth-store';
import { useTheme } from '@/theme';

import { useOtpFlow } from './useOtpFlow';

export interface LoginScreenProps {
  /** Where to go after signing in (an app route); default: back to where login was opened */
  next?: string;
}

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Phone + OTP login, opened as a modal: number and consent → 4-digit code (the lead form's code
 * step and rules) → signed in. "Continue as guest" closes it; nothing in the app requires an
 * account except posting a property.
 */
export function LoginScreen({ next }: LoginScreenProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const session = authSession();
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<{ phone?: string; consent?: string }>({});
  const [step, setStep] = useState<'phone' | 'otp'>('phone');

  const send = useCallback(() => session.sendOtp(phone), [session, phone]);
  const verify = useCallback(
    async (code: string) => {
      const { isNewUser } = await session.signIn(phone, code);
      analytics.track({ name: isNewUser ? 'sign_up' : 'login', params: { method: 'otp' } });
      toast({ message: t('auth.signedIn'), kind: 'success' });
      if (next) router.replace(next as Href);
      else close();
    },
    [session, phone, next, toast, t],
  );
  const { otp, sendCode, setCode, reset } = useOtpFlow({ send, verify });

  const submitPhone = async () => {
    const found = {
      phone: validateLeadPhone(phone) || undefined,
      consent: consent ? undefined : t('auth.consentError'),
    };
    setErrors(found);
    if (found.phone || found.consent) return;
    setStep('otp');
    // A code sent moments ago for this number is still valid; don't resend inside the cooldown
    if (otp.status === 'idle') await sendCode();
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen scroll header={<Header title={t('auth.loginTitle')} onBack={close} />}>
        {step === 'phone' ? (
          <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }} testID="login-form">
            <View style={[styles.icon, { backgroundColor: theme.colors.primarySoft }]}>
              <Icon name="person-outline" size={32} color="onPrimarySoft" />
            </View>
            <View style={{ gap: theme.spacing.xs }}>
              <Text variant="title2" accessibilityRole="header">
                {t('auth.heading')}
              </Text>
              <Text variant="body" color="textMuted">
                {t('auth.intro')}
              </Text>
            </View>
            <Input
              label={t('auth.phone')}
              required
              prefix="+91"
              value={phone}
              onChangeText={(value) => {
                setPhone(value);
                setErrors((current) => ({ ...current, phone: undefined }));
                // A different number needs its own code
                reset();
              }}
              error={errors.phone}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              maxLength={16}
              testID="login-phone"
            />
            <Checkbox
              checked={consent}
              onChange={(value) => {
                setConsent(value);
                setErrors((current) => ({ ...current, consent: undefined }));
              }}
              error={errors.consent}
              accessibilityLabel={t('auth.consentA11y')}
              testID="login-consent"
              label={
                <Text variant="label">
                  {t('auth.consent')}{' '}
                  <Text
                    variant="label"
                    color="primary"
                    style={styles.underline}
                    accessibilityRole="link"
                    onPress={() => router.push('/privacy')}
                  >
                    {t('auth.privacyPolicy')}
                  </Text>
                  .
                </Text>
              }
            />
            <Button
              label={t('auth.sendCode')}
              size="lg"
              fullWidth
              loading={otp.status === 'sending'}
              onPress={() => void submitPhone()}
              testID="login-send"
            />
            <Button variant="ghost" label={t('auth.guest')} onPress={close} testID="login-guest" />
          </View>
        ) : (
          <OtpStep
            title={t('auth.otpTitle')}
            message={t('otp.sentTo', { length: LEADS.otpLength, phone: maskIndianPhone(phone) })}
            otp={otp}
            onCode={setCode}
            onResend={() => void sendCode()}
            onChangeNumber={() => setStep('phone')}
            hint={
              session.serviceKind === 'mock' && env.appEnv !== 'production'
                ? t('otp.mockHint', { code: LEADS.mockOtpCode })
                : undefined
            }
            testIDPrefix="login"
          />
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  underline: { textDecorationLine: 'underline' },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
