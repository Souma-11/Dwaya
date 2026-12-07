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
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    const resultat = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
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
}