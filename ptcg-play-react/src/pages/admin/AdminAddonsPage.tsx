import { useEffect, useState } from 'react';
import {
  adminCreateAddon,
  adminDeleteAddon,
  adminListAddons,
  adminUpdateAddon,
  adminUploadAddonImage,
} from '../../api/addonAdminApi';
import { ApiError } from '../../api/apiError';
import { Modal } from '../../components/ui/Modal';
import { CheckboxField } from '../../components/ui/CheckboxField';
import { ShellButton } from '../../components/ui/ShellButton';
import { TwinleafCtaButton } from '../../components/ui/TwinleafCtaButton';
import { useSnackbar } from '../../context/SnackbarContext';
import type { AddonCatalogItem, AddonType } from '../../types/addons';
import { resolveAddonCoverUrl } from '../../utils/assetUrl';
import { AdminPageShell } from './AdminPageShell';
import styles from './AdminPages.module.css';

type AddonForm = {
  identifier: string;
  name: string;
  description: string;
  type: AddonType;
  jsonUrl: string;
  imagePath: string;
  isPublished: boolean;
  sortOrder: number;
};

const emptyForm: AddonForm = {
  identifier: '',
  name: '',
  description: '',
  type: 'card_images',
  jsonUrl: '',
  imagePath: '',
  isPublished: false,
  sortOrder: 0,
};

function typeLabel(type: AddonType): string {
  switch (type) {
    case 'card_images':
      return 'Card Images JSON URL';
    case 'nightly_images':
      return 'Nightly Images JSON URL';
    case 'holo_textures':
      return 'Holo Textures JSON URL';
    case 'sleeves':
      return 'Sleeves JSON URL';
    case 'deck_boxes':
      return 'Deck Boxes JSON URL';
    case 'coins':
      return 'Coins JSON URL';
    case 'playmats':
      return 'Playmats JSON URL';
    default:
      return type;
  }
}

export function AdminAddonsPage() {
  const { showSnackbar } = useSnackbar();
  const [addons, setAddons] = useState<AddonCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AddonCatalogItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<AddonForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await adminListAddons();
      setAddons(res.addons);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load add-ons');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setCreating(true);
  }

  function openEdit(addon: AddonCatalogItem) {
    setCreating(false);
    setEditing(addon);
    setForm({
      identifier: addon.identifier,
      name: addon.name,
      description: addon.description || '',
      type: addon.type,
      jsonUrl: addon.jsonUrl,
      imagePath: addon.imagePath || '',
      isPublished: !!addon.isPublished,
      sortOrder: addon.sortOrder,
    });
  }

  async function onUpload(file: File | null) {
    if (!file) return;
    setUploading(true);
    try {
      const res = await adminUploadAddonImage(file);
      setForm((f) => ({ ...f, imagePath: res.imagePath }));
      showSnackbar('Image uploaded');
    } catch (e) {
      showSnackbar(e instanceof ApiError ? e.message : 'Upload failed', { variant: 'error' });
    } finally {
      setUploading(false);
    }
  }

  async function onSave() {
    setSaving(true);
    try {
      if (editing) {
        await adminUpdateAddon(editing.id, form);
        showSnackbar('Add-on updated');
      } else {
        await adminCreateAddon(form);
        showSnackbar('Add-on created');
      }
      setEditing(null);
      setCreating(false);
      await load();
    } catch (e) {
      showSnackbar(e instanceof ApiError ? e.message : 'Save failed', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(addon: AddonCatalogItem) {
    if (!window.confirm(`Delete add-on ${addon.identifier}?`)) return;
    try {
      await adminDeleteAddon(addon.id);
      showSnackbar('Add-on deleted');
      await load();
    } catch (e) {
      showSnackbar(e instanceof ApiError ? e.message : 'Delete failed', { variant: 'error' });
    }
  }

  const showModal = creating || editing != null;

  return (
    <AdminPageShell
      title="Add-Ons"
      sub="Create installable add-ons that replace card, nightly, or accessory JSON URLs."
      backHref="/admin"
      backLabel="Admin hub"
      actions={
        <button type="button" className={styles.heroAction} onClick={openCreate}>
          Add add-on
        </button>
      }
    >
      {error ? <p className={`tl-alert ${styles.error}`}>{error}</p> : null}
      {loading ? <p className={styles.loading}>Loading…</p> : null}
      {!loading && addons.length === 0 && !error ? (
        <p className={styles.empty}>No add-ons yet.</p>
      ) : null}

      {addons.length > 0 ? (
        <div className={styles.catalogGrid}>
          {addons.map((addon) => (
            <div key={addon.id} className={styles.catalogCard}>
              {addon.imageUrl || addon.imagePath ? (
                <img
                  src={resolveAddonCoverUrl(addon.imageUrl || addon.imagePath)}
                  alt={addon.name}
                  className={styles.catalogPreview}
                />
              ) : (
                <div className={styles.catalogPreview} aria-hidden />
              )}
              <div className={styles.catalogMeta}>
                <strong>{addon.name}</strong>
                <span>
                  <code>{addon.identifier}</code>
                </span>
                <span className={styles.muted}>
                  {typeLabel(addon.type)}
                  {addon.isPublished ? ' · Published' : ' · Draft'}
                </span>
              </div>
              <div className={styles.catalogActions}>
                <ShellButton variant="ghost" onClick={() => openEdit(addon)}>
                  Edit
                </ShellButton>
                <ShellButton variant="ghost" onClick={() => void onDelete(addon)}>
                  Delete
                </ShellButton>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {showModal ? (
        <div className={styles.modalOverlay}>
          <Modal className={styles.modalPanel}>
            <h2>{editing ? 'Edit add-on' : 'Add add-on'}</h2>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label htmlFor="ao-id">Identifier</label>
                <input
                  id="ao-id"
                  value={form.identifier}
                  onChange={(e) => setForm((f) => ({ ...f, identifier: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="ao-name">Name</label>
                <input
                  id="ao-name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="ao-type">Type</label>
                <select
                  id="ao-type"
                  value={form.type}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, type: e.target.value as AddonType }))
                  }
                >
                  <option value="card_images">Card Images JSON URL</option>
                  <option value="nightly_images">Nightly Images JSON URL</option>
                  <option value="holo_textures">Holo Textures JSON URL</option>
                  <option value="sleeves">Sleeves JSON URL</option>
                  <option value="deck_boxes">Deck Boxes JSON URL</option>
                  <option value="coins">Coins JSON URL</option>
                  <option value="playmats">Playmats JSON URL</option>
                </select>
              </div>
              <div className={styles.field}>
                <label htmlFor="ao-json">JSON URL</label>
                <input
                  id="ao-json"
                  value={form.jsonUrl}
                  onChange={(e) => setForm((f) => ({ ...f, jsonUrl: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="ao-desc">Description</label>
                <input
                  id="ao-desc"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="ao-path">Cover image URL or path</label>
                <input
                  id="ao-path"
                  placeholder="https://… or uploaded filename"
                  value={form.imagePath}
                  onChange={(e) => setForm((f) => ({ ...f, imagePath: e.target.value }))}
                />
                {form.imagePath.trim() ? (
                  <img
                    src={resolveAddonCoverUrl(form.imagePath)}
                    alt=""
                    className={styles.catalogPreview}
                    style={{ marginTop: 8, maxHeight: 120, objectFit: 'cover' }}
                  />
                ) : null}
              </div>
              <div className={styles.field}>
                <label htmlFor="ao-sort">Sort order</label>
                <input
                  id="ao-sort"
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, sortOrder: Number(e.target.value) || 0 }))
                  }
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="ao-upload">Upload cover</label>
                <input
                  id="ao-upload"
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={(e) => void onUpload(e.target.files?.[0] ?? null)}
                />
              </div>
              <CheckboxField
                checked={form.isPublished}
                onChange={(e) => setForm((f) => ({ ...f, isPublished: e.target.checked }))}
              >
                Published (visible to users)
              </CheckboxField>
            </div>
            <div className={styles.toolbar}>
              <TwinleafCtaButton
                disabled={
                  saving ||
                  !form.identifier.trim() ||
                  !form.name.trim() ||
                  !form.jsonUrl.trim()
                }
                onClick={() => void onSave()}
              >
                {saving ? 'Saving…' : 'Save'}
              </TwinleafCtaButton>
              <TwinleafCtaButton
                variant="muted"
                onClick={() => {
                  setCreating(false);
                  setEditing(null);
                }}
              >
                Cancel
              </TwinleafCtaButton>
            </div>
          </Modal>
        </div>
      ) : null}
    </AdminPageShell>
  );
}
