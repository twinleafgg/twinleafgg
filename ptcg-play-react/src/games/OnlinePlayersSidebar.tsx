import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { ServerConfig, UserInfo } from 'ptcg-server';
import { useAuth } from '../context/AuthContext';
import { useCoreSession } from '../context/CoreSessionContext';
import { useSnackbar } from '../context/SnackbarContext';
import { DropdownMenu, type DropdownMenuItem } from '../components/ui/DropdownMenu';
import { resolveAvatarUrl } from '../utils/avatarUrl';
import { getFriendsList, getSentFriendRequests, sendFriendRequest } from '../api/friendsApi';
import { updateUserRole } from '../api/profileApi';
import { ApiError } from '../api/apiError';
import { CreateGameInviteDialog } from './CreateGameInviteDialog';
import { PlayFromSnapshotDialog } from './PlayFromSnapshotDialog';
import styles from './OnlinePlayersSidebar.module.css';

const MAX_ROWS = 20;

export interface OnlinePlayersSidebarProps {
  appearance?: 'light' | 'sandbox' | 'arena';
  selfPlayOpen?: boolean;
  onSelfPlayOpenChange?: (open: boolean) => void;
}

function otherFriendUserId(f: { user: UserInfo; friend: UserInfo }, myUserId: number): number {
  return f.user.userId === myUserId ? f.friend.userId : f.user.userId;
}

function onlineMenuKey(clientId: number): string {
  return `online-${clientId}`;
}

function friendMenuKey(userId: number): string {
  return `friend-${userId}`;
}

export function OnlinePlayersSidebar({
  appearance = 'light',
  selfPlayOpen = false,
  onSelfPlayOpenChange,
}: OnlinePlayersSidebarProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, serverConfig } = useAuth();
  const { clients, usersById, clientId: myClientId } = useCoreSession();
  const { showSnackbar } = useSnackbar();

  const [friendUserIds, setFriendUserIds] = useState<Set<number>>(() => new Set());
  const [friendUsersFromApi, setFriendUsersFromApi] = useState<UserInfo[]>([]);
  const [pendingSentUserIds, setPendingSentUserIds] = useState<Set<number>>(() => new Set());
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const [inviteClientId, setInviteClientId] = useState<number | null>(null);
  const setSelfPlayOpenLocal = useCallback(
    (value: boolean) => {
      if (onSelfPlayOpenChange) {
        onSelfPlayOpenChange(value);
      }
    },
    [onSelfPlayOpenChange],
  );
  const [friendActionUserId, setFriendActionUserId] = useState<number | null>(null);
  const [snapshotPlayOpen, setSnapshotPlayOpen] = useState(false);

  const friendsHeaderId = `${useId()}-friends`;
  const onlineHeaderId = `${useId()}-online`;

  const displayFriends = useMemo(() => {
    const merged = friendUsersFromApi.map((u) => usersById[u.userId] ?? u);
    merged.sort((a, b) => a.name.localeCompare(b.name));
    return merged;
  }, [friendUsersFromApi, usersById]);

  const onlineRows = useMemo(() => {
    const list: { clientId: number; user: UserInfo }[] = [];
    for (const c of clients) {
      if (friendUserIds.has(c.userId)) {
        continue;
      }
      const u = usersById[c.userId];
      if (u) {
        list.push({ clientId: c.clientId, user: u });
      }
    }
    list.sort((a, b) => a.user.name.localeCompare(b.user.name));
    return list.slice(0, MAX_ROWS);
  }, [clients, usersById, friendUserIds]);

  const reloadFriends = useCallback(async () => {
    if (!user) {
      return;
    }
    try {
      const [fl, sent] = await Promise.all([getFriendsList(), getSentFriendRequests()]);
      const accepted = new Set<number>();
      const friendUsers: UserInfo[] = [];
      const seen = new Set<number>();
      for (const f of fl.friends) {
        if (f.status !== 'accepted') {
          continue;
        }
        const oid = otherFriendUserId(f, user.userId);
        accepted.add(oid);
        if (!seen.has(oid)) {
          seen.add(oid);
          const other = f.user.userId === oid ? f.user : f.friend;
          friendUsers.push(other);
        }
      }
      friendUsers.sort((a, b) => a.name.localeCompare(b.name));

      const pending = new Set<number>();
      for (const r of sent.requests) {
        if (r.status !== 'pending') {
          continue;
        }
        if (r.sender.userId === user.userId) {
          pending.add(r.receiver.userId);
        }
      }
      setFriendUserIds(accepted);
      setFriendUsersFromApi(friendUsers);
      setPendingSentUserIds(pending);
    } catch {
      /* ignore */
    }
  }, [user]);

  useEffect(() => {
    void reloadFriends();
  }, [reloadFriends]);

  const isAdmin = user?.roleId === 4;

  const onSendFriendRequest = useCallback(
    async (targetUserId: number) => {
      setFriendActionUserId(targetUserId);
      try {
        await sendFriendRequest(targetUserId);
        showSnackbar(t('REACT_FRIEND_REQUEST_SENT'));
        await reloadFriends();
      } catch (e) {
        showSnackbar(e instanceof ApiError ? e.message : t('REACT_FRIEND_REQUEST_FAILED'), { variant: 'error' });
      } finally {
        setFriendActionUserId(null);
      }
    },
    [reloadFriends, showSnackbar, t],
  );

  const onBanToggle = useCallback(
    async (targetUser: UserInfo) => {
      const banned = targetUser.roleId === 1;
      try {
        await updateUserRole(targetUser.userId, banned ? 2 : 1);
        showSnackbar(t(banned ? 'PROFILE_UNBAN_SUCCESS' : 'PROFILE_BAN_SUCCESS'));
      } catch (e) {
        showSnackbar(e instanceof ApiError ? e.message : t(banned ? 'PROFILE_UNBAN_ERROR' : 'PROFILE_BAN_ERROR'), {
          variant: 'error',
        });
      }
    },
    [showSnackbar, t],
  );

  const isDark = appearance === 'sandbox' || appearance === 'arena';
  const isArena = appearance === 'arena';

  const asideClass = isArena
    ? `${styles.aside} ${styles.asideArena}`
    : appearance === 'sandbox'
      ? `${styles.aside} ${styles.asideSandbox}`
      : styles.aside;

  const headerClass = isArena
    ? `${styles.header} ${styles.headerArena}`
    : appearance === 'sandbox'
      ? `${styles.header} ${styles.headerSandbox}`
      : styles.header;

  const emptyClass = isDark ? `${styles.empty} ${styles.emptySandbox}` : styles.empty;

  const resolveFriendOnlineClientId = useCallback(
    (userId: number): number | null => {
      const hit = clients.find((c) => c.userId === userId);
      return hit ? hit.clientId : null;
    },
    [clients],
  );

  return (
    <aside className={asideClass} aria-label={t('REACT_SIDEBAR_FRIENDS_AND_ONLINE')}>
      <div className={styles.columnShell}>
        <section className={styles.sectionFriends} aria-labelledby={friendsHeaderId}>
          <div id={friendsHeaderId} className={headerClass}>
            <span>{t('REACT_FRIENDS_SECTION_TITLE')}</span>
            <span className={styles.count}>({displayFriends.length})</span>
          </div>
          {displayFriends.length === 0 ? (
            <p className={emptyClass}>{t('REACT_FRIENDS_SECTION_EMPTY')}</p>
          ) : (
            <ul className={styles.friendsList}>
              {displayFriends.map((fu) => {
                const cid = resolveFriendOnlineClientId(fu.userId);
                const mk = friendMenuKey(fu.userId);
                return (
                  <li key={fu.userId}>
                    <FriendPlayerRow
                      user={fu}
                      onlineClientId={cid}
                      appearance={appearance}
                      myClientId={myClientId}
                      menuOpen={openMenuKey === mk}
                      onOpenChange={(next) => setOpenMenuKey(next ? mk : null)}
                      isAdmin={isAdmin}
                      serverConfig={serverConfig}
                      navigate={navigate}
                      onInvite={() => {
                        if (cid != null) {
                          setInviteClientId(cid);
                        }
                      }}
                      onBanToggle={() => void onBanToggle(fu)}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={styles.sectionOnline} aria-labelledby={onlineHeaderId}>
          <div id={onlineHeaderId} className={headerClass}>
            <span>{t('REACT_ONLINE_PLAYERS_TITLE')}</span>
            <span className={styles.count}>({onlineRows.length})</span>
          </div>
          {onlineRows.length === 0 ? (
            <p className={emptyClass}>{t('REACT_ONLINE_PLAYERS_EMPTY')}</p>
          ) : (
            <ul className={styles.list}>
              {onlineRows.map((row) => {
                const mk = onlineMenuKey(row.clientId);
                return (
                  <li key={row.clientId}>
                    <OnlinePlayerRow
                      row={row}
                      appearance={appearance}
                      isSelf={user?.userId === row.user.userId}
                      myClientId={myClientId}
                      menuOpen={openMenuKey === mk}
                      onOpenChange={(next) => setOpenMenuKey(next ? mk : null)}
                      friendUserIds={friendUserIds}
                      pendingSentUserIds={pendingSentUserIds}
                      friendBusy={friendActionUserId === row.user.userId}
                      isAdmin={isAdmin}
                      serverConfig={serverConfig}
                      navigate={navigate}
                      onInvite={() => setInviteClientId(row.clientId)}
                      onSelfPlay={() => setSelfPlayOpenLocal(true)}
                      onPlaySnapshot={() => setSnapshotPlayOpen(true)}
                      onSendFriendRequest={() => void onSendFriendRequest(row.user.userId)}
                      onBanToggle={() => void onBanToggle(row.user)}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {inviteClientId != null ? (
        <CreateGameInviteDialog
          open
          invitedClientId={inviteClientId}
          onClose={() => setInviteClientId(null)}
        />
      ) : null}
      {snapshotPlayOpen ? (
        <PlayFromSnapshotDialog open onClose={() => setSnapshotPlayOpen(false)} />
      ) : null}
    </aside>
  );
}

type FriendPlayerRowProps = {
  user: UserInfo;
  onlineClientId: number | null;
  appearance: 'light' | 'sandbox' | 'arena';
  myClientId: number;
  menuOpen: boolean;
  onOpenChange: (open: boolean) => void;
  isAdmin: boolean;
  serverConfig: ServerConfig | null;
  navigate: ReturnType<typeof useNavigate>;
  onInvite: () => void;
  onBanToggle: () => void;
};

function FriendPlayerRow({
  user: u,
  onlineClientId,
  appearance,
  myClientId,
  menuOpen,
  onOpenChange,
  isAdmin,
  serverConfig,
  navigate,
  onInvite,
  onBanToggle,
}: FriendPlayerRowProps) {
  const { t } = useTranslation();

  const src = resolveAvatarUrl(u.avatarFile, serverConfig);
  const isDark = appearance === 'sandbox' || appearance === 'arena';
  const rowClass = `${styles.rowButton}${isDark ? ` ${styles.rowSandbox}` : ''}${
    appearance === 'arena' ? ` ${styles.rowArena}` : ''
  }`;
  const avatarClass = isDark
    ? `${styles.avatar} ${styles.avatarSandbox}${appearance === 'arena' ? ` ${styles.avatarArena}` : ''}`
    : styles.avatar;

  const showInvite = onlineClientId != null && onlineClientId !== myClientId;

  const items: DropdownMenuItem[] = [
    {
      id: 'profile',
      label: t('BUTTON_SHOW_PROFILE'),
      onSelect: () => navigate(`/profile/${u.userId}`),
    },
    {
      id: 'message',
      label: t('BUTTON_SEND_MESSAGE'),
      onSelect: () => navigate(`/message/${u.userId}`),
    },
  ];
  if (showInvite) {
    items.push({
      id: 'invite',
      label: t('BUTTON_INVITE'),
      onSelect: onInvite,
    });
  }
  if (isAdmin) {
    items.push({
      id: 'ban',
      label: u.roleId === 1 ? t('PROFILE_UNBAN_USER') : t('PROFILE_BAN_USER'),
      tone: u.roleId === 1 ? 'warn' : 'danger',
      onSelect: onBanToggle,
    });
  }

  return (
    <div className={styles.rowWrap}>
      <DropdownMenu
        fullWidth
        open={menuOpen}
        onOpenChange={onOpenChange}
        portal
        placement="bottom-end"
        items={items}
        renderTrigger={({ ref, ...a11y }) => (
          <button ref={ref} type="button" className={`${styles.rowButton} ${rowClass}`} {...a11y}>
            <div className={styles.avatarWrap}>
              {src ? <img className={avatarClass} src={src} alt="" /> : <div className={avatarClass} aria-hidden />}
              {onlineClientId != null ? <span className={styles.dot} aria-hidden /> : null}
            </div>
            <div className={styles.meta}>
              <span className={isDark ? `${styles.name} ${styles.nameSandbox}` : styles.name}>{u.name}</span>
              <span className={isDark ? `${styles.rank} ${styles.rankSandbox}` : styles.rank}>
                {t('REACT_ONLINE_PLAYERS_RANK', { rank: u.ranking })}
              </span>
            </div>
            <span className={styles.rowChevron} aria-hidden>
              ▾
            </span>
          </button>
        )}
      />
    </div>
  );
}

type OnlinePlayerRowProps = {
  row: { clientId: number; user: UserInfo };
  appearance: 'light' | 'sandbox' | 'arena';
  isSelf: boolean;
  myClientId: number;
  menuOpen: boolean;
  onOpenChange: (open: boolean) => void;
  friendUserIds: Set<number>;
  pendingSentUserIds: Set<number>;
  friendBusy: boolean;
  isAdmin: boolean;
  serverConfig: ServerConfig | null;
  navigate: ReturnType<typeof useNavigate>;
  onInvite: () => void;
  onSelfPlay: () => void;
  onPlaySnapshot: () => void;
  onSendFriendRequest: () => void;
  onBanToggle: () => void;
};

function OnlinePlayerRow({
  row,
  appearance,
  isSelf,
  myClientId,
  menuOpen,
  onOpenChange,
  friendUserIds,
  pendingSentUserIds,
  friendBusy,
  isAdmin,
  serverConfig,
  navigate,
  onInvite,
  onSelfPlay,
  onPlaySnapshot,
  onSendFriendRequest,
  onBanToggle,
}: OnlinePlayerRowProps) {
  const { t } = useTranslation();

  const u = row.user;
  const src = resolveAvatarUrl(u.avatarFile, serverConfig);
  const isDark = appearance === 'sandbox' || appearance === 'arena';
  const rowClass = `${styles.rowButton}${isDark ? ` ${styles.rowSandbox}` : ''}${
    appearance === 'arena' ? ` ${styles.rowArena}` : ''
  }${isSelf ? ` ${styles.rowSelf}` : ''}`;
  const avatarClass = isDark
    ? `${styles.avatar} ${styles.avatarSandbox}${appearance === 'arena' ? ` ${styles.avatarArena}` : ''}`
    : styles.avatar;

  const isFriend = friendUserIds.has(u.userId);
  const requestPending = pendingSentUserIds.has(u.userId);
  const showInvite = !isSelf && row.clientId !== myClientId;

  const items: DropdownMenuItem[] = [
    {
      id: 'profile',
      label: t('BUTTON_SHOW_PROFILE'),
      onSelect: () => navigate(`/profile/${u.userId}`),
    },
  ];
  if (!isSelf) {
    items.push({
      id: 'message',
      label: t('BUTTON_SEND_MESSAGE'),
      onSelect: () => navigate(`/message/${u.userId}`),
    });
  }
  if (isSelf) {
    items.push(
      {
        id: 'self-play',
        label: t('REACT_MENU_SELF_PLAY'),
        onSelect: onSelfPlay,
      },
      {
        id: 'snapshot',
        label: t('REACT_MENU_PLAY_SNAPSHOT', 'Play from shared state'),
        onSelect: onPlaySnapshot,
      },
    );
  }
  if (!isSelf && showInvite) {
    items.push({
      id: 'invite',
      label: t('BUTTON_INVITE'),
      onSelect: onInvite,
    });
  }
  if (!isSelf) {
    if (isFriend) {
      items.push({
        id: 'friend-status',
        label: t('REACT_FRIEND_STATUS_FRIENDS'),
        disabled: true,
      });
    } else if (requestPending) {
      items.push({
        id: 'friend-pending',
        label: t('REACT_FRIEND_REQUEST_PENDING'),
        disabled: true,
      });
    } else {
      items.push({
        id: 'add-friend',
        label: t('REACT_ADD_TO_FRIEND'),
        disabled: friendBusy,
        onSelect: onSendFriendRequest,
      });
    }
  }
  if (isAdmin && !isSelf) {
    items.push({
      id: 'ban',
      label: u.roleId === 1 ? t('PROFILE_UNBAN_USER') : t('PROFILE_BAN_USER'),
      tone: u.roleId === 1 ? 'warn' : 'danger',
      onSelect: onBanToggle,
    });
  }

  return (
    <div className={styles.rowWrap}>
      <DropdownMenu
        fullWidth
        open={menuOpen}
        onOpenChange={onOpenChange}
        portal
        placement="bottom-end"
        items={items}
        renderTrigger={({ ref, ...a11y }) => (
          <button ref={ref} type="button" className={`${styles.rowButton} ${rowClass}`} {...a11y}>
            <div className={styles.avatarWrap}>
              {src ? <img className={avatarClass} src={src} alt="" /> : <div className={avatarClass} aria-hidden />}
              <span className={styles.dot} aria-hidden />
            </div>
            <div className={styles.meta}>
              <span className={isDark ? `${styles.name} ${styles.nameSandbox}` : styles.name}>
                {u.name}
                {isSelf ? (
                  <span className={isDark ? `${styles.you} ${styles.youSandbox}` : styles.you}>
                    {t('REACT_ONLINE_PLAYERS_YOU')}
                  </span>
                ) : null}
              </span>
              <span className={isDark ? `${styles.rank} ${styles.rankSandbox}` : styles.rank}>
                {t('REACT_ONLINE_PLAYERS_RANK', { rank: u.ranking })}
              </span>
            </div>
            <span className={styles.rowChevron} aria-hidden>
              ▾
            </span>
          </button>
        )}
      />
    </div>
  );
}
