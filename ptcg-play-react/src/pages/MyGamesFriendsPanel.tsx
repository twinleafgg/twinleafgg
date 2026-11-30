import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { UserInfo } from 'ptcg-server';
import {
  acceptFriendRequest,
  blockFriendUser,
  cancelFriendRequest,
  type FriendInfoDto,
  type FriendRequestInfoDto,
  getFriendsList,
  getPendingFriendRequests,
  getSentFriendRequests,
  rejectFriendRequest,
  removeFriend,
  sendFriendRequest,
  unblockFriendUser,
} from '../api/friendsApi';
import { useAuth } from '../context/AuthContext';
import { useCoreSession } from '../context/CoreSessionContext';
import { useSnackbar } from '../context/SnackbarContext';
import { ApiError } from '../api/apiError';
import { Modal } from '../components/ui/Modal';
import { TextField } from '../components/ui/TextField';
import { resolveAvatarUrl } from '../utils/avatarUrl';
import { playSfx } from '../sfx';
import styles from './MyGamesPage.module.css';

type FriendsSubTab = 'friends' | 'pending' | 'sent';

function otherInFriendship(f: FriendInfoDto, myUserId: number): UserInfo {
  return f.user.userId === myUserId ? f.friend : f.user;
}

function mergeUser(
  uid: number,
  map: Record<number, UserInfo>,
  sessionUsers: Record<number, UserInfo>,
): UserInfo {
  return sessionUsers[uid] ?? map[uid];
}

export function MyGamesFriendsPanel() {
  const { t, i18n } = useTranslation();
  const { user, serverConfig } = useAuth();
  const { clients, usersById } = useCoreSession();
  const { showSnackbar } = useSnackbar();

  const [subTab, setSubTab] = useState<FriendsSubTab>('friends');
  const [friendRows, setFriendRows] = useState<FriendInfoDto[]>([]);
  const [pendingRequests, setPendingRequests] = useState<FriendRequestInfoDto[]>([]);
  const [sentRequests, setSentRequests] = useState<FriendRequestInfoDto[]>([]);
  const [userMap, setUserMap] = useState<Record<number, UserInfo>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [receiverIdRaw, setReceiverIdRaw] = useState('');
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [addFieldError, setAddFieldError] = useState<string | null>(null);

  const onlineIds = useMemo(() => new Set(clients.map((c) => c.userId)), [clients]);
  const myId = user?.userId ?? 0;

  const dateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(i18n.language, {
        dateStyle: 'short',
        timeStyle: 'short',
      }),
    [i18n.language],
  );

  const mergeUsersIntoMap = useCallback((users: UserInfo[]) => {
    setUserMap((prev) => {
      const next = { ...prev };
      for (const u of users) {
        next[u.userId] = u;
      }
      return next;
    });
  }, []);

  const loadAll = useCallback(async () => {
    if (!user) {
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const [fl, pend, sent] = await Promise.all([
        getFriendsList(),
        getPendingFriendRequests(),
        getSentFriendRequests(),
      ]);
      setFriendRows(fl.friends);
      setPendingRequests(pend.requests);
      setSentRequests(sent.requests);
      mergeUsersIntoMap([...fl.users, ...pend.users, ...sent.users]);
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : t('REACT_FRIENDS_PAGE_LOAD_ERROR'));
    } finally {
      setLoading(false);
    }
  }, [mergeUsersIntoMap, t, user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!addModalOpen) {
      return;
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setAddModalOpen(false);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [addModalOpen]);

  const acceptedFriends = useMemo(
    () => friendRows.filter((f) => f.status === 'accepted' || f.status === 'blocked'),
    [friendRows],
  );

  const onRemove = useCallback(
    async (friendUserId: number) => {
      if (!window.confirm(t('REACT_FRIENDS_REMOVE_CONFIRM'))) {
        return;
      }
      try {
        await removeFriend(friendUserId);
        showSnackbar(t('REACT_FRIENDS_REMOVED_OK'));
        await loadAll();
      } catch (e) {
        showSnackbar(e instanceof ApiError ? e.message : t('REACT_FRIENDS_ACTION_FAILED'), {
          variant: 'error',
        });
      }
    },
    [loadAll, showSnackbar, t],
  );

  const onBlock = useCallback(
    async (targetUserId: number) => {
      if (!window.confirm(t('REACT_FRIENDS_BLOCK_CONFIRM'))) {
        return;
      }
      try {
        await blockFriendUser(targetUserId);
        showSnackbar(t('REACT_FRIENDS_BLOCKED_OK'));
        await loadAll();
      } catch (e) {
        showSnackbar(e instanceof ApiError ? e.message : t('REACT_FRIENDS_ACTION_FAILED'), {
          variant: 'error',
        });
      }
    },
    [loadAll, showSnackbar, t],
  );

  const onUnblock = useCallback(
    async (targetUserId: number) => {
      try {
        await unblockFriendUser(targetUserId);
        showSnackbar(t('REACT_FRIENDS_UNBLOCKED_OK'));
        await loadAll();
      } catch (e) {
        showSnackbar(e instanceof ApiError ? e.message : t('REACT_FRIENDS_ACTION_FAILED'), {
          variant: 'error',
        });
      }
    },
    [loadAll, showSnackbar, t],
  );

  const onAccept = useCallback(
    async (requestId: number) => {
      try {
        await acceptFriendRequest(requestId);
        showSnackbar(t('REACT_FRIENDS_ACCEPT_OK'));
        await loadAll();
      } catch (e) {
        showSnackbar(e instanceof ApiError ? e.message : t('REACT_FRIENDS_ACTION_FAILED'), {
          variant: 'error',
        });
      }
    },
    [loadAll, showSnackbar, t],
  );

  const onReject = useCallback(
    async (requestId: number) => {
      if (!window.confirm(t('REACT_FRIENDS_REJECT_CONFIRM'))) {
        return;
      }
      try {
        await rejectFriendRequest(requestId);
        showSnackbar(t('REACT_FRIENDS_REJECT_OK'));
        await loadAll();
      } catch (e) {
        showSnackbar(e instanceof ApiError ? e.message : t('REACT_FRIENDS_ACTION_FAILED'), {
          variant: 'error',
        });
      }
    },
    [loadAll, showSnackbar, t],
  );

  const onCancelSent = useCallback(
    async (requestId: number) => {
      if (!window.confirm(t('REACT_FRIENDS_CANCEL_CONFIRM'))) {
        return;
      }
      try {
        await cancelFriendRequest(requestId);
        showSnackbar(t('REACT_FRIENDS_CANCEL_OK'));
        await loadAll();
      } catch (e) {
        showSnackbar(e instanceof ApiError ? e.message : t('REACT_FRIENDS_ACTION_FAILED'), {
          variant: 'error',
        });
      }
    },
    [loadAll, showSnackbar, t],
  );

  const submitAddFriend = useCallback(async () => {
    setAddFieldError(null);
    const trimmed = receiverIdRaw.trim();
    if (!/^[1-9]\d*$/.test(trimmed)) {
      setAddFieldError(t('REACT_FRIENDS_ADD_ID_INVALID'));
      return;
    }
    const receiverId = parseInt(trimmed, 10);
    setAddSubmitting(true);
    try {
      await sendFriendRequest(receiverId);
      showSnackbar(t('REACT_FRIEND_REQUEST_SENT'));
      setReceiverIdRaw('');
      setAddModalOpen(false);
      await loadAll();
    } catch (e) {
      setAddFieldError(e instanceof ApiError ? e.message : t('REACT_FRIEND_REQUEST_FAILED'));
    } finally {
      setAddSubmitting(false);
    }
  }, [loadAll, receiverIdRaw, showSnackbar, t]);

  return (
    <>
      <div className={styles.friendsToolbar}>
        <div className={styles.subTabs} role="tablist" aria-label={t('MAIN_FRIENDS')}>
          {(
            [
              { id: 'friends' as const, label: t('REACT_FRIENDS_TAB_FRIENDS'), count: acceptedFriends.length },
              {
                id: 'pending' as const,
                label: t('REACT_FRIENDS_TAB_REQUESTS'),
                count: pendingRequests.length,
                hot: pendingRequests.length > 0,
              },
              { id: 'sent' as const, label: t('REACT_FRIENDS_TAB_SENT'), count: sentRequests.length },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={subTab === tab.id}
              className={`${styles.subTab}${subTab === tab.id ? ` ${styles.subTabActive}` : ''}`}
              onClick={() => {
                playSfx('uiButton');
                setSubTab(tab.id);
              }}
              disabled={loading}
            >
              {tab.label}
              <span
                className={`${styles.sectionCount}${'hot' in tab && tab.hot ? ` ${styles.sectionCountHot}` : ''}`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className={styles.btnPrimary}
          onClick={() => {
            playSfx('uiButton');
            setAddModalOpen(true);
          }}
        >
          {t('REACT_FRIENDS_ADD_FRIEND')}
        </button>
      </div>

      {loadError ? <p className={styles.alert}>{loadError}</p> : null}

      {loading ? (
        <div className={styles.empty}>
          <p className={styles.emptyBody}>{t('REACT_FRIENDS_LOADING_NETWORK')}</p>
        </div>
      ) : null}

      {!loading && subTab === 'friends' ? (
        acceptedFriends.length === 0 ? (
          <div className={styles.empty}>
            <h2 className={styles.emptyTitle}>{t('REACT_FRIENDS_EMPTY_NETWORK_TITLE')}</h2>
            <p className={styles.emptyBody}>{t('REACT_FRIENDS_EMPTY_NETWORK_BODY')}</p>
            <button
              type="button"
              className={styles.emptyCta}
              onClick={() => {
                playSfx('uiButton');
                setAddModalOpen(true);
              }}
            >
              {t('REACT_FRIENDS_ADD_FRIEND')}
            </button>
          </div>
        ) : (
          <div className={styles.stack}>
            {acceptedFriends.map((f) => {
              const other = otherInFriendship(f, myId);
              const display = mergeUser(other.userId, userMap, usersById);
              const isOnline = onlineIds.has(other.userId);
              const src = resolveAvatarUrl(display.avatarFile, serverConfig);
              const blocked = f.status === 'blocked';
              return (
                <article
                  key={f.id}
                  className={`${styles.row}${isOnline && !blocked ? ` ${styles.rowOnline}` : ''}`}
                >
                  <div className={styles.avatarWrap}>
                    {src ? (
                      <img className={styles.avatar} src={src} alt="" width={44} height={44} />
                    ) : (
                      <div className={styles.avatarFallback} aria-hidden>
                        {(display.name[0] ?? '?').toUpperCase()}
                      </div>
                    )}
                    <span
                      className={`${styles.presence}${isOnline ? ` ${styles.presenceOn}` : ''}`}
                      title={isOnline ? t('REACT_FRIENDS_ONLINE') : t('REACT_FRIENDS_OFFLINE')}
                    />
                  </div>
                  <div className={styles.copy}>
                    <Link
                      className={styles.name}
                      to={`/profile/${other.userId}`}
                      onClick={() => playSfx('uiNavslide')}
                    >
                      {display.name}
                    </Link>
                    <p className={styles.meta}>
                      {t('REACT_ONLINE_PLAYERS_RANK', { rank: display.ranking })}
                      {' · '}
                      {blocked
                        ? t('REACT_FRIENDS_BADGE_BLOCKED')
                        : isOnline
                          ? t('REACT_FRIENDS_ONLINE')
                          : t('REACT_FRIENDS_OFFLINE')}
                    </p>
                  </div>
                  <div className={styles.actions}>
                    {!blocked ? (
                      <>
                        <Link
                          className={styles.btnCyan}
                          to={`/message/${other.userId}`}
                          onClick={() => playSfx('uiNavslide')}
                        >
                          {t('BUTTON_SEND_MESSAGE')}
                        </Link>
                        <button
                          type="button"
                          className={styles.btnGhost}
                          onClick={() => {
                            playSfx('uiButton');
                            void onRemove(other.userId);
                          }}
                        >
                          {t('REACT_FRIENDS_REMOVE')}
                        </button>
                        <button
                          type="button"
                          className={styles.btnDanger}
                          onClick={() => {
                            playSfx('uiButton');
                            void onBlock(other.userId);
                          }}
                        >
                          {t('REACT_FRIENDS_BLOCK')}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className={styles.btnGhost}
                        onClick={() => {
                          playSfx('uiButton');
                          void onUnblock(other.userId);
                        }}
                      >
                        {t('REACT_FRIENDS_UNBLOCK')}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : null}

      {!loading && subTab === 'pending' ? (
        pendingRequests.length === 0 ? (
          <div className={styles.empty}>
            <h2 className={styles.emptyTitle}>{t('REACT_FRIENDS_EMPTY_PENDING_TITLE')}</h2>
            <p className={styles.emptyBody}>{t('REACT_FRIENDS_EMPTY_PENDING_DESC')}</p>
          </div>
        ) : (
          <div className={styles.stack}>
            {pendingRequests.map((req) => {
              const peer = req.sender;
              const display = mergeUser(peer.userId, userMap, usersById);
              const src = resolveAvatarUrl(display.avatarFile, serverConfig);
              const isOnline = onlineIds.has(peer.userId);
              return (
                <article key={req.id} className={`${styles.row} ${styles.rowInvite}`}>
                  <div className={styles.avatarWrap}>
                    {src ? (
                      <img className={styles.avatar} src={src} alt="" width={44} height={44} />
                    ) : (
                      <div className={styles.avatarFallback} aria-hidden>
                        {(display.name[0] ?? '?').toUpperCase()}
                      </div>
                    )}
                    <span className={`${styles.presence}${isOnline ? ` ${styles.presenceOn}` : ''}`} />
                  </div>
                  <div className={styles.copy}>
                    <p className={styles.name}>{display.name}</p>
                    <p className={styles.meta}>
                      {t('REACT_ONLINE_PLAYERS_RANK', { rank: display.ranking })}
                      {' · '}
                      {dateFmt.format(new Date(req.created_at))}
                    </p>
                  </div>
                  {req.status === 'pending' ? (
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={styles.btnDanger}
                        onClick={() => {
                          playSfx('uiButton');
                          void onReject(req.id);
                        }}
                      >
                        {t('REACT_FRIENDS_REJECT')}
                      </button>
                      <button
                        type="button"
                        className={styles.btnPrimary}
                        onClick={() => {
                          playSfx('uiButton');
                          void onAccept(req.id);
                        }}
                      >
                        {t('REACT_FRIENDS_ACCEPT')}
                      </button>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )
      ) : null}

      {!loading && subTab === 'sent' ? (
        sentRequests.length === 0 ? (
          <div className={styles.empty}>
            <h2 className={styles.emptyTitle}>{t('REACT_FRIENDS_EMPTY_SENT_TITLE')}</h2>
            <p className={styles.emptyBody}>{t('REACT_FRIENDS_EMPTY_SENT_DESC')}</p>
          </div>
        ) : (
          <div className={styles.stack}>
            {sentRequests.map((req) => {
              const peer = req.receiver;
              const display = mergeUser(peer.userId, userMap, usersById);
              const src = resolveAvatarUrl(display.avatarFile, serverConfig);
              const isOnline = onlineIds.has(peer.userId);
              return (
                <article key={req.id} className={styles.row}>
                  <div className={styles.avatarWrap}>
                    {src ? (
                      <img className={styles.avatar} src={src} alt="" width={44} height={44} />
                    ) : (
                      <div className={styles.avatarFallback} aria-hidden>
                        {(display.name[0] ?? '?').toUpperCase()}
                      </div>
                    )}
                    <span className={`${styles.presence}${isOnline ? ` ${styles.presenceOn}` : ''}`} />
                  </div>
                  <div className={styles.copy}>
                    <p className={styles.name}>{display.name}</p>
                    <p className={styles.meta}>
                      {t('REACT_ONLINE_PLAYERS_RANK', { rank: display.ranking })}
                      {' · '}
                      {dateFmt.format(new Date(req.created_at))}
                    </p>
                  </div>
                  {req.status === 'pending' ? (
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={styles.btnGhost}
                        onClick={() => {
                          playSfx('uiButton');
                          void onCancelSent(req.id);
                        }}
                      >
                        {t('REACT_FRIENDS_CANCEL_REQUEST_BTN')}
                      </button>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )
      ) : null}

      {addModalOpen
        ? createPortal(
            <div
              className={styles.modalOverlay}
              role="presentation"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                  setAddModalOpen(false);
                }
              }}
            >
              <Modal
                className={styles.modalBox}
                aria-labelledby="friends-add-modal-title"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <div className={styles.modalHeader}>
                  <h2 id="friends-add-modal-title" className={styles.modalTitle}>
                    {t('REACT_FRIENDS_MODAL_TITLE')}
                  </h2>
                  <button
                    type="button"
                    className={styles.modalClose}
                    aria-label={t('REACT_FRIENDS_MODAL_CLOSE')}
                    onClick={() => setAddModalOpen(false)}
                  >
                    <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                    </svg>
                  </button>
                </div>
                <div className={styles.modalBody}>
                  <TextField
                    id="friends-receiver-id"
                    label={t('REACT_FRIENDS_USER_ID_LABEL')}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={t('REACT_FRIENDS_USER_ID_PLACEHOLDER')}
                    value={receiverIdRaw}
                    onChange={(e) => {
                      setReceiverIdRaw(e.target.value);
                      setAddFieldError(null);
                    }}
                  />
                  {addFieldError ? <p className={styles.formError}>{addFieldError}</p> : null}
                  <div className={styles.modalActions}>
                    <button
                      type="button"
                      className={styles.btnGhost}
                      onClick={() => setAddModalOpen(false)}
                    >
                      {t('BUTTON_CANCEL')}
                    </button>
                    <button
                      type="button"
                      className={styles.btnPrimary}
                      disabled={addSubmitting}
                      onClick={() => void submitAddFriend()}
                    >
                      {addSubmitting ? t('REACT_FRIENDS_SENDING') : t('REACT_FRIENDS_SEND_REQUEST')}
                    </button>
                  </div>
                </div>
              </Modal>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
