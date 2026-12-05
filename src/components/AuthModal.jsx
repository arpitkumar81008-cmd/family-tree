import React, { useEffect, useRef, useState } from 'react';
import {
  isFirebaseConfigured,
  signInWithGoogle,
  signInWithEmail,
  signUpWithEmail,
  resetPassword
} from '../services/firebase.js';
import { useSmartAutoAnimate } from '../utils/useSmartAutoAnimate.js';
import {
  LOCAL_AUTH_KEY,
  loadLocalAuthUser,
  saveLocalAuthUser
} from '../utils/authStorage.js';

export { LOCAL_AUTH_KEY, loadLocalAuthUser, saveLocalAuthUser };

export function AuthModal({
  t,
  close,
  onClose,
  onSignedIn,
  isWelcomePrompt = false,
  subtitleOverride = '',
  onContinueAsGuest,
  onOpenJoinByCode
}) {
  const handleClose = close || onClose || (() => {});
  const tr = (key, fallback) => {
    const res = typeof t === 'function' ? t(key) : '';
    return !res || res === key ? fallback : res;
  };
  const cloudConfigured = isFirebaseConfigured();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const ref = useRef(null);
  const firstRef = useRef(null);
  const mountedRef = useRef(true);
  const formAnimRef = useSmartAutoAnimate();

  useEffect(() => {
    mountedRef.current = true;
    firstRef.current?.focus();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (e.key === 'Tab' && ref.current) {
        const focusable = Array.from(
          ref.current.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter(el => el.offsetParent !== null || el.offsetWidth > 0);
        if (focusable.length) {
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [handleClose]);

  const finishLocalDemoProfile = (emailAddr, nameStr) => {
    const cleanEmail = emailAddr.trim().toLowerCase();
    const uid =
      'local_' +
      Array.from(cleanEmail)
        .reduce((acc, ch) => ((acc << 5) - acc + ch.charCodeAt(0)) | 0, 0)
        .toString(36)
        .replace('-', '');
    const userObj = {
      uid,
      email: cleanEmail,
      displayName: (nameStr || cleanEmail.split('@')[0] || 'Member').trim(),
      isLocalDemo: true
    };
    saveLocalAuthUser(userObj);
    onSignedIn?.(userObj);
    handleClose();
  };

  const handleGoogle = async () => {
    if (!cloudConfigured) {
      setErr('Google Sign-In requires Firebase Cloud Auth to be configured. Use the local profile form below on this device.');
      return;
    }
    setErr('');
    setBusy(true);
    try {
      const u = await signInWithGoogle();
      if (!mountedRef.current) return;
      onSignedIn?.({
        uid: u.uid,
        email: u.email || '',
        displayName: u.displayName || u.email?.split('@')[0] || 'Member',
        photoURL: u.photoURL || ''
      });
      handleClose();
    } catch (e) {
      if (mountedRef.current) {
        setErr(e?.message || 'Sign-in failed');
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
      }
    }
  };

  const handleEmailSubmit = async e => {
    e.preventDefault();
    setErr('');
    setInfoMsg('');
    if (mode === 'reset') {
      if (!email.trim()) {
        setErr('Please enter your email address.');
        return;
      }
      setBusy(true);
      try {
        await resetPassword(email);
        if (mountedRef.current) {
          setInfoMsg('Password reset email sent! Check your inbox (and spam folder).');
        }
      } catch (e) {
        if (mountedRef.current) {
          setErr(e?.message || 'Could not send password reset email.');
        }
      } finally {
        if (mountedRef.current) {
          setBusy(false);
        }
      }
      return;
    }

    if (!email.trim() || password.length < 6) {
      setErr('Please enter a valid email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (cloudConfigured) {
        const u =
          mode === 'signup'
            ? await signUpWithEmail(email, password, displayName)
            : await signInWithEmail(email, password);
        if (!mountedRef.current) return;
        onSignedIn?.({
          uid: u.uid,
          email: u.email || email.trim(),
          displayName: u.displayName || displayName.trim() || email.split('@')[0]
        });
        handleClose();
      } else {
        finishLocalDemoProfile(email, displayName);
      }
    } catch (e) {
      if (mountedRef.current) {
        setErr(e?.message || 'Authentication failed');
      }
    } finally {
      if (mountedRef.current) {
        setBusy(false);
      }
    }
  };

  return (
    <div className="overlay" onMouseDown={e => e.target === e.currentTarget && handleClose()}>
      <div
        ref={ref}
        className={`sheet auth-sheet${isWelcomePrompt ? '' : ' reveal-parent'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
      >
        <button className="x" type="button" aria-label={t('close')} onClick={handleClose}>
          ×
        </button>
        <h2 id="auth-title">
          {isWelcomePrompt ? tr('welcomeAuthTitle', 'Welcome to VanshVriksha') : t('authTitle')}
        </h2>
        <p
          className={`muted${isWelcomePrompt || subtitleOverride ? '' : ' hover-explanation'}`}
          style={{ marginBottom: 14, lineHeight: 1.5 }}
        >
          {subtitleOverride ||
            (isWelcomePrompt
              ? tr(
                  'welcomeAuthSubtitle',
                  'Sign in to build your private family tree, sync across devices, or join a shared family tree with an Access Code.'
                )
              : t('authSubtitle'))}
        </p>

        {!cloudConfigured && (
          <p
            className="muted"
            role="note"
            style={{
              padding: '8px 10px',
              marginBottom: 14,
              border: '1px solid var(--line)',
              borderRadius: 'var(--radius-xs)',
              fontSize: '12px'
            }}
          >
            <strong>Local Demo Mode (This Device Only):</strong> Cloud Firebase keys are not configured on this deployment. Profiles and custom trees created below are stored in this browser&apos;s localStorage.
          </p>
        )}

        {cloudConfigured && (
          <>
            <button
              ref={firstRef}
              type="button"
              className="btn auth-google-btn"
              disabled={busy}
              onClick={handleGoogle}
              style={{ width: '100%' }}
            >
              G · {t('continueGoogle')}
            </button>

            <div className="auth-divider">
              <span>{t('orEmail')}</span>
            </div>
          </>
        )}

        <form className="newform" ref={formAnimRef} onSubmit={handleEmailSubmit}>
          {(mode === 'signup' || !cloudConfigured) && (
            <div className="field">
              <label htmlFor="auth-name">{t('displayNameLabel')}</label>
              <input
                ref={!cloudConfigured ? firstRef : null}
                id="auth-name"
                value={displayName}
                placeholder="e.g. Your Name"
                onChange={e => setDisplayName(e.target.value)}
              />
            </div>
          )}
          <div className="field">
            <label htmlFor="auth-email">{t('emailLabel')}</label>
            <input
              ref={cloudConfigured && mode !== 'signup' ? firstRef : null}
              id="auth-email"
              type="email"
              required
              value={email}
              placeholder="you@example.com"
              onChange={e => setEmail(e.target.value)}
            />
          </div>
          {mode !== 'reset' && (
            <div className="field">
              <label htmlFor="auth-pass">{t('passwordLabel')}</label>
              <input
                id="auth-pass"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </div>
          )}

          {err && (
            <p className="msg" role="status">
              {err}
            </p>
          )}

          {infoMsg && (
            <p className="msg" role="status" style={{ color: 'var(--accent, #2e7d32)' }}>
              {infoMsg}
            </p>
          )}

          <div className="actions" style={{ flexWrap: 'wrap', gap: '8px' }}>
            <button type="submit" className="btn" disabled={busy}>
              {mode === 'reset'
                ? 'Send Reset Link'
                : mode === 'signup'
                  ? t('signUp')
                  : t('signIn')}
            </button>
            {cloudConfigured && mode === 'signin' && (
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setMode('reset');
                  setErr('');
                  setInfoMsg('');
                }}
              >
                Forgot password?
              </button>
            )}
            {cloudConfigured && (
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setMode(m => (m === 'signup' ? 'signin' : m === 'reset' ? 'signin' : 'signup'));
                  setErr('');
                  setInfoMsg('');
                }}
              >
                {mode === 'signup' || mode === 'reset'
                  ? t('switchToSignIn')
                  : t('switchToSignUp')}
              </button>
            )}
          </div>
        </form>

        {(onContinueAsGuest || onOpenJoinByCode) && (
          <div
            className="actions"
            style={{
              marginTop: 16,
              paddingTop: 14,
              borderTop: '1px solid var(--border-subtle)',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            {onContinueAsGuest && (
              <button
                type="button"
                className="btn ghost auth-guest-btn"
                disabled={busy}
                onClick={onContinueAsGuest}
              >
                {tr('continueAsGuest', 'Continue as Guest')}
              </button>
            )}
            {onOpenJoinByCode && (
              <button
                type="button"
                className="zbtn auth-join-code-btn"
                disabled={busy}
                onClick={onOpenJoinByCode}
              >
                {tr('joinWithCodeBtn', 'Join with Code')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default AuthModal;
