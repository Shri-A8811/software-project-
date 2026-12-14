import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Sprout, Lock, Mail, ArrowRight, AlertCircle, Factory, Wrench, CheckCircle2 } from 'lucide-react';
import { INPUT_CLS, LABEL_CLS, BTN_PRIMARY } from '../components/ui';
import heroHarvestImg from '../assets/hero-farmers-harvest.jpg';

interface LoginPageProps {
  onSuccess: () => void;
  onNavigateRegister: () => void;
  onNavigateHome: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onSuccess,
  onNavigateRegister,
  onNavigateHome,
}) => {
  const { login, sessionExpired, clearSessionExpired } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    clearSessionExpired();
    setLoading(true);
    try {
      await login(email, password);
      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Sunlit Farmer Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-sunlit-field text-[var(--ink-primary)] p-10 xl:p-12 flex-col justify-between border-r border-[#E6DFCE]">
        <div>
          <button type="button" onClick={onNavigateHome} className="inline-flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-[#14532D] border border-emerald-900/20 flex items-center justify-center shadow-xs">
              <Sprout className="w-5 h-5 text-emerald-100" aria-hidden="true" />
            </div>
            <span className="font-bold text-xl tracking-tight text-[#122119]">AgroFlow</span>
          </button>
        </div>

        <div className="space-y-6 max-w-md">
          <div className="rounded-2xl overflow-hidden border border-[#E4DCC6] bg-[#FAF7EE] shadow-md">
            <img
              src={heroHarvestImg}
              alt="Indian farmers harvesting golden wheat and fresh crops at sunrise"
              className="w-full h-52 object-cover object-center animate-field-breath"
            />
          </div>

          <h1 className="text-3xl font-bold leading-tight text-[#122119]">
            From your{' '}
            <span className="font-editorial italic font-medium text-[var(--brand-primary)]">harvest field</span> to
            fresh processing, on time.
          </h1>
          <ul className="space-y-2.5 text-xs font-medium text-[var(--ink-secondary)]">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Log harvests in kg, quintals, tonnes, or crates</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Reserve guaranteed unloading slots — no mandi queues</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Track crop freshness and processing status live</span>
            </li>
          </ul>
        </div>

        <p className="text-xs text-[var(--ink-secondary)]">AgroFlow · For Indian Farmers &amp; Mandi Partners</p>
      </div>

      {/* Right Form Panel */}
      <div className="lg:col-span-7 flex flex-col justify-center py-12 px-4 sm:px-8 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <button
            type="button"
            onClick={onNavigateHome}
            className="lg:hidden inline-flex items-center gap-2 mb-6"
          >
            <div className="w-9 h-9 rounded-xl bg-[#14532D] flex items-center justify-center">
              <Sprout className="w-5 h-5 text-emerald-100" aria-hidden="true" />
            </div>
            <span className="font-bold text-xl text-[var(--ink-primary)]">AgroFlow</span>
          </button>

          <h2 className="text-2xl font-bold text-[var(--ink-primary)] tracking-tight">Sign In to Your Account</h2>
          <p className="mt-1 text-sm text-[var(--ink-secondary)] mb-6">
            Sign in to your farm account or choose a demo login below.
          </p>

          <div className="bg-[var(--surface-paper)] p-6 sm:p-8 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
            {sessionExpired && !error && (
              <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Your session expired. Please sign in again to continue.</span>
              </div>
            )}
            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="login-email" className={LABEL_CLS}>
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-3" aria-hidden="true" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@agroflow.io"
                    className={`${INPUT_CLS} pl-10`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className={LABEL_CLS}>
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-3" aria-hidden="true" />
                  <input
                    id="login-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`${INPUT_CLS} pl-10`}
                  />
                </div>
              </div>

              <button type="submit" disabled={loading} className={`${BTN_PRIMARY} w-full py-3`}>
                <span>{loading ? 'Authenticating...' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            {/* Demo Accounts */}
            <div className="mt-6 pt-5 border-t border-[var(--border-subtle)]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] text-center mb-3">
                Demo Accounts
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleQuickFill('farmer@agroflow.io')}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-100/70 border border-emerald-200 text-xs text-emerald-950 font-medium flex items-center gap-2 transition-colors"
                >
                  <Sprout className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>
                    Farmer — <strong>farmer@agroflow.io</strong>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill('manager@agroflow.io')}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl bg-amber-50/70 hover:bg-amber-100/70 border border-amber-200 text-xs text-amber-950 font-medium flex items-center gap-2 transition-colors"
                >
                  <Factory className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                  <span>
                    Manager — <strong>manager@agroflow.io</strong>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill('maintenance@agroflow.io')}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl bg-blue-50/70 hover:bg-blue-100/70 border border-blue-200 text-xs text-blue-950 font-medium flex items-center gap-2 transition-colors"
                >
                  <Wrench className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                  <span>
                    Tech — <strong>maintenance@agroflow.io</strong>
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={onNavigateRegister}
                className="text-xs text-[var(--brand-primary)] hover:underline font-semibold"
              >
                Create an account
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
