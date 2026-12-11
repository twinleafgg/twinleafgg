import { useEffect, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LivePageShell } from '../components/arena';
import battleArt from '../assets/home/battle/m7/home.webp';
import decksArt from '../assets/home/decks/decks.png';
import friendsArt from '../assets/home/friends/friends.webp';
import leaderboardArt from '../assets/home/leaderboard/leaderboard.png';
import spectateArt from '../assets/home/spectate/spectate.webp';
import { playSfx } from '../sfx';
import styles from './HomeHubPage.module.css';

function TileIcon({
  kind,
}: {
  kind: 'deck' | 'games' | 'rank' | 'friends' | 'spectate' | 'messages' | 'addons' | 'quests';
}) {
  const common = {
    width: 28,
    height: 28,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    'aria-hidden': true as const,
  };
  switch (kind) {
    case 'deck':
      return (
        <svg {...common}>
          <rect x="5" y="3" width="10" height="14" rx="1.5" />
          <rect x="9" y="5" width="10" height="14" rx="1.5" opacity="0.55" />
        </svg>
      );
    case 'games':
      return (
        <svg {...common}>
          <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" />
          <path d="M4.5 4.5v4h4" />
          <path d="M10 12.5v-4l4 2z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'rank':
      return (
        <svg {...common}>
          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
          <path d="M7 4H4v2a3 3 0 0 0 3 3M17 4h3v2a3 3 0 0 1-3 3" />
        </svg>
      );
    case 'friends':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M3 19c0-3 2.5-5 6-5s6 2 6 5M14 19c.3-2 1.8-3.5 4.5-3.5 1.2 0 2.2.3 3 .8" />
        </svg>
      );
    case 'spectate':
      return (
        <svg {...common}>
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
      );
    case 'messages':
      return (
        <svg {...common}>
          <path d="M4 5h16v11H8l-4 3V5z" />
        </svg>
      );
    case 'addons':
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'quests':
      return (
        <svg {...common}>
          <path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.4l6-.8z" />
        </svg>
      );
  }
}

const TILES = [
  {
    to: '/deck',
    kind: 'deck' as const,
    nameKey: 'DECK_TITLE' as const,
    desc: 'Build and manage decks',
    wash: styles.washDeck,
    art: decksArt,
  },
  {
    to: '/leaderboard',
    kind: 'rank' as const,
    nameKey: 'MAIN_RANKING' as const,
    desc: 'Climb the ladder',
    wash: styles.washRank,
    art: leaderboardArt,
  },
  {
    to: '/challenges?tab=friends',
    kind: 'friends' as const,
    nameKey: 'MAIN_FRIENDS' as const,
    desc: 'Challenge your circle',
    wash: styles.washFriends,
    art: friendsArt,
  },
  {
    to: '/spectate',
    kind: 'spectate' as const,
    nameKey: 'MAIN_SPECTATE' as const,
    desc: 'Watch live games',
    wash: styles.washSpectate,
    art: spectateArt,
  },
  // Quests tile hidden for now
  // {
  //   to: '/quests',
  //   kind: 'quests' as const,
  //   nameKey: 'QUESTS_TITLE' as const,
  //   desc: 'Complete objectives, unlock cards',
  //   wash: styles.washRank,
  // },
  {
    to: '/addons',
    kind: 'addons' as const,
    nameKey: 'MAIN_ADD_ONS' as const,
    desc: 'Install extras for your Sim',
    wash: styles.washAddons,
    wide: true,
  },
  // Messages + Replays hidden for now
];

export function HomeHubPage() {
  const { t } = useTranslation();

  useEffect(() => {
    playSfx('uiMenuslideLanding');
  }, []);

  return (
    <LivePageShell bodyClassName={`${styles.main} ${styles.reveal}`}>
      <section
        className={styles.versus}
        aria-label={t('MAIN_GAMES')}
        style={{ '--hub-delay': '0ms' } as CSSProperties}
      >
        <div className={styles.versusArt} aria-hidden>
          <img className={styles.versusImg} src={battleArt} alt="" />
          <div className={styles.versusBeam} />
          <div className={styles.versusScrim} />
        </div>
        <div className={styles.versusCopy}>
          <h1 className={styles.versusTitle}>Battle</h1>
          <p className={styles.versusSub}>Ranked and casual matchmaking across every format.</p>
          <div className={styles.versusActions}>
            <Link className={styles.playBtn} to="/games" onClick={() => playSfx('uiButton')}>
              {t('MAIN_GAMES')}
            </Link>
            <Link className={styles.ghostBtn} to="/challenges" onClick={() => playSfx('uiNavslide')}>
              {t('MAIN_MY_GAMES')}
            </Link>
          </div>
        </div>
      </section>

      <div className={styles.tileGrid}>
        {TILES.map((tile, i) => (
          <Link
            key={tile.to}
            className={[
              styles.tile,
              'art' in tile && tile.art ? styles.tileHasArt : '',
              'wide' in tile && tile.wide ? styles.tileWide : '',
            ]
              .filter(Boolean)
              .join(' ')}
            to={tile.to}
            onClick={() => playSfx('uiNavslide')}
            style={{ '--hub-delay': `${80 + i * 90}ms` } as CSSProperties}
          >
            <div className={`${styles.tileWash} ${tile.wash}`} aria-hidden>
              {'art' in tile && tile.art ? (
                <img className={styles.tileArt} src={tile.art} alt="" />
              ) : null}
            </div>
            <div className={styles.tileIcon}>
              <TileIcon kind={tile.kind} />
            </div>
            <div className={styles.tileLabel}>
              <span className={styles.tileName}>{t(tile.nameKey)}</span>
              <span className={styles.tileDesc}>{tile.desc}</span>
            </div>
          </Link>
        ))}
      </div>
    </LivePageShell>
  );
}
