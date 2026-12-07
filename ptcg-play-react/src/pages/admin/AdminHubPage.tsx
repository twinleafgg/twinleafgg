import { Link } from 'react-router-dom';
import { AdminPageShell } from './AdminPageShell';
import styles from './AdminPages.module.css';

const TOOLS = [
  {
    to: '/admin/battle-pass',
    title: 'Battle Pass Seasons',
    description: 'Create seasons, set date ranges, and edit reward tracks.',
  },
  {
    to: '/admin/avatars',
    title: 'Avatars',
    description: 'Upload and manage the global avatar catalog.',
  },
  {
    to: '/admin/sleeves',
    title: 'Sleeves',
    description: 'Upload and manage card sleeves / card backs.',
  },
  {
    to: '/admin/deck-boxes',
    title: 'Deck Boxes',
    description: 'Upload and manage deck box textures for customization.',
  },
  {
    to: '/admin/coins',
    title: 'Coins',
    description: 'Upload and manage coin fronts for flips and Battle Pass rewards.',
  },
  {
    to: '/admin/playmats',
    title: 'Playmats',
    description: 'Upload and manage playmat art for the 3D board and Battle Pass rewards.',
  },
  {
    to: '/admin/addons',
    title: 'Add-Ons',
    description: 'Create installable add-ons that replace card or nightly image JSON URLs.',
  },
] as const;

export function AdminHubPage() {
  return (
    <AdminPageShell
      title="Admin"
      sub="Manage Battle Pass seasons, cosmetic catalogs, and Add-Ons."
    >
      <div className={styles.hubGrid}>
        {TOOLS.map((tool) => (
          <Link key={tool.to} to={tool.to} className={styles.hubCard}>
            <h2>{tool.title}</h2>
            <p>{tool.description}</p>
          </Link>
        ))}
      </div>
    </AdminPageShell>
  );
}
