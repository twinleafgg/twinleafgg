import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Format, type Archetype } from 'ptcg-server';
import { formatOptionLabel } from '../deck-editor/formatLabelI18n';
import { resolveDeckAccessoryPaths } from '../accessories/resolveDeckAccessoryPaths';
import { useAccessoryMaps } from '../context/AccessoriesContext';
import { useCoreSession } from '../context/CoreSessionContext';
import { useSettings } from '../context/SettingsContext';
import { getDeck, getDeckList } from '../api/deckApi';
import type { DeckListEntry } from '../types/responses';
import { ApiError } from '../api/apiError';
import { getSocketManager } from '../socket/socketManager';
import { TwinleafCtaButton, twinleafCtaLabelStyles } from '../components/ui/TwinleafCtaButton';
import { PokeballIcon } from '../components/icons/PokeballIcon';
import formatArtStandard from '../assets/games/me06.png';
import formatArtNightly from '../assets/games/m7.png';
import formatArtExpanded from '../assets/games/expanded.png';
import formatArtGlc from '../assets/games/glc.webp';
import { ArchetypeIcon } from './ArchetypeIcon';
import { archetypeToSlug, gen9SpriteUrl } from './archetypeSlug';
import { deckArchetypeForDisplay } from './deckArchetypeDisplay';
import { MATCH_FORMAT_VALUES } from './matchFormats';
import { pickDefaultDeckIdForFormat } from './deckDefaultPreferences';
import styles from './MatchmakingLobby.module.css';

const SMALL_PAGE_SIZE = 3;
const ENTER_MS = 520;
/** Search stage fade-out before the format grid remounts. */
const LEAVE_MS = 320;
/** Keep reveal class long enough for staggered card entrances after cancel. */
const RETURN_REVEAL_MS = 700;
const EXIT_STAGGER_MS = 20;
const FLIP_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

type QueueUi = 'idle' | 'entering' | 'searching' | 'leaving';

const FORMAT_ART: Partial<Record<Format, string>> = {
  [Format.STANDARD]: formatArtStandard,
  [Format.STANDARD_NIGHTLY]: formatArtNightly,
  [Format.EXPANDED]: formatArtExpanded,
  [Format.GLC]: formatArtGlc,
};

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Sentence case for lobby format titles — first letter only. */
function formatTitleDisplay(label: string): string {
  const trimmed = label.trim();
  if (!trimmed) {
    return trimmed;
  }
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

function decksForFormat(all: DeckListEntry[], format: Format): DeckListEntry[] {
  return all.filter((d) => Array.isArray(d.format) && d.format.includes(format));
}

function computeDefaultSelections(
  all: DeckListEntry[],
  formatList: Format[],
): Partial<Record<Format, number>> {
  const next: Partial<Record<Format, number>> = {};
  for (const f of formatList) {
    const list = decksForFormat(all, f);
    const id = pickDefaultDeckIdForFormat(list, f);
    if (id != null) {
      next[f] = id;
    }
  }
  return next;
}

function archetypeSpriteUrls(value: Archetype | Archetype[]): string[] {
  const list = Array.isArray(value) ? value : [value];
  return [...new Set(list.map((a) => gen9SpriteUrl(archetypeToSlug(a))))];
}

function preloadImage(url: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = url;
  });
}

async function preloadFormatSprites(
  decks: DeckListEntry[],
  selections: Partial<Record<Format, number>>,
  formats: Format[],
): Promise<void> {
  const urls = new Set<string>();
  for (const f of formats) {
    const id = selections[f];
    if (id == null) {
      continue;
    }
    const deck = decksForFormat(decks, f).find((d) => d.id === id);
    if (!deck) {
      continue;
    }
    for (const url of archetypeSpriteUrls(deckArchetypeForDisplay(deck))) {
      urls.add(url);
    }
  }
  await Promise.all([...urls].map(preloadImage));
}

export interface MatchmakingLobbyProps {
  onError: (message: string) => void;
}

export function MatchmakingLobby({ onError }: MatchmakingLobbyProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { hiddenFormats } = useSettings();
  const { connected, joinMatchmaking, leaveMatchmaking } = useCoreSession();
  const accessoryMaps = useAccessoryMaps();
  const visibleMatchFormats = useMemo(
    () => MATCH_FORMAT_VALUES.filter((f) => !hiddenFormats.includes(f)),
    [hiddenFormats],
  );
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const [allDecks, setAllDecks] = useState<DeckListEntry[]>([]);
  const [selectedDeckByFormat, setSelectedDeckByFormat] = useState<Partial<Record<Format, number>>>({});
  const [selectedFormat, setSelectedFormat] = useState<Format | null>(null);
  const [smallPage, setSmallPage] = useState(0);
  const [formatCounts, setFormatCounts] = useState<Record<number, number>>({});
  const [queueUi, setQueueUi] = useState<QueueUi>('idle');
  /** One-shot entrance stagger; cleared once we leave the idle grid so cancel does not replay it. */
  const [showReveal, setShowReveal] = useState(true);
  /** Avoid dimming cards mid-entrance before the first deck fetch settles. */
  const [decksSettled, setDecksSettled] = useState(false);
  const matchActionLockRef = useRef(false);
  const selectedDeckByFormatRef = useRef(selectedDeckByFormat);
  selectedDeckByFormatRef.current = selectedDeckByFormat;
  const cardElsRef = useRef(new Map<Format, HTMLElement>());
  const heroRef = useRef<HTMLDivElement | null>(null);
  const selectedFirstRectRef = useRef<DOMRect | null>(null);
  const phaseTimerRef = useRef<number | null>(null);
  /** width/height of a tall Standard/Nightly banner — kept when search chrome reduces available height. */
  const [heroAspectRatio, setHeroAspectRatio] = useState<number | null>(null);

  const isQueuedVisual = queueUi !== 'idle';
  /** Grid stays mounted through enter so other formats can exit in place; hidden while leaving. */
  const showIdleGrid = queueUi === 'idle' || queueUi === 'entering';
  const showSearchStage = queueUi === 'entering' || queueUi === 'searching' || queueUi === 'leaving';
  const playGridReveal = showReveal && queueUi === 'idle';

  const clearPhaseTimer = () => {
    if (phaseTimerRef.current != null) {
      window.clearTimeout(phaseTimerRef.current);
      phaseTimerRef.current = null;
    }
  };

  const setCardRef = useCallback((format: Format, el: HTMLDivElement | null) => {
    if (el) {
      cardElsRef.current.set(format, el);
    } else {
      cardElsRef.current.delete(format);
    }
  }, []);

  const loadDeckSummaries = useCallback(async () => {
    try {
      const res = await getDeckList({ summary: true });
      const computed = computeDefaultSelections(res.decks, visibleMatchFormats);
      const merged: Partial<Record<Format, number>> = { ...computed };
      const prev = selectedDeckByFormatRef.current;
      for (const f of visibleMatchFormats) {
        const list = decksForFormat(res.decks, f);
        if (list.length && prev[f] != null && list.some((d) => d.id === prev[f])) {
          merged[f] = prev[f]!;
        }
      }
      const initialFormat =
        visibleMatchFormats.find((f) => decksForFormat(res.decks, f).length > 0) ?? null;
      setAllDecks(res.decks);
      setSelectedDeckByFormat(merged);
      setSelectedFormat(initialFormat);
      void preloadFormatSprites(res.decks, merged, visibleMatchFormats);
    } catch (e) {
      onErrorRef.current(e instanceof ApiError ? e.message : t('REACT_ERROR_LOAD_DECKS'));
    } finally {
      setDecksSettled(true);
    }
  }, [t, visibleMatchFormats]);

  useEffect(() => {
    void loadDeckSummaries();
  }, [loadDeckSummaries]);

  useEffect(() => {
    if (!connected) {
      return;
    }
    const socket = getSocketManager();
    const onGameCreated = (payload: { gameId: number }) => {
      clearPhaseTimer();
      setQueueUi('idle');
      selectedFirstRectRef.current = null;
      setHeroAspectRatio(null);
      navigate(`/table/${payload.gameId}`);
    };
    socket.raw.on('matchmaking:gameCreated', onGameCreated);
    return () => {
      socket.raw.off('matchmaking:gameCreated', onGameCreated);
    };
  }, [connected, navigate]);

  useEffect(() => {
    if (!connected) {
      return;
    }
    const socket = getSocketManager();
    const handler = (...args: unknown[]) => {
      const data = args[0] as { formatCounts?: Record<number, number> } | undefined;
      if (data?.formatCounts) {
        setFormatCounts(data.formatCounts);
      }
    };
    socket.on('matchmaking:queueUpdate', handler);
    void socket
      .emit<void, { players: string[]; formatCounts: Record<number, number> }>('matchmaking:getQueueData', undefined)
      .then((d) => {
        if (d?.formatCounts) {
          setFormatCounts(d.formatCounts);
        }
      })
      .catch(() => {});

    return () => {
      socket.off('matchmaking:queueUpdate', handler);
    };
  }, [connected]);

  useEffect(() => {
    if (allDecks.length === 0) {
      return;
    }
    setSelectedFormat((prev) => {
      if (
        prev != null &&
        visibleMatchFormats.includes(prev) &&
        decksForFormat(allDecks, prev).length > 0
      ) {
        return prev;
      }
      return visibleMatchFormats.find((f) => decksForFormat(allDecks, f).length > 0) ?? null;
    });
  }, [allDecks, visibleMatchFormats]);

  useEffect(() => () => clearPhaseTimer(), []);

  const largeFormats = useMemo(() => visibleMatchFormats.slice(0, 2), [visibleMatchFormats]);
  const smallFormatsAll = useMemo(() => visibleMatchFormats.slice(2), [visibleMatchFormats]);
  const smallMaxPage = Math.max(0, Math.ceil(smallFormatsAll.length / SMALL_PAGE_SIZE) - 1);

  useEffect(() => {
    setSmallPage((p) => Math.min(p, smallMaxPage));
  }, [smallMaxPage]);

  const smallFormats = useMemo(() => {
    const start = smallPage * SMALL_PAGE_SIZE;
    return smallFormatsAll.slice(start, start + SMALL_PAGE_SIZE);
  }, [smallFormatsAll, smallPage]);

  const exitOrder = useMemo(() => {
    const order = new Map<Format, number>();
    let i = 0;
    for (const f of largeFormats) {
      if (f !== selectedFormat) {
        order.set(f, i++);
      }
    }
    for (const f of smallFormats) {
      if (f !== selectedFormat) {
        order.set(f, i++);
      }
    }
    return order;
  }, [largeFormats, smallFormats, selectedFormat]);

  const getDeckEntry = (f: Format): DeckListEntry | undefined => {
    const id = selectedDeckByFormat[f];
    if (id == null) {
      return undefined;
    }
    return decksForFormat(allDecks, f).find((d) => d.id === id);
  };

  const hasValidDeck = (f: Format) => getDeckEntry(f) !== undefined;

  const queueLabel = (n: number) =>
    n === 1 ? t('REACT_QUEUE_PLAYER', { count: n }) : t('REACT_QUEUE_PLAYERS', { count: n });

  const pickFormat = (f: Format) => {
    if (isQueuedVisual || !hasValidDeck(f)) {
      return;
    }
    setSelectedFormat(f);
  };

  const onCardKeyDown = (f: Format, e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pickFormat(f);
    }
  };

  useLayoutEffect(() => {
    if (queueUi !== 'entering' || !heroRef.current) {
      return;
    }
    const first = selectedFirstRectRef.current;
    if (!first || prefersReducedMotion()) {
      setQueueUi('searching');
      return;
    }

    const hero = heroRef.current;
    const last = hero.getBoundingClientRect();
    const dx = first.left - last.left;
    const dy = first.top - last.top;
    const sx = first.width / Math.max(last.width, 1);
    const sy = first.height / Math.max(last.height, 1);

    hero.style.transition = 'none';
    hero.style.transformOrigin = 'top left';
    hero.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;

    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (cancelled || !heroRef.current) {
          return;
        }
        heroRef.current.style.transition = `transform ${ENTER_MS}ms ${FLIP_EASE}`;
        heroRef.current.style.transform = 'translate(0, 0) scale(1, 1)';
      });
    });

    clearPhaseTimer();
    phaseTimerRef.current = window.setTimeout(() => {
      if (heroRef.current) {
        heroRef.current.style.transition = '';
        heroRef.current.style.transform = '';
        heroRef.current.style.transformOrigin = '';
      }
      setQueueUi('searching');
    }, ENTER_MS);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [queueUi]);

  useEffect(() => {
    if (queueUi !== 'leaving') {
      return;
    }
    clearPhaseTimer();
    if (heroRef.current) {
      heroRef.current.style.transition = '';
      heroRef.current.style.transform = '';
      heroRef.current.style.transformOrigin = '';
    }
    let cancelled = false;
    phaseTimerRef.current = window.setTimeout(() => {
      if (cancelled) {
        return;
      }
      selectedFirstRectRef.current = null;
      setHeroAspectRatio(null);
      setShowReveal(true);
      setQueueUi('idle');
      // Drop reveal after the staggered entrance finishes so a later join
      // does not keep the entrance class around.
      phaseTimerRef.current = window.setTimeout(() => {
        if (!cancelled) {
          setShowReveal(false);
        }
        phaseTimerRef.current = null;
      }, prefersReducedMotion() ? 0 : RETURN_REVEAL_MS);
    }, prefersReducedMotion() ? 0 : LEAVE_MS);

    return () => {
      cancelled = true;
      clearPhaseTimer();
    };
  }, [queueUi]);

  async function joinQueue() {
    if (matchActionLockRef.current || !selectedFormat || !connected || isQueuedVisual) {
      return;
    }
    const deck = getDeckEntry(selectedFormat);
    if (!deck) {
      return;
    }
    matchActionLockRef.current = true;
    try {
      const full = await getDeck(deck.id);
      const cards =
        full.deck.cards?.length > 0
          ? full.deck.cards
          : deck.cards && deck.cards.length > 0
            ? deck.cards
            : [];
      const cosmetics = resolveDeckAccessoryPaths(
        {
          sleeveIdentifier: full.deck.sleeveIdentifier ?? deck.sleeveIdentifier,
          deckBoxIdentifier: full.deck.deckBoxIdentifier ?? deck.deckBoxIdentifier,
          coinIdentifier: full.deck.coinIdentifier ?? deck.coinIdentifier,
          playmatIdentifier: full.deck.playmatIdentifier ?? deck.playmatIdentifier,
          sleeveImagePath: full.deck.sleeveImagePath ?? deck.sleeveImagePath,
          deckBoxImagePath: full.deck.deckBoxImagePath ?? deck.deckBoxImagePath,
          coinImagePath: full.deck.coinImagePath ?? deck.coinImagePath,
          playmatImagePath: full.deck.playmatImagePath ?? deck.playmatImagePath,
        },
        accessoryMaps,
      );
      await joinMatchmaking(
        selectedFormat,
        cards,
        full.deck.artworks ?? deck.artworks,
        deck.id,
        cosmetics.sleeveImagePath,
        undefined,
        cosmetics.deckBoxImagePath,
        cosmetics.coinImagePath,
        cosmetics.playmatImagePath,
      );

      const selectedEl = cardElsRef.current.get(selectedFormat);
      selectedFirstRectRef.current = selectedEl?.getBoundingClientRect() ?? null;

      // Lock the tall Standard/Nightly portrait ratio (not the short small-card box).
      let bannerWidth = 0;
      let bannerHeight = 0;
      for (const f of largeFormats) {
        const el = cardElsRef.current.get(f);
        if (!el) {
          continue;
        }
        const r = el.getBoundingClientRect();
        if (r.height > bannerHeight) {
          bannerWidth = r.width;
          bannerHeight = r.height;
        }
      }
      if (bannerHeight > 0 && bannerWidth > 0) {
        setHeroAspectRatio(bannerWidth / bannerHeight);
      } else {
        // Fallback portrait close to the large lobby banners.
        setHeroAspectRatio(0.55);
      }

      setShowReveal(false);
      setQueueUi(prefersReducedMotion() ? 'searching' : 'entering');
    } catch (e) {
      onErrorRef.current(e instanceof ApiError ? e.message : t('REACT_ERROR_JOIN_QUEUE'));
    } finally {
      matchActionLockRef.current = false;
    }
  }

  async function leaveQueueFn() {
    if (matchActionLockRef.current || queueUi === 'leaving' || queueUi === 'idle') {
      return;
    }
    matchActionLockRef.current = true;
    try {
      await leaveMatchmaking();
      if (prefersReducedMotion()) {
        clearPhaseTimer();
        setQueueUi('idle');
        selectedFirstRectRef.current = null;
        setHeroAspectRatio(null);
        setShowReveal(false);
        return;
      }
      // Fade the search stage out first; grid remounts with reveal after LEAVE_MS.
      setQueueUi('leaving');
    } catch (e) {
      onErrorRef.current(e instanceof ApiError ? e.message : t('REACT_ERROR_LEAVE_QUEUE'));
    } finally {
      matchActionLockRef.current = false;
    }
  }

  const selectedDeck = selectedFormat != null ? getDeckEntry(selectedFormat) : undefined;
  const canStartMatch = connected && selectedFormat != null && selectedDeck != null;
  const playLabelIdle =
    !selectedFormat || !selectedDeck
      ? t('REACT_GAMES_LOBBY_CTA_SELECT')
      : t('REACT_GAMES_LOBBY_CTA_FIND');
  const cancelLabel = t('REACT_GAMES_LOBBY_CTA_CANCEL');
  const playAriaLabel = isQueuedVisual ? cancelLabel : playLabelIdle;

  const canSmallPrev = smallPage > 0 && !isQueuedVisual;
  const canSmallNext = smallPage < smallMaxPage && !isQueuedVisual;

  const renderFormatCardContent = (f: Format, size: 'large' | 'small') => {
    const deck = getDeckEntry(f);
    const q = formatCounts[f] ?? 0;
    const artClass = size === 'large' ? styles.largeArt : styles.smallArt;
    const artImgClass = size === 'large' ? styles.largeArtImg : styles.smallArtImg;
    const artWashClass = size === 'large' ? styles.largeArtWash : styles.smallArtWash;
    const artScrimClass = size === 'large' ? styles.largeArtScrim : styles.smallArtScrim;
    const metaClass = size === 'large' ? styles.largeMeta : styles.smallMeta;
    const titleClass = size === 'large' ? styles.largeTitle : styles.smallTitle;
    const deckRowClass = size === 'large' ? styles.largeDeckRow : styles.smallDeckRow;
    const subtitleClass = size === 'large' ? styles.largeSubtitle : styles.smallSubtitle;

    return (
      <>
        <div className={artClass} aria-hidden={size === 'small' ? true : undefined}>
          {FORMAT_ART[f] ? (
            <img className={artImgClass} src={FORMAT_ART[f]} alt="" />
          ) : (
            <div className={artWashClass} aria-hidden={size === 'large' ? true : undefined} />
          )}
          <div className={artScrimClass} />
          {size === 'large' && q > 0 ? (
            <div className={styles.queueBadge} role="status">
              {queueLabel(q)}
            </div>
          ) : null}
        </div>
        {size === 'small' && q > 0 ? (
          <div className={styles.queueBadge} role="status">
            {queueLabel(q)}
          </div>
        ) : null}
        <div className={metaClass}>
          <div className={titleClass}>{formatTitleDisplay(formatOptionLabel(t, f))}</div>
          <div className={deckRowClass}>
            {deck ? (
              <span className={styles.deckSprites}>
                <ArchetypeIcon archetypes={deckArchetypeForDisplay(deck)} compact />
              </span>
            ) : null}
            <span className={subtitleClass}>{deck?.name ?? t('NO_DECK')}</span>
          </div>
        </div>
      </>
    );
  };

  const renderLargeCard = (f: Format, revealDelayMs: number, exitIndex: number) => {
    const isSelected = selectedFormat === f;
    const disabled = decksSettled && !hasValidDeck(f);
    const hideUnderHero = queueUi === 'entering' && isSelected;
    const exiting = queueUi === 'entering' && !isSelected;
    return (
      <div
        key={f}
        ref={(el) => setCardRef(f, el)}
        role="button"
        tabIndex={disabled || isQueuedVisual ? -1 : 0}
        className={`${styles.largeCard} ${isSelected ? styles.selected : ''} ${disabled ? styles.disabled : ''} ${exiting ? styles.formatExiting : ''} ${hideUnderHero ? styles.formatHidden : ''}`}
        style={
          {
            '--lp-delay': exiting ? `${exitIndex * EXIT_STAGGER_MS}ms` : `${revealDelayMs}ms`,
          } as CSSProperties
        }
        onClick={() => pickFormat(f)}
        onKeyDown={(e) => onCardKeyDown(f, e)}
        aria-hidden={hideUnderHero || undefined}
      >
        {isSelected ? <span className={styles.selectedCaret} aria-hidden /> : null}
        {renderFormatCardContent(f, 'large')}
      </div>
    );
  };

  const renderSmallCard = (f: Format, revealDelayMs: number, exitIndex: number) => {
    const isSelected = selectedFormat === f;
    const disabled = decksSettled && !hasValidDeck(f);
    const hideUnderHero = queueUi === 'entering' && isSelected;
    const exiting = queueUi === 'entering' && !isSelected;
    return (
      <div
        key={f}
        ref={(el) => setCardRef(f, el)}
        role="button"
        tabIndex={disabled || isQueuedVisual ? -1 : 0}
        className={`${styles.smallCard} ${isSelected ? styles.selected : ''} ${disabled ? styles.disabled : ''} ${exiting ? styles.formatExiting : ''} ${hideUnderHero ? styles.formatHidden : ''}`}
        style={
          {
            '--lp-delay': exiting ? `${exitIndex * EXIT_STAGGER_MS}ms` : `${revealDelayMs}ms`,
          } as CSSProperties
        }
        onClick={() => pickFormat(f)}
        onKeyDown={(e) => onCardKeyDown(f, e)}
        aria-hidden={hideUnderHero || undefined}
      >
        {isSelected ? <span className={styles.selectedCaret} aria-hidden /> : null}
        {renderFormatCardContent(f, 'small')}
      </div>
    );
  };

  // Same stagger language as Home: hero at 0, side items at 80 + i * 90.
  const smallRevealStart = 80 + largeFormats.length * 90;
  const smallRevealStep = 90;
  const footerRevealDelay =
    smallRevealStart +
    (smallFormats.length > 0 ? (smallFormats.length - 1) * smallRevealStep + 100 : 80);

  const sectionClass = [
    styles.section,
    playGridReveal ? styles.reveal : '',
    showSearchStage ? styles.sectionSearching : '',
    queueUi === 'leaving' ? styles.sectionLeaving : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section className={sectionClass} aria-busy={isQueuedVisual || undefined}>
      {showIdleGrid ? (
        <div
          className={`${styles.grid} ${queueUi === 'entering' ? styles.gridDuringEnter : ''}`}
          aria-hidden={queueUi !== 'idle' || undefined}
        >
          <div className={styles.largeColumn}>
            {largeFormats.map((f, i) =>
              renderLargeCard(f, i * 90, exitOrder.get(f) ?? 0),
            )}
            {largeFormats.length === 0 ? (
              <p className={styles.emptyHint}>{t('REACT_GAMES_LOBBY_NO_FORMATS')}</p>
            ) : null}
          </div>

          {smallFormatsAll.length > 0 ? (
            <div className={styles.smallColumn}>
              <div className={styles.smallStack}>
                {smallFormats.map((f, i) =>
                  renderSmallCard(f, smallRevealStart + i * smallRevealStep, exitOrder.get(f) ?? 0),
                )}
              </div>
              {smallMaxPage > 0 ? (
                <div
                  className={`${styles.smallPager} ${queueUi === 'entering' ? styles.pagerExiting : ''}`}
                >
                  <button
                    type="button"
                    className={styles.pagerBtn}
                    disabled={!canSmallPrev}
                    onClick={() => canSmallPrev && setSmallPage((p) => p - 1)}
                    aria-label={t('REACT_MATCHMAKING_PREV_FORMATS')}
                  >
                    ‹
                  </button>
                  <span className={styles.pagerLabel}>
                    {smallPage + 1}/{smallMaxPage + 1}
                  </span>
                  <button
                    type="button"
                    className={styles.pagerBtn}
                    disabled={!canSmallNext}
                    onClick={() => canSmallNext && setSmallPage((p) => p + 1)}
                    aria-label={t('REACT_MATCHMAKING_NEXT_FORMATS')}
                  >
                    ›
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {showSearchStage && selectedFormat != null ? (
        <div
          className={`${styles.searchStage} ${queueUi === 'entering' ? styles.searchStageEntering : ''} ${queueUi === 'leaving' ? styles.searchStageLeaving : ''}`}
        >
          <p className={styles.searchStatus} role="status">
            {t('REACT_GAMES_LOBBY_SEARCHING')}
          </p>
          <div
            className={styles.heroSlot}
            style={
              {
                '--lp-hero-ar': String(heroAspectRatio ?? 0.55),
              } as CSSProperties
            }
          >
            <div
              ref={heroRef}
              className={`${styles.largeCard} ${styles.selected} ${styles.heroFormat}`}
              role="status"
              aria-label={formatTitleDisplay(formatOptionLabel(t, selectedFormat))}
            >
              <span className={styles.selectedCaret} aria-hidden />
              {renderFormatCardContent(selectedFormat, 'large')}
            </div>
          </div>
          <div className={styles.searchSpinnerRow} aria-hidden>
            <div className={styles.searchSpinnerLine} />
            <span className={styles.searchSpinner}>
              <PokeballIcon size={28} strokeWidth={1.6} className={styles.searchSpinnerIcon} />
            </span>
            <div className={styles.searchSpinnerLine} />
          </div>
        </div>
      ) : null}

      <footer
        className={styles.footer}
        style={
          queueUi === 'idle'
            ? ({ '--lp-delay': `${footerRevealDelay}ms` } as CSSProperties)
            : undefined
        }
      >
        <TwinleafCtaButton
          type="button"
          variant={isQueuedVisual ? 'muted' : 'primary'}
          className={isQueuedVisual ? styles.leaveCta : styles.playCta}
          disabled={!connected || (!isQueuedVisual && !canStartMatch) || queueUi === 'leaving'}
          aria-label={playAriaLabel}
          onClick={() => (isQueuedVisual ? void leaveQueueFn() : void joinQueue())}
        >
          <span
            className={`${twinleafCtaLabelStyles.label} ${isQueuedVisual ? twinleafCtaLabelStyles.labelHidden : ''}`}
            aria-hidden={isQueuedVisual}
          >
            {playLabelIdle}
          </span>
          <span
            className={`${twinleafCtaLabelStyles.label} ${isQueuedVisual ? '' : twinleafCtaLabelStyles.labelHidden}`}
            aria-hidden={!isQueuedVisual}
          >
            {cancelLabel}
          </span>
        </TwinleafCtaButton>
      </footer>
    </section>
  );
}
