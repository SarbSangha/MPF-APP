import Constants from 'expo-constants';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { projectWhatsAppMessage, whatsAppUrl } from '@/api/domain/contact';
import {
  normalizeIndianPhone,
  validateLeadEmail,
  validateLeadName,
  validateLeadPhone,
} from '@/api/domain/lead-validation';
import {
  buildLeadPayload,
  isLeadError,
  LeadError,
  leadService,
  type LeadErrorKind,
  type LeadInput,
  type LeadKind,
  type LeadProject,
  type LeadPurpose,
} from '@/api/leads';
import { WHATSAPP_E164, type ProjectActionsMode } from '@/config/contact';
import { LEADS } from '@/config/leads';
import { analytics, type LeadEventParams } from '@/lib/analytics';
import { env } from '@/lib/env';
import { openExternal } from '@/lib/links';
import { isOffline } from '@/lib/network';
import { useAuthStore } from '@/stores/auth-store';
import { useEnquiryStore } from '@/stores/enquiry-store';
import { pendingKey, useLeadStore } from '@/stores/lead-store';
import { suggestPushPermission } from '@/stores/push-sync';

import { initialOtpState, otpReducer, shouldAutoVerify } from '@/lib/otp-machine';

export type LeadStep = 'form' | 'otp' | 'submitting' | 'success' | 'error' | 'offline';

export interface LeadFlowOptions {
  kind: LeadKind;
  project?: LeadProject;
  plan?: string;
  purpose?: LeadPurpose;
  /** Where the form was opened (analytics): project_sticky, floor_plan, brochure, callback… */
  source: string;
  mode?: ProjectActionsMode;
}

export interface LeadFields {
  name: string;
  phone: string;
  email: string;
  message: string;
  purpose?: LeadPurpose;
  consent: boolean;
}

export type FieldErrors = Partial<Record<'name' | 'phone' | 'email' | 'consent', string>>;

const CONSENT_ERROR = 'Please agree to be contacted so we can reply';

/** Validates with the website's rules (Expert Advice asks for the phone only). */
export function validateFields(
  kind: LeadKind,
  fields: LeadFields,
  emailRequired: boolean = LEADS.emailRequired,
): FieldErrors {
  const errors: FieldErrors = {};
  const phone = validateLeadPhone(fields.phone);
  if (phone) errors.phone = phone;
  if (kind === 'enquiry') {
    const name = validateLeadName(fields.name);
    if (name) errors.name = name;
    const email = validateLeadEmail(fields.email, { required: emailRequired });
    if (email) errors.email = email;
  }
  if (!fields.consent) errors.consent = CONSENT_ERROR;
  return errors;
}

/**
 * The whole lead flow for one form: fields (pre-filled from the last successful lead or an
 * unsent draft) → OTP → submit → success / error / offline (draft kept). One submission at a
 * time; analytics never carries personal data.
 */
export function useLeadFlow(options: LeadFlowOptions) {
  const { kind, project, plan, source, mode } = options;
  const service = leadService();
  // Signed in: the account's details pre-fill the form; otherwise the last successful lead's
  const account = useAuthStore((state) => state.user);
  const lastLead = useLeadStore((state) => state.profile);
  const profile = account
    ? {
        name: account.name || lastLead?.name || '',
        phone: account.phone,
        email: account.email || lastLead?.email || '',
      }
    : lastLead;
  const key = pendingKey(project?.slug);
  const draft = useLeadStore((state) => state.pending[key]);
  const rememberProfile = useLeadStore((state) => state.rememberProfile);
  const clearProfile = useLeadStore((state) => state.clearProfile);
  const savePending = useLeadStore((state) => state.savePending);
  const clearPending = useLeadStore((state) => state.clearPending);

  const [fields, setFields] = useState<LeadFields>(() => ({
    name: draft?.input.name ?? profile?.name ?? '',
    phone: draft?.input.phone ?? profile?.phone ?? '',
    email: draft?.input.email ?? profile?.email ?? '',
    message: draft?.input.message ?? '',
    purpose: draft?.input.purpose ?? options.purpose,
    consent: false,
  }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [step, setStep] = useState<LeadStep>('form');
  const [failure, setFailure] = useState<{ kind: LeadErrorKind; message: string } | null>(null);
  const [otp, dispatch] = useReducer(otpReducer, initialOtpState);
  const token = useRef<string | null>(null);
  const busy = useRef(false);
  const [restoredDraft] = useState(Boolean(draft));

  const eventParams: LeadEventParams = {
    kind: kind === 'expert-advice' ? 'expert_advice' : 'enquiry',
    source,
    ...(fields.purpose ? { purpose: fields.purpose } : {}),
    ...(project ? { projectSlug: project.slug } : {}),
    ...(plan ? { plan } : {}),
    ...(mode ? { mode } : {}),
  };
  const eventKey = JSON.stringify(eventParams);

  // Once per form (the params when it opened)
  const [openParams] = useState(eventParams);
  useEffect(() => {
    analytics.track({ name: 'lead_form_open', params: openParams });
  }, [openParams]);

  const input = useCallback(
    (): LeadInput => ({
      kind,
      name: fields.name,
      phone: fields.phone,
      email: fields.email,
      message: fields.message,
      purpose: fields.purpose,
      plan,
      project,
    }),
    [kind, fields, plan, project],
  );

  const setField = useCallback(<K extends keyof LeadFields>(name: K, value: LeadFields[K]) => {
    setFields((current) => ({ ...current, [name]: value }));
    setErrors((current) =>
      current[name as keyof FieldErrors] ? { ...current, [name]: undefined } : current,
    );
    // A different number needs its own code
    if (name === 'phone') {
      token.current = null;
      dispatch({ type: 'reset' });
    }
  }, []);

  const sendOtp = useCallback(async () => {
    dispatch({ type: 'send' });
    try {
      await service.sendOtp(fields.phone);
      dispatch({ type: 'sent', now: Date.now() });
      analytics.track({ name: 'lead_otp_sent', params: eventParams });
      return true;
    } catch (error) {
      const kindOf = isLeadError(error) ? error.kind : 'server';
      dispatch({
        type: 'sendFailed',
        kind: kindOf,
        message: error instanceof Error ? error.message : 'Could not send the code',
        retryAfterSeconds: isLeadError(error) ? error.retryAfterSeconds : undefined,
        now: Date.now(),
      });
      analytics.track({
        name: 'lead_error',
        params: { ...eventParams, stage: 'otp_send', error: kindOf },
      });
      return false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- eventParams is rebuilt each render; eventKey tracks it
  }, [service, fields.phone, eventKey]);

  const submit = useCallback(async () => {
    if (busy.current || !token.current) return;
    busy.current = true;
    setStep('submitting');
    setFailure(null);
    const leadInput = input();
    try {
      const payload = buildLeadPayload(leadInput, {
        webUrl: env.webUrl,
        platform: Platform.OS,
        appVersion: Constants.expoConfig?.version ?? 'unknown',
      });
      // Don't spend the verification on a request that can't leave the phone
      if (await isOffline()) {
        throw new LeadError(
          'network',
          'No internet connection. Your details are saved; try again.',
        );
      }
      await service.submit(payload, token.current);
      analytics.track({ name: 'generate_lead', params: eventParams });
      clearPending(key);
      // "My enquiries": what was asked and when, never the contact details
      useEnquiryStore.getState().add({
        kind,
        projectSlug: project?.slug ?? null,
        projectName: project?.name ?? null,
        purpose: leadInput.purpose ?? null,
        plan: plan ?? null,
        sentAt: Date.now(),
      });
      if (kind === 'enquiry') {
        rememberProfile({ name: fields.name, phone: fields.phone, email: fields.email });
      }
      setStep('success');
      // A good moment to offer notifications (replies to this enquiry)
      void suggestPushPermission();
      if (kind === 'expert-advice' && project) {
        void openExternal(
          whatsAppUrl(WHATSAPP_E164, projectWhatsAppMessage(project.name, payload.projectLink)),
        );
      }
    } catch (error) {
      const kindOf = isLeadError(error) ? error.kind : 'server';
      analytics.track({
        name: 'lead_error',
        params: { ...eventParams, stage: 'submit', error: kindOf },
      });
      setFailure({
        kind: kindOf,
        message: error instanceof Error ? error.message : 'Something went wrong. Please try again.',
      });
      // Never drop a lead: anything not sent stays on the device until it is
      savePending(key, leadInput);
      setStep(kindOf === 'network' ? 'offline' : 'error');
    } finally {
      busy.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- see sendOtp
  }, [
    service,
    input,
    key,
    kind,
    fields,
    project,
    clearPending,
    rememberProfile,
    savePending,
    eventKey,
  ]);

  const verify = useCallback(
    async (code: string) => {
      dispatch({ type: 'verify' });
      try {
        const result = await service.verifyOtp(fields.phone, code);
        token.current = result.token;
        dispatch({ type: 'verified' });
        analytics.track({ name: 'lead_otp_verified', params: eventParams });
        await submit();
      } catch (error) {
        const kindOf = isLeadError(error) ? error.kind : 'server';
        dispatch({
          type: 'verifyFailed',
          kind: kindOf,
          message: error instanceof Error ? error.message : 'Invalid code. Please try again.',
        });
        analytics.track({
          name: 'lead_error',
          params: { ...eventParams, stage: 'otp_verify', error: kindOf },
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- eventParams is rebuilt each render; eventKey tracks it
    [service, fields.phone, submit, eventKey],
  );

  /** Website behaviour: verify as soon as every digit is in. */
  const setCode = useCallback(
    (code: string) => {
      dispatch({ type: 'code', code });
      const next = otpReducer(otp, { type: 'code', code });
      if (shouldAutoVerify(next)) void verify(next.code);
    },
    [otp, verify],
  );

  /** "Request a Callback" / "Send code": validate, then send the code (or submit if verified). */
  const submitForm = useCallback(async () => {
    const found = validateFields(kind, fields);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return false;
    if (token.current) {
      await submit();
      return true;
    }
    setStep('otp');
    // A code sent moments ago for this number is still valid; don't resend inside the cooldown
    if (otp.status === 'idle') await sendOtp();
    return true;
  }, [kind, fields, submit, sendOtp, otp.status]);

  return {
    fields,
    errors,
    step,
    otp,
    failure,
    restoredDraft,
    hasProfile: Boolean(lastLead) && !account,
    maskedPhone: normalizeIndianPhone(fields.phone),
    setField,
    setCode,
    submitForm,
    resend: sendOtp,
    retry: submit,
    /**
     * Back to the form (Change number / Edit details). The code and verification stay valid
     * unless the phone number changes (setField resets them).
     */
    edit: () => setStep('form'),
    clearMyDetails: () => {
      clearProfile();
      setFields((current) => ({ ...current, name: '', phone: '', email: '' }));
    },
    serviceKind: service.kind,
    otpSource: service.otpSource,
  };
}

export type LeadFlow = ReturnType<typeof useLeadFlow>;
