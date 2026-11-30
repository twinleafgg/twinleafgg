import { useTranslation } from 'react-i18next';
import { ArenaPage } from '../../components/arena';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import styles from './LoadingSessionScreen.module.css';

export function LoadingSessionScreen() {
  const { t } = useTranslation();

  return (
    <ArenaPage
      viewport
      centered
      chrome={false}
      className={styles.page}
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={t('PROTECTED_LOADING_SESSION')}
    >
      <div className={styles.atmosphere} aria-hidden>
        <div className={styles.stadiumGlow} />
        <div className={styles.floorFade} />
        <div className={styles.vignette} />
      </div>
      <LoadingSpinner size={72} className={styles.spinner} />
    </ArenaPage>
  );
}
