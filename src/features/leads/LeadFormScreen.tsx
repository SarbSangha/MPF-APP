import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { formatIndianPhone, maskIndianPhone } from '@/api/domain/lead-validation';
import {
  LEAD_PURPOSES,
  leadService,
  MockLeadService,
  type LeadKind,
  type LeadProject,
  type LeadPurpose,
  type MockOutcome,
} from '@/api/leads';
import { projectQueries } from '@/api/queries';
import {
  Button,
  Card,
  Checkbox,
  Chip,
  EmptyState,
  Header,
  Icon,
  Input,
  OtpInput,
  Screen,
  Text,
} from '@/components/ui';
import { PROJECT_ACTIONS, WHATSAPP_E164 } from '@/config/contact';
import { SALES_PHONE } from '@/config/home';
import { LEADS } from '@/config/leads';
import { env } from '@/lib/env';
import { openExternal } from '@/lib/links';
import { useTheme } from '@/theme';

import { resendSecondsLeft } from './otp-machine';
import { useLeadFlow, type LeadFlow } from './useLeadFlow';

export interface LeadFormScreenProps {
  kind: LeadKind;
  projectSlug?: string;
  plan?: string;
  purpose?: LeadPurpose;
  source: string;
}

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * The one lead form (Enquire, Get price, Request callback, Brochure, Expert Advice), opened as a
 * modal over the screen that asked for it. Loads the project (from cache when it was just open).
 */
export function LeadFormScreen(props: LeadFormScreenProps) {
  const theme = useTheme();
  const detail = useQuery({
    ...projectQueries.detail(props.projectSlug ?? ''),
    enabled: Boolean(props.projectSlug),
  });
  if (props.projectSlug && detail.isPending) {
    return (
      <Screen header={<Header title="" onBack={close} />}>
        <ActivityIndicator style={{ marginTop: theme.spacing.huge }} />
      </Screen>
    );
  }
  const project: LeadProject | undefined = detail.data
    ? {
        id: detail.data.id,
        slug: detail.data.slugURL,
        name: detail.data.projectName,
        city: detail.data.city ?? null,
        locality: detail.data.projectLocality ?? null,
        builder: detail.data.builder?.builderName ?? null,
      }
    : undefined;
  return <LeadForm {...props} project={project} />;
}

function titleKey(props: LeadFormScreenProps) {
  if (props.kind === 'expert-advice') return 'leads.titles.expertAdvice' as const;
  if (props.plan) return 'leads.titles.price' as const;
  if (props.purpose === 'brochure') return 'leads.titles.brochure' as const;
  if (props.source === 'callback') return 'leads.titles.callback' as const;
  return 'leads.titles.enquiry' as const;
}

function LeadForm(props: LeadFormScreenProps & { project?: LeadProject }) {
  const { t } = useTranslation();
  const flow = useLeadFlow({
    kind: props.kind,
    project: props.project,
    plan: props.plan,
    purpose: props.purpose,
    source: props.source,
    mode: PROJECT_ACTIONS.mode,
  });

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen header={<Header title={t(titleKey(props))} onBack={close} />}>
        {flow.step === 'form' ? <FormStep flow={flow} {...props} /> : null}
        {flow.step === 'otp' ? <OtpStep flow={flow} /> : null}
        {flow.step === 'submitting' ? <Busy label={t('leads.submitting')} /> : null}
        {flow.step === 'success' ? <SuccessStep flow={flow} {...props} /> : null}
        {flow.step === 'error' || flow.step === 'offline' ? <FailureStep flow={flow} /> : null}
        {__DEV__ && flow.serviceKind === 'mock' && (flow.step === 'form' || flow.step === 'otp') ? (
          <MockControls />
        ) : null}
      </Screen>
    </KeyboardAvoidingView>
  );
}

function FormStep({
  flow,
  ...props
}: { flow: LeadFlow } & LeadFormScreenProps & { project?: LeadProject }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { fields, errors, setField } = flow;
  const expert = props.kind === 'expert-advice';
  const sending = flow.otp.status === 'sending';

  return (
    <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }} testID="lead-form">
      {flow.restoredDraft ? (
        <Card style={{ backgroundColor: theme.colors.primarySoft }}>
          <Text variant="label" color="onPrimarySoft">
            {t('leads.draftRestored')}
          </Text>
        </Card>
      ) : null}

      {props.project ? (
        <View style={{ gap: theme.spacing.xxs }}>
          <Text variant="title2" accessibilityRole="header">
            {props.project.name}
          </Text>
          {props.project.locality ? (
            <Text variant="label" color="textMuted">
              {props.project.locality}
            </Text>
          ) : null}
          {props.plan ? (
            <View style={{ paddingTop: theme.spacing.xs }}>
              <Chip label={t('leads.plan', { plan: props.plan })} icon="grid-outline" />
            </View>
          ) : null}
        </View>
      ) : null}

      <Text variant="body" color="textMuted">
        {expert ? t('leads.expertIntro', { project: props.project?.name ?? '' }) : t('leads.intro')}
      </Text>

      {!expert ? (
        <View
          style={{ gap: theme.spacing.sm }}
          accessibilityRole="radiogroup"
          accessibilityLabel={t('leads.purpose')}
        >
          <Text variant="label" color="textMuted">
            {t('leads.purpose')}
          </Text>
          <View style={[styles.wrap, { gap: theme.spacing.sm }]}>
            {LEAD_PURPOSES.map((purpose) => (
              <Chip
                key={purpose.key}
                label={purpose.label}
                selected={fields.purpose === purpose.key}
                testID={`lead-purpose-${purpose.key}`}
                onPress={() =>
                  setField('purpose', fields.purpose === purpose.key ? undefined : purpose.key)
                }
              />
            ))}
          </View>
        </View>
      ) : null}

      {!expert ? (
        <Input
          label={t('leads.name')}
          required
          value={fields.name}
          onChangeText={(value) => setField('name', value)}
          error={errors.name}
          autoComplete="name"
          textContentType="name"
          autoCapitalize="words"
          testID="lead-name"
        />
      ) : null}
      <Input
        label={t('leads.phone')}
        required
        prefix="+91"
        value={fields.phone}
        onChangeText={(value) => setField('phone', value)}
        error={errors.phone}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        maxLength={16}
        testID="lead-phone"
      />
      {!expert ? (
        <Input
          label={LEADS.emailRequired ? t('leads.email') : t('leads.emailOptional')}
          required={LEADS.emailRequired}
          value={fields.email}
          onChangeText={(value) => setField('email', value)}
          error={errors.email}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          autoCapitalize="none"
          testID="lead-email"
        />
      ) : null}
      {!expert ? (
        <Input
          label={t('leads.message')}
          value={fields.message}
          onChangeText={(value) => setField('message', value)}
          multiline
          maxLength={500}
          testID="lead-message"
        />
      ) : null}

      <Checkbox
        checked={fields.consent}
        onChange={(value) => setField('consent', value)}
        error={errors.consent}
        accessibilityLabel={t('leads.consentA11y')}
        testID="lead-consent"
        label={
          <Text variant="label">
            {t('leads.consent')}{' '}
            <Text
              variant="label"
              color="primary"
              style={styles.underline}
              accessibilityRole="link"
              onPress={() => router.push('/privacy')}
            >
              {t('leads.privacyPolicy')}
            </Text>
            .
          </Text>
        }
      />

      <Button
        label={expert ? t('leads.sendCode') : t('leads.submit')}
        variant="accent"
        size="lg"
        fullWidth
        loading={sending}
        onPress={() => void flow.submitForm()}
        testID="lead-submit"
      />
      <Text variant="caption" color="textMuted" align="center">
        {t('leads.footer')}
      </Text>
      {flow.hasProfile && !expert ? (
        <Button variant="ghost" label={t('leads.clearDetails')} onPress={flow.clearMyDetails} />
      ) : null}
    </View>
  );
}

function OtpStep({ flow }: { flow: LeadFlow }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { otp } = flow;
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
    <View style={{ gap: theme.spacing.lg, paddingTop: theme.spacing.lg }} testID="lead-otp">
      <View style={{ gap: theme.spacing.xs }}>
        <Text variant="title2" accessibilityRole="header">
          {t('leads.otpTitle')}
        </Text>
        <Text variant="body" color="textMuted">
          {t('leads.otpSentTo', {
            length: LEADS.otpLength,
            phone: maskIndianPhone(flow.fields.phone),
          })}
        </Text>
        <View style={styles.start}>
          <Button
            variant="ghost"
            label={t('leads.changeNumber')}
            onPress={flow.edit}
            testID="lead-change-number"
          />
        </View>
      </View>

      <OtpInput
        value={otp.code}
        onChange={flow.setCode}
        length={LEADS.otpLength}
        accessibilityLabel={t('leads.otpA11y', { length: LEADS.otpLength })}
        error={Boolean(otp.error)}
        editable={otp.status === 'sent' && !otp.needsNewCode}
        autoFocus
        testID="lead-otp-input"
      />

      {otp.error ? (
        <Text
          variant="label"
          color="danger"
          accessibilityLiveRegion="assertive"
          testID="lead-otp-error"
        >
          {otp.error.message}
        </Text>
      ) : null}
      {verifying || otp.status === 'sending' ? (
        <View style={[styles.row, { gap: theme.spacing.sm }]}>
          <ActivityIndicator color={theme.colors.primary} />
          <Text variant="label" color="textMuted">
            {t('leads.verifying')}
          </Text>
        </View>
      ) : null}

      <View style={styles.start}>
        {seconds > 0 ? (
          <Text variant="label" color="textMuted" testID="lead-resend-timer">
            {t('leads.resendIn', { seconds })}
          </Text>
        ) : (
          <Button
            variant="secondary"
            label={otp.needsNewCode ? t('leads.sendNewCode') : t('leads.resend')}
            onPress={() => void flow.resend()}
            disabled={otp.status === 'sending' || verifying}
            testID="lead-resend"
          />
        )}
      </View>

      {flow.serviceKind === 'mock' && env.appEnv !== 'production' ? (
        <Text variant="caption" color="textMuted" testID="lead-mock-hint">
          {t('leads.mockHint', { code: LEADS.mockOtpCode })}
        </Text>
      ) : null}
    </View>
  );
}

function Busy({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <View
      style={[styles.center, { gap: theme.spacing.md, paddingTop: theme.spacing.xxxl }]}
      accessibilityLiveRegion="polite"
      testID="lead-busy"
    >
      <ActivityIndicator size="large" color={theme.colors.primary} />
      <Text variant="body">{label}</Text>
    </View>
  );
}

function SuccessStep({
  flow,
  ...props
}: { flow: LeadFlow } & LeadFormScreenProps & { project?: LeadProject }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const expert = props.kind === 'expert-advice';
  const firstName = flow.fields.name.trim().split(/\s+/)[0];
  return (
    <View
      style={[styles.center, { gap: theme.spacing.lg, paddingTop: theme.spacing.xxxl }]}
      testID="lead-success"
    >
      <View
        style={{
          backgroundColor: theme.colors.primarySoft,
          borderRadius: theme.radius.pill,
          padding: theme.spacing.lg,
        }}
      >
        <Icon name="checkmark-circle" size={32} color="primary" />
      </View>
      <Text
        variant="title1"
        align="center"
        accessibilityRole="header"
        accessibilityLiveRegion="polite"
      >
        {t('leads.successTitle', { name: !expert && firstName ? `, ${firstName}` : '' })}
      </Text>
      <Text variant="body" color="textMuted" align="center">
        {expert
          ? t('leads.successExpert')
          : t('leads.successMessage', { phone: formatIndianPhone(flow.fields.phone) })}
      </Text>
      <View style={[styles.actions, { gap: theme.spacing.sm }]}>
        {expert ? null : (
          <Button
            variant="secondary"
            icon="call"
            label={t('leads.callUs')}
            fullWidth
            onPress={() => void openExternal(`tel:${SALES_PHONE.e164}`)}
          />
        )}
        <Button
          variant="secondary"
          icon="logo-whatsapp"
          label={expert ? t('leads.openWhatsApp') : t('leads.whatsappUs')}
          fullWidth
          onPress={() => void openExternal(`https://wa.me/${WHATSAPP_E164.replace(/\D/g, '')}`)}
        />
        <Button label={t('leads.done')} fullWidth onPress={close} testID="lead-done" />
      </View>
    </View>
  );
}

function FailureStep({ flow }: { flow: LeadFlow }) {
  const { t } = useTranslation();
  const offline = flow.step === 'offline';
  return (
    <View testID={offline ? 'lead-offline' : 'lead-error'}>
      <EmptyState
        icon={offline ? 'cloud-offline-outline' : 'alert-circle-outline'}
        title={offline ? t('leads.offlineTitle') : t('leads.errorTitle')}
        message={offline ? t('leads.offlineMessage') : (flow.failure?.message ?? '')}
        actionLabel={t('leads.retry')}
        onAction={() => void flow.retry()}
      />
      <Button variant="ghost" label={t('leads.editDetails')} onPress={flow.edit} />
    </View>
  );
}

/** Development only: choose what the mock's next submit does (error / offline states). */
function MockControls() {
  const theme = useTheme();
  const { t } = useTranslation();
  const service = leadService();
  const [outcome, setOutcome] = useState<MockOutcome>(
    service instanceof MockLeadService ? service.nextOutcome : 'success',
  );
  if (!(service instanceof MockLeadService)) return null;
  const options: { key: MockOutcome; label: string }[] = [
    { key: 'success', label: t('leads.mockSuccess') },
    { key: 'server-error', label: t('leads.mockError') },
    { key: 'offline', label: t('leads.mockOffline') },
  ];
  return (
    <View
      style={{ gap: theme.spacing.xs, paddingTop: theme.spacing.xl }}
      testID="lead-mock-controls"
    >
      <Text variant="caption" color="textMuted">
        {t('leads.mockOutcome')}
      </Text>
      <View style={[styles.wrap, { gap: theme.spacing.sm }]}>
        {options.map((option) => (
          <Chip
            key={option.key}
            label={option.label}
            selected={outcome === option.key}
            testID={`lead-mock-${option.key}`}
            onPress={() => {
              service.nextOutcome = option.key;
              setOutcome(option.key);
            }}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center' },
  start: { alignItems: 'flex-start' },
  center: { alignItems: 'center' },
  actions: { alignSelf: 'stretch' },
  underline: { textDecorationLine: 'underline' },
});
