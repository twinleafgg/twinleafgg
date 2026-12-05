import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { installAddon, listAddons, uninstallAddon } from '../api/addonApi';
import { ApiError } from '../api/apiError';
import { LivePageShell } from '../components/arena';
import { TwinleafCtaButton } from '../components/ui/TwinleafCtaButton';
import { useAccessoriesRefresh } from '../context/AccessoriesContext';
import { useCardImagesRefresh } from '../context/CardImagesContext';
import { useHoloTexturesRefresh } from '../context/HoloTexturesContext';
import { useSnackbar } from '../context/SnackbarContext';
import {
  applyCustomCardImagesUrl,
  applyNightlyCardImagesLocally,
  clearCustomCardImages,
  clearNightlyCardImages,
} from '../settings/cardImagesApply';
import {
  applyHoloTexturesUrl,
  clearHoloTexturesLocally,
} from '../settings/holoTexturesApply';
import {
  RESET_COINS_JSON_URL,
  RESET_DECK_BOXES_JSON_URL,
  RESET_PLAYMATS_JSON_URL,
  RESET_SLEEVES_JSON_URL,
  applyCoinsJsonUrl,
  applyDeckBoxesJsonUrl,
  applyPlaymatsJsonUrl,
  applySleevesJsonUrl,
} from '../settings/accessoriesApply';
import type { AddonCatalogItem, AddonType } from '../types/addons';
import { resolveAddonCoverUrl } from '../utils/assetUrl';
import { playSfx } from '../sfx';
import styles from './AddonsPage.module.css';

function typeLabel(type: AddonType, t: (key: string) => string): string {
  switch (type) {
    case 'card_images':
      return t('ADDONS_TYPE_CARD_IMAGES');
    case 'nightly_images':
      return t('ADDONS_TYPE_NIGHTLY_IMAGES');
    case 'holo_textures':
      return t('ADDONS_TYPE_HOLO_TEXTURES');
    case 'sleeves':
      return t('ADDONS_TYPE_SLEEVES');
    case 'deck_boxes':
      return t('ADDONS_TYPE_DECK_BOXES');
    case 'coins':
      return t('ADDONS_TYPE_COINS');
    case 'playmats':
      return t('ADDONS_TYPE_PLAYMATS');
    default:
      return type;
  }
}

function AddonGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M12 5v14M5 12h14" />
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" opacity="0.45" />
    </svg>
  );
}

export function AddonsPage() {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const refreshCardImages = useCardImagesRefresh();
  const refreshHoloTextures = useHoloTexturesRefresh();
  const refreshAccessories = useAccessoriesRefresh();
  const [addons, setAddons] = useState<AddonCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [uiPhase, setUiPhase] = useState<'boot' | 'enter' | 'ready'>('boot');

  const reveal = uiPhase === 'enter';
  const ready = uiPhase !== 'boot';

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listAddons();
      setAddons(res.addons);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('ADDONS_LOAD_ERROR'));
    } finally {
      setLoading(false);
      setUiPhase((phase) => (phase === 'boot' ? 'enter' : phase));
    }
  }, [t]);

  useEffect(() => {
    playSfx('uiMenuslideLanding');
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (uiPhase !== 'enter') {
      return;
    }
    const id = window.setTimeout(() => setUiPhase('ready'), 720);
    return () => window.clearTimeout(id);
  }, [uiPhase]);

  async function onInstall(addon: AddonCatalogItem) {
    setBusyId(addon.id);
    try {
      const res = await installAddon(addon.id);
      switch (res.type) {
        case 'card_images':
          await applyCustomCardImagesUrl(res.jsonUrl, false);
          refreshCardImages();
          break;
        case 'nightly_images':
          await applyNightlyCardImagesLocally(res.jsonUrl);
          refreshCardImages();
          break;
        case 'holo_textures':
          await applyHoloTexturesUrl(res.jsonUrl, false);
          refreshHoloTextures();
          break;
        case 'sleeves':
          await applySleevesJsonUrl(res.jsonUrl, false);
          refreshAccessories();
          break;
        case 'deck_boxes':
          await applyDeckBoxesJsonUrl(res.jsonUrl, false);
          refreshAccessories();
          break;
        case 'coins':
          await applyCoinsJsonUrl(res.jsonUrl, false);
          refreshAccessories();
          break;
        case 'playmats':
          await applyPlaymatsJsonUrl(res.jsonUrl, false);
          refreshAccessories();
          break;
      }
      showSnackbar(t('ADDONS_INSTALL_SUCCESS'));
      await load();
    } catch (e) {
      showSnackbar(e instanceof ApiError ? e.message : t('ADDONS_INSTALL_ERROR'), {
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function onUninstall(addon: AddonCatalogItem) {
    setBusyId(addon.id);
    try {
      const res = await uninstallAddon(addon.id);
      switch (res.type) {
        case 'card_images':
          clearCustomCardImages();
          refreshCardImages();
          break;
        case 'nightly_images':
          clearNightlyCardImages();
          refreshCardImages();
          break;
        case 'holo_textures':
          clearHoloTexturesLocally();
          refreshHoloTextures();
          break;
        case 'sleeves':
          await applySleevesJsonUrl(RESET_SLEEVES_JSON_URL, false);
          refreshAccessories();
          break;
        case 'deck_boxes':
          await applyDeckBoxesJsonUrl(RESET_DECK_BOXES_JSON_URL, false);
          refreshAccessories();
          break;
        case 'coins':
          await applyCoinsJsonUrl(RESET_COINS_JSON_URL, false);
          refreshAccessories();
          break;
        case 'playmats':
          await applyPlaymatsJsonUrl(RESET_PLAYMATS_JSON_URL, false);
          refreshAccessories();
          break;
      }
      showSnackbar(t('ADDONS_UNINSTALL_SUCCESS'));
      await load();
    } catch (e) {
      showSnackbar(e instanceof ApiError ? e.message : t('ADDONS_UNINSTALL_ERROR'), {
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <LivePageShell bodyClassName={styles.body}>
      <div className={styles.scroll}>
        <div
          className={`${styles.content}${ready ? ` ${styles.ready}` : ''}${reveal ? ` ${styles.reveal}` : ''}`}
        >
          <header className={styles.hero}>
            <div className={styles.heroCopy}>
              <h1 className={styles.title}>{t('MAIN_ADD_ONS')}</h1>
              <p className={styles.sub}>{t('ADDONS_PAGE_SUB')}</p>
            </div>
          </header>

          {error ? <p className={`tl-alert ${styles.error}`}>{error}</p> : null}

          {loading && addons.length === 0 ? (
            <p className={styles.loading}>{t('ADDONS_LOADING')}</p>
          ) : null}

          {!loading && addons.length === 0 && !error ? (
            <p className={styles.empty}>{t('ADDONS_EMPTY')}</p>
          ) : null}

          {addons.length > 0 ? (
            <div className={styles.grid}>
              {addons.map((addon, i) => {
                const busy = busyId === addon.id;
                return (
                  <article
                    key={addon.id}
                    className={`${styles.card}${addon.installed ? ` ${styles.cardInstalled}` : ''}`}
                    style={{ '--addon-delay': `${80 + i * 40}ms` } as CSSProperties}
                  >
                    <div className={styles.media}>
                      <div className={styles.wash} aria-hidden />
                      {addon.imageUrl || addon.imagePath ? (
                        <img
                          className={styles.preview}
                          src={resolveAddonCoverUrl(addon.imageUrl || addon.imagePath)}
                          alt=""
                        />
                      ) : (                        <div className={styles.previewEmpty}>
                          <AddonGlyph />
                        </div>
                      )}
                      {addon.installed ? (
                        <span className={styles.status}>{t('ADDONS_INSTALLED')}</span>
                      ) : null}
                    </div>

                    <div className={styles.bodyPlate}>
                      <h2 className={styles.name}>{addon.name}</h2>
                      <span className={styles.typeBadge}>{typeLabel(addon.type, t)}</span>
                      {addon.description ? (
                        <p className={styles.desc}>{addon.description}</p>
                      ) : null}
                      <div className={styles.actions}>
                        {addon.installed ? (
                          <TwinleafCtaButton
                            fullWidth
                            variant="muted"
                            disabled={busy}
                            onClick={() => void onUninstall(addon)}
                          >
                            {busy ? t('ADDONS_WORKING') : t('ADDONS_UNINSTALL')}
                          </TwinleafCtaButton>
                        ) : (
                          <TwinleafCtaButton
                            fullWidth
                            disabled={busy}
                            onClick={() => void onInstall(addon)}
                          >
                            {busy ? t('ADDONS_WORKING') : t('ADDONS_INSTALL')}
                          </TwinleafCtaButton>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </LivePageShell>
  );
}
