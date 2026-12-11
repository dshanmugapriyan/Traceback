import { Card, CardContent } from './ui/card';
import { cn } from '../utils/cn';

const ACCENT_MAP = {
  blue: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  violet: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  amber: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  red: 'text-red-400 bg-red-500/10 border-red-500/20',
};

export function DashboardCard({ title, value, subtitle, icon: Icon, accent = 'blue' }) {
  return (
    <Card className="hover:border-blue-500/35 transition-colors">
      <CardContent className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-soc-muted">{title}</p>
          <p className="text-2xl font-bold tracking-tight text-soc-text">{value}</p>
          {subtitle && <p className="text-xs text-soc-muted">{subtitle}</p>}
        </div>
        {Icon && (
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border',
              ACCENT_MAP[accent] || ACCENT_MAP.blue
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
