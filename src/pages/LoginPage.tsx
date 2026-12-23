import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Icon } from '../components/Icon';

export function LoginPage() {
  const { user, loading: authLoading, signIn } = useAuth();
  const location = useLocation();
  const fromPath =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!authLoading && user) {
    return <Navigate to={fromPath} replace />;
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const { error } = await signIn(email.trim(), password);
      if (error) {
        setErrorMessage(error);
      }
    } catch {
      setErrorMessage('Unable to sign in right now. Please check your connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center px-page-margin sm:px-gutter-xl py-gutter-xl">
      <div className="w-full max-w-md flex flex-col gap-gutter-xl">
        <header className="flex flex-col items-center text-center gap-gutter-sm">
          <div className="w-14 h-14 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center">
            <Icon name="water_drop" filled className="text-[30px]" />
          </div>
          <div>
            <h1 className="font-headline text-display-lg-mobile sm:text-display-lg text-light-on-surface">
              MilkTrack
            </h1>
            <p className="font-body text-body-md sm:text-body-lg text-light-on-surface-variant mt-1">
              Kigali Fresh Milk · Shop Owner Sign In
            </p>
          </div>
        </header>

        <main>
          <form
            onSubmit={handleSubmit}
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-lg shadow-sm"
          >
            {errorMessage && (
              <div
                role="alert"
                className="bg-light-error-container text-light-on-error-container rounded-md px-4 py-3 font-body text-body-md flex items-start gap-2"
              >
                <Icon name="error" className="text-[20px] shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Email address</span>
              <input
                type="email"
                autoComplete="email"
                required
                placeholder="owner@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-12 px-4 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-lg focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Password</span>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-12 pl-4 pr-12 py-3 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-lg focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-0.5 w-11 h-11 rounded-full text-light-on-surface-variant hover:bg-light-surface-container-low inline-flex items-center justify-center"
                >
                  <Icon
                    name={showPassword ? 'visibility_off' : 'visibility'}
                    className="text-[20px]"
                  />
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-12 px-5 py-3 rounded-md bg-light-primary text-light-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-60 transition-opacity duration-state-change"
            >
              <Icon name="login" className="text-[20px]" />
              <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
            </button>
          </form>
        </main>

        <footer className="text-center">
          <p className="font-body text-label-sm sm:text-body-md text-light-on-surface-variant">
            Owner access only · Kigali, Rwanda
          </p>
        </footer>
      </div>
    </div>
  );
}
