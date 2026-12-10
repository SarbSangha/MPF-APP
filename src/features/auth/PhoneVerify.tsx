import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  maskIndianPhone,
  normalizeIndianPhone,
  validateLeadPhone,
} from '@/api/domain/lead-validation';
import { leadService } from '@/api/leads';
import { Button, Checkbox, Input, OtpStep, Text } from '@/components/ui';
import { AUTH } from '@/config/auth';
import { FEATURES } from '@/config/features';
import { LEADS } from '@/config/leads';
import { analytics } from '@/lib/analytics';
import { env } from '@/lib/env';
import { authSession } from '@/stores/auth-store';
import { useVerifiedPhoneStore } from '@/stores/verified-phone-store';
import { useTheme } from '@/theme';

import { useOtpFlow } from './useOtpFlow';

export type VerifyReason = 'welcome' | 'call' | 'whatsapp';

/** Verifying a number signs in to the mock account (development) instead of the lead OTP */
const usesAccount = () => FEATURES.accounts && AUTH.service === 'mock';

export interface PhoneVerifyProps {
  reason: VerifyReason;
  /** After the code checks out; the number is already remembered */
  onVerified: (phone: string) => void;
  /** "Do it later" / "Not now" */
  onSkip: () => void;
  skipLabel: string;
}

/**
 * Phone number (+91) with consent → SMS code (the lead form's OTP: the website's send-otp /
 * verify-otp in staging and production, the mock code in development) → the number is
 * remembered on this phone (verified-phone store). Phone only: no name or email.
 */
export function PhoneVerify({ reason, onVerified, onSkip, skipLabel }: PhoneVerifyProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const setVerified = useVerifiedPhoneStore((state) => state.setVerified);
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<{ phone?: string; consent?: string }>({});
  const [step, setStep] = useState<'phone' | 'otp'>('phone');

  // Development (mock accounts): this is the account login, so Profile shows who's signed in
  // whichever way they logged in. With real owner / broker accounts (staging, production) a buyer
  // has no account: the lead service's SMS code, and the number is remembered on this phone.
  const send = useCallback(
    () => (usesAccount() ? authSession().sendOtp(phone) : leadService().sendOtp(phone)),
    [phone],
  );
  const verify = useCallback(
    async (code: string) => {
      if (usesAccount()) await authSession().signIn(phone, code);
      else await leadService().verifyOtp(phone, code);
      const verified = normalizeIndianPhone(phone);
      setVerified(verified);
      analytics.track({ name: 'phone_verify', params: { step: 'verified', reason } });
      onVerified(verified);
    },
    [phone, reason, setVerified, onVerified],
  );
  const { otp, sendCode, setCode, reset } = useOtpFlow({ send, verify });

  const submitPhone = async () => {
    const found = {
      phone: validateLeadPhone(phone) || undefined,
      consent: consent ? undefined : t('verify.consentError'),
    };
    setErrors(found);
    if (found.phone || found.consent) return;
    setStep('otp');
    // A code sent moments ago for this number is still valid; don't resend inside the cooldown
    if (otp.status === 'idle') await sendCode();
  };

  if (step === 'otp') {
    return (
      <View style={{ gap: theme.spacing.lg }}>
        <OtpStep
          title={t('auth.otpTitle')}
          message={t('otp.sentTo', { length: LEADS.otpLength, phone: maskIndianPhone(phone) })}
          otp={otp}
          onCode={setCode}
          onResend={() => void sendCode()}
          onChangeNumber={() => setStep('phone')}
          hint={
            (usesAccount()
              ? authSession().serviceKind === 'mock'
              : leadService().otpSource === 'mock') && env.appEnv !== 'production'
              ? t('otp.mockHint', { code: LEADS.mockOtpCode })
              : undefined
          }
          testIDPrefix="verify"
        />
        <Button variant="ghost" label={skipLabel} onPress={onSkip} testID="verify-skip" />
      </View>
    );
  }

  return (
    <View style={{ gap: theme.spacing.md }} testID="verify-form">
      <Input
        label={t('verify.phone')}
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
        testID="verify-phone"
      />
      <Checkbox
        checked={consent}
        onChange={(value) => {
          setConsent(value);
          setErrors((current) => ({ ...current, consent: undefined }));
        }}
        error={errors.consent}
        accessibilityLabel={t('verify.consentA11y')}
        testID="verify-consent"
        label={
          <Text variant="label">
            {t('verify.consent')}{' '}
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
        label={t('verify.continue')}
        size="lg"
        fullWidth
        loading={otp.status === 'sending'}
        onPress={() => void submitPhone()}
        testID="verify-send"
      />
      <View style={[styles.row, { gap: theme.spacing.md }]}>
        <View style={[styles.rule, { backgroundColor: theme.colors.border }]} />
        <Text variant="caption" color="textMuted">
          {t('verify.or')}
        </Text>
        <View style={[styles.rule, { backgroundColor: theme.colors.border }]} />
      </View>
      <Button
        variant="secondary"
        size="lg"
        fullWidth
        label={skipLabel}
        onPress={() => {
          analytics.track({ name: 'phone_verify', params: { step: 'skipped', reason } });
          onSkip();
        }}
        testID="verify-skip"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  underline: { textDecorationLine: 'underline' },
  row: { flexDirection: 'row', alignItems: 'center' },
  rule: { flex: 1, height: StyleSheet.hairlineWidth },
});
