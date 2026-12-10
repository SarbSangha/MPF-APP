import { router, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { isAuthError, type PortalPersona } from '@/api/auth';
import {
  maskIndianPhone,
  validateLeadEmail,
  validateLeadName,
  validateLeadPhone,
} from '@/api/domain/lead-validation';
import {
  Badge,
  Button,
  Checkbox,
  EmptyState,
  Header,
  Icon,
  Input,
  OtpStep,
  Screen,
  Text,
  useToast,
  type IconName,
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

type Step = 'persona' | 'details' | 'otp' | 'login-phone' | 'login-otp' | 'no-account';

const PERSONAS: { value: PortalPersona; icon: IconName }[] = [
  { value: 'OWNER', icon: 'home-outline' },
  { value: 'BROKER', icon: 'briefcase-outline' },
];

/**
 * The website's "Post a Property" sign-in (BrokerLoginModal), as a modal screen:
 * - new account, 3 steps: Owner or Broker → name, email and mobile → the 4-digit SMS code;
 * - "Already have an account? Login", 2 steps: mobile → code. A number with no account gets
 *   "Create an account", which keeps the number.
 * Staging and production use the website's /api/broker/* routes (real SMS, real accounts);
 * development uses the mock (code 2468).
 */
export function LoginScreen({ next }: LoginScreenProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const session = authSession();
  const [step, setStep] = useState<Step>('persona');
  const [persona, setPersona] = useState<PortalPersona | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<
    Partial<Record<'name' | 'email' | 'phone' | 'consent', string>>
  >({});

  const finish = useCallback(
    (isNewUser: boolean) => {
      analytics.track({ name: isNewUser ? 'sign_up' : 'login', params: { method: 'otp' } });
      toast({ message: t('auth.signedIn'), kind: 'success' });
      if (next) router.replace(next as Href);
      else close();
    },
    [next, toast, t],
  );

  const send = useCallback(() => session.sendOtp(phone), [session, phone]);
  const verify = useCallback(
    async (code: string) => {
      if (step === 'otp' && persona) {
        const { isNewUser } = await session.register(phone, code, {
          fullName: name,
          email,
          userType: persona,
        });
        finish(isNewUser);
        return;
      }
      try {
        const { isNewUser } = await session.signIn(phone, code);
        finish(isNewUser);
      } catch (error) {
        // The website's "Account not created with that number": offer to create one
        if (isAuthError(error) && error.kind === 'account-not-found') {
          setStep('no-account');
          return;
        }
        throw error;
      }
    },
    [session, step, persona, phone, name, email, finish],
  );
  const { otp, sendCode, setCode, reset } = useOtpFlow({ send, verify });

  const clearError = (field: keyof typeof errors) =>
    setErrors((current) => ({ ...current, [field]: undefined }));

  const consentField = (
    <Checkbox
      checked={consent}
      onChange={(value) => {
        setConsent(value);
        clearError('consent');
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
  );

  const phoneField = (
    <Input
      label={t('auth.phone')}
      required
      prefix="+91"
      value={phone}
      onChangeText={(value) => {
        setPhone(value);
        clearError('phone');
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
  );

  const sendAndGo = async (to: 'otp' | 'login-otp') => {
    reset();
    setStep(to);
    await sendCode();
  };

  const submitDetails = () => {
    const found = {
      name: validateLeadName(name) || undefined,
      email: validateLeadEmail(email, { required: true }) || undefined,
      phone: validateLeadPhone(phone) || undefined,
      consent: consent ? undefined : t('auth.consentError'),
    };
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    void sendAndGo('otp');
  };

  const submitLoginPhone = () => {
    const found = {
      phone: validateLeadPhone(phone) || undefined,
      consent: consent ? undefined : t('auth.consentError'),
    };
    setErrors(found);
    if (found.phone || found.consent) return;
    void sendAndGo('login-otp');
  };

  const startRegister = () => {
    reset();
    setErrors({});
    setStep('persona');
  };
  const startLogin = () => {
    reset();
    setErrors({});
    setStep('login-phone');
  };

  const register = step === 'persona' || step === 'details' || step === 'otp';
  const stepNumber = { persona: 1, details: 2, otp: 3, 'login-phone': 1, 'login-otp': 2 }[
    step as Exclude<Step, 'no-account'>
  ];
  const stepLabel = stepNumber
    ? t('ownerAuth.stepOf', { step: stepNumber, total: register ? 3 : 2 })
    : undefined;

  const intro = (
    <View style={{ gap: theme.spacing.xs }}>
      <View style={[styles.titleRow, { gap: theme.spacing.sm }]}>
        <Text variant="title2" accessibilityRole="header">
          {t(register ? 'ownerAuth.title' : 'ownerAuth.loginTitle')}
        </Text>
        {register ? <Badge label={t('home.free')} kind="readyToMove" /> : null}
      </View>
      <Text variant="body" color="textMuted">
        {t(register ? 'ownerAuth.intro' : 'ownerAuth.loginIntro')}
      </Text>
      {stepLabel ? (
        <Text variant="label" color="primary" testID="login-step">
          {stepLabel}
        </Text>
      ) : null}
    </View>
  );

  const otpHint =
    session.serviceKind === 'mock' && env.appEnv !== 'production'
      ? t('otp.mockHint', { code: LEADS.mockOtpCode })
      : undefined;

  const loginLink = (
    <View style={[styles.titleRow, styles.center, { gap: theme.spacing.xs }]}>
      <Text variant="label" color="textMuted">
        {t('ownerAuth.haveAccount')}
      </Text>
      <Button
        variant="ghost"
        dense
        label={t('ownerAuth.login')}
        onPress={startLogin}
        testID="login-existing"
      />
    </View>
  );

  let body: React.ReactNode;
  if (step === 'persona') {
    body = (
      <View style={{ gap: theme.spacing.lg }} testID="login-persona">
        {intro}
        <Text variant="bodyStrong">{t('ownerAuth.postingAs')}</Text>
        <View accessibilityRole="radiogroup" style={{ gap: theme.spacing.md }}>
          {PERSONAS.map((option) => {
            const selected = persona === option.value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${t(`ownerAuth.persona.${option.value}.title`)}. ${t(
                  `ownerAuth.persona.${option.value}.detail`,
                )}`}
                onPress={() => setPersona(option.value)}
                testID={`login-persona-${option.value}`}
                style={({ pressed }) => [
                  styles.option,
                  {
                    gap: theme.spacing.md,
                    padding: theme.spacing.lg,
                    borderRadius: theme.radius.lg,
                    borderWidth: selected ? 2 : theme.layout.hairline,
                    borderColor: selected ? theme.colors.primary : theme.colors.border,
                    backgroundColor: pressed ? theme.colors.surfacePressed : theme.colors.surface,
                  },
                ]}
              >
                <View
                  style={[
                    styles.center,
                    styles.optionIcon,
                    { borderRadius: theme.radius.pill, backgroundColor: theme.colors.primarySoft },
                  ]}
                >
                  <Icon name={option.icon} size={24} color="onPrimarySoft" />
                </View>
                <View style={[styles.flex, { gap: theme.spacing.xxs }]}>
                  <Text variant="bodyStrong">{t(`ownerAuth.persona.${option.value}.title`)}</Text>
                  <Text variant="caption" color="textMuted">
                    {t(`ownerAuth.persona.${option.value}.detail`)}
                  </Text>
                </View>
                <Icon
                  name={selected ? 'radio-button-on' : 'radio-button-off'}
                  size={24}
                  color={selected ? 'primary' : 'textMuted'}
                />
              </Pressable>
            );
          })}
        </View>
        <Button
          label={t('ownerAuth.continue')}
          icon="arrow-forward"
          size="lg"
          fullWidth
          disabled={!persona}
          onPress={() => setStep('details')}
          testID="login-persona-continue"
        />
        {loginLink}
      </View>
    );
  } else if (step === 'details') {
    body = (
      <View style={{ gap: theme.spacing.lg }} testID="login-form">
        {intro}
        <Input
          label={t('ownerAuth.fullName')}
          required
          value={name}
          onChangeText={(value) => {
            setName(value);
            clearError('name');
          }}
          error={errors.name}
          autoComplete="name"
          autoCapitalize="words"
          testID="login-name"
        />
        <Input
          label={t('ownerAuth.email')}
          required
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            clearError('email');
          }}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          testID="login-email"
        />
        {phoneField}
        {consentField}
        <Button
          label={t('auth.sendCode')}
          size="lg"
          fullWidth
          loading={otp.status === 'sending'}
          onPress={submitDetails}
          testID="login-send"
        />
        <Button
          variant="ghost"
          label={t('ownerAuth.changeRole')}
          onPress={() => setStep('persona')}
          testID="login-change-role"
        />
      </View>
    );
  } else if (step === 'login-phone') {
    body = (
      <View style={{ gap: theme.spacing.lg }} testID="login-form">
        {intro}
        {phoneField}
        {consentField}
        <Button
          label={t('auth.sendCode')}
          size="lg"
          fullWidth
          loading={otp.status === 'sending'}
          onPress={submitLoginPhone}
          testID="login-send"
        />
        <Button
          variant="ghost"
          label={t('ownerAuth.createAccount')}
          onPress={startRegister}
          testID="login-create"
        />
      </View>
    );
  } else if (step === 'no-account') {
    body = (
      <EmptyState
        icon="person-add-outline"
        title={t('ownerAuth.noAccountTitle')}
        message={t('ownerAuth.noAccountMessage', { phone: maskIndianPhone(phone) })}
        actionLabel={t('ownerAuth.createAccount')}
        onAction={startRegister}
      />
    );
  } else {
    body = (
      <View style={{ gap: theme.spacing.lg }}>
        {stepLabel ? (
          <Text variant="label" color="primary" testID="login-step">
            {stepLabel}
          </Text>
        ) : null}
        <OtpStep
          title={t('auth.otpTitle')}
          message={t('otp.sentTo', { length: LEADS.otpLength, phone: maskIndianPhone(phone) })}
          otp={otp}
          onCode={setCode}
          onResend={() => void sendCode()}
          onChangeNumber={() => setStep(step === 'otp' ? 'details' : 'login-phone')}
          hint={otpHint}
          testIDPrefix="login"
        />
      </View>
    );
  }

  return (
    <Screen keyboard header={<Header title={t('ownerAuth.header')} onBack={close} />}>
      <View style={{ paddingTop: theme.spacing.lg }}>{body}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  underline: { textDecorationLine: 'underline' },
  titleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  center: { alignItems: 'center', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center' },
  optionIcon: { width: 48, height: 48 },
  flex: { flex: 1 },
});
