import { LEADS } from '@/config/leads';

import {
  initialOtpState,
  otpReducer,
  resendSecondsLeft,
  shouldAutoVerify,
  type OtpAction,
  type OtpState,
} from '../otp-machine';

const run = (actions: OtpAction[], start: OtpState = initialOtpState) =>
  actions.reduce(otpReducer, start);
const NOW = 10_000;

describe('OTP state machine', () => {
  it('send → type the code (digits only, capped) → auto-verify → verified', () => {
    let state = run([{ type: 'send' }, { type: 'sent', now: NOW }]);
    expect(state).toMatchObject({ status: 'sent', resendAt: NOW + LEADS.otpResendSeconds * 1000 });
    state = run([{ type: 'code', code: '2a4-6 89' }], state);
    expect(state.code).toBe('2468');
    expect(shouldAutoVerify(state)).toBe(true);
    state = run([{ type: 'verify' }, { type: 'verified' }], state);
    expect(state.status).toBe('verified');
  });

  it('ignores typing before a code was sent, and verify with too few digits', () => {
    expect(run([{ type: 'code', code: '1234' }]).code).toBe('');
    const state = run([
      { type: 'sent', now: NOW },
      { type: 'code', code: '12' },
      { type: 'verify' },
    ]);
    expect(state.status).toBe('sent');
    expect(shouldAutoVerify(state)).toBe(false);
  });

  it('wrong code: clears the boxes, shows the error, typing clears it', () => {
    let state = run([
      { type: 'sent', now: NOW },
      { type: 'code', code: '1111' },
      { type: 'verify' },
      { type: 'verifyFailed', kind: 'invalid-code', message: 'Invalid code. Please try again.' },
    ]);
    expect(state).toMatchObject({ status: 'sent', code: '', needsNewCode: false });
    expect(state.error?.kind).toBe('invalid-code');
    // No retry until the user types again; a full new code verifies again
    expect(shouldAutoVerify(state)).toBe(false);
    expect(shouldAutoVerify(run([{ type: 'code', code: '2468' }], state))).toBe(true);
    state = run([{ type: 'code', code: '2' }], state);
    expect(state.error).toBeNull();
  });

  it('expired code or too many attempts need a new code', () => {
    const state = run([
      { type: 'sent', now: NOW },
      { type: 'verifyFailed', kind: 'expired-code', message: 'OTP has expired.' },
      { type: 'code', code: '2468' },
    ]);
    expect(state.needsNewCode).toBe(true);
    expect(shouldAutoVerify(state)).toBe(false);
    expect(run([{ type: 'sent', now: NOW + 60_000 }], state).needsNewCode).toBe(false);
  });

  it('resend countdown and server-imposed waits', () => {
    const state = run([{ type: 'sent', now: NOW }]);
    expect(resendSecondsLeft(state, NOW)).toBe(LEADS.otpResendSeconds);
    expect(resendSecondsLeft(state, NOW + 29_100)).toBe(1);
    expect(resendSecondsLeft(state, NOW + 31_000)).toBe(0);
    const waited = run(
      [
        { type: 'send' },
        {
          type: 'sendFailed',
          kind: 'resend-too-soon',
          message: 'wait',
          retryAfterSeconds: 12,
          now: NOW,
        },
      ],
      state,
    );
    expect(waited.status).toBe('sent'); // the earlier code still works
    expect(resendSecondsLeft(waited, NOW)).toBe(12);
  });

  it('a failed first send leaves nothing to verify', () => {
    const state = run([
      { type: 'send' },
      { type: 'sendFailed', kind: 'network', message: 'offline', now: NOW },
    ]);
    expect(state.status).toBe('idle');
    expect(state.error?.kind).toBe('network');
  });
});
