import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { playSfx } from '../../sfx';
import styles from './LiveDock.module.css';

function DockIcon({ kind }: { kind: 'home' | 'games' | 'deck' | 'rank' | 'friends' }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    'aria-hidden': true as const,
  };
  switch (kind) {
    case 'home':
      return (
        <svg {...common}>
          <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5z" />
        </svg>
      );
    case 'games':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" />
          <path d="M4 12h16" />
          <circle cx="12" cy="12" r="2.5" fill="currentColor" />
        </svg>
      );
    case 'deck':
      return (
        <svg {...common}>
          <rect x="5" y="3" width="10" height="14" rx="1.5" />
          <rect x="9" y="5" width="10" height="14" rx="1.5" opacity="0.55" />
        </svg>
      );
    case 'rank':
      return (
        <svg {...common}>
          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
          <path d="M7 4H4v2a3 3 0 0 0 3 3M17 4h3v2a3 3 0 0 1-3 3" />
        </svg>
      );
    case 'friends':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M3 19c0-3 2.5-5 6-5s6 2 6 5M14 19c.3-2 1.8-3.5 4.5-3.5 1.2 0 2.2.3 3 .8" />
        </svg>
      );
  }
}

const ITEMS = [
  { to: '/home', kind: 'home' as const, labelKey: null, match: 'home' as const },
  { to: '/games', kind: 'games' as const, labelKey: 'MAIN_GAMES' as const, match: 'games' as const },
  { to: '/deck', kind: 'deck' as const, labelKey: 'DECK_TITLE' as const, match: 'deck' as const },
  {
    to: '/leaderboard',
    kind: 'rank' as const,
    labelKey: 'MAIN_RANKING' as const,
    match: 'leaderboard' as const,
  },
  {
    to: '/challenges?tab=friends',
    kind: 'friends' as const,
    labelKey: 'MAIN_FRIENDS' as const,
    match: 'friends' as const,
  },
];

function itemIsActive(
  match: (typeof ITEMS)[number]['match'],
  pathname: string,
  search: string,
): boolean {
  const params = new URLSearchParams(search);
  const friendsTab = params.get('tab') === 'friends';
  const onChallenges = pathname === '/challenges' || pathname === '/my-games';
  switch (match) {
    case 'home':
      return pathname === '/home';
    case 'games':
      return pathname === '/games';
    case 'deck':
      return pathname === '/deck' || pathname.startsWith('/deck/');
    case 'leaderboard':
      return pathname === '/leaderboard' || pathname === '/ranking';
    case 'friends':
      return onChallenges && friendsTab;
    default:
      return false;
  }
}

export function LiveDock() {
  const { t } = useTranslation();
  const location = useLocation();

  return (
    <nav className={styles.dock} aria-label="Main">
      {ITEMS.map((item) => {
        const active = itemIsActive(item.match, location.pathname, location.search);
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.match === 'home'}
            className={() => `${styles.item} ${active ? styles.itemActive : ''}`}
            onClick={() => playSfx('uiNavslide')}
          >
            <span className={styles.icon}>
              <DockIcon kind={item.kind} />
            </span>
            <span className={styles.label}>{item.labelKey ? t(item.labelKey) : 'Home'}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
