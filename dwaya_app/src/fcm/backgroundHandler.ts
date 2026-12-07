import {
  setBackgroundMessageHandler,
  type RemoteMessage,
} from '@react-native-firebase/messaging';
import { messaging } from './messaging';

// IMPORTANT : importez ce fichier au tout debut de index.js, AVANT
// AppRegistry.registerComponent (sinon le handler n'est pas enregistre
// lorsque l'application a ete tuee).
setBackgroundMessageHandler(messaging, async (remoteMessage: RemoteMessage) => {
  // Aucune notification a creer ici : Android l'affiche deja via le canal
  // dwaya_rappels (IMPORTANCE_HIGH) grace au champ android.notification du backend.
  // Phase 2 : accuse de reception / verrouillage du rappel.
  console.log('[FCM] Message recu en background ou app quittee :', remoteMessage.messageId);
});
