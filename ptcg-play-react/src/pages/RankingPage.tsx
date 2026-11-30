import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Rank } from 'ptcg-server';
import type { RankingInfo } from 'ptcg-server';
import { getRankingList } from '../api/rankingApi';
import { LivePageShell } from '../components/arena';
import { TextField } from '../components/ui/TextField';
import { useAuth } from '../context/AuthContext';
import { appConfig } from '../env/config';
import { ApiError } from '../api/apiError';
import { playSfx } from '../sfx';
import styles from './RankingPage.module.css';

function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

function formatPoints(n: number): string {
  return n.toLocaleString();
}

export function RankingPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const loggedUserId = user?.userId ?? 0;

  const [ranking, setRanking] = useState<RankingInfo[]>([]);
  const [total, setTotal] = useState(0);
  const [pageIndex, setPageIndex] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounced(searchInput, 300);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** boot (hold) → enter (stagger once) → ready */
  const [uiPhase, setUiPhase] = useState<'boot' | 'enter' | 'ready'>('boot');

  const requestIdRef = useRef(0);
  const hasLoadedOnceRef = useRef(false);
  const tRef = useRef(t);
  tRef.current = t;

  const pageSize = appConfig.defaultPageSize;
  const reveal = uiPhase === 'enter';
  const ready = uiPhase !== 'boot';

  const prevDebounced = useRef(debouncedSearch);
  useEffect(() => {
    if (prevDebounced.current !== debouncedSearch) {
      prevDebounced.current = debouncedSearch;
      setPageIndex(0);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    playSfx('uiMenuslideLanding');
  }, []);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    const isFirst = !hasLoadedOnceRef.current;
    if (!isFirst) {
      setRefreshing(true);
    }
    setError(null);

    void (async () => {
      try {
        const res = await getRankingList(pageIndex, debouncedSearch);
        if (requestId !== requestIdRef.current) {
          return;
        }
        setRanking(res.ranking.filter((row) => row.user.rank !== Rank.BANNED));
        setTotal(res.total);
        hasLoadedOnceRef.current = true;
        setUiPhase((phase) => (phase === 'boot' ? 'enter' : phase));
      } catch (e) {
        if (requestId !== requestIdRef.current) {
          return;
        }
        setError(e instanceof ApiError ? e.message : tRef.current('RANKING_FAILED_LOAD'));
        hasLoadedOnceRef.current = true;
        setUiPhase((phase) => (phase === 'boot' ? 'enter' : phase));
      } finally {
        if (requestId === requestIdRef.current) {
          setRefreshing(false);
        }
      }
    })();
  }, [pageIndex, debouncedSearch]);

  useEffect(() => {
    if (uiPhase !== 'enter') {
      return;
    }
    const id = window.setTimeout(() => setUiPhase('ready'), 720);
    return () => window.clearTimeout(id);
  }, [uiPhase]);

  const maxPage = Math.max(0, Math.ceil(total / pageSize) - 1);
  const pageCount = maxPage + 1;
  const rangeStart = total > 0 ? pageIndex * pageSize + 1 : 0;
  const rangeEnd = total > 0 ? Math.min((pageIndex + 1) * pageSize, total) : 0;
  const rangeLabel =
    total > 0 ? t('RANKING_RANGE', { start: rangeStart, end: rangeEnd, total }) : '';

  return (
    <LivePageShell bodyClassName={styles.body}>
      <div className={styles.scroll}>
        <div
          className={`${styles.content}${ready ? ` ${styles.ready}` : ''}${reveal ? ` ${styles.reveal}` : ''}`}
        >
          <header className={styles.hero}>
            <h1 className={styles.title}>Leaderboard</h1>
            <TextField
              id="ranking-search"
              rootClassName={styles.searchField}
              type="search"
              placeholder={t('RANKING_SEARCH_PLACEHOLDER')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label={t('RANKING_SEARCH_PLACEHOLDER')}
            />
          </header>

          {error ? <p className={`tl-alert ${styles.error}`}>{error}</p> : null}

          <div
            className={`${styles.board}${refreshing ? ` ${styles.boardRefreshing}` : ''}`}
            role="table"
            aria-label="Leaderboard"
          >
            <div className={styles.boardHead} role="row">
              <div className={`${styles.colPos} ${styles.headLabel}`} role="columnheader">
                #
              </div>
              <div className={`${styles.colTrainer} ${styles.headLabel}`} role="columnheader">
                {t('RANKING_COL_PLAYER')}
              </div>
              <div className={`${styles.colPoints} ${styles.headLabel}`} role="columnheader">
                {t('RANKING_COL_POINTS')}
              </div>
              <div
                className={`${styles.colAction} ${styles.headLabel}`}
                role="columnheader"
                aria-label={t('RANKING_COL_ACTIONS')}
              />
            </div>

            {!ready ? (
              <div className={styles.skeletonStack} aria-busy aria-label={t('RANKING_TABLE_LOADING')}>
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className={styles.skeletonRow} style={{ '--sk': i } as CSSProperties} />
                ))}
              </div>
            ) : ranking.length === 0 ? (
              <div className={styles.stateCell}>{t('RANKING_TABLE_EMPTY')}</div>
            ) : (
              ranking.map((row, i) => {
                const isSelf = row.user.userId === loggedUserId;
                const isTop = row.position === 1;
                return (
                  <div
                    key={row.user.userId}
                    className={`${styles.row}${isSelf ? ` ${styles.rowSelf}` : ''}`}
                    role="row"
                    style={{ '--rank-delay': `${80 + i * 28}ms` } as CSSProperties}
                  >
                    <div
                      className={`${styles.colPos} ${styles.position}${isTop ? ` ${styles.positionTop}` : ''}`}
                      role="cell"
                    >
                      {row.position}
                    </div>
                    <div className={`${styles.colTrainer} ${styles.trainerName}`} role="cell">
                      {row.user.name}
                    </div>
                    <div className={`${styles.colPoints} ${styles.points}`} role="cell">
                      {formatPoints(row.user.ranking)}
                    </div>
                    <div className={styles.colAction} role="cell">
                      {!isSelf ? (
                        <Link
                          className={styles.messageLink}
                          to={`/message/${row.user.userId}`}
                          onClick={() => playSfx('uiNavslide')}
                        >
                          {t('RANKING_ACTION_MESSAGE')}
                        </Link>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className={styles.pagination}>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={pageIndex <= 0 || refreshing || !ready}
              onClick={() => {
                playSfx('uiButton');
                setPageIndex((p) => Math.max(0, p - 1));
              }}
            >
              {t('RANKING_PREV_PAGE')}
            </button>
            <span className={styles.pageHint}>
              {ready
                ? `${t('RANKING_PAGE_OF', { current: pageIndex + 1, total: pageCount || 1 })}${
                    total > 0 ? ` · ${rangeLabel}` : total === 0 ? ` · ${t('RANKING_ZERO_PLAYERS')}` : ''
                  }`
                : '\u00a0'}
            </span>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={pageIndex >= maxPage || refreshing || !ready}
              onClick={() => {
                playSfx('uiButton');
                setPageIndex((p) => p + 1);
              }}
            >
              {t('RANKING_NEXT_PAGE')}
            </button>
          </div>
        </div>
      </div>
    </LivePageShell>
  );
}
