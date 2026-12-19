// Web stub for Android notification channel (no-op on web)
export const CANAL_RAPPELS = 'dwaya_rappels';

export async function creerCanalRappels(): Promise<boolean> {
  console.warn('[FCM-WEB] creerCanalRappels: no-op on web.');
  return false;
}
