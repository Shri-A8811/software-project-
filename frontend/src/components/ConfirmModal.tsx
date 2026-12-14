import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { ModalShell, BTN_SECONDARY, BTN_DANGER, BTN_PRIMARY, LABEL_CLS, TEXTAREA_CLS } from './ui';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  confirmTone?: 'danger' | 'primary';
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  defaultReason?: string;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}

const ConfirmModalInner: React.FC<Omit<ConfirmModalProps, 'open'>> = ({
  title,
  description,
  confirmLabel = 'Confirm',
  confirmTone = 'danger',
  requireReason = false,
  reasonLabel = 'Reason',
  reasonPlaceholder = 'Enter reason...',
  defaultReason = '',
  onConfirm,
  onCancel,
}) => {
  const [reason, setReason] = useState(defaultReason);

  return (
    <ModalShell open onClose={onCancel} title={title} maxWidthClass="max-w-md">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            aria-hidden="true"
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              confirmTone === 'danger' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
          </div>
          <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">{description}</p>
        </div>

        {requireReason && (
          <div>
            <label className={LABEL_CLS}>{reasonLabel}</label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              className={TEXTAREA_CLS}
            />
          </div>
        )}

        <div className="pt-2 flex justify-end gap-2.5">
          <button type="button" onClick={onCancel} className={BTN_SECONDARY}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(reason)}
            className={confirmTone === 'danger' ? BTN_DANGER : BTN_PRIMARY}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const ConfirmModal: React.FC<ConfirmModalProps> = ({ open, ...rest }) => {
  if (!open) return null;
  return <ConfirmModalInner key={`${rest.title}-${rest.defaultReason || ''}`} {...rest} />;
};
