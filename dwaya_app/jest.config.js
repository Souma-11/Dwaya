module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['<rootDir>/jest.setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|@react-native-async-storage|@react-native-firebase|react-native-safe-area-context|react-native-screens|react-redux|@reduxjs|immer|redux|redux-thunk|reselect|axios)/)',
  ],
};
