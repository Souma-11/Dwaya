import { NativeModules, Platform } from 'react-native';

/** Doit rester synchronise avec fcmService.js (FCM_CHANNEL_ID) et le module Java. */
export const CANAL_RAPPELS = 'dwaya_rappels';

interface DwayaFcmChannelNative {
  createRappelChannel: () => Promise<void>;
}

/**
 * Cree le canal Android IMPORTANCE_HIGH (son + vibration + ecran verrouille).
 * La creation est idempotente cote natif.
 */
export async function creerCanalRappels(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;

  const natif = (
    NativeModules as unknown as { DwayaFcmChannel?: DwayaFcmChannelNative }
  ).DwayaFcmChannel;

  if (!natif || typeof natif.createRappelChannel !== 'function') {
    console.warn(
      '[FCM] Module natif DwayaFcmChannel absent : le canal IMPORTANCE_HIGH nΓÇÖest pas cree.'
    );
    return false;
  }

  await natif.createRappelChannel();
  return true;
}
