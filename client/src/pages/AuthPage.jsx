import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { IMAGE_BREAKERS } from '../data/brand.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isSafeRedirect(target) {
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('/login') && !target.startsWith('/register');
}

export default function AuthPage({ initialMode = 'login' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login, register } = useAuth();
  const { toast } = useToast();

  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from;
  const isLogin = mode === 'login';

  const resolveTarget = (loggedInUser) => {
    if (isSafeRedirect(from)) return from;
    return loggedInUser?.role === 'admin' ? '/admin' : '/';
  };

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode]);

  // Already signed in? Send the visitor where they were headed.
  useEffect(() => {
    if (user) {
      navigate(isSafeRedirect(from) ? from : user.role === 'admin' ? '/admin' : '/', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setPassword('');
    setConfirm('');
    const path = nextMode === 'register' ? '/register' : '/login';
    if (location.pathname !== path) {
      navigate(path, { replace: true, state: location.state });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const trimmedEmail = email.trim().toLowerCase();

    if (!EMAIL_RE.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      let loggedInUser;
      if (isLogin) {
        loggedInUser = await login(trimmedEmail, password);
        toast.success(`Welcome back, ${loggedInUser.name.split(' ')[0]}!`);
      } else {
        if (name.trim().length < 2) throw new Error('Please enter your full name.');
        if (phone.trim() && !/^[0-9+\-\s()]{8,16}$/.test(phone.trim())) {
          throw new Error('Please enter a valid phone number (or leave it blank).');
        }
        if (password.length < 6) throw new Error('Password must be at least 6 characters long.');
        if (password !== confirm) throw new Error('Passwords do not match.');
        loggedInUser = await register({
          name: name.trim(),
          email: trimmedEmail,
          phone: phone.trim(),
          password,
        });
        toast.success(`Welcome to Thanima, ${loggedInUser.name.split(' ')[0]}!`);
      }
      navigate(resolveTarget(loggedInUser), { replace: true });
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="container auth-shell">
        <div className="auth-visual">
          <img src={IMAGE_BREAKERS.breaker1.src} alt={IMAGE_BREAKERS.breaker1.alt} />
          <div className="auth-visual-copy">
            <span className="eyebrow">Thanima</span>
            <h2>Six yards of heritage, wrapped for you.</h2>
            <p>
              Sign in to save favourites, track every order and check out in seconds — or create an account to
              join our Thanima family.
            </p>
          </div>
        </div>

        <div className="card auth-panel">
          <div className="auth-panel-title">
            <h1>{isLogin ? 'Welcome back' : 'Create your account'}</h1>
            <p>
              {isLogin
                ? 'Sign in to access your orders, wishlist and saved addresses.'
                : 'Join Thanima to save sarees, check out faster and share reviews.'}
            </p>
          </div>

          <div className="auth-tabs" role="tablist" aria-label="Login or register">
            <button
              type="button"
              role="tab"
              aria-selected={isLogin}
              className={isLogin ? 'active' : ''}
              onClick={() => switchMode('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isLogin}
              className={!isLogin ? 'active' : ''}
              onClick={() => switchMode('register')}
            >
              Create Account
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {!isLogin && (
              <>
                <div className="form-field">
                  <label htmlFor="auth-name">Full name</label>
                  <input
                    id="auth-name"
                    className="field-input"
                    type="text"
                    autoComplete="name"
                    placeholder="e.g. Ananya Menon"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="auth-phone">Phone number (optional)</label>
                  <input
                    id="auth-phone"
                    className="field-input"
                    type="tel"
                    autoComplete="tel"
                    placeholder="10-digit mobile number"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                  />
                </div>
              </>
            )}

            <div className="form-field">
              <label htmlFor="auth-email">Email address</label>
              <div className="input-wrap">
                <input
                  id="auth-email"
                  className="field-input"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  style={{ paddingLeft: 40 }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: 13,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                    display: 'inline-flex',
                  }}
                >
                  <Mail size={16} />
                </span>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="auth-password">Password</label>
              <div className="input-wrap">
                <input
                  id="auth-password"
                  className="field-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  placeholder={isLogin ? 'Your password' : 'At least 6 characters'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  style={{ paddingLeft: 40 }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: 13,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                    display: 'inline-flex',
                  }}
                >
                  <Lock size={16} />
                </span>
                <button
                  type="button"
                  className="input-eye"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {!isLogin && (
              <div className="form-field">
                <label htmlFor="auth-confirm">Confirm password</label>
                <div className="input-wrap">
                  <input
                    id="auth-confirm"
                    className="field-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    required
                    style={{ paddingLeft: 40 }}
                  />
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: 13,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                      display: 'inline-flex',
                    }}
                  >
                    <Lock size={16} />
                  </span>
                </div>
              </div>
            )}

            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={submitting}>
              {submitting ? (
                <>
                  <span className="spinner" aria-hidden="true" /> Please wait…
                </>
              ) : isLogin ? (
                'Sign In'
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <p style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center' }}>
            {isLogin ? (
              <>
                New to Thanima?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  style={{ color: 'var(--accent-maroon)', fontWeight: 600, textDecoration: 'underline' }}
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link to="/login" state={location.state} style={{ color: 'var(--accent-maroon)', fontWeight: 600, textDecoration: 'underline' }}>
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
