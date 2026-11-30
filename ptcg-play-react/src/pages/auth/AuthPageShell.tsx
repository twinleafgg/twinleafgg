import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ArenaPage } from '../../components/arena';
import { DropdownMenu } from '../../components/ui/DropdownMenu';
import { useLanguage } from '../../context/LanguageContext';
import { SUPPORTED_LANGUAGE_CODES } from '../../i18n/languages';
import styles from './AuthPage.module.css';

export type AuthPageShellProps = {
  children: ReactNode;
};

/** Shared Live gradient auth shell (login / register). */
export function AuthPageShell({ children }: AuthPageShellProps) {
  const { t } = useTranslation();
  const { language, setLanguage, labels } = useLanguage();
  const languageItems = SUPPORTED_LANGUAGE_CODES.map((code) => ({
    id: code,
    label: labels[code],
    selected: code === language,
    onSelect: () => setLanguage(code),
  }));
  const selectedLanguageLabel = labels[language];
  const selectedLanguageIndex = SUPPORTED_LANGUAGE_CODES.indexOf(language);

  return (
    <ArenaPage viewport centered chrome={false} className={styles.page}>
      <div className={styles.atmosphere} aria-hidden>
        <div className={styles.stadiumGlow} />
        <div className={styles.floorFade} />
        <div className={styles.vignette} />
      </div>

      {children}

      <div className={styles.langRow}>
        <DropdownMenu
          trigger={<span className={styles.langTriggerValue}>{selectedLanguageLabel}</span>}
          triggerClassName={styles.langTrigger}
          panelClassName={styles.langPanel}
          items={languageItems}
          defaultActiveIndex={selectedLanguageIndex >= 0 ? selectedLanguageIndex : 0}
          aria-label={t('LABEL_LANGUAGE')}
          placement="top-end"
        />
      </div>
    </ArenaPage>
  );
}
