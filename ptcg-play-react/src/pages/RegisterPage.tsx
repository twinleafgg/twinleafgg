import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchLoginInfo } from '../api/authApi';
import { ApiError, formatRegisterError } from '../api/apiError';
import { ArenaAlert, ArenaButton, ArenaField, ArenaPanel } from '../components/arena';
import { playSfx } from '../sfx';
import { AuthPageShell } from './auth/AuthPageShell';
import styles from './auth/AuthPage.module.css';

export function RegisterPage() {
  const { t } = useTranslation();
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [serverPassword, setServerPassword] = useState('');
  const [serverPasswordRequired, setServerPasswordRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    playSfx('uiMenuslideLanding');
    let cancelled = false;
    void fetchLoginInfo()
      .then((config) => {
        if (!cancelled) {
          setServerPasswordRequired(Boolean(config.serverPasswordRequired));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setServerPasswordRequired(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== passwordConfirm) {
      setError(t('VALIDATION_PASSWORD_MATCH'));
      return;
    }

    setLoading(true);
    try {
      await register(
        name.trim(),
        password,
        undefined,
        serverPasswordRequired ? serverPassword.trim() || undefined : undefined,
      );
      navigate('/login', { replace: true, state: { registered: true } });
    } catch (err) {
      const msg =
        err instanceof ApiError ? formatRegisterError(err, t) : t('REACT_ERROR_REGISTER_FAILED');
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
          <h1 className="tl-title">{t('REGISTER_BUTTON')}</h1>
        </div>

        <form className={styles.form} onSubmit={onSubmit}>
          <ArenaField
            id="register-name"
            label={t('LOGIN_USERNAME')}
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="username"
            required
          />

          <ArenaField
            id="register-password"
            label={t('REGISTER_PASSWORD')}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
          />

          <ArenaField
            id="register-password-confirm"
            label={t('REGISTER_PASSWORD_CONFIRM')}
            type="password"
            value={passwordConfirm}
            onChange={(e) => setPasswordConfirm(e.target.value)}
            autoComplete="new-password"
            required
          />

          {serverPasswordRequired ? (
            <ArenaField
              id="register-server-password"
              label={t('REACT_REGISTER_SERVER_PASSWORD')}
              type="password"
              value={serverPassword}
              onChange={(e) => setServerPassword(e.target.value)}
              autoComplete="off"
              required
            />
          ) : null}

          {error ? <ArenaAlert>{error}</ArenaAlert> : null}

          <ArenaButton type="submit" variant="gold" fullWidth disabled={loading}>
            {loading ? t('REACT_SUBMITTING') : t('REGISTER_BUTTON')}
          </ArenaButton>

          <p className={styles.footer}>
            <Link className={styles.link} to="/login">
              {t('LOGIN_SIGN_IN')}
            </Link>
          </p>
        </form>
      </ArenaPanel>
    </AuthPageShell>
  );
}
