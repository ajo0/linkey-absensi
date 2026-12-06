import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import type { AdminLoginResponse, AdminStatusResponse } from '../types/form.ts';

interface AdminAuthGateProps {
  onAuthenticated: (token: string) => void;
  onBackToForm: () => void;
}

export function AdminAuthGate({ onAuthenticated, onBackToForm }: AdminAuthGateProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const res = await fetch('/api/admin/status');
        if (!res.ok) {
          throw new Error('Failed to check admin status');
        }
        const data = (await res.json()) as AdminStatusResponse;
        if (active) {
          setNeedsSetup(Boolean(data.needsSetup));
        }
      } catch {
        if (active) {
          setError('Unable to reach the admin authentication service.');
        }
      } finally {
        if (active) {
          setStatusLoading(false);
        }
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (needsSetup) {
      if (password.trim().length < 6) {
        setError('Admin password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    } else if (password.length === 0) {
      setError('Please enter the admin password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });

      const data = (await res.json()) as Partial<AdminLoginResponse> & { error?: string };
      if (!res.ok || !data.token) {
        setError(data.error || 'Authentication failed. Please try again.');
        return;
      }

      onAuthenticated(data.token);
    } catch {
      setError('Network error while signing in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-[440px] mx-auto w-full mt-4 sm:mt-8">
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="h-2 bg-blue-700" aria-hidden="true" />
        <div className="p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                {needsSetup ? 'Set Admin Password' : 'Admin Sign In'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500">
                {needsSetup
                  ? 'Create a password to protect the response spreadsheet.'
                  : 'Enter your password to view and export form responses.'}
              </p>
            </div>
          </div>

          {statusLoading ? (
            <div className="mt-6 space-y-3">
              <div className="h-11 bg-slate-100 rounded-lg animate-pulse" />
              <div className="h-11 bg-slate-100 rounded-lg animate-pulse" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm text-red-700"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-sm font-medium text-slate-800"
                >
                  {needsSetup ? 'New Admin Password' : 'Admin Password'}
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={needsSetup ? 'new-password' : 'current-password'}
                    placeholder={needsSetup ? 'At least 6 characters' : 'Enter admin password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 text-base sm:text-sm text-slate-900 bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-700 absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {needsSetup && (
                <div>
                  <label
                    htmlFor="admin-password-confirm"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="admin-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter admin password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm text-slate-900 bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600 transition-colors"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{needsSetup ? 'Saving password...' : 'Signing in...'}</span>
                  </>
                ) : (
                  <span>{needsSetup ? 'Create Admin Password' : 'Sign In'}</span>
                )}
              </button>
            </form>
          )}

          <div className="mt-5 pt-4 border-t border-slate-100 text-center">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onBackToForm();
              }}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
            >
              Return to student form
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
