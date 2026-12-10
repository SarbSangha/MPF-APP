import { useCallback, useReducer } from 'react';

import { isAuthError } from '@/api/auth';
import { isLeadError } from '@/api/leads';
import {
  initialOtpState,
  otpReducer,
  shouldAutoVerify,
  type OtpErrorKind,
} from '@/lib/otp-machine';

/** Login codes come from the auth service, phone verification codes from the lead service */
const kindOf = (error: unknown): OtpErrorKind =>
  isAuthError(error) || isLeadError(error) ? error.kind : 'server';
const retryAfter = (error: unknown) =>
  isAuthError(error) || isLeadError(error) ? error.retryAfterSeconds : undefined;

/**
 * A code step for login and delete account, on the shared OTP state machine: `send` requests a
 * code, typing the last digit verifies it (as the lead form does), `verify` resolves on success.
 */
export function useOtpFlow({
  send,
  verify,
}: {
  send: () => Promise<void>;
  /** Resolve = verified; throw an AuthError to show it under the boxes */
  verify: (code: string) => Promise<void>;
}) {
  const [otp, dispatch] = useReducer(otpReducer, initialOtpState);

  const sendCode = useCallback(async () => {
    dispatch({ type: 'send' });
    try {
      await send();
      dispatch({ type: 'sent', now: Date.now() });
      return true;
    } catch (error) {
      dispatch({
        type: 'sendFailed',
        kind: kindOf(error),
        message: error instanceof Error ? error.message : 'Could not send the code',
        retryAfterSeconds: retryAfter(error),
        now: Date.now(),
      });
      return false;
    }
  }, [send]);

  const verifyCode = useCallback(
    async (code: string) => {
      dispatch({ type: 'verify' });
      try {
        await verify(code);
        dispatch({ type: 'verified' });
      } catch (error) {
        dispatch({
          type: 'verifyFailed',
          kind: kindOf(error),
          message: error instanceof Error ? error.message : 'Invalid code. Please try again.',
        });
      }
    },
    [verify],
  );

  const setCode = useCallback(
    (code: string) => {
      dispatch({ type: 'code', code });
      const next = otpReducer(otp, { type: 'code', code });
      if (shouldAutoVerify(next)) void verifyCode(next.code);
    },
    [otp, verifyCode],
  );

  const reset = useCallback(() => dispatch({ type: 'reset' }), []);

  return { otp, sendCode, setCode, reset };
}
