const path = require('node:path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  resolver: {
    sourceExts: ['jsx', 'js', 'ts', 'tsx', 'web.jsx', 'web.js', 'web.ts', 'web.tsx'],
    platformExts: ['web', 'native', 'ios', 'android'],
  },
  server: {
    enhanceMiddleware: (middleware) => {
      return (req, res, next) => {
        if (req.url === '/' || req.url === '') {
          res.setHeader('Content-Type', 'text/html');
          res.statusCode = 200;
          res.end(
            `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Dwaya – Web</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #f5f5f5; }
    #root { height: 100vh; width: 100vw; display: flex; flex-direction: column; }
  </style>
</head>
<body>
  <div id="root"></div>
  <script>
    // Connect to Metro dev server
    (function() {
      const script = document.createElement('script');
      script.src = '/index.web.bundle?platform=web&dev=true&hot=false&minify=false';
      script.onload = function() {
        window.__reactNativeWebBundleLoaded__ = true;
      };
      script.onerror = function(err) {
        console.error('Failed to load Metro bundle:', err);
      };
      document.head.appendChild(script);
    })();
  </script>
</body>
</html>`,
          );
          return;
        }
        return middleware(req, res, next);
      };
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
