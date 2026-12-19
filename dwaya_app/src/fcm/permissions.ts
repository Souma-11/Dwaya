import { PermissionsAndroid, Platform } from 'react-native';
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

export async function obtenirPermissionNotifications(): Promise<boolean> {
  try {
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      const permission =
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS ??
        'android.permission.POST_NOTIFICATIONS';
      const resultat = await PermissionsAndroid.request(permission);
      if (resultat !== PermissionsAndroid.RESULTS.GRANTED) {
        return false;
      }
    }

    if (estAutorise(await hasPermission(messaging))) return true;

    const accorde = await requestPermission(messaging, {
      alert: true,
      sound: true,
      badge: false,
    });

    return estAutorise(accorde);
  } catch {
    // Une erreur de permission ne doit jamais bloquer l'application.
    return false;
  }
}
