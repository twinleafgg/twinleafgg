import { Outlet, useLocation } from 'react-router-dom';

function isTablePath(pathname: string): boolean {
  return (
    /^\/table\/replay\/[^/]+\/?$/.test(pathname) ||
    /^\/table\/saved-replay\/[^/]+\/?$/.test(pathname) ||
    /^\/table\/[^/]+\/?$/.test(pathname)
  );
}

function isParentMapPath(pathname: string): boolean {
  return pathname === '/parent' || pathname.startsWith('/parent/');
}

function isDeckCustomizePath(pathname: string): boolean {
  return /^\/deck\/[^/]+\/customize\/?$/.test(pathname);
}

/** Deck list (`/deck`) or editor (`/deck/:id`) — not customize/stats subroutes. */
function isDeckLivePath(pathname: string): boolean {
  return pathname === '/deck' || /^\/deck\/[^/]+\/?$/.test(pathname);
}

function isHomePath(pathname: string): boolean {
  return pathname === '/home' || pathname.startsWith('/home/');
}

function isGamesPath(pathname: string): boolean {
  return pathname === '/games' || pathname.startsWith('/games/');
}

function isChallengesPath(pathname: string): boolean {
  return (
    pathname === '/challenges' ||
    pathname.startsWith('/challenges/') ||
    pathname === '/my-games' ||
    pathname.startsWith('/my-games/')
  );
}

function isMessagesPath(pathname: string): boolean {
  return pathname === '/message' || pathname.startsWith('/message/');
}

function isCubePath(pathname: string): boolean {
  return pathname === '/cube' || pathname.startsWith('/cube/');
}

function isDraftPath(pathname: string): boolean {
  return pathname === '/draft' || pathname.startsWith('/draft/');
}

export function AppLayout() {
  const { pathname } = useLocation();
  const tableFullBleed = isTablePath(pathname);
  const parentMap = isParentMapPath(pathname);
  const deckCustomizeFullBleed = isDeckCustomizePath(pathname);
  const hideOverflowY =
    isHomePath(pathname) ||
    isGamesPath(pathname) ||
    tableFullBleed ||
    deckCustomizeFullBleed ||
    isDeckLivePath(pathname) ||
    isChallengesPath(pathname) ||
    isMessagesPath(pathname) ||
    isCubePath(pathname) ||
    isDraftPath(pathname) ||
    parentMap;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100dvh',
        maxHeight: '100dvh',
        overflow: 'hidden',
      }}
    >
      <main
        style={{
          padding: 0,
          flex: 1,
          minHeight: 0,
          overflowX: parentMap ? 'auto' : 'hidden',
          overflowY: hideOverflowY ? 'hidden' : 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Outlet />
      </main>
    </div>
  );
}
