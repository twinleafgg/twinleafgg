import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Canvas } from '@react-three/fiber';
import type { Archetype } from 'ptcg-server';
import { ApiError } from '../../api/apiError';
import { getDeck, saveDeck } from '../../api/deckApi';
import { listCoins, type PlayerCoinItem } from '../../api/coinApi';
import { listDeckBoxes, type PlayerDeckBoxItem } from '../../api/deckBoxApi';
import { listPlaymats, type PlayerPlaymatItem } from '../../api/playmatApi';
import { listSleeves, type PlayerSleeveItem } from '../../api/sleeveApi';
import { LiveTabList, LiveTabPill } from '../../components/ui/LiveTabPill';
import { ShellButton } from '../../components/ui/ShellButton';
import { TwinleafCtaButton } from '../../components/ui/TwinleafCtaButton';
import { useAuth } from '../../context/AuthContext';
import { useSnackbar } from '../../context/SnackbarContext';
import { ArchetypeIcon } from '../../games/ArchetypeIcon';
import {
  ArchetypeSelectDialog,
  type ArchetypeSlotValue,
} from '../../games/ArchetypeSelectDialog';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { publicAssetUrl } from '../../utils/publicAssetUrl';
import {
  CustomizePreviewScene,
  type FocusTarget,
  type PreviewMode,
  type TransformMode,
} from './CustomizePreviewScene';
import {
  DEFAULT_CUSTOMIZE_PREVIEW_LAYOUT,
  layoutToClipboardJson,
  parseLayoutJson,
  type CustomizePreviewLayout,
  type LayoutPropId,
  type PropTransform,
} from './customizePreviewLayout';
import { renderDeckBoxThumbnail } from './renderDeckBoxThumbnail';
import styles from './DeckCustomizePage.module.css';

type CustomizeTab = FocusTarget | 'archetypes';
type SortMode = 'default' | 'name_asc' | 'name_desc';

type SortableItem = { name: string; sortOrder: number };

function templateUrl(template: string | undefined, imagePath: string, fallback: string): string {
  const t = template && template.includes('{path}') ? template : fallback;
  return resolveAssetUrl(t.replace('{path}', imagePath));
}

function cycleIndex(length: number, current: number, delta: number): number {
  if (length <= 0) return 0;
  return (current + delta + length) % length;
}

function archetypeLabel(value: Archetype): string {
  return value.toString().toLowerCase().replace(/_/g, ' ');
}

function sortItems<T extends SortableItem>(items: T[], mode: SortMode): T[] {
  const copy = [...items];
  if (mode === 'name_asc') {
    copy.sort((a, b) => a.name.localeCompare(b.name));
  } else if (mode === 'name_desc') {
    copy.sort((a, b) => b.name.localeCompare(a.name));
  } else {
    copy.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }
  return copy;
}

function IconDeckBox({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5v-9Zm2 .9v6.7l6 2.6V11L6 8.4Zm8 9.3 6-2.6V8.4L14 11v6.7Z"
      />
    </svg>
  );
}

function IconSleeve({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M8 3h9a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm0 2v14h9V5H8Zm-3 2h1v12H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"
      />
    </svg>
  );
}

function IconCoin({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 2.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Z"
      />
    </svg>
  );
}

function IconPlaymat({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M3 5.5A2.5 2.5 0 0 1 5.5 3h13A2.5 2.5 0 0 1 21 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-13ZM5.5 5a.5.5 0 0 0-.5.5v13a.5.5 0 0 0 .5.5h13a.5.5 0 0 0 .5-.5v-13a.5.5 0 0 0-.5-.5h-13Zm1.5 2h10v2H7V7Zm0 4h4v6H7v-6Zm6 0h4v6h-4v-6Z"
      />
    </svg>
  );
}

function IconArchetype({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2.5 14.6 9H22l-6 4.4L18.2 21 12 16.7 5.8 21 8 13.4 2 9h7.4L12 2.5Z"
      />
    </svg>
  );
}

export function DeckCustomizePage() {
  const { t } = useTranslation();
  const { deckId: deckIdParam } = useParams();
  const deckId = Number(deckIdParam);
  const navigate = useNavigate();
  const { showSnackbar } = useSnackbar();
  const { serverConfig } = useAuth();

  const [tab, setTab] = useState<CustomizeTab>('deck_boxes');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('all');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [editLayout, setEditLayout] = useState(false);
  const [layoutEditorCollapsed, setLayoutEditorCollapsed] = useState(false);
  const [layout, setLayout] = useState<CustomizePreviewLayout>(DEFAULT_CUSTOMIZE_PREVIEW_LAYOUT);
  const [selectedProp, setSelectedProp] = useState<LayoutPropId>('box');
  const [transformMode, setTransformMode] = useState<TransformMode>('translate');
  const [orbitEnabled, setOrbitEnabled] = useState(true);
  const [pasteDraft, setPasteDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deckName, setDeckName] = useState('');
  const [cards, setCards] = useState<string[]>([]);
  const [manualArchetype1, setManualArchetype1] = useState<Archetype | undefined>();
  const [manualArchetype2, setManualArchetype2] = useState<Archetype | undefined>();
  const [artworks, setArtworks] = useState<{ code: string; artworkId?: number }[] | undefined>();
  const [sleeveIdentifier, setSleeveIdentifier] = useState<string | undefined>();
  const [deckBoxIdentifier, setDeckBoxIdentifier] = useState<string | undefined>();
  const [coinIdentifier, setCoinIdentifier] = useState<string | undefined>();
  const [playmatIdentifier, setPlaymatIdentifier] = useState<string | undefined>();
  const [coverCard, setCoverCard] = useState<string | undefined>();
  const [coverCrop, setCoverCrop] = useState<{ scale: number; x: number; y: number } | undefined>();
  const [archetypeDialogOpen, setArchetypeDialogOpen] = useState(false);
  const [sleeves, setSleeves] = useState<PlayerSleeveItem[]>([]);
  const [deckBoxes, setDeckBoxes] = useState<PlayerDeckBoxItem[]>([]);
  const [coins, setCoins] = useState<PlayerCoinItem[]>([]);
  const [playmats, setPlaymats] = useState<PlayerPlaymatItem[]>([]);
  const [boxThumbs, setBoxThumbs] = useState<Record<string, string>>({});

  const sleevesUrl =
    (serverConfig as { sleevesUrl?: string } | null)?.sleevesUrl ?? '/sleeves/{path}';
  const deckBoxesUrl =
    (serverConfig as { deckBoxesUrl?: string } | null)?.deckBoxesUrl ?? '/deck-boxes/{path}';
  const coinsUrl = (serverConfig as { coinsUrl?: string } | null)?.coinsUrl ?? '/coins/{path}';
  const playmatsUrl =
    (serverConfig as { playmatsUrl?: string } | null)?.playmatsUrl ?? '/playmats/{path}';

  const load = useCallback(async () => {
    if (!Number.isFinite(deckId)) {
      setError(t('DECK_CUSTOMIZE_INVALID'));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [deckRes, sleeveRes, boxRes, coinRes, playmatRes] = await Promise.all([
        getDeck(deckId),
        listSleeves(),
        listDeckBoxes(),
        listCoins(),
        listPlaymats(),
      ]);
      const d = deckRes.deck;
      setDeckName(d.name);
      setCards(d.cards ?? []);
      setManualArchetype1((d.manualArchetype1 as Archetype | undefined) || undefined);
      setManualArchetype2((d.manualArchetype2 as Archetype | undefined) || undefined);
      setArtworks(d.artworks);
      setSleeveIdentifier(d.sleeveIdentifier);
      setDeckBoxIdentifier(d.deckBoxIdentifier);
      setCoinIdentifier(d.coinIdentifier);
      setPlaymatIdentifier(d.playmatIdentifier);
      setCoverCard(d.coverCard);
      setCoverCrop(d.coverCrop);
      setSleeves(sleeveRes.sleeves);
      setDeckBoxes(boxRes.deckBoxes);
      setCoins(coinRes.coins);
      setPlaymats(playmatRes.playmats);

      if (!d.deckBoxIdentifier) {
        const def = boxRes.deckBoxes.find((b) => b.isDefault) ?? boxRes.deckBoxes[0];
        if (def) setDeckBoxIdentifier(def.identifier);
      }
      if (!d.coinIdentifier) {
        const def = coinRes.coins.find((c) => c.isDefault) ?? coinRes.coins[0];
        if (def) setCoinIdentifier(def.identifier);
      }
      if (!d.playmatIdentifier) {
        const def = playmatRes.playmats.find((p) => p.isDefault) ?? playmatRes.playmats[0];
        if (def) setPlaymatIdentifier(def.identifier);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('DECK_CUSTOMIZE_LOAD_ERROR'));
    } finally {
      setLoading(false);
    }
  }, [deckId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const sortedBoxes = useMemo(() => sortItems(deckBoxes, sortMode), [deckBoxes, sortMode]);
  const sortedSleeves = useMemo(() => sortItems(sleeves, sortMode), [sleeves, sortMode]);
  const sortedCoins = useMemo(() => sortItems(coins, sortMode), [coins, sortMode]);
  const sortedPlaymats = useMemo(() => sortItems(playmats, sortMode), [playmats, sortMode]);

  const selectedBox = useMemo(
    () => deckBoxes.find((b) => b.identifier === deckBoxIdentifier) ?? deckBoxes[0],
    [deckBoxes, deckBoxIdentifier],
  );

  const selectedSleeve = useMemo(
    () => sleeves.find((s) => s.identifier === sleeveIdentifier),
    [sleeves, sleeveIdentifier],
  );

  const selectedCoin = useMemo(
    () => coins.find((c) => c.identifier === coinIdentifier) ?? coins.find((c) => c.isDefault) ?? coins[0],
    [coins, coinIdentifier],
  );

  const selectedPlaymat = useMemo(
    () =>
      playmats.find((p) => p.identifier === playmatIdentifier) ??
      playmats.find((p) => p.isDefault) ??
      playmats[0],
    [playmats, playmatIdentifier],
  );

  const boxTextureUrl = selectedBox
    ? templateUrl(deckBoxesUrl, selectedBox.imagePath, '/deck-boxes/{path}')
    : '';

  const sleevePreviewUrl = selectedSleeve
    ? templateUrl(sleevesUrl, selectedSleeve.imagePath, '/sleeves/{path}')
    : publicAssetUrl('assets/cardback.png');

  const coinPreviewUrl = selectedCoin
    ? templateUrl(coinsUrl, selectedCoin.imagePath, '/coins/{path}')
    : '';

  const playmatPreviewUrl = selectedPlaymat
    ? templateUrl(playmatsUrl, selectedPlaymat.imagePath, '/playmats/{path}')
    : '';

  useEffect(() => {
    if (deckBoxes.length === 0) return;
    let cancelled = false;

    void (async () => {
      const next: Record<string, string> = {};
      for (const box of deckBoxes) {
        const url = templateUrl(deckBoxesUrl, box.imagePath, '/deck-boxes/{path}');
        try {
          const dataUrl = await renderDeckBoxThumbnail(url);
          if (cancelled) return;
          next[box.identifier] = dataUrl;
          setBoxThumbs((prev) => ({ ...prev, [box.identifier]: dataUrl }));
        } catch {
          // Fall back to raw atlas via boxThumbs miss.
        }
      }
      if (!cancelled) setBoxThumbs((prev) => ({ ...prev, ...next }));
    })();

    return () => {
      cancelled = true;
    };
  }, [deckBoxes, deckBoxesUrl]);

  const previewFocus: FocusTarget = tab === 'archetypes' ? 'deck_boxes' : tab;

  const displayArchetypes = useMemo(() => {
    const list: Archetype[] = [];
    if (manualArchetype1) list.push(manualArchetype1);
    if (manualArchetype2) list.push(manualArchetype2);
    return list;
  }, [manualArchetype1, manualArchetype2]);

  const cycleActive = useCallback(
    (delta: number) => {
      if (tab === 'archetypes') return;
      if (tab === 'deck_boxes') {
        if (sortedBoxes.length === 0) return;
        const currentId = deckBoxIdentifier ?? selectedBox?.identifier;
        const idx = Math.max(
          0,
          sortedBoxes.findIndex((b) => b.identifier === currentId),
        );
        const next = sortedBoxes[cycleIndex(sortedBoxes.length, idx, delta)];
        if (next) setDeckBoxIdentifier(next.identifier);
        return;
      }
      if (tab === 'sleeves') {
        const ids: (string | undefined)[] = [undefined, ...sortedSleeves.map((s) => s.identifier)];
        const idx = Math.max(0, ids.findIndex((id) => id === sleeveIdentifier));
        setSleeveIdentifier(ids[cycleIndex(ids.length, idx, delta)]);
        return;
      }
      if (tab === 'playmats') {
        if (sortedPlaymats.length === 0) return;
        const currentId = playmatIdentifier ?? selectedPlaymat?.identifier;
        const idx = Math.max(
          0,
          sortedPlaymats.findIndex((p) => p.identifier === currentId),
        );
        const next = sortedPlaymats[cycleIndex(sortedPlaymats.length, idx, delta)];
        if (next) setPlaymatIdentifier(next.identifier);
        return;
      }
      if (sortedCoins.length === 0) return;
      const currentId = coinIdentifier ?? selectedCoin?.identifier;
      const idx = Math.max(
        0,
        sortedCoins.findIndex((c) => c.identifier === currentId),
      );
      const next = sortedCoins[cycleIndex(sortedCoins.length, idx, delta)];
      if (next) setCoinIdentifier(next.identifier);
    },
    [
      tab,
      sortedBoxes,
      deckBoxIdentifier,
      selectedBox,
      sortedSleeves,
      sleeveIdentifier,
      sortedCoins,
      coinIdentifier,
      selectedCoin,
      sortedPlaymats,
      playmatIdentifier,
      selectedPlaymat,
    ],
  );

  const onArchetypeSave = useCallback((a1: ArchetypeSlotValue, a2: ArchetypeSlotValue) => {
    setManualArchetype1(a1);
    setManualArchetype2(a2);
  }, []);

  const onPropTransform = useCallback((id: LayoutPropId, next: PropTransform) => {
    setLayout((prev) => ({ ...prev, [id]: next }));
  }, []);

  const onCameraChange = useCallback((camera: CustomizePreviewLayout['camera']) => {
    setLayout((prev) => ({ ...prev, camera }));
  }, []);

  const copyLayout = useCallback(async () => {
    const json = layoutToClipboardJson(layout);
    try {
      await navigator.clipboard.writeText(json);
      showSnackbar(t('DECK_CUSTOMIZE_LAYOUT_COPIED'));
    } catch {
      setPasteDraft(json);
      showSnackbar(t('DECK_CUSTOMIZE_LAYOUT_CLIPBOARD_ERROR'), { variant: 'error' });
    }
  }, [layout, showSnackbar, t]);

  const applyPastedLayout = useCallback(() => {
    const parsed = parseLayoutJson(pasteDraft);
    if (!parsed) {
      showSnackbar(t('DECK_CUSTOMIZE_LAYOUT_INVALID'), { variant: 'error' });
      return;
    }
    setLayout(parsed);
    showSnackbar(t('DECK_CUSTOMIZE_LAYOUT_APPLIED'));
  }, [pasteDraft, showSnackbar, t]);

  const resetLayout = useCallback(() => {
    setLayout(DEFAULT_CUSTOMIZE_PREVIEW_LAYOUT);
    showSnackbar(t('DECK_CUSTOMIZE_LAYOUT_RESET'));
  }, [showSnackbar, t]);

  useEffect(() => {
    if (!editLayout) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (e.key === 'w' || e.key === 'W') setTransformMode('translate');
      if (e.key === 'e' || e.key === 'E') setTransformMode('rotate');
      if (e.key === 'r' || e.key === 'R') setTransformMode('scale');
      if (e.key === '1') setSelectedProp('box');
      if (e.key === '2') setSelectedProp('sleeve');
      if (e.key === '3') setSelectedProp('coin');
      if (e.key === '4') setSelectedProp('playmat');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editLayout]);

  async function onSave() {
    setSaving(true);
    try {
      await saveDeck(
        deckId,
        deckName.trim(),
        cards,
        manualArchetype1,
        manualArchetype2,
        artworks,
        sleeveIdentifier,
        deckBoxIdentifier,
        coinIdentifier,
        coverCard,
        coverCrop,
        playmatIdentifier,
      );
      showSnackbar(t('DECK_CUSTOMIZE_SAVE_SUCCESS'));
      navigate(`/deck/${deckId}`);
    } catch (e) {
      showSnackbar(e instanceof ApiError ? e.message : t('DECK_CUSTOMIZE_SAVE_ERROR'), {
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className={`${styles.page} ${styles.bootState}`}>
        <p className={styles.muted}>{t('DECK_CUSTOMIZE_LOADING')}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${styles.page} ${styles.bootState}`}>
        <p className={`tl-alert ${styles.error}`}>{error}</p>
        <TwinleafCtaButton variant="muted" onClick={() => navigate(`/deck/${deckId}`)}>
          {t('DECK_CUSTOMIZE_BACK')}
        </TwinleafCtaButton>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.previewPane}>
        <Link to={`/deck/${deckId}`} className={styles.backBtn} aria-label={t('DECK_CUSTOMIZE_BACK')}>
          ‹ {t('DECK_CUSTOMIZE_BACK_SHORT')}
        </Link>

        <div className={styles.modeToggle} role="group" aria-label={t('DECK_CUSTOMIZE_PREVIEW_MODE')}>
          <button
            type="button"
            className={`${styles.modeBtn}${previewMode === 'all' ? ` ${styles.modeBtnActive}` : ''}`}
            onClick={() => setPreviewMode('all')}
            aria-pressed={previewMode === 'all'}
            disabled={editLayout}
          >
            {t('DECK_CUSTOMIZE_PREVIEW_ALL')}
          </button>
          <button
            type="button"
            className={`${styles.modeBtn}${previewMode === 'focused' ? ` ${styles.modeBtnActive}` : ''}`}
            onClick={() => setPreviewMode('focused')}
            aria-pressed={previewMode === 'focused'}
            disabled={editLayout}
          >
            {t('DECK_CUSTOMIZE_PREVIEW_FOCUSED')}
          </button>
        </div>

        <button
          type="button"
          className={`${styles.editLayoutBtn}${editLayout ? ` ${styles.editLayoutBtnActive}` : ''}`}
          onClick={() => {
            setEditLayout((v) => {
              const next = !v;
              if (next) {
                setPreviewMode('all');
                setOrbitEnabled(true);
                setLayoutEditorCollapsed(false);
              }
              return next;
            });
          }}
          aria-pressed={editLayout}
        >
          {editLayout ? t('DECK_CUSTOMIZE_LAYOUT_DONE') : t('DECK_CUSTOMIZE_LAYOUT_EDIT')}
        </button>

        <div className={styles.previewStage}>
          {!editLayout && tab !== 'archetypes' ? (
            <>
              <button
                type="button"
                className={`${styles.cycleBtn} ${styles.cycleBtnLeft}`}
                onClick={() => cycleActive(-1)}
                aria-label={t('DECK_CUSTOMIZE_PREV')}
              >
                ‹
              </button>
              <button
                type="button"
                className={`${styles.cycleBtn} ${styles.cycleBtnRight}`}
                onClick={() => cycleActive(1)}
                aria-label={t('DECK_CUSTOMIZE_NEXT')}
              >
                ›
              </button>
            </>
          ) : null}

          {editLayout ? (
            layoutEditorCollapsed ? (
              <button
                type="button"
                className={styles.layoutEditorShow}
                onClick={() => setLayoutEditorCollapsed(false)}
              >
                {t('DECK_CUSTOMIZE_LAYOUT_SHOW')}
              </button>
            ) : (
              <div className={styles.layoutEditor}>
                <div className={styles.layoutEditorTop}>
                  <span className={styles.layoutEditorTitle}>{t('DECK_CUSTOMIZE_LAYOUT')}</span>
                  <button
                    type="button"
                    className={styles.layoutEditorHide}
                    onClick={() => setLayoutEditorCollapsed(true)}
                  >
                    {t('DECK_CUSTOMIZE_LAYOUT_HIDE')}
                  </button>
                </div>
                <div className={styles.layoutEditorRow}>
                  <span className={styles.layoutEditorLabel}>{t('DECK_CUSTOMIZE_LAYOUT_SELECT')}</span>
                  {(['box', 'sleeve', 'coin', 'playmat'] as LayoutPropId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={`${styles.layoutChip}${selectedProp === id ? ` ${styles.layoutChipActive}` : ''}`}
                      onClick={() => setSelectedProp(id)}
                    >
                      {id}
                    </button>
                  ))}
                </div>
                <div className={styles.layoutEditorRow}>
                  <span className={styles.layoutEditorLabel}>{t('DECK_CUSTOMIZE_LAYOUT_GIZMO')}</span>
                  {(
                    [
                      ['translate', t('DECK_CUSTOMIZE_LAYOUT_MOVE')],
                      ['rotate', t('DECK_CUSTOMIZE_LAYOUT_ROTATE')],
                      ['scale', t('DECK_CUSTOMIZE_LAYOUT_SCALE')],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      className={`${styles.layoutChip}${transformMode === mode ? ` ${styles.layoutChipActive}` : ''}`}
                      onClick={() => setTransformMode(mode)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className={styles.layoutHint}>{t('DECK_CUSTOMIZE_LAYOUT_HINT')}</p>
                <div className={styles.layoutEditorActions}>
                  <ShellButton variant="ghost" onClick={() => void copyLayout()}>
                    {t('DECK_CUSTOMIZE_LAYOUT_COPY')}
                  </ShellButton>
                  <ShellButton variant="ghost" onClick={resetLayout}>
                    {t('DECK_CUSTOMIZE_LAYOUT_RESET_BTN')}
                  </ShellButton>
                </div>
                <pre className={styles.layoutLive}>{layoutToClipboardJson(layout)}</pre>
                <label className={styles.layoutEditorLabel} htmlFor="layout-paste">
                  {t('DECK_CUSTOMIZE_LAYOUT_PASTE_LABEL')}
                </label>
                <textarea
                  id="layout-paste"
                  className={styles.layoutPaste}
                  value={pasteDraft}
                  onChange={(e) => setPasteDraft(e.target.value)}
                  placeholder={t('DECK_CUSTOMIZE_LAYOUT_PASTE_PLACEHOLDER')}
                  spellCheck={false}
                  aria-label={t('DECK_CUSTOMIZE_LAYOUT_PASTE_LABEL')}
                />
                <ShellButton variant="ghost" onClick={applyPastedLayout}>
                  {t('DECK_CUSTOMIZE_LAYOUT_APPLY_PASTE')}
                </ShellButton>
              </div>
            )
          ) : null}

          {boxTextureUrl || sleevePreviewUrl || coinPreviewUrl || playmatPreviewUrl ? (
            <Canvas
              className={styles.canvas}
              camera={{
                position: layout.camera.position,
                fov: layout.camera.fov,
                near: 0.1,
                far: 100,
              }}
              gl={{ antialias: true, alpha: true }}
            >
              <color attach="background" args={['#0a1628']} />
              <CustomizePreviewScene
                mode={previewMode}
                focus={previewFocus}
                boxTextureUrl={boxTextureUrl}
                sleeveTextureUrl={sleevePreviewUrl}
                coinTextureUrl={coinPreviewUrl}
                playmatTextureUrl={playmatPreviewUrl}
                layout={layout}
                editLayout={editLayout}
                selectedProp={selectedProp}
                transformMode={transformMode}
                orbitEnabled={orbitEnabled}
                onOrbitEnabledChange={setOrbitEnabled}
                onSelectProp={setSelectedProp}
                onPropTransform={onPropTransform}
                onCameraChange={onCameraChange}
              />
            </Canvas>
          ) : (
            <p className={styles.muted}>{t('DECK_CUSTOMIZE_EMPTY')}</p>
          )}

          <div className={styles.currentlyShowing}>
            <h2 className={styles.currentlyLabel}>{t('DECK_CUSTOMIZE_SHOWING')}</h2>
            <p>
              {t('DECK_CUSTOMIZE_TAB_SLEEVES')}:{' '}
              <strong>{selectedSleeve?.name ?? t('DECK_CUSTOMIZE_DEFAULT_CARDBACK')}</strong>
            </p>
            <p>
              {t('DECK_CUSTOMIZE_TAB_BOXES')}:{' '}
              <strong>{selectedBox?.name ?? t('DECK_CUSTOMIZE_NONE')}</strong>
            </p>
            <p>
              {t('DECK_CUSTOMIZE_TAB_COINS')}:{' '}
              <strong>{selectedCoin?.name ?? 'Twinleaf'}</strong>
            </p>
            <p>
              {t('DECK_CUSTOMIZE_TAB_PLAYMATS')}:{' '}
              <strong>{selectedPlaymat?.name ?? 'Twinleaf'}</strong>
            </p>
          </div>
        </div>
      </div>

      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <h2 className={styles.sidebarTitle}>{t('DECK_CUSTOMIZE_TITLE')}</h2>
          {tab !== 'archetypes' ? (
            <div className={styles.sortWrap}>
              <select
                className={styles.sortSelect}
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label={t('DECK_CUSTOMIZE_SORT')}
              >
                <option value="default">{t('DECK_CUSTOMIZE_SORT_DEFAULT')}</option>
                <option value="name_asc">{t('DECK_CUSTOMIZE_SORT_ASC')}</option>
                <option value="name_desc">{t('DECK_CUSTOMIZE_SORT_DESC')}</option>
              </select>
            </div>
          ) : null}
        </div>

        <LiveTabList className={styles.tabs} aria-label={t('DECK_CUSTOMIZE_TITLE')}>
          <LiveTabPill active={tab === 'deck_boxes'} onClick={() => setTab('deck_boxes')}>
            <span className={styles.tabLabel}>
              <IconDeckBox className={styles.tabIcon} />
              {t('DECK_CUSTOMIZE_TAB_BOXES')}
            </span>
          </LiveTabPill>
          <LiveTabPill active={tab === 'sleeves'} onClick={() => setTab('sleeves')}>
            <span className={styles.tabLabel}>
              <IconSleeve className={styles.tabIcon} />
              {t('DECK_CUSTOMIZE_TAB_SLEEVES')}
            </span>
          </LiveTabPill>
          <LiveTabPill active={tab === 'coins'} onClick={() => setTab('coins')}>
            <span className={styles.tabLabel}>
              <IconCoin className={styles.tabIcon} />
              {t('DECK_CUSTOMIZE_TAB_COINS')}
            </span>
          </LiveTabPill>
          <LiveTabPill active={tab === 'playmats'} onClick={() => setTab('playmats')}>
            <span className={styles.tabLabel}>
              <IconPlaymat className={styles.tabIcon} />
              {t('DECK_CUSTOMIZE_TAB_PLAYMATS')}
            </span>
          </LiveTabPill>
          <LiveTabPill active={tab === 'archetypes'} onClick={() => setTab('archetypes')}>
            <span className={styles.tabLabel}>
              <IconArchetype className={styles.tabIcon} />
              {t('DECK_CUSTOMIZE_TAB_ARCHETYPES')}
            </span>
          </LiveTabPill>
        </LiveTabList>

        {tab === 'deck_boxes' ? (
          <ul className={styles.grid}>
            {sortedBoxes.map((box, i) => {
              const active = box.identifier === (deckBoxIdentifier ?? selectedBox?.identifier);
              const atlas = templateUrl(deckBoxesUrl, box.imagePath, '/deck-boxes/{path}');
              const thumb = boxThumbs[box.identifier] ?? atlas;
              return (
                <li key={box.identifier}>
                  <button
                    type="button"
                    className={`${styles.gridItem}${active ? ` ${styles.gridItemActive}` : ''}`}
                    style={{ '--tile-delay': `${40 + i * 28}ms` } as CSSProperties}
                    onClick={() => setDeckBoxIdentifier(box.identifier)}
                    aria-pressed={active}
                    aria-label={box.name}
                    title={box.name}
                  >
                    <img src={thumb} alt="" className={styles.gridThumb} />
                    <p className={styles.gridName}>{box.name}</p>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : tab === 'sleeves' ? (
          <ul className={styles.grid}>
            <li>
              <button
                type="button"
                className={`${styles.gridItem}${!sleeveIdentifier ? ` ${styles.gridItemActive}` : ''}`}
                style={{ '--tile-delay': '40ms' } as CSSProperties}
                onClick={() => setSleeveIdentifier(undefined)}
                aria-pressed={!sleeveIdentifier}
                aria-label={t('DECK_CUSTOMIZE_DEFAULT_CARDBACK')}
                title={t('DECK_CUSTOMIZE_DEFAULT')}
              >
                <img src={publicAssetUrl('assets/cardback.png')} alt="" className={styles.gridThumb} />
                <p className={styles.gridName}>{t('DECK_CUSTOMIZE_DEFAULT')}</p>
              </button>
            </li>
            {sortedSleeves.map((sleeve, i) => {
              const active = sleeve.identifier === sleeveIdentifier;
              const thumb = templateUrl(sleevesUrl, sleeve.imagePath, '/sleeves/{path}');
              return (
                <li key={sleeve.identifier}>
                  <button
                    type="button"
                    className={`${styles.gridItem}${active ? ` ${styles.gridItemActive}` : ''}`}
                    style={{ '--tile-delay': `${68 + i * 28}ms` } as CSSProperties}
                    onClick={() => setSleeveIdentifier(sleeve.identifier)}
                    aria-pressed={active}
                    aria-label={sleeve.name}
                    title={sleeve.name}
                  >
                    <img src={thumb} alt="" className={styles.gridThumb} />
                    <p className={styles.gridName}>{sleeve.name}</p>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : tab === 'coins' ? (
          <ul className={styles.grid}>
            {sortedCoins.map((coin, i) => {
              const active = coin.identifier === (coinIdentifier ?? selectedCoin?.identifier);
              const thumb = templateUrl(coinsUrl, coin.imagePath, '/coins/{path}');
              return (
                <li key={coin.identifier}>
                  <button
                    type="button"
                    className={`${styles.gridItem}${active ? ` ${styles.gridItemActive}` : ''}`}
                    style={{ '--tile-delay': `${40 + i * 28}ms` } as CSSProperties}
                    onClick={() => setCoinIdentifier(coin.identifier)}
                    aria-pressed={active}
                    aria-label={coin.name}
                    title={coin.name}
                  >
                    <img src={thumb} alt="" className={styles.gridThumb} />
                    <p className={styles.gridName}>{coin.name}</p>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : tab === 'playmats' ? (
          <ul className={styles.grid}>
            {sortedPlaymats.map((playmat, i) => {
              const active = playmat.identifier === (playmatIdentifier ?? selectedPlaymat?.identifier);
              const thumb = templateUrl(playmatsUrl, playmat.imagePath, '/playmats/{path}');
              return (
                <li key={playmat.identifier}>
                  <button
                    type="button"
                    className={`${styles.gridItem}${active ? ` ${styles.gridItemActive}` : ''}`}
                    style={{ '--tile-delay': `${40 + i * 28}ms` } as CSSProperties}
                    onClick={() => setPlaymatIdentifier(playmat.identifier)}
                    aria-pressed={active}
                    aria-label={playmat.name}
                    title={playmat.name}
                  >
                    <img src={thumb} alt="" className={styles.gridThumb} />
                    <p className={styles.gridName}>{playmat.name}</p>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className={styles.archetypePanel}>
            <p className={styles.archetypeHint}>{t('DECK_CUSTOMIZE_ARCHETYPE_HINT')}</p>
            <div className={styles.archetypeSlots}>
              <div
                className={`${styles.archetypeSlot}${manualArchetype1 ? ` ${styles.archetypeSlotFilled}` : ''}`}
              >
                <p className={styles.archetypeSlotLabel}>{t('REACT_ARCHETYPE_SELECT_PRIMARY')}</p>
                <div className={styles.archetypeSlotIcon}>
                  {manualArchetype1 ? (
                    <ArchetypeIcon archetypes={manualArchetype1} scale={2.2} />
                  ) : (
                    <span className={styles.archetypeSlotEmpty}>{t('REACT_ARCHETYPE_SELECT_NONE')}</span>
                  )}
                </div>
                {manualArchetype1 ? (
                  <p className={styles.archetypeSlotName}>{archetypeLabel(manualArchetype1)}</p>
                ) : null}
              </div>
              <div
                className={`${styles.archetypeSlot}${manualArchetype2 ? ` ${styles.archetypeSlotFilled}` : ''}`}
              >
                <p className={styles.archetypeSlotLabel}>{t('REACT_ARCHETYPE_SELECT_SECONDARY')}</p>
                <div className={styles.archetypeSlotIcon}>
                  {manualArchetype2 ? (
                    <ArchetypeIcon archetypes={manualArchetype2} scale={2.2} />
                  ) : (
                    <span className={styles.archetypeSlotEmpty}>{t('REACT_ARCHETYPE_SELECT_NONE')}</span>
                  )}
                </div>
                {manualArchetype2 ? (
                  <p className={styles.archetypeSlotName}>{archetypeLabel(manualArchetype2)}</p>
                ) : null}
              </div>
            </div>
            <p className={styles.archetypeStatus}>
              {manualArchetype1 || manualArchetype2
                ? displayArchetypes.map(archetypeLabel).join(' / ')
                : t('DECK_CUSTOMIZE_ARCHETYPE_AUTO')}
            </p>
            <TwinleafCtaButton
              className={styles.archetypeCta}
              type="button"
              fullWidth
              onClick={() => setArchetypeDialogOpen(true)}
            >
              {t('DECK_CUSTOMIZE_ARCHETYPE_CHANGE')}
            </TwinleafCtaButton>
          </div>
        )}

        <div className={styles.sidebarActions}>
          <TwinleafCtaButton fullWidth disabled={saving} onClick={() => void onSave()}>
            {saving ? t('DECK_CUSTOMIZE_SAVING') : t('DECK_CUSTOMIZE_APPLY')}
          </TwinleafCtaButton>
          <TwinleafCtaButton fullWidth variant="muted" onClick={() => navigate(`/deck/${deckId}`)}>
            {t('DECK_CUSTOMIZE_CANCEL')}
          </TwinleafCtaButton>
        </div>
      </aside>

      <ArchetypeSelectDialog
        open={archetypeDialogOpen}
        onClose={() => setArchetypeDialogOpen(false)}
        initialArchetype1={manualArchetype1}
        initialArchetype2={manualArchetype2}
        onSave={onArchetypeSave}
      />
    </div>
  );
}
