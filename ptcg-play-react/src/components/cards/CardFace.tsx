import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import type { Card } from 'ptcg-server';
import { useHoloTextureMap } from '../../context/HoloTexturesContext';
import { useOptionalSettings } from '../../context/SettingsContext';
import {
  preloadHoloLayerImages,
  resolveHoloMaskForCard,
} from '../../deck-editor/resolveHoloTextureUrl';
import { CARDBACK_ASSET_URL } from '../../deck-editor/resolveScanUrl';
import { appConfig } from '../../env/config';
import { readClientSettingsSnapshot } from '../../settings/settingsStorage';
import { cn } from '../../utils/cn';
import type { HoloVariant } from './holoVariant';
import { holoMaskUrl } from './holoMaskUrl';
import {
  getProcessedEtchMaskUrl,
  getProcessedFoilMaskUrl,
} from './processFoilLuminanceMask';
import styles from './CardFace.module.css';

export type CardFaceShadow = 'none' | 'deckInDeck';

export type CardFaceProps = {
  src: string;
  /** Used for empty-`src` fallback text and meaningful `alt` when showing an image. */
  name?: string;
  className?: string;
  style?: CSSProperties;
  loading?: 'lazy' | 'eager';
  draggable?: boolean;
  /** Deck library: optional “already in deck” ring — default none. */
  shadow?: CardFaceShadow;
  children?: ReactNode;
  /** When set, overrides holo resolution from `card` (use `null` to force no holo). */
  holoVariant?: HoloVariant | null;
  /** When set, holo variant is derived via Angular-style rules. Ignored if `holoVariant` is provided. */
  card?: Card | null;
  /**
   * When unset, uses `SettingsProvider` or `readClientSettingsSnapshot().holoEnabled`
   * (for use outside the provider).
   */
  holoEnabled?: boolean;
};

export function CardFace({
  src,
  name = '',
  className,
  style,
  loading = 'lazy',
  draggable = false,
  shadow = 'none',
  children,
  holoVariant: holoVariantProp,
  card,
  holoEnabled: holoEnabledProp,
}: CardFaceProps) {
  const showImg = src.trim().length > 0;
  const [displaySrc, setDisplaySrc] = useState(src);

  useEffect(() => {
    setDisplaySrc(src);
  }, [src]);

  const opt = useOptionalSettings();
  const holoEnabled = holoEnabledProp ?? opt?.holoEnabled ?? readClientSettingsSnapshot().holoEnabled;
  const holoMap = useHoloTextureMap();

  const resolvedMask = useMemo(
    () =>
      resolveHoloMaskForCard(
        card,
        holoEnabled,
        holoMap,
        appConfig.apiUrl,
        holoVariantProp !== undefined ? holoVariantProp : undefined,
      ),
    [card, holoEnabled, holoMap, holoVariantProp],
  );

  /** Custom mask: etch (non-white plate) when present, else foil-black. */
  const [customMaskUrl, setCustomMaskUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!resolvedMask?.fromCustomMap) {
      setCustomMaskUrl(null);
      return;
    }

    // Start foil/etch network fetch in parallel with the card scan <img>.
    preloadHoloLayerImages(
      [resolvedMask.url, resolvedMask.etchUrl].filter((u) => Boolean(u?.trim())),
    );

    let cancelled = false;
    const maskPromise = resolvedMask.etchUrl
      ? getProcessedEtchMaskUrl(resolvedMask.etchUrl)
      : getProcessedFoilMaskUrl(resolvedMask.url);
    void maskPromise
      .then((url) => {
        if (!cancelled) {
          setCustomMaskUrl(url);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCustomMaskUrl(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedMask]);

  const showCustomHolo = showImg && resolvedMask?.fromCustomMap === true && customMaskUrl !== null;
  const showBundledHolo =
    showImg && resolvedMask !== null && resolvedMask.fromCustomMap === false;
  // Mount etch as soon as we know the URL so it loads with the scan (hidden until mask ready).
  const etchUrl =
    showImg && resolvedMask?.fromCustomMap === true ? resolvedMask.etchUrl || '' : '';

  const maskStyle = useMemo((): CSSProperties | undefined => {
    if (showCustomHolo && customMaskUrl) {
      const mask = `url('${customMaskUrl}')`;
      return {
        WebkitMaskImage: mask,
        maskImage: mask,
        WebkitMaskSize: '100% 100%',
        maskSize: '100% 100%',
        maskMode: 'alpha',
        WebkitMaskSourceType: 'alpha',
      } as CSSProperties;
    }
    if (showBundledHolo && resolvedMask?.variant) {
      const mask = `url('${holoMaskUrl(resolvedMask.variant)}')`;
      return {
        WebkitMaskImage: mask,
        maskImage: mask,
        WebkitMaskSize: '100% 100%',
        maskSize: '100% 100%',
      };
    }
    return undefined;
  }, [showCustomHolo, showBundledHolo, customMaskUrl, resolvedMask]);

  return (
    <div className={cn(styles.root, className)} style={style}>
      <div
        className={cn(
          styles.inner,
          shadow === 'deckInDeck' && styles.innerInDeckRing,
          // Bundled EX only — custom foil maps must not get the full-face rim wash.
          showBundledHolo && styles.innerHolo,
        )}
      >
        {showImg ? (
          <img
            src={displaySrc}
            alt=""
            loading={loading}
            decoding="async"
            draggable={draggable}
            referrerPolicy="no-referrer"
            className={styles.img}
            onError={() => {
              if (displaySrc !== CARDBACK_ASSET_URL) {
                setDisplaySrc(CARDBACK_ASSET_URL);
              }
            }}
          />
        ) : (
          <div className={styles.fallback}>{name || '—'}</div>
        )}
        {etchUrl ? (
          <img
            src={etchUrl}
            alt=""
            loading={loading}
            decoding="async"
            draggable={false}
            referrerPolicy="no-referrer"
            className={cn(styles.holoEtch, !showCustomHolo && styles.holoEtchPending)}
            style={maskStyle}
          />
        ) : null}
        {showCustomHolo || showBundledHolo ? (
          <div
            className={cn(
              styles.holoOverlay,
              showCustomHolo && styles.holoOverlayCustom,
            )}
            style={maskStyle}
          />
        ) : null}
        {children}
      </div>
    </div>
  );
}
