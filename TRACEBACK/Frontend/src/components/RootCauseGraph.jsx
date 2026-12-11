import {
  BrainCircuit,
  ShieldAlert,
  CheckCircle2,
  GitFork,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Badge } from './ui/badge';
import { Alert } from './ui/alert';
import { formatDateTime } from '../utils/formatters';

export function RootCauseGraph({ analysis }) {
  if (!analysis) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-soc-muted">
          Run AI Root Cause Analysis to generate causal hypotheses, confidence levels, and safe remediation steps.
        </CardContent>
      </Card>
    );
  }

  const { findings, suspectedRootCauses = [], confidence, recommendations = [], providerMetadata } =
    analysis;

  const confidenceChartData = suspectedRootCauses.map((rc, idx) => ({
    name: `Hypothesis ${idx + 1}`,
    score: rc.confidenceScore || 0,
    cause: rc.cause,
  }));

  return (
    <div className="space-y-5">
      <Alert variant="warning" title="Human Verification Required">
        {confidence?.uncertaintyNote ||
          'AI-assisted root cause findings are investigative suggestions only and require verification by an authorized human analyst.'}
      </Alert>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-sm">
                <BrainCircuit className="h-4 w-4 text-violet-400" />
                Root Cause Summary
              </CardTitle>
              <CardDescription>
                Generated {formatDateTime(analysis.createdAt)} • Model:{' '}
                <span className="font-mono">{providerMetadata?.model || 'N/A'}</span>
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={analysis.aiPowered ? 'violet' : 'info'}>
                <Sparkles className="h-3 w-3" />
                {analysis.aiPowered ? 'AI Provider' : 'Local Correlation Fallback'}
              </Badge>
              <Badge
                variant={
                  confidence?.score >= 75
                    ? 'success'
                    : confidence?.score >= 45
                      ? 'warning'
                      : 'neutral'
                }
              >
                Confidence: {confidence?.level} ({confidence?.score || 0}%)
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm leading-relaxed text-soc-text">{findings?.rootCauseSummary}</p>

          {providerMetadata?.fallbackUsed && providerMetadata?.fallbackReason && (
            <p className="text-xs text-amber-400">
              Fallback notice: {providerMetadata.fallbackReason}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Visual Causal Chain */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <GitFork className="h-4 w-4 text-blue-400" />
            Causal Correlation Map
          </CardTitle>
          <CardDescription>
            Trace from observed symptoms and contributing factors to plausible root causes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
            <div className="rounded-lg border border-soc-border bg-soc-elevated p-4 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-orange-400">
                1. Identified Symptoms
              </div>
              <ul className="space-y-1.5 text-xs text-soc-text">
                {(findings?.identifiedSymptoms || []).map((sym, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <ArrowRight className="h-3.5 w-3.5 text-orange-400 mt-0.5 shrink-0" />
                    <span>{sym}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-soc-border bg-soc-elevated p-4 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-blue-400">
                2. Contributing Factors
              </div>
              <ul className="space-y-1.5 text-xs text-soc-text">
                {(findings?.contributingFactors || []).map((cf, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <ArrowRight className="h-3.5 w-3.5 text-blue-400 mt-0.5 shrink-0" />
                    <span>{cf}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-violet-500/30 bg-violet-500/5 p-4 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-violet-400">
                3. Supporting Evidence
              </div>
              <ul className="space-y-1.5 text-xs text-soc-text">
                {(findings?.supportingEvidence || []).map((ev, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-violet-400 mt-0.5 shrink-0" />
                    <span className="break-words">{ev}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Suspected Root Causes + Confidence Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">Suspected Root Causes & Plausibility</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {suspectedRootCauses.map((rc, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-soc-border bg-soc-elevated p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-soc-text">
                    {idx + 1}. {rc.cause}
                  </h4>
                  <Badge variant="violet">
                    {rc.confidenceLabel} ({rc.confidenceScore}%)
                  </Badge>
                </div>
                <p className="text-xs text-soc-muted leading-relaxed">
                  {rc.plausibilityExplanation}
                </p>
                {rc.evidenceRefs?.length > 0 && (
                  <div className="pt-1 flex flex-wrap gap-1.5">
                    {rc.evidenceRefs.map((ref, rIdx) => (
                      <code
                        key={rIdx}
                        className="rounded bg-soc-surface border border-soc-border px-2 py-0.5 font-mono text-[10px] text-blue-400"
                      >
                        {ref}
                      </code>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Hypothesis Confidence</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={confidenceChartData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis type="number" domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} width={85} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1120',
                    borderColor: '#1e293b',
                    borderRadius: '8px',
                    color: '#f1f5f9',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="score" fill="#8b5cf6" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Recommendations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <ShieldAlert className="h-4 w-4 text-emerald-400" />
            Recommended Safe Next Steps
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {recommendations.map((rec, idx) => (
            <div
              key={idx}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-soc-border bg-soc-elevated p-3.5"
            >
              <div className="space-y-0.5">
                <div className="text-xs font-medium text-soc-text">
                  {idx + 1}. {rec.step}
                </div>
                <div className="text-[11px] text-soc-muted">
                  Category: {rec.category || 'Remediation'} • Human sign-off required
                </div>
              </div>
              <Badge
                variant={
                  rec.priority === 'Immediate'
                    ? 'critical'
                    : rec.priority === 'Short-term'
                      ? 'warning'
                      : 'info'
                }
              >
                {rec.priority}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
