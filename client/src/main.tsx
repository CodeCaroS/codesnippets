import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router/dom';
import { router } from './app/router';
import { applyTheme, loadWorkspacePreferences } from './modules/settings';
import { ApiError } from './modules/snippets/api/api-error';
import './index.css';

applyTheme(loadWorkspacePreferences().theme);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Client errors (404, 429, ...) do not get better by repeating the request.
      retry: (failures, error) => failures < 2 && !(error instanceof ApiError && error.status < 500),
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </React.StrictMode>,
);
