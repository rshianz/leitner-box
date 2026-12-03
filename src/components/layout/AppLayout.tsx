import { NavLink, Outlet } from 'react-router-dom';
import { Icon } from './icons';
import type { IconName } from './icons';
import { NoticeStack } from '../common/NoticeStack';

interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: IconName;
  end?: boolean;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Dashboard', shortLabel: 'Home', icon: 'dashboard', end: true },
  { to: '/decks', label: 'Decks', shortLabel: 'Decks', icon: 'decks' },
  { to: '/cards', label: 'All cards', shortLabel: 'Cards', icon: 'cards' },
  { to: '/study', label: 'Study', shortLabel: 'Study', icon: 'study' },
  { to: '/tests', label: 'Written test', shortLabel: 'Test', icon: 'test' },
  { to: '/settings', label: 'Settings', shortLabel: 'Settings', icon: 'settings' },
];

function navClass(isActive: boolean): string {
  return isActive ? 'nav-link nav-link-active' : 'nav-link';
}

export function AppLayout() {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <aside className="sidebar">
        <NavLink to="/" className="brand" end>
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="brand-text">
            <strong>Leitner Box</strong>
            <small>Spaced repetition</small>
          </span>
        </NavLink>

        <nav className="nav" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => navClass(isActive)}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <p className="sidebar-note">
          All decks, cards and study progress are stored in this browser only.
        </p>
      </aside>

      <div className="app-main">
        <main className="content" id="main-content">
          <Outlet />
        </main>
      </div>

      <nav className="bottom-nav" aria-label="Main navigation (compact)">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => navClass(isActive)}
          >
            <Icon name={item.icon} size={20} />
            <span>{item.shortLabel}</span>
          </NavLink>
        ))}
      </nav>

      <NoticeStack />
    </div>
  );
}
