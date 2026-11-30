/**
 * Ecran minimal de validation Phase 0 :
 *  - affiche / copie le fcmToken (appui long dans le champ)
 *  - enregistre le token sur l'API Dwaya
 *  - declenche un push de test (a recevoir ecran verrouille)
 *  - dissocie le token (simulation deconnexion)
 */
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import {
  CANAL_RAPPELS,
  demanderPushTest,
  initialiserFcm,
  lireToken,
  type ControleurTokenFcm,
  type FcmConfig,
} from './src/fcm';
import {enregistrerFcmToken} from './src/fcm/api';

// >>> Remplacer par l'IP LAN du PC qui heberge le backend Dwaya <<<
const API_DEFAUT = 'http://10.17.0.161:3000';
const USER_DEFAUT = 'test_phone_1';

export default function App() {
  const [apiBaseUrl, setApiBaseUrl] = useState(API_DEFAUT);
  const [userId, setUserId] = useState(USER_DEFAUT);
  const [token, setToken] = useState('');
  const [log, setLog] = useState('');
  const [busy, setBusy] = useState(false);
  const controleur = useRef<ControleurTokenFcm | null>(null);
  // Le controleur de token vit au montage : on lui fournit les valeurs modifiables
  // via une ref pour que les champs API/utilisateur restent coherents.
  const configRef = useRef<FcmConfig>({apiBaseUrl: API_DEFAUT, userId: USER_DEFAUT});

  useEffect(() => {
    configRef.current = {
      apiBaseUrl: apiBaseUrl.trim() || API_DEFAUT,
      userId: userId.trim() || USER_DEFAUT,
    };
  }, [apiBaseUrl, userId]);

  const ecrire = useCallback(
    (message: string) =>
      setLog(precedent => `${new Date().toLocaleTimeString()} — ${message}\n${precedent}`),
    [],
  );

  useEffect(() => {
    let monte = true;
    (async () => {
      try {
        const controle = await initialiserFcm({
          ...configRef.current,
          handlers: {
            onForeground: msg =>
              ecrire(`Foreground : ${msg.notification?.title ?? msg.data.type ?? '?'}`),
            onOuverture: msg => ecrire(`Ouverture : ${JSON.stringify(msg.data)}`),
            onInitial: msg => ecrire(`Initial : ${JSON.stringify(msg.data)}`),
          },
        });
        if (!monte) {
          controle.arreter();
          return;
        }
        controleur.current = controle;
        setToken(controle.getTokenActuel() ?? '');
        ecrire(`FCM initialise — canal ${CANAL_RAPPELS}`);
      } catch (erreur) {
        ecrire(`Erreur initialisation : ${(erreur as Error).message}`);
      }
    })();
    return () => {
      monte = false;
      controleur.current?.arreter();
    };
  }, [ecrire]);

  const config: FcmConfig = {apiBaseUrl: apiBaseUrl.trim(), userId: userId.trim()};

  async function lancer(titre: string, action: () => Promise<void>) {
    setBusy(true);
    ecrire(titre);
    try {
      await action();
      ecrire(`${titre} : OK`);
    } catch (erreur) {
      ecrire(`${titre} : ERREUR — ${(erreur as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.contenu}>
        <Text style={styles.titre}>Dwaya — test FCM (Phase 0)</Text>
        <Text style={styles.legende}>
          Copiez le token ci-dessous, collez-le dans le backend, puis verrouillez l'écran.
        </Text>

        <Text style={styles.label}>FCM token (appui long pour copier)</Text>
        <Text style={styles.token} selectable>
          {token || 'En attente du token…'}
        </Text>

        <Text style={styles.label}>API backend (IP LAN)</Text>
        <TextInput
          style={styles.champ}
          value={apiBaseUrl}
          onChangeText={setApiBaseUrl}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={styles.label}>Utilisateur de test</Text>
        <TextInput
          style={styles.champ}
          value={userId}
          onChangeText={setUserId}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Bouton
          label="1. Relire le token"
          disabled={busy}
          onPress={() =>
            lancer('Lecture du token', async () => {
              const lu = await lireToken();
              setToken(lu);
              ecrire(`Token : ${lu}`);
            })
          }
        />
        <Bouton
          label="2. Enregistrer sur l'API"
          disabled={busy || !token}
          onPress={() =>
            lancer('Enregistrement API', async () => {
              await enregistrerFcmToken(config, token);
            })
          }
        />
        <Bouton
          label="3. Envoyer le push de test"
          disabled={busy || !token}
          onPress={() =>
            lancer('Push de test', async () => {
              // Sans token explicite : le backend utilise les tokens enregistres
              // pour userId, ce qui valide reellement l'etape 2.
              const resultat = await demanderPushTest(config);
              ecrire(`Réponse API : ${JSON.stringify(resultat)}`);
            })
          }
        />
        <Bouton
          label="4. Dissocier (déconnexion)"
          disabled={busy || !token}
          onPress={() =>
            lancer('Dissociation', async () => {
              if (!controleur.current) {
                throw new Error('FCM non initialisé.');
              }
              // Supprime le token cote backend ET localement (deleteToken).
              await controleur.current.deconnecter();
              setToken('');
            })
          }
        />
        <Bouton
          label="5. Vérifier la dissociation (doit échouer)"
          disabled={busy}
          onPress={() =>
            lancer('Vérification dissociation', async () => {
              try {
                await demanderPushTest(config);
                throw new Error('Un push a été envoyé : le token est encore enregistré !');
              } catch (erreur) {
                if ((erreur as Error).message.includes('HTTP 404')) {
                  ecrire('OK : aucun token enregistré pour cet utilisateur.');
                  return;
                }
                throw erreur;
              }
            })
          }
        />

        <Text style={styles.label}>Journal</Text>
        <Text style={styles.journal}>{log || 'Aucune action pour le moment.'}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Bouton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.bouton, disabled && styles.boutonDesactive]}
      onPress={onPress}
      disabled={disabled}>
      <Text style={styles.texteBouton}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#101418'},
  contenu: {padding: 20, paddingBottom: 60},
  titre: {color: '#fff', fontSize: 22, fontWeight: '700', marginBottom: 6},
  legende: {color: '#9fb0be', fontSize: 13, marginBottom: 20},
  label: {color: '#7fd1ae', fontSize: 12, fontWeight: '600', marginTop: 16, marginBottom: 6},
  token: {
    backgroundColor: '#1d242b',
    color: '#e8f4ff',
    borderRadius: 8,
    padding: 12,
    minHeight: 90,
    fontSize: 13,
    fontFamily: 'monospace',
  },
  champ: {
    backgroundColor: '#1d242b',
    color: '#e8f4ff',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
  },
  bouton: {
    backgroundColor: '#2f8f6b',
    borderRadius: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 10,
  },
  boutonDesactive: {opacity: 0.4},
  texteBouton: {color: '#fff', fontWeight: '600', textAlign: 'center'},
  journal: {
    backgroundColor: '#080b0e',
    color: '#a7b8c6',
    borderRadius: 8,
    padding: 12,
    fontSize: 12,
    fontFamily: 'monospace',
  },
});
