// Web stub for notification handlers (no-op on web)
import type { HandlersNotification } from './types';

export function enregistrerHandlersNotification(handlers: HandlersNotification) {
  console.warn('[FCM-WEB] enregistrerHandlersNotification: no-op on web.');
  return () => {
    /* no-op */
  };
}
