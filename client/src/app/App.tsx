import { Outlet } from 'react-router';
import { Layout } from './Layout';

export const App = () => (
  <Layout>
    <Outlet />
  </Layout>
);
