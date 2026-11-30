import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LivePageShell } from '../components/arena';
import { useCoreSession } from '../context/CoreSessionContext';
import { MatchmakingLobby } from '../games/MatchmakingLobby';
import styles from './GamesPage.module.css';

export function GamesPage() {
  const { t } = useTranslation();
  const { error } = useCoreSession();
  const [toast, setToast] = useState<string | null>(null);
  const showAlerts = Boolean(error || toast);

  return (
    <LivePageShell bodyClassName={styles.body}>
      {showAlerts ? (
        <div className={styles.alerts}>
          {error ? (
            <p className={`tl-alert ${styles.alert}`}>{t('REACT_SOCKET_PREFIX', { message: error })}</p>
          ) : null}
          {toast ? <p className={`tl-alert ${styles.alert}`}>{toast}</p> : null}
        </div>
      ) : null}

      <div className={styles.surface}>
        <MatchmakingLobby onError={setToast} />
      </div>
    </LivePageShell>
  );
}
