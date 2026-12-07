import {
  getInitialNotification,
  onMessage,
  onNotificationOpenedApp,
  type RemoteMessage,
} from '@react-native-firebase/messaging';
import { messaging } from './messaging';
import type { FcmMessage, HandlersNotification } from './types';

function normaliser(message: RemoteMessage): FcmMessage {
  return {
    messageId: message.messageId,
    data: (message.data as Record<string, string>) || {},
    ...(message.notification
      ? {
          notification: {
            title: message.notification.title,
            body: message.notification.body,
          },
        }
      : {}),
  };
}

/**
 * A appeler au premier plan. Sur Android, FCM n'affiche PAS la notification
 * quand l'app est ouverte : onForeground doit la rendre (Alert / Notifee).
 * Le handler background/quit, lui, est dans ./backgroundHandler.
 */
export function enregistrerHandlersNotification(handlers: HandlersNotification) {
  const desabonnerForeground = onMessage(messaging, async (message) => {
    handlers.onForeground?.(normaliser(message));
  });

  const desabonnerOuverture = onNotificationOpenedApp(messaging, (message) => {
    handlers.onOuverture?.(normaliser(message));
  });

  getInitialNotification(messaging).then((message) => {
    if (message) handlers.onInitial?.(normaliser(message));
  });

  return () => {
    desabonnerForeground();
    desabonnerOuverture();
  };
}
