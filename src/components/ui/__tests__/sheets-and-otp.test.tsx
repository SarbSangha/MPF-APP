import { useRef } from 'react';

import { initialOtpState, otpReducer, type OtpState } from '@/lib/otp-machine';
import { act, fireEvent, renderWithProviders, screen } from '@/test-utils/render';

import { Button } from '../Button';
import { ConfirmSheet, type ConfirmSheetHandle } from '../ConfirmSheet';
import { OtpStep } from '../OtpStep';

function Confirm({ onConfirm }: { onConfirm: () => void }) {
  const sheet = useRef<ConfirmSheetHandle>(null);
  return (
    <>
      <Button label="Open" onPress={() => sheet.current?.open()} />
      <ConfirmSheet
        ref={sheet}
        title="Discard this draft?"
        message="The details you added are removed."
        confirmLabel="Discard draft"
        cancelLabel="Keep draft"
        destructive
        onConfirm={onConfirm}
        testIDPrefix="discard"
      />
    </>
  );
}

describe('ConfirmSheet', () => {
  it('shows the question; only Confirm runs the action', () => {
    const onConfirm = jest.fn();
    renderWithProviders(<Confirm onConfirm={onConfirm} />);
    fireEvent.press(screen.getByText('Open'));
    expect(screen.getByText('Discard this draft?')).toBeOnTheScreen();
    expect(screen.getByText('The details you added are removed.')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('discard-cancel'));
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('discard-confirm'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('OtpStep', () => {
  const sent = (now: number): OtpState => otpReducer(initialOtpState, { type: 'sent', now });
  const base = {
    title: 'Enter the code',
    message: 'Enter the 4-digit code sent to +91 ••••• •2233.',
    onCode: jest.fn(),
    onResend: jest.fn(),
    testIDPrefix: 'step',
  };

  beforeEach(() => {
    jest.useFakeTimers();
    base.onCode.mockReset();
    base.onResend.mockReset();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('shows where the code went, a countdown, then Resend', () => {
    renderWithProviders(<OtpStep {...base} otp={sent(Date.now())} hint="Test build: 2468" />);
    expect(screen.getByText(base.message)).toBeOnTheScreen();
    expect(screen.getByTestId('step-mock-hint')).toHaveTextContent('Test build: 2468');
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(screen.getByTestId('step-resend-timer')).toHaveTextContent(/Resend code in \d+s/);
    expect(screen.queryByTestId('step-resend')).toBeNull();
    act(() => {
      jest.advanceTimersByTime(31_000);
    });
    fireEvent.press(screen.getByTestId('step-resend'));
    expect(base.onResend).toHaveBeenCalled();
  });

  it('passes typed digits on, and shows an error with "Send a new code" when the code is spent', () => {
    const expired = otpReducer(sent(Date.now() - 60_000), {
      type: 'verifyFailed',
      kind: 'expired-code',
      message: 'OTP has expired. Please request a new code.',
    });
    renderWithProviders(<OtpStep {...base} otp={expired} onChangeNumber={jest.fn()} />);
    expect(screen.getByTestId('step-otp-error')).toHaveTextContent(/expired/);
    expect(screen.getByText('Send a new code')).toBeOnTheScreen();
    expect(screen.getByTestId('step-change-number')).toBeOnTheScreen();
    expect(screen.getByTestId('step-otp-input').props.editable).toBe(false);
  });

  it('typing calls onCode', () => {
    renderWithProviders(<OtpStep {...base} otp={sent(Date.now())} />);
    fireEvent.changeText(screen.getByTestId('step-otp-input'), '24');
    expect(base.onCode).toHaveBeenCalledWith('24');
    expect(screen.queryByTestId('step-change-number')).toBeNull();
  });
});
