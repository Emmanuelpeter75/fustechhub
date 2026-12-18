import './lib/theme';
import './lib/install'; // captures the browser install prompt early
import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { Providers } from './app/providers';
import { router } from './app/router';
import './styles/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  </React.StrictMode>,
);

// Tells the splash screen in index.html that the first screen has been drawn, so it can fade out.
// (The splash also waits for its minimum time. See SPLASH_MIN_MS in index.html.)
requestAnimationFrame(() =>
  requestAnimationFrame(() => {
    (window as unknown as { __fustechhubReady?: boolean }).__fustechhubReady = true;
    window.dispatchEvent(new Event('fustechhub:ready'));
  }),
);
