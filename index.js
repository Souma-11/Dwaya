/**
 * @format
 */

import { AppRegistry } from 'react-native';
// IMPORTANT : avant l'enregistrement de l'application (handler background/quit).
import './src/fcm/backgroundHandler';
import App from './App';
import { name as appName } from './app.json';

AppRegistry.registerComponent(appName, () => App);
