import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Format, type GameInfo, type UserInfo } from 'ptcg-server';
import { LivePageShell } from '../components/arena';
import { LiveTabList, LiveTabPill } from '../components/ui/LiveTabPill';
import { useAuth } from '../context/AuthContext';
import { useCoreSession } from '../context/CoreSessionContext';
import { useSnackbar } from '../context/SnackbarContext';
import { ApiError } from '../api/apiError';
import { resolveAvatarUrl } from '../utils/avatarUrl';
import { formatOptionLabel } from '../deck-editor/formatLabelI18n';
import { OnlinePlayersSidebar } from '../games/OnlinePlayersSidebar';
import {
  opponentPlayerIndex,
  partitionMyGames,
  statusChipForGame,
} from '../games/myGamesClassify';
import { declineGameInvite } from '../games/myGamesActions';
import { SelfPlayGameDialog } from '../games/SelfPlayGameDialog';
import { playSfx } from '../sfx';
import { MyGamesFriendsPanel } from './MyGamesFriendsPanel';
import styles from './MyGamesPage.module.css';

type HubTab = 'games' | 'friends';

function resolveOpponentUser(
  game: GameInfo,
  clientId: number,
  userId: number,
  clients: { clientId: number; userId: number }[],
  usersById: Record<number, UserInfo>,
): { name: string; user?: UserInfo; online: boolean } {
  const oppIndex = opponentPlayerIndex(game, clientId, userId);
  const player = game.players[oppIndex];
  const uid = game.playerUserIds?.[oppIndex];
  const client = player ? clients.find((c) => c.clientId === player.clientId) : undefined;
  const user =
    (client && usersById[client.userId]) || (uid != null ? usersById[uid] : undefined);
  const online = client != null || (uid != null && clients.some((c) => c.userId === uid));
  return {
    name: user?.name ?? player?.name ?? '…',
    user,
    online,
  };
}

function chipClass(chip: ReturnType<typeof statusChipForGame>): string {
  if (chip === 'your_turn') {
    return styles.chipYourTurn;
  }
  if (chip === 'opponent_turn') {
    return styles.chipOppTurn;
  }
  return styles.chipMuted;
}

function chipLabel(
  t: (key: string) => string,
  chip: ReturnType<typeof statusChipForGame>,
): string {
  switch (chip) {
    case 'invite':
      return t('REACT_MY_GAMES_CHIP_INVITE');
    case 'setup':
      return t('REACT_MY_GAMES_CHIP_SETUP');
    case 'your_turn':
      return t('REACT_MY_GAMES_CHIP_YOUR_TURN');
    case 'opponent_turn':
      return t('REACT_MY_GAMES_CHIP_OPPONENT_TURN');
    default:
      return t('REACT_MY_GAMES_CHIP_ACTIVE');
  }
}

type GameRowProps = {
  game: GameInfo;
  clientId: number;
  myUserId: number;
  busy: boolean;
  mode: 'incoming' | 'outgoing' | 'active';
  onAccept?: () => void;
  onDecline?: () => void;
  onOpen?: () => void;
};

function GameRow({
  game,
  clientId,
  myUserId,
  busy,
  mode,
  onAccept,
  onDecline,
  onOpen,
}: GameRowProps) {
  const { t } = useTranslation();
  const { serverConfig } = useAuth();
  const { clients, usersById } = useCoreSession();
  const opp = resolveOpponentUser(game, clientId, myUserId, clients, usersById);
  const avatarUrl = resolveAvatarUrl(opp.user?.avatarFile, serverConfig);
  const format = game.format ?? Format.STANDARD;
  const chip = statusChipForGame(game, clientId);

  const title =
    mode === 'incoming'
      ? `${t('REACT_MY_GAMES_CHALLENGE_FROM')} ${opp.name}`
      : mode === 'outgoing'
        ? `${t('REACT_MY_GAMES_WAITING_ON')} ${opp.name}`
        : `vs ${opp.name}`;

  const metaParts = [
    formatOptionLabel(t, format),
    `#${game.gameId}`,
    opp.online ? t('REACT_FRIENDS_ONLINE') : t('REACT_FRIENDS_OFFLINE'),
  ];

  return (
    <article className={`${styles.row}${mode === 'incoming' ? ` ${styles.rowInvite}` : ''}`}>
      <div className={styles.avatarWrap}>
        {avatarUrl ? (
          <img className={styles.avatar} src={avatarUrl} alt="" width={44} height={44} />
        ) : (
          <div className={styles.avatarFallback} aria-hidden>
            {(opp.name[0] ?? '?').toUpperCase()}
          </div>
        )}
        <span
          className={`${styles.presence}${opp.online ? ` ${styles.presenceOn}` : ''}`}
          title={opp.online ? t('REACT_FRIENDS_ONLINE') : t('REACT_FRIENDS_OFFLINE')}
        />
      </div>

      <div className={styles.copy}>
        {opp.user ? (
          <Link className={styles.name} to={`/profile/${opp.user.userId}`} onClick={() => playSfx('uiNavslide')}>
            {title}
          </Link>
        ) : (
          <p className={styles.name}>{title}</p>
        )}
        <p className={styles.meta}>
          {metaParts.join(' · ')}
          {mode === 'active' ? (
            <span className={`${styles.chip} ${chipClass(chip)}`}>{chipLabel(t, chip)}</span>
          ) : null}
        </p>
      </div>

      <div className={styles.actions}>
        {mode === 'incoming' ? (
          <>
            <button
              type="button"
              className={styles.btnDanger}
              disabled={busy}
              onClick={() => {
                playSfx('uiButton');
                onDecline?.();
              }}
            >
              {t('REACT_MY_GAMES_DECLINE')}
            </button>
            <button
              type="button"
              className={styles.btnPrimary}
              disabled={busy}
              onClick={() => {
                playSfx('uiButton');
                onAccept?.();
              }}
            >
              {t('REACT_MY_GAMES_ACCEPT')}
            </button>
          </>
        ) : null}
        {mode === 'outgoing' ? (
          <button
            type="button"
            className={styles.btnCyan}
            disabled={busy}
            onClick={() => {
              playSfx('uiNavslide');
              onOpen?.();
            }}
          >
            {t('REACT_MY_GAMES_OPEN')}
          </button>
        ) : null}
        {mode === 'active' ? (
          <button
            type="button"
            className={styles.btnCyan}
            disabled={busy}
            onClick={() => {
              playSfx('uiNavslide');
              onOpen?.();
            }}
          >
            {t('REACT_MY_GAMES_RESUME')}
          </button>
        ) : null}
      </div>
    </article>
  );
}

export function MyGamesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { games, clientId, error: socketError } = useCoreSession();
  const { showSnackbar } = useSnackbar();

  const hubTab: HubTab = searchParams.get('tab') === 'friends' ? 'friends' : 'games';

  const myUserId = user?.userId ?? 0;
  const { incoming, outgoing, active } = useMemo(
    () => partitionMyGames(games, clientId, myUserId),
    [games, clientId, myUserId],
  );

  const [busyGameId, setBusyGameId] = useState<number | null>(null);
  const [selfPlayOpen, setSelfPlayOpen] = useState(false);

  useEffect(() => {
    playSfx('uiMenuslideLanding');
  }, []);

  function setHubTab(tab: HubTab) {
    playSfx('uiButton');
    if (tab === 'friends') {
      setSearchParams({ tab: 'friends' }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  }

  const onDecline = useCallback(
    async (gameId: number) => {
      if (!window.confirm(t('REACT_MY_GAMES_DECLINE_CONFIRM'))) {
        return;
      }
      setBusyGameId(gameId);
      try {
        await declineGameInvite(gameId);
        showSnackbar(t('REACT_MY_GAMES_DECLINED_OK'));
      } catch (e) {
        showSnackbar(e instanceof ApiError ? e.message : t('REACT_MY_GAMES_ACTION_FAILED'), {
          variant: 'error',
        });
      } finally {
        setBusyGameId(null);
      }
    },
    [showSnackbar, t],
  );

  const isEmpty = incoming.length === 0 && outgoing.length === 0 && active.length === 0;
  const inviteCount = incoming.length;

  return (
    <LivePageShell bodyClassName={styles.body}>
      <div className={styles.layout}>
        <div className={styles.main}>
          <LiveTabList aria-label={t('MAIN_MY_GAMES')}>
            <LiveTabPill active={hubTab === 'games'} onClick={() => setHubTab('games')}>
              {t('MAIN_MY_GAMES')}
              {inviteCount > 0 ? (
                <span className={`${styles.sectionCount} ${styles.sectionCountHot}`}>{inviteCount}</span>
              ) : null}
            </LiveTabPill>
            <LiveTabPill active={hubTab === 'friends'} onClick={() => setHubTab('friends')}>
              {t('MAIN_FRIENDS')}
            </LiveTabPill>
          </LiveTabList>

          <header className={styles.hero}>
            <h1 className={styles.title}>
              {hubTab === 'friends' ? t('MAIN_FRIENDS') : t('MAIN_MY_GAMES')}
            </h1>
          </header>

          {hubTab === 'games' && socketError ? (
            <p className={styles.alert}>{t('REACT_SOCKET_PREFIX', { message: socketError })}</p>
          ) : null}

          {hubTab === 'friends' ? <MyGamesFriendsPanel /> : null}

          {hubTab === 'games' && isEmpty ? (
            <div className={styles.empty}>
              <h2 className={styles.emptyTitle}>{t('REACT_MY_GAMES_EMPTY_ALL_TITLE')}</h2>
              <p className={styles.emptyBody}>{t('REACT_MY_GAMES_EMPTY_ALL_BODY')}</p>
              <Link className={styles.emptyCta} to="/games" onClick={() => playSfx('uiNavslide')}>
                {t('REACT_MY_GAMES_EMPTY_CTA')}
              </Link>
            </div>
          ) : null}

          {hubTab === 'games' && !isEmpty ? (
            <>
              {incoming.length > 0 ? (
                <section className={styles.section} aria-labelledby="my-games-incoming">
                  <div className={styles.sectionHead}>
                    <h2 id="my-games-incoming" className={styles.sectionTitle}>
                      {t('REACT_MY_GAMES_SECTION_INCOMING')}
                    </h2>
                    <span className={`${styles.sectionCount} ${styles.sectionCountHot}`}>
                      {incoming.length}
                    </span>
                  </div>
                  <div className={styles.stack}>
                    {incoming.map((game) => (
                      <GameRow
                        key={game.gameId}
                        game={game}
                        clientId={clientId}
                        myUserId={myUserId}
                        busy={busyGameId === game.gameId}
                        mode="incoming"
                        onAccept={() => navigate(`/table/${game.gameId}`)}
                        onDecline={() => void onDecline(game.gameId)}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              {outgoing.length > 0 ? (
                <section className={styles.section} aria-labelledby="my-games-outgoing">
                  <div className={styles.sectionHead}>
                    <h2 id="my-games-outgoing" className={styles.sectionTitle}>
                      {t('REACT_MY_GAMES_SECTION_OUTGOING')}
                    </h2>
                    <span className={styles.sectionCount}>{outgoing.length}</span>
                  </div>
                  <div className={styles.stack}>
                    {outgoing.map((game) => (
                      <GameRow
                        key={game.gameId}
                        game={game}
                        clientId={clientId}
                        myUserId={myUserId}
                        busy={busyGameId === game.gameId}
                        mode="outgoing"
                        onOpen={() => navigate(`/table/${game.gameId}`)}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              {active.length > 0 ? (
                <section className={styles.section} aria-labelledby="my-games-active">
                  <div className={styles.sectionHead}>
                    <h2 id="my-games-active" className={styles.sectionTitle}>
                      {t('REACT_MY_GAMES_TAB_ACTIVE')}
                    </h2>
                    <span className={styles.sectionCount}>{active.length}</span>
                  </div>
                  <div className={styles.stack}>
                    {active.map((game) => (
                      <GameRow
                        key={game.gameId}
                        game={game}
                        clientId={clientId}
                        myUserId={myUserId}
                        busy={false}
                        mode="active"
                        onOpen={() => navigate(`/table/${game.gameId}`)}
                      />
                    ))}
                  </div>
                </section>
              ) : null}
            </>
          ) : null}
        </div>

        <aside className={styles.aside} aria-label={t('REACT_SIDEBAR_FRIENDS_AND_ONLINE')}>
          <h2 className={styles.asideTitle}>{t('REACT_MY_GAMES_PLAYERS_MENU')}</h2>
          <div className={styles.asideBody}>
            <OnlinePlayersSidebar
              appearance="arena"
              selfPlayOpen={selfPlayOpen}
              onSelfPlayOpenChange={setSelfPlayOpen}
            />
          </div>
        </aside>
      </div>

      {selfPlayOpen ? <SelfPlayGameDialog open onClose={() => setSelfPlayOpen(false)} /> : null}
    </LivePageShell>
  );
}
