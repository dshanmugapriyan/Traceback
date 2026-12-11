import { cn } from '../../utils/cn';

export function Textarea({ className = '', label, error, id, rows = 4, ...props }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-medium text-soc-muted uppercase tracking-wider">
          {label}
        </label>
      )}
      <textarea
        id={id}
        rows={rows}
        className={cn(
          'w-full rounded-lg border border-soc-border bg-soc-elevated px-3 py-2.5 text-sm text-soc-text placeholder:text-soc-muted/60 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50',
          error && 'border-red-500',
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
