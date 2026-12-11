import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { cn } from '../../utils/cn';

const ALERT_STYLES = {
  error: {
    box: 'border-red-500/30 bg-red-500/10 text-red-300',
    Icon: AlertCircle,
  },
  warning: {
    box: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    Icon: ShieldAlert,
  },
  success: {
    box: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    Icon: CheckCircle2,
  },
  info: {
    box: 'border-blue-500/30 bg-blue-500/10 text-blue-300',
    Icon: Info,
  },
};

export function Alert({ variant = 'info', title, children, className = '' }) {
  const { box, Icon } = ALERT_STYLES[variant] || ALERT_STYLES.info;
  return (
    <div className={cn('flex items-start gap-3 rounded-lg border px-4 py-3 text-sm', box, className)}>
      <Icon className="h-4 w-4 mt-0.5 shrink-0" />
      <div className="space-y-0.5">
        {title && <div className="font-semibold">{title}</div>}
        <div className="text-xs leading-relaxed opacity-90">{children}</div>
      </div>
    </div>
  );
}
