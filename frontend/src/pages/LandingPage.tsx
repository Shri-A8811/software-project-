import React from 'react';
import {
  Sprout,
  CalendarCheck,
  Activity,
  Check,
  CheckCircle2,
  ArrowRight,
  Factory,
  Wrench,
  ShieldCheck,
} from 'lucide-react';
import { AgrarianHeroVisual } from '../components/AgrarianHeroVisual';

interface LandingPageProps {
  onNavigateLogin: () => void;
  onNavigateRegister: () => void;
  onQuickLogin: (role: 'farmer' | 'factory_manager' | 'maintenance') => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigateLogin,
  onNavigateRegister,
  onQuickLogin,
}) => {
  return (
    <div className="min-h-screen bg-[#FAF7EE] text-[var(--ink-primary)] flex flex-col selection:bg-emerald-800 selection:text-white">
      {/* Header */}
      <header className="border-b border-[#E6DFCE] bg-[#FAF7EE]/90 backdrop-blur-md sticky top-0 z-50 h-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-full flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#14532D] flex items-center justify-center shadow-xs border border-emerald-900/20">
              <Sprout className="w-5 h-5 text-emerald-100" aria-hidden="true" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-[var(--ink-primary)]">AgroFlow</span>
              <span className="hidden sm:inline-block ml-2.5 pl-2.5 border-l border-[#D8D0BC] text-xs font-medium text-[var(--ink-secondary)]">
                For Indian Farmers &amp; Mandi Partners
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onNavigateLogin}
              className="px-4 py-2 text-sm font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={onNavigateRegister}
              className="px-4 py-2 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white text-sm font-semibold shadow-xs transition-all inline-flex items-center gap-1.5"
            >
              <span>Register Your Farm</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Sunlit Agricultural Split Hero */}
      <section className="relative bg-sunlit-field overflow-hidden pt-12 pb-20 lg:pt-16 lg:pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center relative z-10">
          {/* Left Editorial Column */}
          <div className="lg:col-span-6 space-y-6">
            <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-bold text-[var(--ink-primary)] tracking-[-0.03em] leading-[1.07]">
              Optimizing Agro-Processing to{' '}
              <span className="font-editorial italic font-medium text-[var(--brand-primary)]">
                Protect Your Harvest
              </span>{' '}
              &amp; Keep Crops Fresh
            </h1>

            <p className="text-base sm:text-lg text-[var(--ink-secondary)] leading-relaxed max-w-xl">
              Bring your harvest from field to processing on schedule—reserve a guaranteed unloading window before your
              tractor or tempo leaves the farm, and keep every quintal fresh.
            </p>

            {/* Primary Farmer CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onQuickLogin('farmer')}
                className="px-5 py-3.5 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white text-sm font-semibold shadow-sm transition-all inline-flex items-center gap-2"
              >
                <Sprout className="w-4 h-4 text-emerald-200 shrink-0" aria-hidden="true" />
                <span>Enter Farmer Portal</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onNavigateRegister}
                className="px-5 py-3.5 rounded-xl bg-[#FAF8F2] hover:bg-[#F0ECE0] text-[var(--ink-primary)] border border-[#D4CCB8] text-sm font-semibold transition-colors"
              >
                Create Farmer Account
              </button>
            </div>

            {/* Clean Farmer Trust Strip */}
            <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[var(--ink-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>Weigh in kg, quintals, tonnes, or crates</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>Reserved dock space — no waiting</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>Freshness tracked start to finish</span>
              </span>
            </div>
          </div>

          {/* Right Animated Farmer & Crop Artwork */}
          <div className="lg:col-span-6">
            <AgrarianHeroVisual />
          </div>
        </div>

        {/* Gentle Rolling Horizon Divider with Swaying Crop Silhouettes */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 72"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-12 sm:h-16"
        >
          <path d="M0 44 Q360 12 720 38 T1440 30 L1440 72 L0 72 Z" fill="#EFEAD9" opacity="0.65" />
          <path d="M0 54 Q420 26 840 50 T1440 42 L1440 72 L0 72 Z" fill="#FFFFFF" />
        </svg>
      </section>

      {/* Farmer Benefits */}
      <section className="py-14 bg-white border-b border-[#E6DFCE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
              Grown with Care, Delivered on Time
            </h2>
            <p className="text-sm text-[var(--ink-secondary)] mt-1">
              Simple tools built around harvest day—no complex spreadsheets or guesswork.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="p-6 rounded-2xl bg-[#FAF8F2] border border-[#E6DFCE] space-y-4 transition-all hover:-translate-y-0.5 hover:border-[#D4CCB8]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center justify-center shrink-0">
                  <Sprout className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-[var(--ink-primary)]">Simple Harvest Logging</h3>
              </div>
              <ul className="space-y-2 text-xs text-[var(--ink-secondary)]">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Record crop weight in kg, quintals, tonnes, or crates along with storage conditions</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Update batch details anytime before quality acceptance</span>
                </li>
              </ul>
            </div>

            <div className="p-6 rounded-2xl bg-[#FAF8F2] border border-[#E6DFCE] space-y-4 transition-all hover:-translate-y-0.5 hover:border-[#D4CCB8]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
                  <CalendarCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-[var(--ink-primary)]">Guaranteed Unloading Windows</h3>
              </div>
              <ul className="space-y-2 text-xs text-[var(--ink-secondary)]">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>See open dock space before loading and dispatching your tractor or tempo</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Reserve a fixed arrival window so produce never sits in heat</span>
                </li>
              </ul>
            </div>

            <div className="p-6 rounded-2xl bg-[#FAF8F2] border border-[#E6DFCE] space-y-4 transition-all hover:-translate-y-0.5 hover:border-[#D4CCB8]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-800 border border-blue-200 flex items-center justify-center shrink-0">
                  <Activity className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-[var(--ink-primary)]">Clear Freshness Updates</h3>
              </div>
              <ul className="space-y-2 text-xs text-[var(--ink-secondary)]">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Follow your batch from unloading to finished processing step-by-step</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Download clean harvest and yield summaries whenever you need them</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Animated 4-Step Farm-to-Processing Path */}
      <section className="py-14 bg-[#FAF7EE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
            <h2 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">
              From Your Field to Fresh Processing
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]">
              <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>Freshness &amp; Dock Space Protected</span>
            </span>
          </div>

          <div className="relative">
            {/* Subtle animated golden harvest connector line on desktop */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1000 24"
              preserveAspectRatio="none"
              className="hidden lg:block pointer-events-none absolute top-9 inset-x-12 w-[calc(100%-6rem)] h-6"
            >
              <path
                d="M 0 12 Q 250 4 500 12 T 1000 12"
                fill="none"
                stroke="#D97706"
                strokeWidth="2"
                strokeDasharray="6 8"
                strokeOpacity="0.45"
                className="animate-path-flow"
              />
            </svg>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 relative z-10">
              {[
                { step: '01', title: 'Share Your Harvest', desc: 'Enter crop type, harvest weight, grade, and storage conditions.' },
                { step: '02', title: 'Quick Quality Check', desc: 'Receive intake confirmation as soon as your batch is reviewed.' },
                { step: '03', title: 'Pick Your Drop-Off Time', desc: 'Reserve an open dock slot that fits your farm delivery schedule.' },
                { step: '04', title: 'Fresh Processing Updates', desc: 'Track your produce through processing with freshness updates.' },
              ].map((item) => (
                <div
                  key={item.step}
                  className="p-6 rounded-2xl bg-white border border-[#E6DFCE] space-y-2 shadow-[0_2px_10px_-6px_rgba(20,83,45,0.12)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-bold tabular-data text-amber-800">
                      {item.step}
                    </span>
                    <Sprout className="w-4 h-4 text-emerald-700/60" aria-hidden="true" />
                  </div>
                  <h3 className="font-bold text-base text-[var(--ink-primary)] pt-1">{item.title}</h3>
                  <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Subtle Bottom Staff / Demo Access Bar */}
      <div className="mt-auto bg-[#FAF7EE] border-t border-[#E6DFCE] py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-[var(--ink-muted)]">Plant staff &amp; demo access:</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onQuickLogin('factory_manager')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF8F2] hover:bg-[#EFEAD9] border border-[#E2DAC6] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <Factory className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              <span>Factory Manager</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickLogin('maintenance')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FAF8F2] hover:bg-[#EFEAD9] border border-[#E2DAC6] text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
            >
              <Wrench className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
              <span>Maintenance Tech</span>
            </button>
          </div>
        </div>
      </div>

      {/* Warm Earthy Harvest Parchment Footer */}
      <footer className="bg-[#EAE5D6] text-[#1D3226] py-6 border-t border-[#DCD5C1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sprout className="w-4 h-4 text-[#14532D]" aria-hidden="true" />
            <span className="font-bold text-sm text-[#122119]">AgroFlow</span>
          </div>
          <p className="text-xs text-[#43574C]">
            Protecting Farm Harvests &amp; Reducing Post-Harvest Loss
          </p>
        </div>
      </footer>
    </div>
  );
};
