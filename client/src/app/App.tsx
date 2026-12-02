import { Outlet } from 'react-router';
import { Layout } from '../shared/ui/Layout';

export const App = () => (
  <Layout>
    <Outlet />
  </Layout>
);
