import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getCardImagesUrl,
  getCoinsJsonUrl,
  getDeckBoxesJsonUrl,
  getHoloTexturesUrl,
  getNightlyImagesUrl,
  getPlaymatsJsonUrl,
  getSleevesJsonUrl,
} from '../api/profileApi';
import type { ProfileJsonUrlResponse } from '../types/responses';
import { useAccessoriesRefresh } from '../context/AccessoriesContext';
import { useAuth } from '../context/AuthContext';
import { useCardImagesRefresh } from '../context/CardImagesContext';
import { useHoloTexturesRefresh } from '../context/HoloTexturesContext';
import { useSnackbar } from '../context/SnackbarContext';
import {
  RESET_CARD_IMAGES_JSON_URL,
  applyCustomCardImagesUrl,
  applyNightlyCardImagesUrl,
} from '../settings/cardImagesApply';
import {
  applyHoloTexturesUrl,
  clearHoloTextures,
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
import { TextField } from '../components/ui/TextField';
import styles from './SettingsPage.module.css';

export function SettingsCardImagesPanel() {
  const { t } = useTranslation();
  const { isAuthenticated, user } = useAuth();
  const refreshCardImages = useCardImagesRefresh();
  const refreshHoloTextures = useHoloTexturesRefresh();
  const refreshAccessories = useAccessoriesRefresh();
  const { showSnackbar } = useSnackbar();

  const isAdmin = user?.roleId === 4;

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [jsonUrl, setJsonUrl] = useState('');
  const [holoTexturesJsonUrl, setHoloTexturesJsonUrl] = useState('');
  const [nightlyImagesJsonUrl, setNightlyImagesJsonUrl] = useState('');
  const [sleevesUrl, setSleevesUrl] = useState('');
  const [deckBoxesUrl, setDeckBoxesUrl] = useState('');
  const [coinsUrl, setCoinsUrl] = useState('');
  const [playmatsUrl, setPlaymatsUrl] = useState('');

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      setLoading(true);
      try {
        const requests: Promise<ProfileJsonUrlResponse>[] = [
          getCardImagesUrl().catch(() => ({ ok: false, jsonUrl: '' })),
          getHoloTexturesUrl().catch(() => ({ ok: false, jsonUrl: '' })),
          getSleevesJsonUrl().catch(() => ({ ok: false, jsonUrl: '' })),
          getDeckBoxesJsonUrl().catch(() => ({ ok: false, jsonUrl: '' })),
          getCoinsJsonUrl().catch(() => ({ ok: false, jsonUrl: '' })),
          getPlaymatsJsonUrl().catch(() => ({ ok: false, jsonUrl: '' })),
        ];
        if (isAdmin) {
          requests.push(getNightlyImagesUrl().catch(() => ({ ok: false, jsonUrl: '' })));
        }

        const responses = await Promise.all(requests);
        if (cancelled) {
          return;
        }

        if (responses[0]?.jsonUrl) {
          setJsonUrl(responses[0].jsonUrl);
        }
        if (responses[1]?.jsonUrl) {
          setHoloTexturesJsonUrl(responses[1].jsonUrl);
        }
        setSleevesUrl(responses[2]?.jsonUrl || RESET_SLEEVES_JSON_URL);
        setDeckBoxesUrl(responses[3]?.jsonUrl || RESET_DECK_BOXES_JSON_URL);
        setCoinsUrl(responses[4]?.jsonUrl || RESET_COINS_JSON_URL);
        setPlaymatsUrl(responses[5]?.jsonUrl || RESET_PLAYMATS_JSON_URL);
        if (isAdmin && responses[6]?.jsonUrl) {
          setNightlyImagesJsonUrl(responses[6].jsonUrl);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const onSave = useCallback(async () => {
    if (!jsonUrl.trim()) {
      return;
    }
    setBusy(true);
    try {
      await applyCustomCardImagesUrl(jsonUrl.trim(), isAuthenticated);
      refreshCardImages();
      showSnackbar(t('PROFILE_CHANGE_CARD_IMAGES_SUCCESS'));
    } catch {
      showSnackbar(t('PROFILE_CHANGE_CARD_IMAGES_ERROR', { message: 'Did not work' }), {
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  }, [isAuthenticated, jsonUrl, refreshCardImages, showSnackbar, t]);

  const onReset = useCallback(async () => {
    setBusy(true);
    try {
      await applyCustomCardImagesUrl(RESET_CARD_IMAGES_JSON_URL, isAuthenticated);
      setJsonUrl(RESET_CARD_IMAGES_JSON_URL);
      refreshCardImages();
      showSnackbar(t('PROFILE_RESET_CARD_IMAGES_SUCCESS'));
    } catch {
      showSnackbar(t('PROFILE_RESET_CARD_IMAGES_ERROR', { message: 'Reset failed' }), {
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  }, [isAuthenticated, refreshCardImages, showSnackbar, t]);

  const onSaveHoloTextures = useCallback(async () => {
    if (!holoTexturesJsonUrl.trim()) {
      return;
    }
    setBusy(true);
    try {
      await applyHoloTexturesUrl(holoTexturesJsonUrl.trim(), isAuthenticated);
      refreshHoloTextures();
      showSnackbar(t('PROFILE_CHANGE_HOLO_TEXTURES_SUCCESS'));
    } catch {
      showSnackbar(t('PROFILE_CHANGE_HOLO_TEXTURES_ERROR', { message: 'Did not work' }), {
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  }, [holoTexturesJsonUrl, isAuthenticated, refreshHoloTextures, showSnackbar, t]);

  const onResetHoloTextures = useCallback(async () => {
    setBusy(true);
    try {
      await clearHoloTextures(isAuthenticated);
      setHoloTexturesJsonUrl('');
      refreshHoloTextures();
      showSnackbar(t('PROFILE_RESET_HOLO_TEXTURES_SUCCESS'));
    } catch {
      showSnackbar(t('PROFILE_RESET_HOLO_TEXTURES_ERROR', { message: 'Reset failed' }), {
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  }, [isAuthenticated, refreshHoloTextures, showSnackbar, t]);

  const onSaveNightly = useCallback(async () => {
    if (!nightlyImagesJsonUrl.trim()) {
      return;
    }
    setBusy(true);
    try {
      await applyNightlyCardImagesUrl(nightlyImagesJsonUrl.trim());
      refreshCardImages();
      showSnackbar(t('PROFILE_CHANGE_CARD_IMAGES_SUCCESS'));
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Did not work';
      showSnackbar(t('PROFILE_CHANGE_CARD_IMAGES_ERROR', { message }), { variant: 'error' });
    } finally {
      setBusy(false);
    }
  }, [nightlyImagesJsonUrl, refreshCardImages, showSnackbar, t]);

  const saveAccessory = useCallback(
    async (url: string, apply: (u: string, persist: boolean) => Promise<void>) => {
      if (!url.trim()) {
        return;
      }
      setBusy(true);
      try {
        await apply(url.trim(), isAuthenticated);
        refreshAccessories();
        showSnackbar(t('PROFILE_ACCESSORY_JSON_SAVE_SUCCESS'));
      } catch {
        showSnackbar(t('PROFILE_ACCESSORY_JSON_SAVE_ERROR'), { variant: 'error' });
      } finally {
        setBusy(false);
      }
    },
    [isAuthenticated, refreshAccessories, showSnackbar, t],
  );

  const resetAccessory = useCallback(
    async (
      setUrl: (v: string) => void,
      resetUrl: string,
      apply: (u: string, persist: boolean) => Promise<void>,
    ) => {
      setBusy(true);
      try {
        await apply(resetUrl, isAuthenticated);
        setUrl(resetUrl);
        refreshAccessories();
        showSnackbar(t('PROFILE_ACCESSORY_JSON_RESET_SUCCESS'));
      } catch {
        showSnackbar(t('PROFILE_ACCESSORY_JSON_RESET_ERROR'), { variant: 'error' });
      } finally {
        setBusy(false);
      }
    },
    [isAuthenticated, refreshAccessories, showSnackbar, t],
  );

  const disabled = loading || busy;

  return (
    <div className={styles.imagesPanel}>
      <section className={styles.imagesSection}>
        <h2 className={styles.sectionTitle}>{t('PROFILE_CARD_IMAGES_SECTION')}</h2>
        <p className={styles.hint}>{t('PROFILE_CARD_IMAGES_DESCRIPTION')}</p>
        <TextField
          id="settings-card-images-json-url"
          label={t('LABEL_JSON_URL')}
          type="url"
          value={jsonUrl}
          onChange={(e) => setJsonUrl(e.target.value)}
          disabled={disabled}
          required
        />
      </section>

      {isAdmin ? (
        <section className={styles.imagesSection}>
          <h2 className={styles.sectionTitle}>{t('PROFILE_NIGHTLY_IMAGES_SECTION')}</h2>
          <p className={styles.hint}>{t('PROFILE_NIGHTLY_IMAGES_DESCRIPTION')}</p>
          <TextField
            id="settings-nightly-images-json-url"
            label={t('LABEL_JSON_URL')}
            type="url"
            value={nightlyImagesJsonUrl}
            onChange={(e) => setNightlyImagesJsonUrl(e.target.value)}
            disabled={disabled}
          />
        </section>
      ) : null}

      <div className={styles.imagesActions}>
        <div className={styles.imagesActionsLeft}>
          <button type="button" className={styles.btn} disabled={disabled} onClick={() => void onReset()}>
            {t('PROMPT_RESET')}
          </button>
        </div>
        <div className={styles.imagesActionsRight}>
          <button
            type="button"
            className={styles.btnPrimary}
            disabled={disabled || !jsonUrl.trim()}
            onClick={() => void onSave()}
          >
            {t('BUTTON_SAVE')}
          </button>
          {isAdmin ? (
            <button
              type="button"
              className={styles.btnPrimary}
              disabled={disabled || !nightlyImagesJsonUrl.trim()}
              onClick={() => void onSaveNightly()}
            >
              {t('BUTTON_SAVE_NIGHTLY_IMAGES')}
            </button>
          ) : null}
        </div>
      </div>

      <section className={styles.imagesSection}>
        <h2 className={styles.sectionTitle}>{t('PROFILE_HOLO_TEXTURES_SECTION')}</h2>
        <p className={styles.hint}>{t('PROFILE_HOLO_TEXTURES_DESCRIPTION')}</p>
        <TextField
          id="settings-holo-textures-json-url"
          label={t('LABEL_JSON_URL')}
          type="url"
          value={holoTexturesJsonUrl}
          onChange={(e) => setHoloTexturesJsonUrl(e.target.value)}
          disabled={disabled}
        />
        <div className={styles.imagesActions}>
          <div className={styles.imagesActionsLeft}>
            <button
              type="button"
              className={styles.btn}
              disabled={disabled}
              onClick={() => void onResetHoloTextures()}
            >
              {t('PROMPT_RESET')}
            </button>
          </div>
          <div className={styles.imagesActionsRight}>
            <button
              type="button"
              className={styles.btnPrimary}
              disabled={disabled || !holoTexturesJsonUrl.trim()}
              onClick={() => void onSaveHoloTextures()}
            >
              {t('BUTTON_SAVE')}
            </button>
          </div>
        </div>
      </section>

      <section className={styles.imagesSection}>
        <h2 className={styles.sectionTitle}>{t('PROFILE_ACCESSORIES_SECTION')}</h2>
        <p className={styles.hint}>{t('PROFILE_ACCESSORIES_DESCRIPTION')}</p>

        <AccessoryUrlRow
          id="settings-sleeves-json-url"
          label={t('PROFILE_SLEEVES_JSON_LABEL')}
          value={sleevesUrl}
          disabled={disabled}
          onChange={setSleevesUrl}
          onSave={() => void saveAccessory(sleevesUrl, applySleevesJsonUrl)}
          onReset={() =>
            void resetAccessory(setSleevesUrl, RESET_SLEEVES_JSON_URL, applySleevesJsonUrl)
          }
          saveLabel={t('BUTTON_SAVE')}
          resetLabel={t('PROMPT_RESET')}
        />

        <AccessoryUrlRow
          id="settings-deck-boxes-json-url"
          label={t('PROFILE_DECK_BOXES_JSON_LABEL')}
          value={deckBoxesUrl}
          disabled={disabled}
          onChange={setDeckBoxesUrl}
          onSave={() => void saveAccessory(deckBoxesUrl, applyDeckBoxesJsonUrl)}
          onReset={() =>
            void resetAccessory(setDeckBoxesUrl, RESET_DECK_BOXES_JSON_URL, applyDeckBoxesJsonUrl)
          }
          saveLabel={t('BUTTON_SAVE')}
          resetLabel={t('PROMPT_RESET')}
        />

        <AccessoryUrlRow
          id="settings-coins-json-url"
          label={t('PROFILE_COINS_JSON_LABEL')}
          value={coinsUrl}
          disabled={disabled}
          onChange={setCoinsUrl}
          onSave={() => void saveAccessory(coinsUrl, applyCoinsJsonUrl)}
          onReset={() => void resetAccessory(setCoinsUrl, RESET_COINS_JSON_URL, applyCoinsJsonUrl)}
          saveLabel={t('BUTTON_SAVE')}
          resetLabel={t('PROMPT_RESET')}
        />

        <AccessoryUrlRow
          id="settings-playmats-json-url"
          label={t('PROFILE_PLAYMATS_JSON_LABEL')}
          value={playmatsUrl}
          disabled={disabled}
          onChange={setPlaymatsUrl}
          onSave={() => void saveAccessory(playmatsUrl, applyPlaymatsJsonUrl)}
          onReset={() =>
            void resetAccessory(setPlaymatsUrl, RESET_PLAYMATS_JSON_URL, applyPlaymatsJsonUrl)
          }
          saveLabel={t('BUTTON_SAVE')}
          resetLabel={t('PROMPT_RESET')}
        />
      </section>
    </div>
  );
}

function AccessoryUrlRow({
  id,
  label,
  value,
  disabled,
  onChange,
  onSave,
  onReset,
  saveLabel,
  resetLabel,
}: {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  onChange: (v: string) => void;
  onSave: () => void;
  onReset: () => void;
  saveLabel: string;
  resetLabel: string;
}) {
  return (
    <div className={styles.imagesSection}>
      <TextField
        id={id}
        label={label}
        type="url"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      />
      <div className={styles.imagesActions}>
        <div className={styles.imagesActionsLeft}>
          <button type="button" className={styles.btn} disabled={disabled} onClick={onReset}>
            {resetLabel}
          </button>
        </div>
        <div className={styles.imagesActionsRight}>
          <button
            type="button"
            className={styles.btnPrimary}
            disabled={disabled || !value.trim()}
            onClick={onSave}
          >
            {saveLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
