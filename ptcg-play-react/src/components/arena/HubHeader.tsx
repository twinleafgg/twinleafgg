import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useCoreSession } from '../../context/CoreSessionContext';
import { partitionMyGames } from '../../games/myGamesClassify';
import { resolveAvatarUrl } from '../../utils/avatarUrl';
import { playSfx } from '../../sfx';
import { cn } from '../../utils/cn';
import { DropdownMenu } from '../ui/DropdownMenu';
import styles from './HubHeader.module.css';

export type HubHeaderProps = {
  className?: string;
};

/** Image-1 arena hub header: profile · brand · utilities. */
export function HubHeader({ className }: HubHeaderProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, serverConfig, logout } = useAuth();
  const { games, clientId } = useCoreSession();
  const avatarSrc = user ? resolveAvatarUrl(user.avatarFile, serverConfig) : null;

  const incomingCount = useMemo(() => {
    if (!user || clientId <= 0) {
      return 0;
    }
    return partitionMyGames(games, clientId, user.userId).incoming.length;
  }, [games, clientId, user]);

  const isAdmin = user?.roleId === 4;

  return (
    <header className={cn(styles.header, className)}>
      {user ? (
        <DropdownMenu
          className={styles.profileMenu}
          placement="bottom-start"
          aria-label={t('REACT_ACCOUNT_MENU_TRIGGER_TITLE')}
          renderTrigger={({ ref, ...a11y }) => (
            <button ref={ref} type="button" className={styles.profile} {...a11y}>
              {avatarSrc ? (
                <img className={styles.avatar} src={avatarSrc} alt="" width={48} height={48} />
              ) : (
                <div className={styles.avatarPlaceholder} aria-hidden />
              )}
              <div className={styles.profileMeta}>
                <div className={styles.nameRow}>
                  <span className={styles.name}>{user.name}</span>
                  {isAdmin ? (
                    <span
                      className={styles.adminBadge}
                      role="link"
                      tabIndex={0}
                      title={t('REACT_ADMIN_PANEL')}
                      aria-label={t('REACT_ADMIN_PANEL')}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        playSfx('uiNavslide');
                        navigate('/admin');
                      }}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter' && e.key !== ' ') {
                          return;
                        }
                        e.preventDefault();
                        e.stopPropagation();
                        playSfx('uiNavslide');
                        navigate('/admin');
                      }}
                    >
                      {t('USERS_RANK_ADMIN')}
                    </span>
                  ) : null}
                </div>
                <div className={styles.rankRow}>
                  <span className={styles.rankLabel}>{String(user.rank)}</span>
                  <span className={styles.ranking}>{user.ranking.toLocaleString()}</span>
                </div>
              </div>
            </button>
          )}
          items={[
            {
              id: 'profile',
              label: t('BUTTON_SHOW_PROFILE'),
              onSelect: () => {
                playSfx('uiNavslide');
                navigate(`/profile/${user.userId}`);
              },
            },
            {
              id: 'logout',
              label: t('BUTTON_LOGOUT'),
              tone: 'danger',
              onSelect: () => logout(),
            },
          ]}
        />
      ) : (
        <div className={styles.profile} />
      )}

      <Link className={styles.brand} to="/home" onClick={() => playSfx('uiNavslide')}>
        <img className={styles.logo} src="/tl-open-beta-sm.webp" alt="twinleaf.gg" />
      </Link>

      <div className={styles.utils}>
        <Link
          className={styles.iconBtn}
          to="/challenges"
          aria-label={
            incomingCount > 0
              ? `${t('MAIN_MY_GAMES')} (${incomingCount})`
              : t('MAIN_MY_GAMES')
          }
          onClick={() => playSfx('uiNavslide')}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          {incomingCount > 0 ? <span className={styles.badge} aria-hidden /> : null}
        </Link>
        <Link
          className={styles.iconBtn}
          to="/settings"
          aria-label={t('BUTTON_SETTINGS')}
          onClick={() => playSfx('uiNavslide')}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </Link>
      </div>
    </header>
  );
}
