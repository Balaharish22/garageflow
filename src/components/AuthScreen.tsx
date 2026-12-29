import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../utils/supabase';

const COOLDOWN_SECONDS = 60;
const COOLDOWN_STORAGE_KEY = 'garageflow_auth_email_cooldown_until';

interface AuthErrorLike {
  message?: string;
  code?: string;
  status?: number;
}

function readStoredCooldownUntil(): number {
  try {
    const raw = window.sessionStorage.getItem(COOLDOWN_STORAGE_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > Date.now() ? parsed : 0;
  } catch {
    return 0;
  }
}

function persistCooldownUntil(timestamp: number): void {
  try {
    if (timestamp > Date.now()) {
      window.sessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(timestamp));
    } else {
      window.sessionStorage.removeItem(COOLDOWN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function isRateLimitError(err: AuthErrorLike | null | undefined): boolean {
  if (!err) return false;
  if (err.status === 429) return true;
  const code = (err.code || '').toLowerCase();
  const msg = (err.message || '').toLowerCase();
  return (
    code.includes('over_email_send_rate_limit') ||
    code.includes('over_request_rate_limit') ||
    code.includes('rate_limit') ||
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('email rate limit') ||
    msg.includes('for security purposes, you can only request this after')
  );
}

function isEmailNotConfirmedError(err: AuthErrorLike | null | undefined): boolean {
  if (!err) return false;
  const code = (err.code || '').toLowerCase();
  const msg = (err.message || '').toLowerCase();
  return code === 'email_not_confirmed' || msg.includes('email not confirmed');
}

function parseSuggestedWaitSeconds(err: AuthErrorLike | null | undefined): number {
  const msg = err?.message || '';
  const match = msg.match(/after\s+(\d+)\s*seconds?/i);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.max(COOLDOWN_SECONDS, parsed);
    }
  }
  return COOLDOWN_SECONDS;
}

interface AuthScreenProps {
  initialMode?: 'signin' | 'signup';
  onModeChange?: (mode: 'signin' | 'signup') => void;
  onBackHome?: () => void;
  onAuthSuccess?: () => void;
  initialError?: string | null;
  initialNotice?: string | null;
  existingLocalCount: {
    customers: number;
    vehicles: number;
    jobs: number;
  };
}

export function AuthScreen({
  initialMode = 'signin',
  onModeChange,
  onBackHome,
  onAuthSuccess,
  initialError,
  initialNotice,
  existingLocalCount,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const switchMode = (nextMode: 'signin' | 'signup') => {
    setMode(nextMode);
    setError(null);
    setRateLimitWarning(null);
    onModeChange?.(nextMode);
  };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [workshopName, setWorkshopName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(initialError || null);
  const [rateLimitWarning, setRateLimitWarning] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(initialNotice || null);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (initialError) setError(initialError);
  }, [initialError]);

  useEffect(() => {
    if (initialNotice) setInfoMessage(initialNotice);
  }, [initialNotice]);

  // Persistent 60-second cooldown to prevent repeated signup / confirmation email requests
  const [cooldownUntil, setCooldownUntil] = useState<number>(() =>
    readStoredCooldownUntil()
  );
  const [secondsRemaining, setSecondsRemaining] = useState<number>(() => {
    const until = readStoredCooldownUntil();
    return until > Date.now() ? Math.ceil((until - Date.now()) / 1000) : 0;
  });

  // Synchronous request lock to prevent accidental double-clicks firing duplicate auth emails
  const inFlightRef = useRef(false);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      setSecondsRemaining(0);
      persistCooldownUntil(0);
      return;
    }

    const updateTick = () => {
      const remaining = Math.ceil((cooldownUntil - Date.now()) / 1000);
      if (remaining <= 0) {
        setSecondsRemaining(0);
        setCooldownUntil(0);
        persistCooldownUntil(0);
      } else {
        setSecondsRemaining(remaining);
      }
    };

    updateTick();
    const timer = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

  const startCooldown = (seconds = COOLDOWN_SECONDS) => {
    const until = Date.now() + seconds * 1000;
    setCooldownUntil(until);
    setSecondsRemaining(seconds);
    persistCooldownUntil(until);
  };

  const hasLocalRecords =
    existingLocalCount.customers > 0 ||
    existingLocalCount.vehicles > 0 ||
    existingLocalCount.jobs > 0;

  const isCooldownActive = secondsRemaining > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlightRef.current || loading || resending) return;

    setError(null);
    setRateLimitWarning(null);
    setInfoMessage(null);

    if (!supabase || !isSupabaseConfigured) {
      setError('Supabase environment variables are not configured.');
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    // Block repeated signup email requests while cooldown is active
    if (mode === 'signup' && isCooldownActive) {
      setRateLimitWarning(
        `Please wait ${secondsRemaining} seconds before submitting another account request to avoid hitting Supabase email limits.`
      );
      return;
    }

    inFlightRef.current = true;
    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInError) {
          if (isRateLimitError(signInError)) {
            startCooldown(parseSuggestedWaitSeconds(signInError));
            setRateLimitWarning(
              'Too many authentication requests. Please wait before trying again.'
            );
          } else if (isEmailNotConfirmedError(signInError)) {
            // Do NOT automatically resend confirmation email here — let the user request it manually
            setPendingConfirmationEmail(trimmedEmail);
            setError(
              'Your email address has not been confirmed yet. Check your inbox and spam folder for the confirmation link before signing in.'
            );
          } else {
            setError(signInError.message);
          }
        } else {
          setPendingConfirmationEmail(null);
          onAuthSuccess?.();
        }
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              workshop_name: workshopName.trim() || 'GarageFlow Motors',
            },
          },
        });
        if (signUpError) {
          if (isRateLimitError(signUpError)) {
            startCooldown(parseSuggestedWaitSeconds(signUpError));
            setRateLimitWarning(
              'Supabase email rate limit exceeded. Too many confirmation emails were sent recently. Please check your inbox and spam folder first, wait at least 60 seconds (or longer if Supabase hourly limits apply), and avoid submitting repeatedly.'
            );
          } else {
            setError(signUpError.message);
          }
        } else if (data.session) {
          setPendingConfirmationEmail(null);
          onAuthSuccess?.();
        } else {
          // Confirmation email sent once — enforce 60s cooldown and switch to Sign In so repeated submits are prevented
          startCooldown(COOLDOWN_SECONDS);
          setPendingConfirmationEmail(trimmedEmail);
          setInfoMessage(
            `Account created for ${trimmedEmail}. Please check your inbox and spam folder to confirm your email before signing in.`
          );
          setMode('signin');
          onModeChange?.('signin');
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach authentication service.'
      );
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (inFlightRef.current || resending || loading || isCooldownActive) return;

    const targetEmail = (pendingConfirmationEmail || email).trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setError('Enter your email address above before requesting a confirmation email.');
      return;
    }
    if (!supabase || !isSupabaseConfigured) {
      setError('Supabase environment variables are not configured.');
      return;
    }

    setError(null);
    setRateLimitWarning(null);
    setInfoMessage(null);

    inFlightRef.current = true;
    setResending(true);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: targetEmail,
      });
      if (resendError) {
        if (isRateLimitError(resendError)) {
          startCooldown(parseSuggestedWaitSeconds(resendError));
          setRateLimitWarning(
            'Supabase email rate limit exceeded. Confirmation emails are temporarily paused to protect deliverability. Please check your inbox and spam folder and wait before trying again.'
          );
        } else {
          setError(resendError.message);
        }
      } else {
        startCooldown(COOLDOWN_SECONDS);
        setPendingConfirmationEmail(targetEmail);
        setInfoMessage(
          `A new confirmation email was sent to ${targetEmail}. You can request another email after the 60-second cooldown.`
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to resend confirmation email right now.'
      );
    } finally {
      inFlightRef.current = false;
      setResending(false);
    }
  };

  const submitDisabled =
    !isSupabaseConfigured ||
    loading ||
    resending ||
    (mode === 'signup' && isCooldownActive);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left dark navy brand panel (desktop) */}
      <div className="bg-navy-900 text-white px-6 py-8 lg:w-[44%] lg:min-h-screen lg:px-12 lg:py-14 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-2.5 text-left rounded-md focus-visible:outline-white"
            aria-label="Back to GarageFlow home"
          >
            <svg
              width="32"
              height="32"
              viewBox="0 0 32 32"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <rect width="32" height="32" rx="8" fill="#1D4ED8" />
              <path
                d="M9 19.5C9 15.9101 11.9101 13 15.5 13H21.5L18.5 10"
                stroke="white"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="11.5" cy="21" r="2.2" fill="white" />
              <circle cx="21" cy="21" r="2.2" fill="white" />
            </svg>
            <span className="text-lg font-bold tracking-tight whitespace-nowrap text-white">
              GarageFlow
            </span>
          </button>

          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="lg:hidden inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0 min-h-[36px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
          )}
        </div>

        <div className="mt-8 lg:mt-0 space-y-4 max-w-md">
          <h1 className="text-2xl lg:text-4xl font-bold tracking-tight leading-tight">
            Workshop management built for Indian motorcycle garages.
          </h1>
          <p className="text-sm lg:text-base text-slate-300 leading-relaxed">
            Manage customers, bikes, repair jobs, Cash/UPI/Card payments, and PDF
            invoices across devices with private cloud sync.
          </p>
          <div className="hidden lg:flex items-center gap-2 pt-3 text-xs text-slate-300">
            <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
            <span>Each workshop account stays strictly isolated and encrypted.</span>
          </div>
        </div>

        <p className="hidden lg:block text-xs text-slate-400">
          GarageFlow · Multi-tenant cloud workspace
        </p>
      </div>

      {/* Right white form panel */}
      <div className="flex-1 flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                {mode === 'signin' ? 'Sign in to GarageFlow' : 'Create workshop account'}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {mode === 'signin'
                  ? 'Access your synced workshop database'
                  : 'Start your private cloud workspace'}
              </p>
            </div>
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="hidden lg:inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0 min-h-[32px]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Home</span>
              </button>
            )}
          </div>

          {/* Segmented Mode Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`min-h-[40px] rounded-md text-xs font-semibold transition-colors ${
                mode === 'signin'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`min-h-[40px] rounded-md text-xs font-semibold transition-colors ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          {rateLimitWarning && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900 leading-relaxed flex items-start gap-2"
            >
              <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{rateLimitWarning}</span>
            </div>
          )}

          {!isSupabaseConfigured && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700 leading-relaxed"
            >
              Supabase Auth is not configured. Set VITE_SUPABASE_URL and
              VITE_SUPABASE_PUBLISHABLE_KEY in your environment to enable sign-in.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700 leading-relaxed"
            >
              {error}
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="px-3.5 py-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs font-medium text-brand-700 leading-relaxed"
            >
              {infoMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-workshop"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Workshop Name
                </label>
                <input
                  id="auth-workshop"
                  type="text"
                  value={workshopName}
                  onChange={(e) => setWorkshopName(e.target.value)}
                  placeholder="e.g. GarageFlow Motors"
                  className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@yourworkshop.in"
                className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signin' ? 'Enter password' : 'Min. 6 characters'}
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2 border border-slate-300 rounded-lg text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="min-h-[44px] min-w-[44px] absolute right-0 top-0 flex items-center justify-center text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitDisabled}
              className="w-full min-h-[46px] px-4 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:bg-brand-600/60 disabled:cursor-not-allowed active:bg-brand-800 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {mode === 'signin'
                  ? 'Sign In'
                  : isCooldownActive
                  ? `Wait ${secondsRemaining}s to Create Account`
                  : 'Create Workshop Account'}
              </span>
            </button>
          </form>

          {/* Manual Resend Confirmation Control (never fires automatically) */}
          {pendingConfirmationEmail && (
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-slate-600">
                <MailCheck className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Didn&apos;t receive the confirmation email for{' '}
                  <span className="font-medium text-slate-900 break-all">
                    {pendingConfirmationEmail}
                  </span>
                  ? Check your spam folder first.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleResendConfirmation()}
                disabled={isCooldownActive || resending || loading}
                className="w-full min-h-[40px] px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed text-slate-700 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
              >
                {resending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span className="tabular-nums">
                  {isCooldownActive
                    ? `Resend confirmation email in ${secondsRemaining}s`
                    : 'Resend confirmation email'}
                </span>
              </button>
            </div>
          )}

          {/* Subtle cooldown status note when signup tab is open and no pending email block is shown */}
          {!pendingConfirmationEmail && mode === 'signup' && isCooldownActive && (
            <p className="text-[11px] text-slate-500 text-center tabular-nums">
              Email cooldown active ({secondsRemaining}s remaining) to prevent duplicate confirmation emails.
            </p>
          )}

          {hasLocalRecords && (
            <div className="pt-4 border-t border-slate-200">
              <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                Existing device records are preserved (
                <span className="font-mono tabular-nums">
                  {existingLocalCount.customers}
                </span>{' '}
                customers ·{' '}
                <span className="font-mono tabular-nums">
                  {existingLocalCount.vehicles}
                </span>{' '}
                vehicles ·{' '}
                <span className="font-mono tabular-nums">
                  {existingLocalCount.jobs}
                </span>{' '}
                jobs) and can be imported after you sign in.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
