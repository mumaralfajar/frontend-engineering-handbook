// File: src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createAppRoutes } from './router.tsx';
import './styles.css';

const router = createBrowserRouter(createAppRoutes());

const rootEl = document.getElementById('root');
if (rootEl === null) {
  throw new Error('Elemen #root tidak ditemukan.');
}

createRoot(rootEl).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
