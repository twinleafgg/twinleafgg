import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  adminGetSeasonRewards,
  adminReplaceSeasonRewards,
  adminUpdateSeason,
} from '../../api/battlePassAdminApi';
import { adminListAvatars } from '../../api/avatarCatalogApi';
import { adminListSleeves } from '../../api/sleeveAdminApi';
import { adminListDeckBoxes } from '../../api/deckBoxAdminApi';
import { adminListCoins } from '../../api/coinAdminApi';
import { ApiError } from '../../api/apiError';
import { ShellButton } from '../../components/ui/ShellButton';
import { TwinleafCtaButton } from '../../components/ui/TwinleafCtaButton';
import { useSnackbar } from '../../context/SnackbarContext';
import type {
  AvatarCatalogItem,
  BattlePassReward,
  BattlePassSeason,
  BattlePassSeasonStatus,
  CoinCatalogItem,
  DeckBoxCatalogItem,
  SleeveCatalogItem,
} from '../../types/battlePass';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { AdminPageShell } from './AdminPageShell';
import styles from './AdminPages.module.css';

type RewardCatalogType = 'avatar' | 'sleeve' | 'deck_box' | 'coin';

type DraftReward = {
  key: string;
  level: number;
  type: RewardCatalogType;
  item: string;
  name: string;
};

function toDraft(rewards: BattlePassReward[]): DraftReward[] {
  return rewards.map((r, i) => {
    const type: RewardCatalogType =
      r.type === 'sleeve'
        ? 'sleeve'
        : r.type === 'deck_box'
          ? 'deck_box'
          : r.type === 'coin'
            ? 'coin'
            : 'avatar';
    return {
      key: `${r.id ?? i}-${r.item}`,
      level: r.level,
      type,
      item: r.item,
      name: r.name,
    };
  });
}

export function AdminBattlePassEditorPage() {
  const { seasonId = '' } = useParams();
  const { showSnackbar } = useSnackbar();
  const [season, setSeason] = useState<BattlePassSeason | null>(null);
  const [rewards, setRewards] = useState<DraftReward[]>([]);
  const [avatars, setAvatars] = useState<AvatarCatalogItem[]>([]);
  const [sleeves, setSleeves] = useState<SleeveCatalogItem[]>([]);
  const [deckBoxes, setDeckBoxes] = useState<DeckBoxCatalogItem[]>([]);
  const [coins, setCoins] = useState<CoinCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingMeta, setSavingMeta] = useState(false);
  const [savingRewards, setSavingRewards] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [seasonRes, avatarRes, sleeveRes, deckBoxRes, coinRes] = await Promise.all([
        adminGetSeasonRewards(seasonId),
        adminListAvatars(),
        adminListSleeves(),
        adminListDeckBoxes(),
        adminListCoins(),
      ]);
      setSeason(seasonRes.season);
      setRewards(toDraft(seasonRes.rewards));
      setAvatars(avatarRes.avatars);
      setSleeves(sleeveRes.sleeves);
      setDeckBoxes(deckBoxRes.deckBoxes);
      setCoins(coinRes.coins);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load season');
    } finally {
      setLoading(false);
    }
  }, [seasonId]);

  useEffect(() => {
    void load();
  }, [load]);

  const catalogOptions = useMemo(() => {
    return {
      avatar: avatars,
      sleeve: sleeves,
      deck_box: deckBoxes,
      coin: coins,
    };
  }, [avatars, sleeves, deckBoxes, coins]);

  function previewUrl(type: RewardCatalogType, itemId: string): string {
    if (type === 'avatar') {
      const hit = avatars.find((a) => a.identifier === itemId);
      return resolveAssetUrl(hit?.imageUrl);
    }
    if (type === 'deck_box') {
      const hit = deckBoxes.find((b) => b.identifier === itemId);
      return resolveAssetUrl(hit?.imageUrl);
    }
    if (type === 'coin') {
      const hit = coins.find((c) => c.identifier === itemId);
      return resolveAssetUrl(hit?.imageUrl);
    }
    const hit = sleeves.find((s) => s.identifier === itemId);
    return resolveAssetUrl(hit?.imageUrl);
  }

  function firstCatalogItem(type: RewardCatalogType) {
    if (type === 'avatar') return avatars[0];
    if (type === 'deck_box') return deckBoxes[0];
    if (type === 'coin') return coins[0];
    return sleeves[0];
  }

  async function saveMeta() {
    if (!season) return;
    setSavingMeta(true);
    try {
      const res = await adminUpdateSeason(season.seasonId, {
        name: season.name,
        startDate: String(season.startDate).slice(0, 10),
        endDate: season.endDate ? String(season.endDate).slice(0, 10) : null,
        status: (season.status ?? 'draft') as BattlePassSeasonStatus,
        maxLevel: season.maxLevel,
        baseXpPerLevel: season.baseXpPerLevel ?? 1000,
        xpIncreasePerLevel: season.xpIncreasePerLevel ?? 0,
      });
      setSeason(res.season);
      showSnackbar('Season saved');
    } catch (e) {
      showSnackbar(e instanceof ApiError ? e.message : 'Save failed', { variant: 'error' });
    } finally {
      setSavingMeta(false);
    }
  }

  async function saveRewards() {
    setSavingRewards(true);
    try {
      const payload = rewards.map((r, i) => ({
        level: r.level,
        type: r.type,
        item: r.item,
        name: r.name || r.item,
        sortOrder: i,
      }));
      const res = await adminReplaceSeasonRewards(seasonId, payload);
      setRewards(toDraft(res.rewards));
      showSnackbar('Reward track saved');
    } catch (e) {
      showSnackbar(e instanceof ApiError ? e.message : 'Reward save failed', { variant: 'error' });
    } finally {
      setSavingRewards(false);
    }
  }

  function addReward() {
    setRewards((rows) => [
      ...rows,
      {
        key: `new-${Date.now()}`,
        level: (rows[rows.length - 1]?.level ?? 0) + 1,
        type: 'avatar',
        item: avatars[0]?.identifier ?? '',
        name: avatars[0]?.name ?? '',
      },
    ]);
  }

  if (loading) {
    return (
      <AdminPageShell title="Edit season" sub="Loading season…">
        <p className={styles.loading}>Loading season…</p>
      </AdminPageShell>
    );
  }

  if (!season) {
    return (
      <AdminPageShell
        title="Edit season"
        sub={error ?? 'Season not found'}
        backHref="/admin/battle-pass"
        backLabel="Back to list"
      >
        <p className={`tl-alert ${styles.error}`}>{error ?? 'Season not found'}</p>
      </AdminPageShell>
    );
  }

  return (
    <AdminPageShell
      title="Edit season"
      sub={<code>{season.seasonId}</code>}
      backHref="/admin/battle-pass"
      backLabel="Back to list"
      actions={
        <button
          type="button"
          className={styles.heroAction}
          disabled={savingMeta}
          onClick={() => void saveMeta()}
        >
          {savingMeta ? 'Saving…' : 'Save season'}
        </button>
      }
    >
      {error ? <p className={`tl-alert ${styles.error}`}>{error}</p> : null}

      <div className={styles.panel}>
        <div className={styles.formGrid}>
          <div className={styles.field}>
            <label htmlFor="edit-name">Name</label>
            <input
              id="edit-name"
              value={season.name}
              onChange={(e) => setSeason({ ...season, name: e.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="edit-start">Start date</label>
            <input
              id="edit-start"
              type="date"
              value={String(season.startDate).slice(0, 10)}
              onChange={(e) => setSeason({ ...season, startDate: e.target.value })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="edit-end">End date</label>
            <input
              id="edit-end"
              type="date"
              value={season.endDate ? String(season.endDate).slice(0, 10) : ''}
              onChange={(e) => setSeason({ ...season, endDate: e.target.value || null })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="edit-status">Status</label>
            <select
              id="edit-status"
              value={season.status ?? 'draft'}
              onChange={(e) =>
                setSeason({ ...season, status: e.target.value as BattlePassSeasonStatus })
              }
            >
              <option value="draft">draft</option>
              <option value="published">published</option>
              <option value="archived">archived</option>
            </select>
          </div>
          <div className={styles.field}>
            <label htmlFor="edit-max">Max level</label>
            <input
              id="edit-max"
              type="number"
              value={season.maxLevel}
              onChange={(e) => setSeason({ ...season, maxLevel: Number(e.target.value) || 1 })}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="edit-base-xp">Base XP / level</label>
            <input
              id="edit-base-xp"
              type="number"
              value={season.baseXpPerLevel ?? 1000}
              onChange={(e) =>
                setSeason({ ...season, baseXpPerLevel: Number(e.target.value) || 0 })
              }
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="edit-xp-inc">XP increase / level</label>
            <input
              id="edit-xp-inc"
              type="number"
              value={season.xpIncreasePerLevel ?? 0}
              onChange={(e) =>
                setSeason({ ...season, xpIncreasePerLevel: Number(e.target.value) || 0 })
              }
            />
          </div>
        </div>
      </div>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Reward track</h2>
        <p className={styles.muted}>
          Avatars, sleeves, deck boxes, and coins. Save replaces the full track.
        </p>

        {rewards.map((row, index) => {
          const options = catalogOptions[row.type];
          const preview = previewUrl(row.type, row.item);
          return (
            <div key={row.key} className={styles.rewardRow}>
              <div className={styles.field}>
                <label>Level</label>
                <input
                  type="number"
                  min={1}
                  value={row.level}
                  onChange={(e) => {
                    const level = Number(e.target.value) || 1;
                    setRewards((rows) => rows.map((r, i) => (i === index ? { ...r, level } : r)));
                  }}
                />
              </div>
              <div className={styles.field}>
                <label>Type</label>
                <select
                  value={row.type}
                  onChange={(e) => {
                    const type = e.target.value as RewardCatalogType;
                    const first = firstCatalogItem(type);
                    setRewards((rows) =>
                      rows.map((r, i) =>
                        i === index
                          ? {
                              ...r,
                              type,
                              item: first?.identifier ?? '',
                              name: first?.name ?? '',
                            }
                          : r
                      )
                    );
                  }}
                >
                  <option value="avatar">avatar</option>
                  <option value="sleeve">sleeve</option>
                  <option value="deck_box">deck_box</option>
                  <option value="coin">coin</option>
                </select>
              </div>
              <div className={styles.field}>
                <label>Catalog item</label>
                <select
                  value={row.item}
                  onChange={(e) => {
                    const item = e.target.value;
                    const hit = options.find((o) => o.identifier === item);
                    setRewards((rows) =>
                      rows.map((r, i) =>
                        i === index ? { ...r, item, name: hit?.name ?? r.name } : r
                      )
                    );
                  }}
                >
                  <option value="">Select…</option>
                  {options.map((o) => (
                    <option key={o.identifier} value={o.identifier}>
                      {o.name} ({o.identifier})
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label>Display name</label>
                <input
                  value={row.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setRewards((rows) => rows.map((r, i) => (i === index ? { ...r, name } : r)));
                  }}
                />
              </div>
              <div className={styles.catalogActions}>
                {preview ? <img src={preview} alt="" className={styles.rewardPreview} /> : null}
                <ShellButton
                  variant="ghost"
                  onClick={() => setRewards((rows) => rows.filter((_, i) => i !== index))}
                >
                  Remove
                </ShellButton>
              </div>
            </div>
          );
        })}

        <div className={styles.toolbar}>
          <TwinleafCtaButton variant="muted" onClick={addReward}>
            Add reward
          </TwinleafCtaButton>
          <TwinleafCtaButton disabled={savingRewards} onClick={() => void saveRewards()}>
            {savingRewards ? 'Saving…' : 'Save rewards'}
          </TwinleafCtaButton>
        </div>
      </section>
    </AdminPageShell>
  );
}
