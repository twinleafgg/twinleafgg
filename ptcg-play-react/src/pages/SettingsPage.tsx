import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Format } from 'ptcg-server';
import { LivePageShell } from '../components/arena';
import { TwinleafCtaButton } from '../components/ui/TwinleafCtaButton';
import { useSettings } from '../context/SettingsContext';
import {
  BOARD3D_GRAPHICS_TIER_OPTIONS,
  type Board3dGraphicsTier,
} from '../settings/settingsStorage';
import { DECK_FORMAT_OPTIONS } from '../deck-editor/deckFormatOptions';
import { playSfx } from '../sfx';
import { SettingsCardImagesPanel } from './SettingsCardImagesPanel';
import styles from './SettingsPage.module.css';

type SettingsTabId = 'general' | 'graphics' | 'images';

type GraphicsTierKey =
  | 'board3dGraphicsResolution'
  | 'board3dGraphicsShadows'
  | 'board3dGraphicsTextures';

const GRAPHICS_ROWS: { key: GraphicsTierKey; label: string; hintHighest?: string }[] = [
  {
    key: 'board3dGraphicsResolution',
    label: 'Resolution',
    hintHighest: 'Native display resolution (e.g. full 4K on a 4K monitor). May use more GPU.',
  },
  {
    key: 'board3dGraphicsShadows',
    label: 'Shadows',
  },
  {
    key: 'board3dGraphicsTextures',
    label: 'Textures',
  },
];

function ToggleRow({
  label,
  checked,
  onChange,
  last = false,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  last?: boolean;
}) {
  return (
    <div className={`${styles.toggleRow} ${last ? styles.toggleRowLast : ''}`}>
      <span className={styles.toggleLabel}>{label}</span>
      <button
        type="button"
        className={`${styles.toggle} ${checked ? styles.toggleOn : ''}`}
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => {
          playSfx('uiButton');
          onChange(!checked);
        }}
      >
        <span className={styles.toggleKnob} aria-hidden />
      </button>
    </div>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return <div className={styles.panel}>{children}</div>;
}

export function SettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const s = useSettings();

  const [activeTab, setActiveTab] = useState<SettingsTabId>('general');
  const [draft, setDraft] = useState(() => ({
    holoEnabled: s.holoEnabled,
    showCardName: s.showCardName,
    showTags: s.showTags,
    hiddenFormats: [...s.hiddenFormats],
    use3dBoardDefault: s.use3dBoardDefault,
    board2dPerspectiveEnabled: s.board2dPerspectiveEnabled,
    board3dGraphicsResolution: s.board3dGraphicsResolution,
    board3dGraphicsShadows: s.board3dGraphicsShadows,
    board3dGraphicsTextures: s.board3dGraphicsTextures,
    sfxEnabled: s.sfxEnabled,
    debugMarkersEnabled: s.debugMarkersEnabled,
  }));

  function onHiddenFormatsChange(format: Format, isHidden: boolean) {
    setDraft((d) => {
      if (isHidden) {
        if (d.hiddenFormats.includes(format)) {
          return d;
        }
        return { ...d, hiddenFormats: [...d.hiddenFormats, format] };
      }
      return { ...d, hiddenFormats: d.hiddenFormats.filter((f) => f !== format) };
    });
  }

  function isFormatHidden(format: Format): boolean {
    return draft.hiddenFormats.includes(format);
  }

  function setGraphicsTier(key: GraphicsTierKey, tier: Board3dGraphicsTier) {
    setDraft((d) => ({ ...d, [key]: tier }));
  }

  function save() {
    s.commitFromSave({
      holoEnabled: draft.holoEnabled,
      showCardName: draft.showCardName,
      showTags: draft.showTags,
      hiddenFormats: draft.hiddenFormats,
      use3dBoardDefault: draft.use3dBoardDefault,
      board2dPerspectiveEnabled: draft.board2dPerspectiveEnabled,
      board3dGraphicsResolution: draft.board3dGraphicsResolution,
      board3dGraphicsShadows: draft.board3dGraphicsShadows,
      board3dGraphicsTextures: draft.board3dGraphicsTextures,
      sfxEnabled: draft.sfxEnabled,
      debugMarkersEnabled: draft.debugMarkersEnabled,
      sfxVolumePercent: Math.round(s.sfxVolume * 100),
      cardSize: s.cardSize,
      cardTextKerning: s.cardTextKerning,
    });
    navigate(-1);
  }

  const sfxPercent = Math.round(s.sfxVolume * 100);
  const showSaveActions = activeTab === 'general' || activeTab === 'graphics';

  const tabs: { id: SettingsTabId; label: string }[] = [
    { id: 'general', label: 'General' },
    { id: 'graphics', label: 'Graphics' },
    { id: 'images', label: t('PROFILE_CHANGE_CARD_IMAGES') },
  ];

  return (
    <LivePageShell bodyClassName={styles.body}>
      <div className={styles.scroll}>
        <div className={styles.contentWrap}>
          <header className={styles.hero}>
            <p className={styles.eyebrow}>Preferences</p>
            <h1 className={styles.title}>Settings</h1>
          </header>

          <nav className={styles.tabNav} aria-label="Settings">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`${styles.tabPill} ${activeTab === tab.id ? styles.tabPillActive : ''}`}
                onClick={() => {
                  playSfx('uiButton');
                  setActiveTab(tab.id);
                }}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {activeTab === 'general' ? (
            <div className={styles.stack} role="tabpanel">
              <Panel>
                <ToggleRow
                  label="Enable holo effects"
                  checked={draft.holoEnabled}
                  onChange={(next) => setDraft((d) => ({ ...d, holoEnabled: next }))}
                />
                <ToggleRow
                  label="Show card names"
                  checked={draft.showCardName}
                  onChange={(next) => setDraft((d) => ({ ...d, showCardName: next }))}
                />
                <ToggleRow
                  label="Show tags"
                  checked={draft.showTags}
                  onChange={(next) => setDraft((d) => ({ ...d, showTags: next }))}
                />
                <ToggleRow
                  label="Debug markers"
                  checked={draft.debugMarkersEnabled}
                  onChange={(next) => setDraft((d) => ({ ...d, debugMarkersEnabled: next }))}
                />
                <ToggleRow
                  label="Use 2D game board"
                  checked={!draft.use3dBoardDefault}
                  onChange={(next) => setDraft((d) => ({ ...d, use3dBoardDefault: !next }))}
                />
                <ToggleRow
                  label="2D board perspective"
                  checked={draft.board2dPerspectiveEnabled}
                  onChange={(next) => setDraft((d) => ({ ...d, board2dPerspectiveEnabled: next }))}
                />
                <ToggleRow
                  label="Sound effects"
                  checked={draft.sfxEnabled}
                  onChange={(next) => setDraft((d) => ({ ...d, sfxEnabled: next }))}
                  last
                />
              </Panel>

              <Panel>
                <div className={styles.sliderBlock}>
                  <div className={styles.sliderHeader}>
                    <label htmlFor="settings-card-size">Card size</label>
                    <span className={styles.sliderValue}>{s.cardSize}%</span>
                  </div>
                  <input
                    id="settings-card-size"
                    type="range"
                    min={50}
                    max={200}
                    step={10}
                    value={s.cardSize}
                    onChange={(e) => s.setCardSize(parseInt(e.target.value, 10))}
                  />
                </div>
                <div className={styles.sliderBlock}>
                  <div className={styles.sliderHeader}>
                    <label htmlFor="settings-kerning">Card text kerning</label>
                    <span className={styles.sliderValue}>{s.cardTextKerning.toFixed(1)}px</span>
                  </div>
                  <input
                    id="settings-kerning"
                    type="range"
                    min={-2}
                    max={4}
                    step={0.1}
                    value={s.cardTextKerning}
                    onChange={(e) => s.setCardTextKerning(parseFloat(e.target.value))}
                  />
                </div>
                <div className={`${styles.sliderBlock} ${styles.sliderBlockLast}`}>
                  <div className={styles.sliderHeader}>
                    <label htmlFor="settings-sfx-vol">Sound effects volume</label>
                    <span className={styles.sliderValue}>{sfxPercent}%</span>
                  </div>
                  <input
                    id="settings-sfx-vol"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={sfxPercent}
                    onChange={(e) => s.setSfxVolume(parseInt(e.target.value, 10) / 100)}
                  />
                </div>
              </Panel>

              <Panel>
                <div className={styles.sectionHead}>
                  <span className={styles.sectionLabel}>Hidden formats</span>
                  <span className={styles.sectionHint}>Checked formats stay off matchmaking</span>
                </div>
                <div className={styles.formatList}>
                  {DECK_FORMAT_OPTIONS.map(({ value, labelKey }) => {
                    const checked = isFormatHidden(value);
                    return (
                      <label key={value} className={styles.formatRow}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => onHiddenFormatsChange(value, e.target.checked)}
                        />
                        <span>{t(labelKey)}</span>
                      </label>
                    );
                  })}
                </div>
              </Panel>
            </div>
          ) : activeTab === 'graphics' ? (
            <div className={styles.stack} role="tabpanel">
              <p className={styles.graphicsIntro}>
                Adjust each option independently for the 3D game board.
              </p>
              <Panel>
                {GRAPHICS_ROWS.map((row, index) => {
                  const value = draft[row.key];
                  const isLast = index === GRAPHICS_ROWS.length - 1;
                  return (
                    <div
                      key={row.key}
                      className={`${styles.graphicsRow} ${isLast ? styles.graphicsRowLast : ''}`}
                    >
                      <span className={styles.graphicsRowLabel} id={`graphics-${row.key}-label`}>
                        {row.label}
                      </span>
                      <div
                        className={styles.tierGroup}
                        role="group"
                        aria-labelledby={`graphics-${row.key}-label`}
                      >
                        {BOARD3D_GRAPHICS_TIER_OPTIONS.map((opt) => {
                          const active = value === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              className={`${styles.tierButton}${active ? ` ${styles.tierButtonActive}` : ''}`}
                              aria-pressed={active}
                              onClick={() => {
                                playSfx('uiButton');
                                setGraphicsTier(row.key, opt.value);
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      {row.hintHighest && value === 'highest' ? (
                        <p className={styles.hint}>{row.hintHighest}</p>
                      ) : null}
                    </div>
                  );
                })}
              </Panel>
            </div>
          ) : (
            <div className={styles.stack} role="tabpanel">
              <Panel>
                <SettingsCardImagesPanel />
              </Panel>
            </div>
          )}

          {showSaveActions ? (
            <div className={styles.actions}>
              <TwinleafCtaButton
                variant="muted"
                className={styles.actionBtn}
                onClick={() => navigate(-1)}
              >
                {t('BUTTON_CANCEL')}
              </TwinleafCtaButton>
              <TwinleafCtaButton className={styles.actionBtn} onClick={() => save()}>
                {t('BUTTON_SAVE')}
              </TwinleafCtaButton>
            </div>
          ) : null}
        </div>
      </div>
    </LivePageShell>
  );
}
