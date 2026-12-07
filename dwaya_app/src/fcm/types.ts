export interface FcmConfig {
  /** Exemple : 'https://api.dwaya.tn' (sans slash final). */
  apiBaseUrl: string;
  /** ID utilisateur authentifie (sub du JWT). */
  userId: string;
  /** Fournit le bearer token JWT de la session courante. */
  getAuthToken?: () => Promise<string | null> | string | null;
}

/** Shape minimale, independante des versions de @react-native-firebase. */
export interface FcmMessage {
  messageId?: string;
  data: Record<string, string>;
  notification?: { title?: string; body?: string };
}

export interface HandlersNotification {
  /** App au premier plan : la notification systeme n'est pas affichee par FCM. */
  onForeground?: (message: FcmMessage) => void;
  /** Notification touchee alors que l'app etait en background. */
  onOuverture?: (message: FcmMessage) => void;
  /** Application lancee via une notification (app precedemment quittee). */
  onInitial?: (message: FcmMessage) => void;
}
