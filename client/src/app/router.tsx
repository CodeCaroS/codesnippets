import { lazy, Suspense } from 'react';
import type { ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { App } from './App';
import { ErrorPage, NotFoundPage } from './ErrorPage';

const WorkspacePage = lazy(() => import('../modules/workspace/ui/WorkspacePage').then((module) => ({ default: module.WorkspacePage })));
const SettingsPage = lazy(() => import('../modules/settings/ui/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const AgentGuidePage = lazy(() => import('../modules/agent-guide/ui/AgentGuidePage').then((module) => ({ default: module.AgentGuidePage })));

const page = (element: ReactNode) => <Suspense fallback={<div className="route-loading">Loading...</div>}>{element}</Suspense>;

export const appRoutes = [
  {
    path: '/',
    element: <App />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: page(<WorkspacePage />) },
      { path: 'snippets/new', element: <Navigate replace state={{ create: true }} to="/" /> },
      { path: 'snippets/:snippetId', element: page(<WorkspacePage />) },
      { path: 'settings', element: page(<SettingsPage />) },
      { path: 'import-export', element: <Navigate replace to="/settings" /> },
      { path: 'agent-guide', element: page(<AgentGuidePage />) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const router = createBrowserRouter(appRoutes);
