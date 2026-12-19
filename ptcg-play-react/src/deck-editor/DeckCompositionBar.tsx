import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SuperType } from 'ptcg-server';
import type { DeckSlot } from './types';
import styles from './DeckCompositionBar.module.css';

/** A legal constructed deck holds this many cards. */
export const STANDARD_DECK_SIZE = 60;

type CompositionSegment = {
  key: 'pokemon' | 'trainer' | 'energy';
  labelKey: string;
  count: number;
  variant: string;
};

export type DeckCompositionBarProps = {
  slots: DeckSlot[];
  /** Card count a legal deck holds; used as the meter scale (defaults to 60). */
  target?: number;
};

/**
 * Shows how many cards the deck holds, then splits that number between
 * Pokémon, Trainer and Energy as a small stacked meter plus legend.
 */
export function DeckCompositionBar({ slots, target = STANDARD_DECK_SIZE }: DeckCompositionBarProps) {
  const { t } = useTranslation();

  const { total, segments } = useMemo(() => {
    let pokemon = 0;
    let trainer = 0;
    let energy = 0;
    for (const slot of slots) {
      if (slot.count <= 0) {
        continue;
      }
      switch (slot.card.superType) {
        case SuperType.POKEMON:
          pokemon += slot.count;
          break;
        case SuperType.TRAINER:
          trainer += slot.count;
          break;
        case SuperType.ENERGY:
          energy += slot.count;
          break;
        default:
          break;
      }
    }
    const list: CompositionSegment[] = [
      { key: 'pokemon', labelKey: 'LABEL_POKEMON', count: pokemon, variant: styles.segPokemon! },
      { key: 'trainer', labelKey: 'LABEL_TRAINER', count: trainer, variant: styles.segTrainer! },
      { key: 'energy', labelKey: 'LABEL_ENERGY', count: energy, variant: styles.segEnergy! },
    ];
    return { total: pokemon + trainer + energy, segments: list };
  }, [slots]);

  /** Percentages use the larger of deck size and target, so a 60-card deck fills the meter. */
  const basis = Math.max(target, total, 1);

  return (
    <div
      className={styles.bar}
      role="group"
      aria-label={t('DECK_STATS_ARIA', { count: total })}
    >
      <div className={styles.totalBlock}>
        <span className={styles.totalNum}>{total}</span>
        <span className={styles.totalLabel}>{t('DECK_STATS_CARDS_LABEL')}</span>
      </div>
      <div className={styles.meter}>
        <div className={styles.track} aria-hidden>
          {segments.map((segment) =>
            segment.count > 0 ? (
              <span
                key={segment.key}
                className={`${styles.seg} ${segment.variant}`}
                style={{ width: `${(segment.count / basis) * 100}%` }}
              />
            ) : null,
          )}
        </div>
        <ul className={styles.legend}>
          {segments.map((segment) => (
            <li key={segment.key} className={styles.legendItem}>
              <span className={`${styles.dot} ${segment.variant}`} aria-hidden />
              <span className={styles.legendLabel}>{t(segment.labelKey)}</span>
              <span className={styles.legendCount}>{segment.count}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
