import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api/apiError';
import { ArenaAlert, ArenaButton, ArenaField, ArenaPanel } from '../components/arena';
import { CheckboxField } from '../components/ui/CheckboxField';
import { playSfx } from '../sfx';
import { AuthPageShell } from './auth/AuthPageShell';
import styles from './auth/AuthPage.module.css';

const SAVED_USERNAME_KEY = 'ptcg_login_saved_username';

export function LoginPage() {
  const { t } = useTranslation();
  const { login, isAuthenticated, ready } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/home';

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [rememberUsername, setRememberUsername] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    playSfx('uiMenuslideLanding');
    const saved = localStorage.getItem(SAVED_USERNAME_KEY);
    if (saved) {
      setName(saved);
    }
  }, []);

  if (ready && isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(name.trim(), password);
      if (rememberUsername) {
        localStorage.setItem(SAVED_USERNAME_KEY, name.trim());
      } else {
        localStorage.removeItem(SAVED_USERNAME_KEY);
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t('REACT_ERROR_LOGIN_FAILED');
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthPageShell>
      <ArenaPanel className={styles.panel}>
        <div className={styles.logoWrap}>
          <img className={styles.logo} src="/tl-open-beta-sm.webp" alt="" />
          <h1 className="tl-title">{t('LOGIN_SIGN_IN')}</h1>
        </div>

        <form className={styles.form} onSubmit={onSubmit}>
          <ArenaField
            id="login-username"
            label={t('LOGIN_USERNAME')}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="username"
            required
          />

          <ArenaField
            id="login-password"
            label={t('LOGIN_PASSWORD')}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />

          <div className={styles.metaRow}>
            <CheckboxField
              plain
              className={styles.remember}
              checked={rememberUsername}
              onChange={(e) => setRememberUsername(e.target.checked)}
            >
              {t('LOGIN_REMEMBER_USERNAME')}
            </CheckboxField>
            <Link className={styles.link} to="/register">
              {t('REGISTER_BUTTON')}
            </Link>
          </div>

          {error ? <ArenaAlert>{error}</ArenaAlert> : null}

          <ArenaButton type="submit" variant="gold" fullWidth disabled={loading}>
            {loading ? t('REACT_SIGNING_IN') : t('LOGIN_SIGN_IN')}
          </ArenaButton>
        </form>
      </ArenaPanel>
    </AuthPageShell>
  );
}
