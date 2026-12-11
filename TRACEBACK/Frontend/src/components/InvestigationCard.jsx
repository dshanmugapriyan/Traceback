import { Link } from 'react-router-dom';
import { Calendar, Users, ArrowUpRight } from 'lucide-react';
import { Card, CardContent } from './ui/card';
import { Badge } from './ui/badge';
import { formatDateTime, getSeverityVariant, getStatusVariant } from '../utils/formatters';

export function InvestigationCard({ investigation }) {
  return (
    <Link to={`/investigations/${investigation._id}`} className="block group">
      <Card className="h-full hover:border-blue-500/45 transition-all">
        <CardContent className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <span className="font-mono text-xs font-medium text-blue-400">
              {investigation.caseNumber}
            </span>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              <Badge variant={getSeverityVariant(investigation.severity)}>
                {investigation.severity}
              </Badge>
              <Badge variant={getStatusVariant(investigation.status)}>
                {investigation.status}
              </Badge>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-soc-text group-hover:text-blue-400 transition-colors line-clamp-1 flex items-center justify-between gap-2">
              <span>{investigation.title}</span>
              <ArrowUpRight className="h-4 w-4 shrink-0 opacity-50 group-hover:opacity-100" />
            </h4>
            <p className="mt-1 text-xs text-soc-muted line-clamp-2">{investigation.description}</p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-soc-border text-[11px] text-soc-muted">
            <span className="rounded bg-soc-elevated px-2 py-0.5 border border-soc-border">
              {investigation.category}
            </span>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                {investigation.assignedUsers?.length || 1}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {formatDateTime(investigation.updatedAt)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
