import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { LEADS } from '@/config/leads';
import { resendSecondsLeft, type OtpState } from '@/lib/otp-machine';
import { useTheme } from '@/theme';

import { Button } from './Button';
import { OtpInput } from './OtpInput';
import { Text } from './Text';

export interface OtpStepProps {
  title: string;
  /** e.g. "Enter the 4-digit code sent to ******2233." */
  message: string;
  /** State from src/lib/otp-machine.ts */
  otp: OtpState;
  onCode: (code: string) => void;
  onResend: () => void;
  /** Shows "Change number" under the message */
  onChangeNumber?: () => void;
  /** Extra line under the resend control (the test-build code hint) */
  hint?: string;
  /** Prefix for test IDs: `${prefix}-otp`, `-otp-input`, `-otp-error`, `-resend`, `-resend-timer` */
  testIDPrefix: string;
}

/**
 * The code-entry step shared by lead forms, login and delete account: title, where the code
 * went, the digit boxes, the error, a "checking" line and the resend countdown or button.
 */
export function OtpStep({
  title,
  message,
  otp,
  onCode,
  onResend,
  onChangeNumber,
  hint,
  testIDPrefix,
}: OtpStepProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  const seconds = resendSecondsLeft(otp, now);

  // Re-syncs when a (new) code is sent, then ticks the resend countdown
  useEffect(() => {
    if (!otp.resendAt) return;
    const update = () => setNow(Date.now());
    const first = setTimeout(update, 0);
    const timer = setInterval(update, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [otp.resendAt]);

  const verifying = otp.status === 'verifying' || otp.status === 'verified';
  return (
    <View
      style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }}
      testID={`${testIDPrefix}-otp`}
    >
      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="title2" accessibilityRole="header">
          {title}
        </Text>
        <Text variant="body" color="textMuted">
          {message}
        </Text>
        {onChangeNumber ? (
          <View style={styles.start}>
            <Button
              variant="ghost"
              label={t('otp.changeNumber')}
              onPress={onChangeNumber}
              testID={`${testIDPrefix}-change-number`}
            />
          </View>
        ) : null}
      </View>

      <OtpInput
        value={otp.code}
        onChange={onCode}
        length={LEADS.otpLength}
        accessibilityLabel={t('otp.a11y', { length: LEADS.otpLength })}
        error={Boolean(otp.error)}
        editable={otp.status === 'sent' && !otp.needsNewCode}
        autoFocus
        testID={`${testIDPrefix}-otp-input`}
      />

      {otp.error ? (
        <Text
          variant="label"
          color="danger"
          accessibilityLiveRegion="assertive"
          testID={`${testIDPrefix}-otp-error`}
        >
          {otp.error.message}
        </Text>
      ) : null}
      {verifying || otp.status === 'sending' ? (
        <View style={[styles.row, { gap: theme.spacing.sm }]}>
          <ActivityIndicator color={theme.colors.primary} />
          <Text variant="label" color="textMuted">
            {otp.status === 'sending' ? t('otp.sending') : t('otp.verifying')}
          </Text>
        </View>
      ) : null}

      <View style={styles.start}>
        {seconds > 0 ? (
          <Text variant="label" color="textMuted" testID={`${testIDPrefix}-resend-timer`}>
            {t('otp.resendIn', { seconds })}
          </Text>
        ) : (
          <Button
            variant="secondary"
            label={otp.needsNewCode ? t('otp.sendNewCode') : t('otp.resend')}
            onPress={onResend}
            disabled={otp.status === 'sending' || verifying}
            testID={`${testIDPrefix}-resend`}
          />
        )}
      </View>

      {hint ? (
        <Text variant="caption" color="textMuted" testID={`${testIDPrefix}-mock-hint`}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  start: { alignItems: 'flex-start' },
});
