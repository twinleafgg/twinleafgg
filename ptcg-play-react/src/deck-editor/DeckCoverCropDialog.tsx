import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Modal } from '../components/ui/Modal';
import { ShellButton } from '../components/ui/ShellButton';
import {
  COVER_SCALE_MAX,
  COVER_SCALE_MIN,
  coverCropToCssVars,
  DEFAULT_COVER_CROP,
  type DeckCoverCrop,
  clampCoverCrop,
} from './deckCoverCrop';
import styles from './DeckCoverCropDialog.module.css';

export type DeckCoverCropDialogProps = {
  open: boolean;
  imageSrc: string;
  initialCrop?: DeckCoverCrop;
  onClose: () => void;
  onConfirm: (crop: DeckCoverCrop) => void;
};

export function DeckCoverCropDialog({
  open,
  imageSrc,
  initialCrop,
  onClose,
  onConfirm,
}: DeckCoverCropDialogProps) {
  const { t } = useTranslation();
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [crop, setCrop] = useState<DeckCoverCrop>(() => clampCoverCrop(initialCrop ?? DEFAULT_COVER_CROP));
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    setCrop(clampCoverCrop(initialCrop ?? DEFAULT_COVER_CROP));
    setDragging(false);
    dragRef.current = null;
  }, [open, initialCrop, imageSrc]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) {
        return;
      }
      const frame = frameRef.current;
      if (!frame) {
        return;
      }
      frame.setPointerCapture(e.pointerId);
      dragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originX: crop.x,
        originY: crop.y,
      };
      setDragging(true);
    },
    [crop.x, crop.y],
  );

  const onPointerMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const frame = frameRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !frame) {
      return;
    }
    const rect = frame.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }
    const dxPct = ((e.clientX - drag.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - drag.startY) / rect.height) * 100;
    setCrop((prev) =>
      clampCoverCrop({
        ...prev,
        x: drag.originX + dxPct,
        y: drag.originY + dyPct,
      }),
    );
  }, []);

  const endDrag = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) {
      return;
    }
    dragRef.current = null;
    setDragging(false);
    try {
      frameRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // already released
    }
  }, []);

  if (!open) {
    return null;
  }

  const cssVars = coverCropToCssVars(crop) as CSSProperties;

  return createPortal(
    <div className={styles.overlay} onClick={onClose}>
      <Modal
        className={styles.panel}
        aria-labelledby="deck-cover-crop-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="deck-cover-crop-title" className={styles.title}>
          {t('DECK_EDIT_COVER_CROP_TITLE')}
        </h2>
        <p className={styles.hint}>{t('DECK_EDIT_COVER_CROP_HINT')}</p>
        <div
          ref={frameRef}
          className={`${styles.frame}${dragging ? ` ${styles.frameDragging}` : ''}`}
          style={cssVars}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <div className={styles.stage}>
            <img className={styles.coverImg} src={imageSrc} alt="" draggable={false} />
          </div>
        </div>
        <div className={styles.zoomRow}>
          <span className={styles.zoomLabel}>{t('DECK_EDIT_COVER_ZOOM')}</span>
          <input
            className={styles.zoomRange}
            type="range"
            min={COVER_SCALE_MIN}
            max={COVER_SCALE_MAX}
            step={0.05}
            value={crop.scale}
            onChange={(e) => {
              const scale = parseFloat(e.target.value);
              // Re-clamp pan against the new zoom so edges stay reachable.
              setCrop((prev) => clampCoverCrop({ ...prev, scale }));
            }}
            aria-label={t('DECK_EDIT_COVER_ZOOM')}
          />
        </div>
        <div className={styles.actions}>
          <ShellButton type="button" variant="ghost" onClick={onClose}>
            {t('BUTTON_CANCEL')}
          </ShellButton>
          <ShellButton
            type="button"
            variant="primary"
            onClick={() => {
              onConfirm(clampCoverCrop(crop));
            }}
          >
            {t('BUTTON_SAVE')}
          </ShellButton>
        </div>
      </Modal>
    </div>,
    document.body,
  );
}
