import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { getPushPermission, openNotificationSettings, type PushPermission } from '@/lib/push';
import { useAuthStore } from '@/stores/auth-store';
import { answerPushPrompt } from '@/stores/push-sync';

/**
 * The system notification permission, re-read whenever the app comes back to the front (e.g.
 * from the phone's Settings), with the two things a screen can do about it.
 */
export function usePushPermission() {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const [permission, setPermission] = useState<PushPermission | null>(null);
  const refresh = useCallback(() => {
    void getPushPermission().then(setPermission);
  }, []);
  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);
  return {
    permission,
    /** Off, and whether only the phone's Settings can turn it on */
    off: permission !== null && permission.status !== 'granted',
    blocked: permission?.status === 'denied' && !permission.canAskAgain,
    /** Shows the system prompt, then registers the device */
    turnOn: () => void answerPushPrompt(true, userId).then(refresh),
    openSettings: () => void openNotificationSettings(),
  };
}
