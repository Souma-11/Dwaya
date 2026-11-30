import {
  AuthorizationStatus,
  hasPermission,
  requestPermission,
} from '@react-native-firebase/messaging';
import { messaging } from './messaging';

function estAutorise(status: number): boolean {
  return (
    status === AuthorizationStatus.AUTHORIZED ||
    status === AuthorizationStatus.PROVISIONAL
  );
}

/**
 * Android 13+ : requestPermission declenche le dialogue POST_NOTIFICATIONS.
 * La permission doit egalement etre declaree dans AndroidManifest.xml.
 */
export async function obtenirPermissionNotifications(): Promise<boolean> {
  if (estAutorise(await hasPermission(messaging))) return true;

  const accorde = await requestPermission(messaging, {
    alert: true,
    sound: true,
    badge: false,
  });

  return estAutorise(accorde);
}
