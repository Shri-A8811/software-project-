import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export const INPUT_CLS =
  'w-full h-10 px-3.5 text-sm rounded-xl border border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors focus:outline-none focus:border-[var(--brand-emerald)] focus:ring-2 focus:ring-emerald-700/15';

export const TEXTAREA_CLS =
  'w-full px-3.5 py-2.5 text-sm rounded-xl border border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors focus:outline-none focus:border-[var(--brand-emerald)] focus:ring-2 focus:ring-emerald-700/15';

export const SELECT_CLS =
  'h-10 px-3 text-sm rounded-xl border border-[var(--border-strong)] bg-[var(--surface-paper)] text-[var(--ink-primary)] font-medium transition-colors focus:outline-none focus:border-[var(--brand-emerald)] focus:ring-2 focus:ring-emerald-700/15';

export const LABEL_CLS =
  'block text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5';

export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white text-sm font-semibold shadow-xs transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed';

export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--surface-paper)] hover:bg-[var(--surface-subtle)] text-[var(--ink-primary)] border border-[var(--border-strong)] text-sm font-semibold transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed';

export const BTN_DANGER =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-semibold shadow-xs transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ eyebrow, title, subtitle, actions }) => (
  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
    <div className="space-y-1">
      {eyebrow && (
        <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--brand-emerald)]">
          {eyebrow}
        </span>
      )}
      <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.025em] text-[var(--ink-primary)] leading-tight">
        {title}
      </h1>
      {subtitle && (
        <p className="text-[13.5px] text-[var(--ink-secondary)] mt-1 max-w-2xl leading-snug">{subtitle}</p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
  </div>
);

interface SurfaceCardProps {
  title?: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}

export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  title,
  subtitle,
  rightAction,
  children,
  className = '',
  noPadding = false,
}) => (
  <section
    className={`bg-[var(--surface-paper)] border border-[var(--border-subtle)] rounded-2xl shadow-[0_1px_2px_rgba(18,33,25,0.04)] overflow-hidden ${className}`}
  >
    {(title || rightAction) && (
      <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          {title && (
            <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">{title}</h3>
          )}
          {subtitle && <p className="text-xs text-[var(--ink-muted)] mt-0.5">{subtitle}</p>}
        </div>
        {rightAction && <div className="shrink-0">{rightAction}</div>}
      </div>
    )}
    <div className={noPadding ? '' : 'p-5'}>{children}</div>
  </section>
);

export type MetricAccent = 'emerald' | 'harvest' | 'cobalt' | 'danger' | 'neutral';

interface MetricTileProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: MetricAccent;
  highlightSubtext?: 'ok' | 'warn' | 'danger' | 'neutral';
}

export const MetricTile: React.FC<MetricTileProps> = ({
  label,
  value,
  subtext,
  icon: Icon,
  accent = 'emerald',
  highlightSubtext = 'neutral',
}) => {
  const iconBox: Record<MetricAccent, string> = {
    emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    harvest: 'bg-amber-50 text-amber-800 border-amber-200',
    cobalt: 'bg-blue-50 text-blue-800 border-blue-200',
    danger: 'bg-red-50 text-red-700 border-red-200',
    neutral: 'bg-stone-100 text-stone-700 border-stone-200',
  };
  const subCls: Record<string, string> = {
    ok: 'text-emerald-800 font-semibold',
    warn: 'text-amber-800 font-semibold',
    danger: 'text-red-700 font-semibold',
    neutral: 'text-[var(--ink-secondary)]',
  };

  return (
    <div
      className="bg-[var(--surface-paper)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 shadow-[0_1px_2px_rgba(18,33,25,0.03)] transition-colors hover:border-[var(--border-strong)]"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[var(--ink-secondary)]">
          {label}
        </span>
        <div
          aria-hidden="true"
          className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${iconBox[accent]}`}
        >
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <p className="mt-3 text-3xl sm:text-[34px] leading-none font-bold tracking-[-0.03em] text-[var(--ink-primary)] tabular-data">
        {value}
      </p>
      {subtext && <p className={`mt-2 text-xs ${subCls[highlightSubtext]}`}>{subtext}</p>}
    </div>
  );
};

const STATUS_STYLE_MAP: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  Accepted: { bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200', dot: 'bg-emerald-600' },
  Available: { bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200', dot: 'bg-emerald-600' },
  Confirmed: { bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200', dot: 'bg-emerald-600' },
  Completed: { bg: 'bg-teal-50', text: 'text-teal-800', border: 'border-teal-200', dot: 'bg-teal-600' },
  Delivered: { bg: 'bg-teal-50', text: 'text-teal-800', border: 'border-teal-200', dot: 'bg-teal-600' },
  Cleared: { bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200', dot: 'bg-emerald-600' },
  Processed: { bg: 'bg-stone-100', text: 'text-stone-800', border: 'border-stone-300', dot: 'bg-stone-600' },
  Low: { bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200', dot: 'bg-emerald-600' },
  Active: { bg: 'bg-emerald-50', text: 'text-emerald-800', border: 'border-emerald-200', dot: 'bg-emerald-600' },

  Submitted: { bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200', dot: 'bg-blue-600' },
  Scheduled: { bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200', dot: 'bg-blue-600' },
  'In Use': { bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200', dot: 'bg-blue-600' },
  'Queued for Processing': { bg: 'bg-indigo-50', text: 'text-indigo-800', border: 'border-indigo-200', dot: 'bg-indigo-600' },
  Moderate: { bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200', dot: 'bg-blue-600' },
  Medium: { bg: 'bg-blue-50', text: 'text-blue-800', border: 'border-blue-200', dot: 'bg-blue-600' },

  'Under Review': { bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-200', dot: 'bg-amber-600' },
  'In Progress': { bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-200', dot: 'bg-amber-600' },
  Processing: { bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-200', dot: 'bg-amber-600' },
  'Under Maintenance': { bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-200', dot: 'bg-amber-600' },
  Rescheduled: { bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-200', dot: 'bg-amber-600' },
  High: { bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-200', dot: 'bg-amber-600' },
  Pending: { bg: 'bg-amber-50', text: 'text-amber-900', border: 'border-amber-200', dot: 'bg-amber-600' },

  Rejected: { bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-200', dot: 'bg-red-600' },
  Breakdown: { bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-200', dot: 'bg-red-600' },
  Delayed: { bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-200', dot: 'bg-red-600' },
  Reported: { bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-200', dot: 'bg-red-600' },
  Critical: { bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-200', dot: 'bg-red-600' },
  'Fully Booked': { bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-200', dot: 'bg-red-600' },
  Cancelled: { bg: 'bg-stone-100', text: 'text-stone-700', border: 'border-stone-300', dot: 'bg-stone-500' },
  Closed: { bg: 'bg-stone-100', text: 'text-stone-700', border: 'border-stone-300', dot: 'bg-stone-500' },
  Inactive: { bg: 'bg-stone-100', text: 'text-stone-700', border: 'border-stone-300', dot: 'bg-stone-500' },
  Deactivated: { bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-200', dot: 'bg-red-600' },
};

export const StatusPill: React.FC<{ status: string; label?: string }> = ({ status, label }) => {
  const st = STATUS_STYLE_MAP[status] || {
    bg: 'bg-stone-100',
    text: 'text-stone-700',
    border: 'border-stone-300',
    dot: 'bg-stone-500',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${st.bg} ${st.text} ${st.border}`}
    >
      <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full shrink-0 ${st.dot}`} />
      <span>{label || status}</span>
    </span>
  );
};

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#10241B]/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`bg-[var(--surface-paper)] border border-[var(--border-subtle)] rounded-2xl shadow-2xl w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden`}
      >
        <div className="px-6 py-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-[var(--ink-primary)] leading-snug">{title}</h3>
            {subtitle && <p className="text-xs text-[var(--ink-secondary)] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

interface EmptyStateProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon: Icon, title, description, action }) => (
  <div className="py-12 px-6 text-center flex flex-col items-center justify-center">
    <div
      aria-hidden="true"
      className="w-12 h-12 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] flex items-center justify-center mb-3"
    >
      <Icon className="w-5 h-5" />
    </div>
    <p className="text-sm font-bold text-[var(--ink-primary)]">{title}</p>
    <p className="text-xs text-[var(--ink-secondary)] mt-1 max-w-sm">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

interface RuleStripProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  items: string[];
  tone?: 'neutral' | 'emerald' | 'cobalt';
}

export const RuleStrip: React.FC<RuleStripProps> = ({
  icon: Icon,
  label,
  items,
  tone = 'neutral',
}) => {
  const toneCls: Record<'neutral' | 'emerald' | 'cobalt', string> = {
    neutral: 'bg-[var(--surface-paper)] border-[var(--border-subtle)] text-[var(--ink-secondary)]',
    emerald: 'bg-emerald-50/70 border-emerald-200 text-emerald-950',
    cobalt: 'bg-blue-50/80 border-blue-200 text-blue-950',
  };
  const iconCls: Record<'neutral' | 'emerald' | 'cobalt', string> = {
    neutral: 'text-[var(--brand-primary)]',
    emerald: 'text-emerald-800',
    cobalt: 'text-blue-700',
  };

  return (
    <div
      className={`px-3.5 py-2.5 rounded-xl border text-xs flex flex-wrap items-center gap-x-3 gap-y-1.5 ${toneCls[tone]}`}
    >
      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)] shrink-0">
        <Icon className={`w-3.5 h-3.5 ${iconCls[tone]}`} aria-hidden="true" />
        <span>{label}:</span>
      </span>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        {items.map((item, idx) => (
          <React.Fragment key={item}>
            {idx > 0 && (
              <span aria-hidden="true" className="text-[var(--border-strong)]">
                ·
              </span>
            )}
            <span>{item}</span>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
