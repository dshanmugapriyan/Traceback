import { Download, FileText, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { formatDateTime, formatBytes, getSeverityVariant, getStatusVariant } from '../utils/formatters';

export function ReportViewer({ report, onDownloadPdf, downloadingPdf }) {
  if (!report) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-soc-muted">
          Select an investigation and generate a report to preview the structured dossier.
        </CardContent>
      </Card>
    );
  }

  const { investigation, evidenceSummary, logAnalysisSummary, aiRootCauseAnalysis, timeline, investigatorComments } =
    report;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-400" />
              Investigation Report — {investigation.caseNumber}
            </CardTitle>
            <CardDescription>
              Generated {formatDateTime(report.generatedAt)}
            </CardDescription>
          </div>
          <Button onClick={onDownloadPdf} disabled={downloadingPdf}>
            <Download className="h-4 w-4" />
            {downloadingPdf ? 'Generating PDF...' : 'Download PDF Report'}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <section className="rounded-lg border border-soc-border bg-soc-elevated p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-soc-text">{investigation.title}</h4>
            <div className="flex gap-1.5">
              <Badge variant={getSeverityVariant(investigation.severity)}>
                {investigation.severity}
              </Badge>
              <Badge variant={getStatusVariant(investigation.status)}>{investigation.status}</Badge>
            </div>
          </div>
          <p className="text-xs text-soc-muted leading-relaxed">{investigation.description}</p>
          <div className="text-[11px] text-soc-muted pt-1">
            Category: {investigation.category} • Lead: {investigation.createdBy?.name || 'N/A'}
          </div>
        </section>

        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-soc-muted">
            Digital Evidence Summary ({evidenceSummary?.totalFiles || 0})
          </h4>
          {evidenceSummary?.items?.length ? (
            <div className="space-y-2">
              {evidenceSummary.items.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-soc-border bg-soc-elevated px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-medium text-soc-text">{ev.originalFilename}</span>
                    <span className="text-soc-muted ml-2">({formatBytes(ev.fileSize)})</span>
                    <div className="font-mono text-[10px] text-blue-400 mt-0.5 break-all">
                      SHA-256: {ev.sha256Hash}
                    </div>
                  </div>
                  <Badge variant={getStatusVariant(ev.verificationStatus)}>
                    <ShieldCheck className="h-3 w-3" />
                    {ev.verificationStatus}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-soc-muted">No evidence files attached.</p>
          )}
        </section>

        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-soc-muted">
            Log Analysis Summary ({logAnalysisSummary?.totalLogFiles || 0} sources)
          </h4>
          {logAnalysisSummary?.files?.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {logAnalysisSummary.files.map((lf) => (
                <div
                  key={lf.id}
                  className="rounded-lg border border-soc-border bg-soc-elevated p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-soc-text">{lf.sourceFilename}</span>
                    <Badge variant={getSeverityVariant(lf.severity)}>{lf.severity}</Badge>
                  </div>
                  <div className="text-soc-muted">
                    Events: {lf.summary?.parsedEvents || 0} • Critical:{' '}
                    {lf.summary?.criticalCount || 0} • Errors: {lf.summary?.errorCount || 0} •
                    Anomalies: {lf.summary?.anomalyCount || 0}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-soc-muted">No log analyses recorded.</p>
          )}
        </section>

        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-soc-muted">
            AI-Assisted Root Cause Findings
          </h4>
          {aiRootCauseAnalysis ? (
            <div className="rounded-lg border border-violet-500/30 bg-violet-500/5 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-soc-text">
                  Confidence: {aiRootCauseAnalysis.confidence?.level} (
                  {aiRootCauseAnalysis.confidence?.score}%)
                </span>
                <Badge variant="violet">
                  {aiRootCauseAnalysis.aiPowered ? 'AI Provider' : 'Local Fallback'}
                </Badge>
              </div>
              <p className="text-soc-text leading-relaxed">
                {aiRootCauseAnalysis.findings?.rootCauseSummary}
              </p>
              {aiRootCauseAnalysis.recommendations?.length > 0 && (
                <ul className="list-disc pl-5 space-y-1 text-soc-muted">
                  {aiRootCauseAnalysis.recommendations.map((r, i) => (
                    <li key={i}>
                      <span className="text-soc-text font-medium">[{r.priority}]</span> {r.step}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="text-xs text-soc-muted">No AI root cause analysis executed yet.</p>
          )}
        </section>

        {investigatorComments && (
          <section className="space-y-1.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-soc-muted">
              Investigator Comments
            </h4>
            <p className="rounded-lg border border-soc-border bg-soc-elevated p-3 text-xs text-soc-text whitespace-pre-wrap">
              {investigatorComments}
            </p>
          </section>
        )}

        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-soc-muted">
            Timeline Snapshot ({timeline?.length || 0} events)
          </h4>
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {(timeline || []).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 rounded border border-soc-border bg-soc-elevated px-3 py-1.5 text-xs"
              >
                <span className="text-soc-text truncate">{t.title}</span>
                <span className="font-mono text-[11px] text-soc-muted shrink-0">
                  {formatDateTime(t.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </CardContent>
    </Card>
  );
}
