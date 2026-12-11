import { X } from 'lucide-react';

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className={`w-full ${maxWidth} rounded-xl border border-soc-border bg-soc-surface shadow-2xl`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-soc-border">
          <h3 className="text-base font-semibold text-soc-text">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-soc-muted hover:text-soc-text hover:bg-slate-500/10"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
