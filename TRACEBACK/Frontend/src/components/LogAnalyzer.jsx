import { useMemo, useState } from 'react';
import {
  Upload,
  Search,
  AlertTriangle,
  CheckCircle2,
  Terminal,
  RefreshCw,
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
import { logAPI, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Select } from './ui/select';
import { Alert } from './ui/alert';
import { formatDateTime, getSeverityVariant } from '../utils/formatters';

export function LogAnalyzer({ investigationId, logs = [], onRefresh }) {
  const { user } = useAuth();
  const canUpload = user && user.role !== 'Viewer';

  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [selectedLogId, setSelectedLogId] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [anomaliesOnly, setAnomaliesOnly] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const activeLog = useMemo(() => {
    if (!logs.length) return null;
    return logs.find((l) => l._id === selectedLogId) || logs[0];
  }, [logs, selectedLogId]);

  const filteredEvents = useMemo(() => {
    if (!activeLog?.eventData) return [];
    return activeLog.eventData.filter((evt) => {
      if (severityFilter !== 'ALL' && evt.severity !== severityFilter) return false;
      if (anomaliesOnly && !evt.isAnomaly) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchMsg = evt.message?.toLowerCase().includes(q);
        const matchCat = evt.category?.toLowerCase().includes(q);
        const matchSrc = evt.source?.toLowerCase().includes(q);
        if (!matchMsg && !matchCat && !matchSrc) return false;
      }
      return true;
    });
  }, [activeLog, severityFilter, anomaliesOnly, searchQuery]);

  const chartData = useMemo(() => {
    if (!activeLog?.summary) return [];
    const s = activeLog.summary;
    return [
      { name: 'CRITICAL', count: s.criticalCount || 0 },
      { name: 'ERROR', count: s.errorCount || 0 },
      { name: 'WARNING', count: s.warningCount || 0 },
      { name: 'INFO', count: s.infoCount || 0 },
      { name: 'DEBUG', count: s.debugCount || 0 },
    ];
  }, [activeLog]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file || !investigationId) return;
    setUploading(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('investigationId', investigationId);
      const { data } = await logAPI.upload(formData);
      setSelectedLogId(data.log._id);
      setFile(null);
      const el = document.getElementById('log-file-input');
      if (el) el.value = '';
      setFeedback({
        variant: 'success',
        text: `Parsed ${data.log.summary?.parsedEvents || 0} log events from ${data.log.sourceFilename}.`,
      });
      if (onRefresh) await onRefresh();
    } catch (err) {
      setFeedback({ variant: 'error', text: extractErrorMessage(err) });
    } finally {
      setUploading(false);
    }
  };

  const handleReanalyze = async (logId) => {
    setFeedback(null);
    try {
      await logAPI.analyze(logId);
      setFeedback({ variant: 'success', text: 'Log re-analysis completed.' });
      if (onRefresh) await onRefresh();
    } catch (err) {
      setFeedback({ variant: 'error', text: extractErrorMessage(err) });
    }
  };

  return (
    <div className="space-y-5">
      {feedback && <Alert variant={feedback.variant}>{feedback.text}</Alert>}

      {canUpload && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Upload className="h-4 w-4 text-blue-400" />
              Upload System / Application Logs
            </CardTitle>
            <CardDescription>
              Supported formats: .txt, .log, .csv, .json — Treated strictly as untrusted data.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
              <div className="flex-1 w-full space-y-1.5">
                <label
                  htmlFor="log-file-input"
                  className="block text-xs font-medium text-soc-muted uppercase tracking-wider"
                >
                  Select Log File
                </label>
                <input
                  id="log-file-input"
                  type="file"
                  accept=".txt,.log,.csv,.json"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-soc-muted file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600/20 file:px-3 file:py-2 file:text-xs file:font-medium file:text-blue-400 hover:file:bg-blue-600/30"
                  required
                />
              </div>
              <Button type="submit" disabled={!file || uploading}>
                <Terminal className="h-4 w-4" />
                {uploading ? 'Parsing & Detecting...' : 'Analyze Log'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {logs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-soc-muted">
            No logs uploaded for this investigation yet. Upload a .txt, .log, .csv, or .json file to begin telemetry inspection.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              {logs.map((l) => (
                <button
                  key={l._id}
                  type="button"
                  onClick={() => setSelectedLogId(l._id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeLog?._id === l._id
                      ? 'border-blue-500 bg-blue-600/15 text-blue-400'
                      : 'border-soc-border bg-soc-surface text-soc-muted hover:text-soc-text'
                  }`}
                >
                  {l.sourceFilename} ({l.summary?.parsedEvents || 0})
                </button>
              ))}
            </div>

            {activeLog && canUpload && (
              <Button variant="secondary" size="sm" onClick={() => handleReanalyze(activeLog._id)}>
                <RefreshCw className="h-3.5 w-3.5" />
                Re-run Analysis
              </Button>
            )}
          </div>

          {activeLog && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <Card>
                  <CardContent className="p-3.5">
                    <div className="text-[11px] text-soc-muted uppercase">Parsed Events</div>
                    <div className="text-xl font-bold text-soc-text mt-0.5">
                      {activeLog.summary?.parsedEvents || 0}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3.5">
                    <div className="text-[11px] text-soc-muted uppercase">Critical</div>
                    <div className="text-xl font-bold text-red-400 mt-0.5">
                      {activeLog.summary?.criticalCount || 0}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3.5">
                    <div className="text-[11px] text-soc-muted uppercase">Errors</div>
                    <div className="text-xl font-bold text-orange-400 mt-0.5">
                      {activeLog.summary?.errorCount || 0}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3.5">
                    <div className="text-[11px] text-soc-muted uppercase">Warnings</div>
                    <div className="text-xl font-bold text-amber-400 mt-0.5">
                      {activeLog.summary?.warningCount || 0}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3.5">
                    <div className="text-[11px] text-soc-muted uppercase">Duplicates</div>
                    <div className="text-xl font-bold text-blue-400 mt-0.5">
                      {activeLog.summary?.duplicateCount || 0}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-3.5">
                    <div className="text-[11px] text-soc-muted uppercase">Anomalies</div>
                    <div className="text-xl font-bold text-violet-400 mt-0.5">
                      {activeLog.summary?.anomalyCount || 0}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {activeLog.summary?.anomalies?.length > 0 ? (
                <div className="space-y-2">
                  {activeLog.summary.anomalies.map((anom, idx) => (
                    <Alert
                      key={idx}
                      variant={anom.severity === 'Critical' ? 'error' : 'warning'}
                      title={`Anomaly Detected: ${anom.type} (${anom.severity})`}
                    >
                      {anom.description}
                    </Alert>
                  ))}
                </div>
              ) : (
                <Alert variant="success" title="No Statistical Anomalies Detected">
                  The uploaded log content did not trigger error burst, authentication spike, or critical signature thresholds.
                </Alert>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Severity Distribution</CardTitle>
                </CardHeader>
                <CardContent className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                      <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0b1120',
                          borderColor: '#1e293b',
                          borderRadius: '8px',
                          color: '#f1f5f9',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-sm">
                        Parsed Event Stream ({filteredEvents.length} shown)
                      </CardTitle>
                      <CardDescription>
                        Filter events by severity, keyword, or anomaly flag.
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative w-52">
                        <Search className="h-3.5 w-3.5 text-soc-muted absolute left-3 top-3" />
                        <Input
                          className="pl-8 h-9 text-xs"
                          placeholder="Search messages..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                        />
                      </div>
                      <Select
                        className="h-9 text-xs w-36"
                        value={severityFilter}
                        onChange={(e) => setSeverityFilter(e.target.value)}
                      >
                        <option value="ALL">All Severities</option>
                        <option value="CRITICAL">CRITICAL</option>
                        <option value="ERROR">ERROR</option>
                        <option value="WARNING">WARNING</option>
                        <option value="INFO">INFO</option>
                        <option value="DEBUG">DEBUG</option>
                      </Select>
                      <Button
                        variant={anomaliesOnly ? 'violet' : 'secondary'}
                        size="sm"
                        onClick={() => setAnomaliesOnly((v) => !v)}
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Anomalies Only
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto max-h-[420px] overflow-y-auto rounded-lg border border-soc-border">
                    <table className="w-full text-left text-xs">
                      <thead className="sticky top-0 bg-soc-elevated border-b border-soc-border text-soc-muted uppercase">
                        <tr>
                          <th className="px-3 py-2.5">#</th>
                          <th className="px-3 py-2.5">Timestamp</th>
                          <th className="px-3 py-2.5">Severity</th>
                          <th className="px-3 py-2.5">Category</th>
                          <th className="px-3 py-2.5">Message</th>
                          <th className="px-3 py-2.5">Flags</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-soc-border">
                        {filteredEvents.slice(0, 250).map((evt, idx) => (
                          <tr key={idx} className="hover:bg-slate-500/5">
                            <td className="px-3 py-2 font-mono text-soc-muted">
                              {evt.lineNumber || idx + 1}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap font-mono text-soc-muted">
                              {evt.rawTimestamp || (evt.timestamp ? formatDateTime(evt.timestamp) : '—')}
                            </td>
                            <td className="px-3 py-2">
                              <Badge variant={getSeverityVariant(evt.severity)}>
                                {evt.severity}
                              </Badge>
                            </td>
                            <td className="px-3 py-2 text-soc-text">{evt.category}</td>
                            <td className="px-3 py-2 font-mono text-[11px] text-soc-text break-all max-w-md">
                              {evt.message}
                              {evt.anomalyReason && (
                                <div className="mt-1 text-[10px] font-sans text-amber-400">
                                  Flag: {evt.anomalyReason}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap space-x-1">
                              {evt.isAnomaly && <Badge variant="critical">Anomaly</Badge>}
                              {evt.isDuplicate && (
                                <Badge variant="neutral">Dup x{evt.duplicateCount}</Badge>
                              )}
                              {!evt.isAnomaly && !evt.isDuplicate && (
                                <span className="inline-flex items-center gap-1 text-emerald-400 text-[11px]">
                                  <CheckCircle2 className="h-3 w-3" /> Normal
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
