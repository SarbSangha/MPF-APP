import type { AuthErrorKind } from '@/api/auth/types';
import { LEADS } from '@/config/leads';

/** Every way sending or checking a code can fail (lead forms, login, delete account). */
export type OtpErrorKind = AuthErrorKind;

/**
 * OTP step as a pure state machine (website hooks/useLeadOtp.js + lib/leadFormOtpGate.js):
 * send → enter code → auto-verify when all digits are in → verified. Wrong codes keep the
 * step open; expired codes and too many attempts require a new code; resend after a cooldown.
 */
export type OtpStatus = 'idle' | 'sending' | 'sent' | 'verifying' | 'verified';

export interface OtpState {
  status: OtpStatus;
  code: string;
  /** Last failure, cleared when the user types or a new code is sent */
  error: { kind: OtpErrorKind; message: string } | null;
  /** Epoch ms after which "Resend code" is allowed */
  resendAt: number | null;
  /** True when the current code can no longer verify (expired, too many attempts) */
  needsNewCode: boolean;
}

export type OtpAction =
  | { type: 'send' }
  | { type: 'sent'; now: number }
  | {
      type: 'sendFailed';
      kind: OtpErrorKind;
      message: string;
      retryAfterSeconds?: number;
      now: number;
    }
  | { type: 'code'; code: string }
  | { type: 'verify' }
  | { type: 'verified' }
  | { type: 'verifyFailed'; kind: OtpErrorKind; message: string }
  | { type: 'reset' };

export const initialOtpState: OtpState = {
  status: 'idle',
  code: '',
  error: null,
  resendAt: null,
  needsNewCode: false,
};

const digitsOnly = (code: string) => code.replace(/\D/g, '').slice(0, LEADS.otpLength);

export function otpReducer(state: OtpState, action: OtpAction): OtpState {
  switch (action.type) {
    case 'send':
      return { ...state, status: 'sending', error: null };
    case 'sent':
      return {
        status: 'sent',
        code: '',
        error: null,
        needsNewCode: false,
        resendAt: action.now + LEADS.otpResendSeconds * 1000,
      };
    case 'sendFailed':
      return {
        ...state,
        // A code that was already sent stays usable when only the resend failed
        status: state.resendAt ? 'sent' : 'idle',
        error: { kind: action.kind, message: action.message },
        resendAt:
          action.retryAfterSeconds !== undefined
            ? action.now + action.retryAfterSeconds * 1000
            : state.resendAt,
      };
    case 'code':
      if (state.status !== 'sent') return state;
      return { ...state, code: digitsOnly(action.code), error: null };
    case 'verify':
      if (state.status !== 'sent' || state.code.length !== LEADS.otpLength || state.needsNewCode) {
        return state;
      }
      return { ...state, status: 'verifying', error: null };
    case 'verified':
      return { ...state, status: 'verified', error: null };
    case 'verifyFailed':
      return {
        ...state,
        status: 'sent',
        code: '',
        error: { kind: action.kind, message: action.message },
        needsNewCode: action.kind === 'expired-code' || action.kind === 'too-many-attempts',
      };
    case 'reset':
      return initialOtpState;
  }
}

/** Seconds until resend is allowed (0 = now). */
export function resendSecondsLeft(state: OtpState, now: number): number {
  if (!state.resendAt) return 0;
  return Math.max(0, Math.ceil((state.resendAt - now) / 1000));
}

/** All digits entered and nothing in flight: time to verify (website auto-verify). */
export function shouldAutoVerify(state: OtpState): boolean {
  return (
    state.status === 'sent' &&
    state.code.length === LEADS.otpLength &&
    !state.needsNewCode &&
    !state.error
  );
}
