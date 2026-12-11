import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { router } from '@/router';
import '@/ui/fonts.css';
import '@/ui/global.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('#root 요소가 index.html에 없다.');
}

createRoot(rootElement).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
