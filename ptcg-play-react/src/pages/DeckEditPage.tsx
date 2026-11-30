import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { LivePageShell } from '../components/arena';
import { DeckEditView } from '../deck-editor/DeckEditView';
import styles from './DeckEditPage.module.css';

export function DeckEditPage() {
  const { t } = useTranslation();
  const { deckId: deckIdParam } = useParams();
  const deckId = Number(deckIdParam);

  if (!Number.isFinite(deckId)) {
    return <p style={{ padding: 20 }}>{t('REACT_INVALID_DECK')}</p>;
  }

  return (
    <LivePageShell bodyClassName={styles.body}>
      <DeckEditView deckId={deckId} />
    </LivePageShell>
  );
}
