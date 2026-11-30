import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { CardManager, Format, type Card } from 'ptcg-server';
import {
  createDeck,
  deleteDeck,
  duplicateDeck,
  fetchAllDecks,
  getDeck,
  renameDeck,
} from '../api/deckApi';
import type { DeckListEntry } from '../types/responses';
import { ApiError } from '../api/apiError';
import { useAuth } from '../context/AuthContext';
import { useCardImageMaps, useDeckCardScanUrl } from '../context/CardImagesContext';
import { useSettings } from '../context/SettingsContext';
import { useSnackbar } from '../context/SnackbarContext';
import { resolveScanUrlRaw } from '../deck-editor/resolveScanUrl';
import { appConfig } from '../env/config';
import { LivePageShell } from '../components/arena';
import { FormAlert } from '../components/ui/FormAlert';
import { DropdownMenu } from '../components/ui/DropdownMenu';
import { LiveTabList, LiveTabPill } from '../components/ui/LiveTabPill';
import { Modal } from '../components/ui/Modal';
import { TwinleafCtaButton } from '../components/ui/TwinleafCtaButton';
import { coverCropToCssVars, parseCoverCrop } from '../deck-editor/deckCoverCrop';
import { deckListExportText } from '../deck-editor/deckListExportText';
import { playSfx } from '../sfx';
import styles from './DeckListPage.module.css';

const LS_DEFAULT_DECK_ID = 'defaultDeckId';
const LS_FORMAT_DEFAULTS = 'formatDefaultDecks';

const WASH_CLASSES = [
  styles.wash0,
  styles.wash1,
  styles.wash2,
  styles.wash3,
  styles.wash4,
  styles.wash5,
] as const;

const PRIMARY_TAB_KEYS = [
  'all',
  'standard',
  'standard_nightly',
  'glc',
  'expanded',
  'RSPK',
  'retro',
  'unlimited',
  'eternal',
] as const;

const MORE_TAB_KEYS = ['theme', 'swsh', 'sm', 'xy', 'bw'] as const;

type TabKey = (typeof PRIMARY_TAB_KEYS)[number] | (typeof MORE_TAB_KEYS)[number];

const TAB_TO_FORMAT: Record<string, Format> = {
  standard: Format.STANDARD,
  standard_nightly: Format.STANDARD_NIGHTLY,
  glc: Format.GLC,
  expanded: Format.EXPANDED,
  RSPK: Format.RSPK,
  retro: Format.RETRO,
  unlimited: Format.UNLIMITED,
  eternal: Format.ETERNAL,
  theme: Format.THEME,
  swsh: Format.SWSH,
  sm: Format.SM,
  xy: Format.XY,
  bw: Format.BW,
};

function formatLabelKey(tab: string): string {
  const keys: Record<string, string> = {
    all: 'FORMAT_ALL',
    standard: 'FORMAT_STANDARD',
    standard_nightly: 'FORMAT_STANDARD_NIGHTLY',
    glc: 'FORMAT_GLC',
    expanded: 'FORMAT_EXPANDED',
    RSPK: 'FORMAT_RSPK',
    retro: 'FORMAT_RETRO',
    unlimited: 'FORMAT_UNLIMITED',
    eternal: 'FORMAT_ETERNAL',
    theme: 'FORMAT_THEME',
    swsh: 'LABEL_SWSH',
    sm: 'LABEL_SM',
    xy: 'LABEL_XY',
    bw: 'LABEL_BW',
  };
  return keys[tab] ?? tab;
}

function readDefaultDeckId(): number | null {
  const v = localStorage.getItem(LS_DEFAULT_DECK_ID);
  if (!v) {
    return null;
  }
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

function readFormatDefaults(): Record<string, number> {
  try {
    const raw = localStorage.getItem(LS_FORMAT_DEFAULTS);
    if (!raw) {
      return {};
    }
    const o = JSON.parse(raw) as Record<string, number>;
    return typeof o === 'object' && o !== null ? o : {};
  } catch {
    return {};
  }
}

function isFormatTabHidden(tab: string, hiddenFormats: Format[]): boolean {
  if (tab === 'all') {
    return false;
  }
  const fmt = TAB_TO_FORMAT[tab];
  if (fmt === undefined) {
    return false;
  }
  return hiddenFormats.includes(fmt);
}

function hasVisibleMoreFormats(hiddenFormats: Format[]): boolean {
  return MORE_TAB_KEYS.some((k) => !isFormatTabHidden(k, hiddenFormats));
}

function filterDecks(decks: DeckListEntry[], selectedFormat: TabKey): DeckListEntry[] {
  if (selectedFormat === 'theme') {
    return decks.filter((d) => Array.isArray(d.format) && d.format.includes(Format.THEME));
  }
  if (selectedFormat === 'all') {
    return decks.filter((d) => !Array.isArray(d.format) || !d.format.includes(Format.THEME));
  }
  const fmt = TAB_TO_FORMAT[selectedFormat];
  if (fmt === undefined) {
    return decks;
  }
  return decks.filter((d) => Array.isArray(d.format) && d.format.includes(fmt));
}

function promptName(
  t: TFunction,
  title: string,
  initial: string,
  existingLower: Set<string>,
): string | null {
  const raw = window.prompt(title, initial);
  if (raw === null) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length < 3 || trimmed.length > 32) {
    window.alert(t('REACT_DECK_NAME_RULES'));
    return null;
  }
  if (existingLower.has(trimmed.toLowerCase())) {
    window.alert(t('ERROR_DECK_NAME_DUPLICATE'));
    return null;
  }
  return trimmed;
}

export function DeckListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { hiddenFormats } = useSettings();
  const { showSnackbar } = useSnackbar();
  const { cardsInfo, serverConfig } = useAuth();
  const getScanUrl = useDeckCardScanUrl(serverConfig?.scansUrl);
  const cardImageMaps = useCardImageMaps();

  const cardsByFullName = useMemo(() => {
    const m = new Map<string, Card>();
    for (const c of cardsInfo?.cards ?? []) {
      m.set(c.fullName, c);
    }
    return m;
  }, [cardsInfo?.cards]);

  const resolveCoverSrc = useCallback(
    (coverFullName: string | undefined): string | null => {
      if (!coverFullName) {
        return null;
      }
      const card =
        cardsByFullName.get(coverFullName) ??
        (CardManager.getInstance().getCardByName(coverFullName) as Card | undefined);
      if (!card) {
        return null;
      }
      const raw = resolveScanUrlRaw(card, cardImageMaps, serverConfig?.scansUrl, appConfig.apiUrl);
      if (raw.trim()) {
        return raw;
      }
      const fallback = getScanUrl(card);
      return fallback.trim() || null;
    },
    [cardsByFullName, cardImageMaps, serverConfig?.scansUrl, getScanUrl],
  );

  const [decks, setDecks] = useState<DeckListEntry[]>([]);
  const [failedCoverIds, setFailedCoverIds] = useState<Set<number>>(() => new Set());
  /** loading → enter (grid mounts with reveal) → ready (reveal cleared). */
  const [uiPhase, setUiPhase] = useState<'loading' | 'enter' | 'ready'>('loading');
  /** Bumped on format changes so the stagger reveal remounts/replays. */
  const [revealKey, setRevealKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [selectedFormat, setSelectedFormat] = useState<TabKey>('all');
  const [defaultDeckId, setDefaultDeckId] = useState<number | null>(readDefaultDeckId);
  const [formatDefaultDecks, setFormatDefaultDecks] = useState<Record<string, number>>(readFormatDefaults);
  const [openMenuDeckId, setOpenMenuDeckId] = useState<number | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [buildModalOpen, setBuildModalOpen] = useState(false);

  const pageSize = appConfig.defaultPageSize;
  const decksSettled = uiPhase !== 'loading';
  const reveal = uiPhase === 'enter';

  const refresh = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) {
      setUiPhase((p) => (p === 'ready' || p === 'enter' ? p : 'loading'));
    }
    setError(null);
    try {
      const allDecks = await fetchAllDecks({ summary: true });
      setDecks(allDecks);
      setFailedCoverIds(new Set());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('REACT_ERROR_LOAD_DECKS'));
    } finally {
      // Same paint as first grid mount — reveal is already on, no opaque flash.
      setUiPhase((p) => (p === 'loading' ? 'enter' : p));
    }
  }, [t]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (uiPhase !== 'enter') {
      return;
    }
    playSfx('uiMenuslideLanding');
    const id = window.setTimeout(() => setUiPhase('ready'), 900);
    return () => window.clearTimeout(id);
  }, [uiPhase, revealKey]);

  useEffect(() => {
    if (selectedFormat !== 'all' && isFormatTabHidden(selectedFormat, hiddenFormats)) {
      setSelectedFormat('all');
      setPageIndex(0);
    }
  }, [hiddenFormats, selectedFormat]);

  useEffect(() => {
    if (!buildModalOpen) {
      return;
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setBuildModalOpen(false);
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [buildModalOpen]);

  const existingNamesLower = useMemo(
    () => new Set(decks.map((d) => d.name.trim().toLowerCase()).filter(Boolean)),
    [decks],
  );

  const filteredDecks = useMemo(
    () => filterDecks(decks, selectedFormat),
    [decks, selectedFormat],
  );

  const maxPage = Math.max(0, Math.ceil(filteredDecks.length / pageSize) - 1);
  const pageCount = maxPage + 1;
  const safePageIndex = Math.min(pageIndex, maxPage);

  const paginatedDecks = useMemo(() => {
    const start = safePageIndex * pageSize;
    return filteredDecks.slice(start, start + pageSize);
  }, [filteredDecks, safePageIndex, pageSize]);

  const rangeStart = filteredDecks.length > 0 ? safePageIndex * pageSize + 1 : 0;
  const rangeEnd =
    filteredDecks.length > 0 ? Math.min((safePageIndex + 1) * pageSize, filteredDecks.length) : 0;
  const rangeLabel =
    filteredDecks.length > 0
      ? t('RANKING_RANGE', { start: rangeStart, end: rangeEnd, total: filteredDecks.length })
      : '';

  const visiblePrimaryTabs = useMemo(
    () => PRIMARY_TAB_KEYS.filter((k) => k === 'all' || !isFormatTabHidden(k, hiddenFormats)),
    [hiddenFormats],
  );

  const showMoreFormatsBtn = hasVisibleMoreFormats(hiddenFormats);
  const showBuildCard = safePageIndex === 0;
  const moreTabActive = (MORE_TAB_KEYS as readonly string[]).includes(selectedFormat);

  function closeBuildModal() {
    setBuildModalOpen(false);
  }

  function getFormatDisplayName(tab: string): string {
    return t(formatLabelKey(tab));
  }

  function isFormatDefaultDeck(deckId: number): boolean {
    if (selectedFormat === 'all') {
      return defaultDeckId === deckId;
    }
    const fid = formatDefaultDecks[selectedFormat];
    return fid === deckId;
  }

  function selectFormatTab(tab: TabKey) {
    playSfx('uiButton');
    if (tab === selectedFormat) {
      return;
    }
    setSelectedFormat(tab);
    setPageIndex(0);
    setRevealKey((k) => k + 1);
    setUiPhase('enter');
  }

  async function onCreate() {
    setError(null);
    const name = promptName(t, t('DECK_ENTER_NAME_TITLE'), '', existingNamesLower);
    if (!name) {
      return;
    }
    try {
      const res = await createDeck(name);
      await refresh({ silent: true });
      navigate(`/deck/${res.deck.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('REACT_ERROR_CREATE_DECK'));
    }
  }

  async function onCreateFromClipboard() {
    setError(null);
    let clipboardText: string;
    try {
      clipboardText = await navigator.clipboard.readText();
    } catch {
      setError(t('ERROR_CLIPBOARD_ACCESS'));
      return;
    }
    const name = promptName(t, t('DECK_ENTER_NAME_TITLE'), '', existingNamesLower);
    if (!name) {
      return;
    }
    try {
      const res = await createDeck(name);
      await refresh({ silent: true });
      navigate(`/deck/${res.deck.id}`, { state: { importFromClipboard: clipboardText } });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('REACT_ERROR_CREATE_DECK'));
    }
  }

  async function onDeleteDeck(id: number) {
    if (!window.confirm(t('DECK_DELETE_SELECTED'))) {
      return;
    }
    try {
      await deleteDeck(id);
      if (defaultDeckId === id) {
        setDefaultDeckId(null);
        localStorage.removeItem(LS_DEFAULT_DECK_ID);
      }
      const nextFmt = { ...formatDefaultDecks };
      let changed = false;
      for (const k of Object.keys(nextFmt)) {
        if (nextFmt[k] === id) {
          delete nextFmt[k];
          changed = true;
        }
      }
      if (changed) {
        setFormatDefaultDecks(nextFmt);
        localStorage.setItem(LS_FORMAT_DEFAULTS, JSON.stringify(nextFmt));
      }
      await refresh({ silent: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('REACT_ERROR_DELETE_DECK'));
    }
  }

  async function onRenameDeck(id: number, previousName: string) {
    const others = new Set(
      decks
        .filter((x) => x.id !== id)
        .map((x) => x.name.trim().toLowerCase())
        .filter(Boolean),
    );
    const raw = window.prompt(t('DECK_ENTER_NAME_TITLE'), previousName);
    if (raw === null) {
      return;
    }
    const trimmed = raw.trim();
    if (trimmed.length < 3 || trimmed.length > 32) {
      window.alert(t('REACT_DECK_NAME_RULES'));
      return;
    }
    if (trimmed.toLowerCase() === previousName.trim().toLowerCase()) {
      return;
    }
    if (others.has(trimmed.toLowerCase())) {
      window.alert(t('ERROR_DECK_NAME_DUPLICATE'));
      return;
    }
    const name = trimmed;
    try {
      await renameDeck(id, name);
      showSnackbar(`${t('BUTTON_RENAME')} — OK`);
      await refresh({ silent: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('ERROR_UNKNOWN'));
    }
  }

  async function onDuplicateDeck(id: number) {
    const name = promptName(t, t('DECK_ENTER_NAME_TITLE'), '', existingNamesLower);
    if (!name) {
      return;
    }
    try {
      await duplicateDeck(id, name);
      showSnackbar(`${t('DECK_DUPLICATE')} — OK`);
      await refresh({ silent: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('ERROR_UNKNOWN'));
    }
  }

  async function onExportDeck(deck: DeckListEntry) {
    try {
      const res = await getDeck(deck.id);
      const lines = res.deck.cards ?? [];
      const text = deckListExportText(lines);
      await navigator.clipboard.writeText(text);
      showSnackbar(t('DECK_EXPORTED_TO_CLIPBOARD'));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('ERROR_CLIPBOARD_ACCESS'));
    }
  }

  function setAsDefault(deckId: number) {
    setDefaultDeckId(deckId);
    localStorage.setItem(LS_DEFAULT_DECK_ID, String(deckId));
    showSnackbar(t('DECK_SET_AS_DEFAULT'));
  }

  function setAsFormatDefault(deckId: number, formatKey: TabKey) {
    if (formatKey === 'all' || formatKey === 'theme') {
      return;
    }
    const next = { ...formatDefaultDecks, [formatKey]: deckId };
    setFormatDefaultDecks(next);
    localStorage.setItem(LS_FORMAT_DEFAULTS, JSON.stringify(next));
    showSnackbar(t('DECK_SET_AS_FORMAT_DEFAULT', { format: getFormatDisplayName(formatKey) }));
  }

  return (
    <LivePageShell bodyClassName={styles.body}>
      <div className={styles.scroll}>
        <div className={`${styles.content}${reveal ? ` ${styles.reveal}` : ''}`}>
          <div className={styles.tabsRow}>
            <LiveTabList aria-label={t('DECK_TITLE')}>
              {visiblePrimaryTabs.map((tab) => {
                const active = selectedFormat === tab;
                return (
                  <LiveTabPill key={tab} active={active} onClick={() => selectFormatTab(tab)}>
                    {t(formatLabelKey(tab))}
                  </LiveTabPill>
                );
              })}
              <div
                className={`${styles.moreWrap} ${!showMoreFormatsBtn ? styles.moreHidden : ''}`}
                onClick={(e) => e.stopPropagation()}
              >
                <DropdownMenu
                  open={moreOpen}
                  onOpenChange={setMoreOpen}
                  placement="bottom-start"
                  aria-label={t('MORE_FORMATS')}
                  renderTrigger={({ ref, ...a11y }) => (
                    <LiveTabPill ref={ref} active={moreTabActive} role="button" {...a11y}>
                      {t('MORE_FORMATS')}
                    </LiveTabPill>
                  )}
                  items={MORE_TAB_KEYS.filter((k) => !isFormatTabHidden(k, hiddenFormats)).map((tab) => ({
                    id: tab,
                    label: t(formatLabelKey(tab)),
                    selected: selectedFormat === tab,
                    onSelect: () => selectFormatTab(tab),
                  }))}
                />
              </div>
            </LiveTabList>
          </div>

          {error ? (
            <div className={styles.alert}>
              <FormAlert>{error}</FormAlert>
            </div>
          ) : null}

          {!decksSettled ? (
            <div className={styles.loading}>{t('DECK_LIST_LOADING')}</div>
          ) : (
            <>
              <div key={revealKey} className={styles.grid}>
                {showBuildCard ? (
                  <button
                    type="button"
                    className={styles.buildCard}
                    style={{ '--deck-delay': '0ms' } as CSSProperties}
                    onClick={() => {
                      playSfx('uiButton');
                      setBuildModalOpen(true);
                    }}
                  >
                    <span className={styles.buildPlus} aria-hidden>
                      +
                    </span>
                    <span className={styles.buildLabel}>Build New</span>
                  </button>
                ) : null}

                {paginatedDecks.map((d, i) => {
                  const isDefault = isFormatDefaultDeck(d.id);
                  const wash = WASH_CLASSES[i % WASH_CLASSES.length];
                  const delayMs = (showBuildCard ? 1 : 0) * 55 + i * 55;
                  const coverSrc = !failedCoverIds.has(d.id) ? resolveCoverSrc(d.coverCard) : null;
                  const coverCrop = parseCoverCrop(d.coverCrop);
                  const coverStyle = {
                    '--deck-delay': `${delayMs}ms`,
                    ...(coverSrc ? coverCropToCssVars(coverCrop) : {}),
                  } as CSSProperties;

                  return (
                    <article
                      key={d.id}
                      className={`${styles.deckCard}${isDefault ? ` ${styles.deckCardDefault}` : ''}${coverSrc ? ` ${styles.deckCardHasCover}` : ''}`}
                      style={coverStyle}
                      role="button"
                      tabIndex={0}
                      aria-label={`${t('BUTTON_EDIT')}: ${d.name}`}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest('[data-no-deck-nav]')) {
                          return;
                        }
                        playSfx('uiNavslide');
                        navigate(`/deck/${d.id}`);
                      }}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter' && e.key !== ' ') {
                          return;
                        }
                        e.preventDefault();
                        if ((e.target as HTMLElement).closest('[data-no-deck-nav]')) {
                          return;
                        }
                        playSfx('uiNavslide');
                        navigate(`/deck/${d.id}`);
                      }}
                    >
                      {coverSrc ? (
                        <>
                          <div className={styles.deckCoverStage}>
                            <img
                              className={styles.deckCover}
                              src={coverSrc}
                              alt=""
                              loading="lazy"
                              onError={() => {
                                setFailedCoverIds((prev) => {
                                  if (prev.has(d.id)) {
                                    return prev;
                                  }
                                  const next = new Set(prev);
                                  next.add(d.id);
                                  return next;
                                });
                              }}
                            />
                          </div>
                          <div className={styles.deckCoverScrim} aria-hidden />
                        </>
                      ) : (
                        <div className={`${styles.deckWash} ${wash}`} aria-hidden />
                      )}
                      <span
                        className={`${styles.validity} ${d.isValid ? styles.validityValid : styles.validityInvalid}`}
                        title={d.isValid ? t('DECK_VALID') : t('DECK_INVALID')}
                        aria-label={d.isValid ? t('DECK_VALID') : t('DECK_INVALID')}
                      >
                        {d.isValid ? t('DECK_VALID') : t('DECK_INVALID')}
                      </span>

                      <div className={styles.deckHero} />

                      <div className={styles.deckPlate}>
                        <div className={styles.deckName}>{d.name}</div>
                        <div
                          className={styles.menuAnchor}
                          data-no-deck-nav
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                        >
                          <DropdownMenu
                            open={openMenuDeckId === d.id}
                            onOpenChange={(next) => setOpenMenuDeckId(next ? d.id : null)}
                            placement="top-end"
                            aria-label={t('REACT_DECK_MENU_ARIA')}
                            renderTrigger={({ ref, ...a11y }) => (
                              <button
                                ref={ref}
                                type="button"
                                className={styles.menuBtn}
                                {...a11y}
                                aria-label={t('REACT_DECK_MENU_ARIA')}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  a11y.onClick();
                                }}
                              >
                                {'\u22EE'}
                              </button>
                            )}
                            items={[
                              {
                                id: 'edit',
                                label: t('BUTTON_EDIT'),
                                onSelect: () => navigate(`/deck/${d.id}`),
                              },
                              ...(defaultDeckId !== d.id && d.isValid
                                ? [
                                    {
                                      id: 'default',
                                      label: t('DECK_SET_AS_DEFAULT'),
                                      onSelect: () => setAsDefault(d.id),
                                    },
                                  ]
                                : []),
                              ...(selectedFormat !== 'all' && !isFormatDefaultDeck(d.id) && d.isValid
                                ? [
                                    {
                                      id: 'format-default',
                                      label: t('DECK_SET_AS_FORMAT_DEFAULT', {
                                        format: getFormatDisplayName(selectedFormat),
                                      }),
                                      onSelect: () => setAsFormatDefault(d.id, selectedFormat),
                                    },
                                  ]
                                : []),
                              {
                                id: 'export',
                                label: t('BUTTON_EXPORT_DECKLIST'),
                                onSelect: () => {
                                  void onExportDeck(d);
                                },
                              },
                              {
                                id: 'delete',
                                label: t('BUTTON_DELETE'),
                                tone: 'danger' as const,
                                onSelect: () => {
                                  void onDeleteDeck(d.id);
                                },
                              },
                              {
                                id: 'rename',
                                label: t('BUTTON_RENAME'),
                                onSelect: () => {
                                  void onRenameDeck(d.id, d.name);
                                },
                              },
                              {
                                id: 'duplicate',
                                label: t('DECK_DUPLICATE'),
                                onSelect: () => {
                                  void onDuplicateDeck(d.id);
                                },
                              },
                            ]}
                          />
                        </div>
                      </div>
                    </article>
                  );
                })}

                {filteredDecks.length === 0 && !showBuildCard ? (
                  <div className={styles.empty}>
                    {selectedFormat === 'all' ? (
                      <p>{t('DECK_NO_DECKS')}</p>
                    ) : (
                      <p>{t('DECK_NO_DECKS_FORMAT', { format: getFormatDisplayName(selectedFormat) })}</p>
                    )}
                  </div>
                ) : null}
              </div>

              {filteredDecks.length > pageSize ? (
                <div className={styles.pagination}>
                  <button
                    type="button"
                    className={styles.paginationBtn}
                    disabled={safePageIndex <= 0}
                    onClick={() => {
                      playSfx('uiButton');
                      setPageIndex((p) => Math.max(0, p - 1));
                    }}
                  >
                    {t('RANKING_PREV_PAGE')}
                  </button>
                  <span className={styles.paginationLabel}>
                    {t('RANKING_PAGE_OF', { current: safePageIndex + 1, total: pageCount })}
                    {rangeLabel ? ` · ${rangeLabel}` : ''}
                  </span>
                  <button
                    type="button"
                    className={styles.paginationBtn}
                    disabled={safePageIndex >= maxPage}
                    onClick={() => {
                      playSfx('uiButton');
                      setPageIndex((p) => p + 1);
                    }}
                  >
                    {t('RANKING_NEXT_PAGE')}
                  </button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>

      {buildModalOpen
        ? createPortal(
            <div
              className={styles.modalOverlay}
              role="presentation"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                  closeBuildModal();
                }
              }}
            >
              <Modal
                className={styles.modalBox}
                aria-labelledby="deck-build-modal-title"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <div className={styles.modalHeader}>
                  <h2 id="deck-build-modal-title" className={styles.modalTitle}>
                    Build New
                  </h2>
                  <button
                    type="button"
                    className={styles.modalClose}
                    aria-label={t('BUTTON_CANCEL')}
                    onClick={closeBuildModal}
                  >
                    <svg width={18} height={18} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                      <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                    </svg>
                  </button>
                </div>
                <p className={styles.modalHint}>How do you want to start this deck?</p>
                <div className={styles.modalActions}>
                  <TwinleafCtaButton
                    className={styles.modalCta}
                    onClick={() => {
                      playSfx('uiButton');
                      closeBuildModal();
                      void onCreate();
                    }}
                  >
                    Create from scratch
                  </TwinleafCtaButton>
                  <TwinleafCtaButton
                    className={styles.modalCta}
                    variant="muted"
                    onClick={() => {
                      playSfx('uiButton');
                      closeBuildModal();
                      void onCreateFromClipboard();
                    }}
                  >
                    Import from clipboard
                  </TwinleafCtaButton>
                </div>
              </Modal>
            </div>,
            document.body,
          )
        : null}
    </LivePageShell>
  );
}
