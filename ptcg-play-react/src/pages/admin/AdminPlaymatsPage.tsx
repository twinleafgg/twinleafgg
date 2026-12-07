import { useEffect, useState } from 'react';
import {
  adminCreatePlaymat,
  adminDeletePlaymat,
  adminListPlaymats,
  adminUpdatePlaymat,
  adminUploadPlaymatImage,
} from '../../api/playmatAdminApi';
import { ApiError } from '../../api/apiError';
import { Modal } from '../../components/ui/Modal';
import { CheckboxField } from '../../components/ui/CheckboxField';
import { ShellButton } from '../../components/ui/ShellButton';
import { TwinleafCtaButton } from '../../components/ui/TwinleafCtaButton';
import { useSnackbar } from '../../context/SnackbarContext';
import type { PlaymatCatalogItem } from '../../types/battlePass';
import { resolveAssetUrl } from '../../utils/assetUrl';
import { AdminPageShell } from './AdminPageShell';
import styles from './AdminPages.module.css';

type PlaymatForm = {
  identifier: string;
  name: string;
  imagePath: string;
  isDefault: boolean;
  requiresUnlock: boolean;
  sortOrder: number;
};

const emptyForm: PlaymatForm = {
  identifier: '',
  name: '',
  imagePath: '',
  isDefault: false,
  requiresUnlock: true,
  sortOrder: 0,
};

export function AdminPlaymatsPage() {
  const { showSnackbar } = useSnackbar();
  const [playmats, setPlaymats] = useState<PlaymatCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<PlaymatCatalogItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<PlaymatForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await adminListPlaymats();
      setPlaymats(res.playmats);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Failed to load playmats');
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

  function openEdit(playmat: PlaymatCatalogItem) {
    setCreating(false);
    setEditing(playmat);
    setForm({
      identifier: playmat.identifier,
      name: playmat.name,
      imagePath: playmat.imagePath,
      isDefault: playmat.isDefault,
      requiresUnlock: playmat.requiresUnlock,
      sortOrder: playmat.sortOrder,
    });
  }

  async function onUpload(file: File | null) {
    if (!file) return;
    setUploading(true);
    try {
      const res = await adminUploadPlaymatImage(file);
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
        await adminUpdatePlaymat(editing.id, form);
        showSnackbar('Playmat updated');
      } else {
        await adminCreatePlaymat(form);
        showSnackbar('Playmat created');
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

  async function onDelete(playmat: PlaymatCatalogItem) {
    if (!window.confirm(`Delete playmat ${playmat.identifier}?`)) return;
    try {
      await adminDeletePlaymat(playmat.id);
      showSnackbar('Playmat deleted');
      await load();
    } catch (e) {
      showSnackbar(e instanceof ApiError ? e.message : 'Delete failed', { variant: 'error' });
    }
  }

  const showModal = creating || editing != null;

  return (
    <AdminPageShell
      title="Playmats"
      sub="Playmat art for the 3D board and Battle Pass rewards. Each seat shows its own equipped mat."
      backHref="/admin"
      backLabel="Admin hub"
      actions={
        <button type="button" className={styles.heroAction} onClick={openCreate}>
          Add playmat
        </button>
      }
    >
      {error ? <p className={`tl-alert ${styles.error}`}>{error}</p> : null}
      {loading ? <p className={styles.loading}>Loading…</p> : null}
      {!loading && playmats.length === 0 && !error ? (
        <p className={styles.empty}>No playmats yet.</p>
      ) : null}

      {playmats.length > 0 ? (
        <div className={styles.catalogGrid}>
          {playmats.map((playmat) => (
            <div key={playmat.id} className={styles.catalogCard}>
              <img
                src={resolveAssetUrl(playmat.imageUrl)}
                alt={playmat.name}
                className={styles.catalogPreview}
              />
              <div className={styles.catalogMeta}>
                <strong>{playmat.name}</strong>
                <span>
                  <code>{playmat.identifier}</code>
                </span>
                <span className={styles.muted}>
                  {playmat.isDefault ? 'Default' : playmat.requiresUnlock ? 'Requires unlock' : 'Open'}
                </span>
              </div>
              <div className={styles.catalogActions}>
                <ShellButton variant="ghost" onClick={() => openEdit(playmat)}>
                  Edit
                </ShellButton>
                <ShellButton variant="ghost" onClick={() => void onDelete(playmat)}>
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
            <h2>{editing ? 'Edit playmat' : 'Add playmat'}</h2>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label htmlFor="playmat-id">Identifier</label>
                <input
                  id="playmat-id"
                  value={form.identifier}
                  onChange={(e) => setForm((f) => ({ ...f, identifier: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="playmat-name">Name</label>
                <input
                  id="playmat-name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="playmat-path">Image path</label>
                <input
                  id="playmat-path"
                  value={form.imagePath}
                  onChange={(e) => setForm((f) => ({ ...f, imagePath: e.target.value }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="playmat-sort">Sort order</label>
                <input
                  id="playmat-sort"
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm((f) => ({ ...f, sortOrder: Number(e.target.value) || 0 }))}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="playmat-upload">Upload image</label>
                <input
                  id="playmat-upload"
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={(e) => void onUpload(e.target.files?.[0] ?? null)}
                />
              </div>
              <CheckboxField
                checked={form.isDefault}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    isDefault: e.target.checked,
                    requiresUnlock: e.target.checked ? false : f.requiresUnlock,
                  }))
                }
              >
                Default (always available)
              </CheckboxField>
              <CheckboxField
                checked={form.requiresUnlock}
                onChange={(e) => setForm((f) => ({ ...f, requiresUnlock: e.target.checked }))}
              >
                Requires Battle Pass unlock
              </CheckboxField>
            </div>
            <div className={styles.toolbar}>
              <TwinleafCtaButton
                disabled={saving || !form.identifier.trim() || !form.name.trim() || !form.imagePath.trim()}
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
