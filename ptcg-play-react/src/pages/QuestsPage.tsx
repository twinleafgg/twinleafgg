import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Card } from 'ptcg-server';
import { LivePageShell } from '../components/arena';
import { useAuth } from '../context/AuthContext';
import { useDeckCardScanUrl } from '../context/CardImagesContext';
import { playSfx } from '../sfx';
import styles from './QuestsPage.module.css';

export function QuestsPage() {
  const { t } = useTranslation();
  const { quests, cardsInfo, serverConfig, refreshQuests } = useAuth();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const getScanUrl = useDeckCardScanUrl(serverConfig?.scansUrl);

  const cardsByFullName = useMemo(() => {
    const map = new Map<string, Card>();
    for (const card of cardsInfo?.cards ?? []) {
      map.set(card.fullName, card);
    }
    return map;
  }, [cardsInfo?.cards]);

  useEffect(() => {
    playSfx('uiMenuslideLanding');
  }, []);

  useEffect(() => {
    let cancelled = false;
    refreshQuests()
      .then(() => {
        if (!cancelled) {
          setStatus('ready');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus('error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refreshQuests]);

  const failed = status === 'error';
  const loading = !failed && status === 'loading' && quests === null;
  const list = quests ?? [];

  return (
    <LivePageShell bodyClassName={styles.main}>
      <header className={styles.head}>
        <h1 className={styles.title}>{t('QUESTS_TITLE')}</h1>
        <p className={styles.subtitle}>{t('QUESTS_SUBTITLE')}</p>
      </header>

      {failed ? <p className={styles.error}>{t('QUESTS_LOAD_ERROR')}</p> : null}
      {loading ? <p className={styles.muted}>{t('QUESTS_PROGRESS_LABEL')}…</p> : null}
      {!loading && !failed && list.length === 0 ? (
        <p className={styles.muted}>{t('QUESTS_EMPTY')}</p>
      ) : null}

      <div className={styles.grid}>
        {list.map((quest) => {
          const rewardCard = cardsByFullName.get(quest.rewardCardFullName);
          const percent = quest.target > 0
            ? Math.min(100, Math.round((quest.progress / quest.target) * 100))
            : 0;
          return (
            <article
              key={quest.id}
              className={[styles.quest, quest.completed ? styles.questDone : ''].filter(Boolean).join(' ')}
            >
              <div className={styles.art}>
                {rewardCard ? (
                  <img
                    className={styles.cardImage}
                    src={getScanUrl(rewardCard)}
                    alt={rewardCard.name}
                    loading="lazy"
                  />
                ) : (
                  <div className={styles.cardFallback} aria-hidden>
                    ★
                  </div>
                )}
              </div>

              <div className={styles.body}>
                <div className={styles.titleRow}>
                  <h2 className={styles.questTitle}>{quest.title}</h2>
                  <span className={quest.completed ? styles.badgeDone : styles.badgeLocked}>
                    {quest.completed ? t('QUESTS_UNLOCKED') : t('QUESTS_LOCKED')}
                  </span>
                </div>

                <p className={styles.description}>{quest.description}</p>

                <div
                  className={styles.bar}
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={quest.target}
                  aria-valuenow={quest.progress}
                  aria-label={t('QUESTS_PROGRESS_LABEL')}
                >
                  <div className={styles.barFill} style={{ width: `${percent}%` }} />
                </div>

                <div className={styles.meta}>
                  <span>
                    {t('QUESTS_PROGRESS_LABEL')} {quest.progress} / {quest.target}
                  </span>
                  <span>
                    {t('QUESTS_REWARD')}: {rewardCard?.name ?? quest.rewardCardFullName}
                  </span>
                </div>

                {quest.completed ? (
                  <p className={styles.doneNote}>{t('QUESTS_COMPLETE')}</p>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </LivePageShell>
  );
}
