/**
 * @format
 * Web entry point for React Native Web.
 * Metro resolves this file (index.web.js) instead of index.js on the web platform.
 */

import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.web';

const rootElement = document.getElementById('root');
if (!rootElement) {
  const container = document.createElement('div');
  container.id = 'root';
  document.body.appendChild(container);
}

const root = createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
