// File: src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { TenantProvider } from './context/tenant-context.tsx';
import { createAppRouter } from './router.tsx';
import './styles.css';

const router = createAppRouter();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TenantProvider>
      <RouterProvider router={router} />
    </TenantProvider>
  </StrictMode>,
);
