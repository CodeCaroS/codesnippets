import type { ReactNode } from 'react';
import { Bot, FileCode, Layers, Settings } from 'lucide-react';
import { NavLink, useLocation } from 'react-router';

const navItems = [
  { to: '/', label: 'Workspace Playground', icon: FileCode },
  { to: '/agent-guide', label: 'AI OS Integration Docs', icon: Bot },
  { to: '/settings', label: 'Preferences & Backups', icon: Settings },
];

export const Layout = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  return (
  <div className="layout app-shell">
    <nav aria-label="Primary workspace" className="icon-rail">
      <div className="icon-rail__top">
        <div aria-label="CodeSnippets local workspace" className="icon-rail__brand" role="img">
          <Layers size={18} />
        </div>
        <div className="icon-rail__divider" />
        <div className="icon-rail__links">
          {navItems.map(({ icon: Icon, label, to }) => (
            <NavLink
              aria-label={label}
              className={({ isActive }) => (isActive || (to === '/' && pathname.startsWith('/snippets/')) ? 'icon-rail__link icon-rail__link--active' : 'icon-rail__link')}
              key={to}
              title={label}
              to={to}
            >
              <Icon size={18} />
            </NavLink>
          ))}
        </div>
      </div>
      <div className="icon-rail__status">
        <span className="icon-rail__status-light" />
        <span>LOCAL</span>
      </div>
    </nav>
    <main className="layout__content">{children}</main>
  </div>
  );
};
