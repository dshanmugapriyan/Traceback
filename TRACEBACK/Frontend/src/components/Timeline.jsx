import { useMemo, useState } from 'react';
import {
  FolderPlus,
  ShieldCheck,
  Terminal,
  AlertTriangle,
  BrainCircuit,
  MessageSquare,
  GitCommitHorizontal,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Badge } from './ui/badge';
import { formatDateTime } from '../utils/formatters';

const TYPE_META = {
  INVESTIGATION_CREATED: { label: 'Case Opened', icon: FolderPlus, color: 'text-blue-400 bg-blue-500/15 border-blue-500/30' },
  EVIDENCE_UPLOADED: { label: 'Evidence', icon: ShieldCheck, color: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30' },
  LOG_ANALYZED: { label: 'Log Analysis', icon: Terminal, color: 'text-sky-400 bg-sky-500/15 border-sky-500/30' },
  ANOMALY_DETECTED: { label: 'Anomaly', icon: AlertTriangle, color: 'text-red-400 bg-red-500/15 border-red-500/30' },
  AI_ANALYSIS: { label: 'AI Analysis', icon: BrainCircuit, color: 'text-violet-400 bg-violet-500/15 border-violet-500/30' },
  INVESTIGATOR_NOTE: { label: 'Note', icon: MessageSquare, color: 'text-amber-400 bg-amber-500/15 border-amber-500/30' },
  STATUS_CHANGE: { label: 'Status', icon: GitCommitHorizontal, color: 'text-slate-300 bg-slate-500/15 border-slate-500/30' },
};

export function Timeline({ events = [] }) {
  const [typeFilter, setTypeFilter] = useState('ALL');

  const filtered = useMemo(() => {
    if (typeFilter === 'ALL') return events;
    return events.filter((e) => e.type === typeFilter);
  }, [events, typeFilter]);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-sm">Investigation Chronology ({filtered.length})</CardTitle>
            <CardDescription>
              Ordered trace of evidence uploads, log findings, AI analyses, notes, and status changes.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'EVIDENCE_UPLOADED', 'LOG_ANALYZED', 'ANOMALY_DETECTED', 'AI_ANALYSIS', 'INVESTIGATOR_NOTE', 'STATUS_CHANGE'].map(
              (type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTypeFilter(type)}
                  className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                    typeFilter === type
                      ? 'border-blue-500 bg-blue-600/15 text-blue-400'
                      : 'border-soc-border bg-soc-elevated text-soc-muted hover:text-soc-text'
                  }`}
                >
                  {type === 'ALL' ? 'All Events' : TYPE_META[type]?.label || type}
                </button>
              )
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-sm text-soc-muted">
            No timeline events match the selected filter.
          </div>
        ) : (
          <div className="relative pl-6 space-y-5 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-soc-border">
            {filtered.map((evt) => {
              const meta = TYPE_META[evt.type] || TYPE_META.STATUS_CHANGE;
              const Icon = meta.icon;
              return (
                <div key={evt.id} className="relative">
                  <div
                    className={`absolute -left-6 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border ${meta.color}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="rounded-lg border border-soc-border bg-soc-elevated p-3.5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-soc-text">{evt.title}</span>
                        <Badge variant="neutral">{meta.label}</Badge>
                      </div>
                      <span className="font-mono text-[11px] text-soc-muted">
                        {formatDateTime(evt.timestamp)}
                      </span>
                    </div>
                    {evt.description && (
                      <p className="text-xs text-soc-muted leading-relaxed">{evt.description}</p>
                    )}
                    <div className="text-[11px] text-blue-400/90">Actor: {evt.actor}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
