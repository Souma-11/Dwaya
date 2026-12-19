/* global jest */

// Mocks globaux : AsyncStorage (en mémoire) et Firebase Messaging
jest.mock('@react-native-async-storage/async-storage', () => {
  let store = {};
  const api = {
    getItem: jest.fn(async k => (k in store ? store[k] : null)),
    setItem: jest.fn(async (k, v) => {
      store[k] = v;
    }),
    removeItem: jest.fn(async k => {
      delete store[k];
    }),
    removeMany: jest.fn(async keys => {
      keys.forEach(k => delete store[k]);
    }),
    clear: jest.fn(async () => {
      store = {};
    }),
  };
  return {__esModule: true, default: api, ...api};
});

jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: jest.fn(() => ({})),
  getToken: jest.fn(async () => 'fcm-test-token'),
  deleteToken: jest.fn(async () => undefined),
  onTokenRefresh: jest.fn(() => jest.fn()),
  onMessage: jest.fn(() => jest.fn()),
  onNotificationOpenedApp: jest.fn(() => jest.fn()),
  getInitialNotification: jest.fn(async () => null),
  hasPermission: jest.fn(async () => 1),
  requestPermission: jest.fn(async () => 1),
  AuthorizationStatus: {AUTHORIZED: 1, DENIED: 0, NOT_DETERMINED: -1, PROVISIONAL: 2},
}));

jest.mock('@react-native-community/geolocation', () => ({
  getCurrentPosition: jest.fn(),
  watchPosition: jest.fn(),
  clearWatch: jest.fn(),
  stopObserving: jest.fn(),
  setRNConfiguration: jest.fn(),
  requestAuthorization: jest.fn(),
}));

jest.mock('react-native-webview', () => {
  const React = require('react');
  const {View} = require('react-native');
  const MockWebView = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({
      injectJavaScript: jest.fn(),
      postMessage: jest.fn(),
      reload: jest.fn(),
      stopLoading: jest.fn(),
      goBack: jest.fn(),
      goForward: jest.fn(),
    }));
    return React.createElement(View, props, props.children);
  });
  return {
    __esModule: true,
    default: MockWebView,
    WebView: MockWebView,
  };
});
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const {View} = require('react-native');
  const insets = {top: 0, right: 0, bottom: 0, left: 0};
  const frame = {x: 0, y: 0, width: 390, height: 844};
  const SafeAreaInsetsContext = React.createContext(insets);
  const SafeAreaFrameContext = React.createContext(frame);
  return {
    SafeAreaProvider: ({children}) =>
      React.createElement(
        SafeAreaInsetsContext.Provider,
        {value: insets},
        React.createElement(
          SafeAreaFrameContext.Provider,
          {value: frame},
          children,
        ),
      ),
    SafeAreaConsumer: ({children}) => children(insets),
    SafeAreaView: ({children, ...props}) =>
      React.createElement(View, props, children),
    SafeAreaInsetsContext,
    SafeAreaFrameContext,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: {insets, frame},
  };
});
