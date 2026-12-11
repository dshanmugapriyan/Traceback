import { cn } from '../../utils/cn';

const VARIANT_CLASSES = {
  primary:
    'bg-blue-600 text-white hover:bg-blue-500 active:bg-blue-700 shadow-sm shadow-blue-950/30',
  secondary:
    'bg-soc-elevated text-soc-text border border-soc-border hover:border-blue-500/50 hover:bg-slate-800/10 dark:hover:bg-slate-800/70',
  violet:
    'bg-violet-600 text-white hover:bg-violet-500 active:bg-violet-700 shadow-sm shadow-violet-950/30',
  danger:
    'bg-red-600/90 text-white hover:bg-red-500 active:bg-red-700',
  ghost:
    'text-soc-muted hover:text-soc-text hover:bg-slate-500/10',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs rounded-md',
  md: 'h-9 px-4 text-sm rounded-lg',
  lg: 'h-11 px-5 text-sm rounded-lg',
  icon: 'h-9 w-9 rounded-lg justify-center',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:opacity-50 disabled:pointer-events-none',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
