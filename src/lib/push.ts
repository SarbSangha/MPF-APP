import { logger } from './logger';

/**
 * Push notification interface. Features (enquiry confirmations, new launches, price alerts)
 * talk to this, never to an SDK.
 *
 * TODO(sprint-5): Firebase Cloud Messaging implementation + device-token registration with
 * the backend (backend #7). Until then nothing is requested from the user.
 */
export type PushPermission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export interface PushMessage {
  title?: string;
  body?: string;
  /** Deep-link path to open, e.g. "/project/ace-hanei" */
  link?: string;
  data?: Record<string, string>;
}

export interface PushService {
  getPermission(): Promise<PushPermission>;
  requestPermission(): Promise<PushPermission>;
  getDeviceToken(): Promise<string | null>;
  /** Returns an unsubscribe function. */
  onMessage(handler: (message: PushMessage) => void): () => void;
}

export const noopPushService: PushService = {
  getPermission: async () => 'unsupported',
  requestPermission: async () => {
    logger.debug('[push] requestPermission ignored: push arrives in Sprint 5');
    return 'unsupported';
  },
  getDeviceToken: async () => null,
  onMessage: () => () => {},
};

let service: PushService = noopPushService;

export function setPushService(next: PushService) {
  service = next;
}

export const push: PushService = {
  getPermission: () => service.getPermission(),
  requestPermission: () => service.requestPermission(),
  getDeviceToken: () => service.getDeviceToken(),
  onMessage: (handler) => service.onMessage(handler),
};
