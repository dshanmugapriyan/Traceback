import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BrainCircuit,
  FileText,
  History,
  MessageSquarePlus,
  ShieldAlert,
  Terminal,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import {
  investigationAPI,
  evidenceAPI,
  logAPI,
  aiAPI,
  reportAPI,
  extractErrorMessage,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { EvidenceViewer } from '../components/EvidenceViewer';
import { LogAnalyzer } from '../components/LogAnalyzer';
import { Timeline } from '../components/Timeline';
import { RootCauseGraph } from '../components/RootCauseGraph';
import { ReportViewer } from '../components/ReportViewer';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Select } from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';
import { Input } from '../components/ui/input';
import { Alert } from '../components/ui/alert';
import { Skeleton } from '../components/ui/skeleton';
import { formatDateTime, getSeverityVariant, getStatusVariant } from '../utils/formatters';

const TABS = [
  { id: 'overview', label: 'Overview & Notes' },
  { id: 'evidence', label: 'Digital Evidence', icon: ShieldAlert },
  { id: 'logs', label: 'Log Analysis', icon: Terminal },
  { id: 'ai', label: 'AI Root Cause', icon: BrainCircuit },
  { id: 'timeline', label: 'Timeline', icon: History },
  { id: 'report', label: 'Report', icon: FileText },
];

export default function InvestigationDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState('overview');
  const [investigation, setInvestigation] = useState(null);
  const [evidenceList, setEvidenceList] = useState([]);
  const [logs, setLogs] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [report, setReport] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [newStatus, setNewStatus] = useState('');
  const [statusReason, setStatusReason] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [focusQuestion, setFocusQuestion] = useState('');
  const [runningAI, setRunningAI] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const canMutate = user && ['Administrator', 'Investigator'].includes(user.role);
  const canAnalyze = user && user.role !== 'Viewer';

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [invRes, evRes, logRes, aiRes, tlRes] = await Promise.all([
        investigationAPI.getById(id),
        evidenceAPI.listByInvestigation(id),
        logAPI.listByInvestigation(id),
        aiAPI.listByInvestigation(id),
        investigationAPI.getTimeline(id),
      ]);
      setInvestigation(invRes.data.investigation);
      setNewStatus(invRes.data.investigation.status);
      setEvidenceList(evRes.data.evidence || []);
      setLogs(logRes.data.logs || []);
      setAnalyses(aiRes.data.analyses || []);
      setTimeline(tlRes.data.timeline || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await investigationAPI.update(id, { status: newStatus, statusReason });
      setStatusReason('');
      setFeedback({ variant: 'success', text: `Investigation status updated to ${newStatus}.` });
      await loadAll();
    } catch (err) {
      setFeedback({ variant: 'error', text: extractErrorMessage(err) });
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    setFeedback(null);
    try {
      await investigationAPI.addNote(id, { content: noteContent.trim() });
      setNoteContent('');
      setFeedback({ variant: 'success', text: 'Investigator note recorded.' });
      await loadAll();
    } catch (err) {
      setFeedback({ variant: 'error', text: extractErrorMessage(err) });
    }
  };

  const handleRunAI = async (mode) => {
    setRunningAI(true);
    setFeedback(null);
    try {
      const payload = { investigationId: id, focusQuestion: focusQuestion.trim() || undefined };
      if (mode === 'root-cause') await aiAPI.rootCauseAnalysis(payload);
      else if (mode === 'summarize') await aiAPI.summarize(payload);
      else await aiAPI.recommendations(payload);

      setFeedback({ variant: 'success', text: 'Root cause analysis completed and saved.' });
      await loadAll();
    } catch (err) {
      setFeedback({ variant: 'error', text: extractErrorMessage(err) });
    } finally {
      setRunningAI(false);
    }
  };

  const handleLoadReport = async () => {
    setFeedback(null);
    try {
      const { data } = await reportAPI.getByInvestigation(id);
      setReport(data.report);
    } catch (err) {
      setFeedback({ variant: 'error', text: extractErrorMessage(err) });
    }
  };

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const res = await reportAPI.downloadPdf(id);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', `TRACEBACK-Report-${investigation?.caseNumber || id}.pdf`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setFeedback({ variant: 'error', text: extractErrorMessage(err) });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete investigation ${investigation?.caseNumber}? This cannot be undone.`)) {
      return;
    }
    try {
      await investigationAPI.remove(id);
      navigate('/investigations');
    } catch (err) {
      setFeedback({ variant: 'error', text: extractErrorMessage(err) });
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (error || !investigation) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => navigate('/investigations')}>
          <ArrowLeft className="h-4 w-4" /> Back to Investigations
        </Button>
        <Alert variant="error" title="Unable to open investigation">
          {error || 'Investigation not found.'}
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => navigate('/investigations')}
            className="inline-flex items-center gap-1.5 text-xs text-soc-muted hover:text-soc-text"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All Investigations
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xs font-semibold text-blue-400">
              {investigation.caseNumber}
            </span>
            <h2 className="text-xl font-bold text-soc-text">{investigation.title}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <Badge variant={getSeverityVariant(investigation.severity)}>
              {investigation.severity} Severity
            </Badge>
            <Badge variant={getStatusVariant(investigation.status)}>{investigation.status}</Badge>
            <Badge variant="neutral">{investigation.category}</Badge>
            <span className="text-xs text-soc-muted">
              Opened {formatDateTime(investigation.createdAt)} by{' '}
              {investigation.createdBy?.name || 'Unknown'}
            </span>
          </div>
        </div>

        {canMutate && (
          <Button variant="danger" size="sm" onClick={handleDelete}>
            <Trash2 className="h-3.5 w-3.5" />
            Delete Case
          </Button>
        )}
      </div>

      {feedback && <Alert variant={feedback.variant}>{feedback.text}</Alert>}

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-soc-border pb-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id === 'report' && !report) handleLoadReport();
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-soc-surface border border-soc-border text-soc-muted hover:text-soc-text'
              }`}
            >
              {Icon && <Icon className="h-3.5 w-3.5" />}
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Incident Description & Scope</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm leading-relaxed text-soc-text whitespace-pre-wrap">
                  {investigation.description}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-soc-border text-xs">
                  <div>
                    <span className="text-soc-muted block">Priority</span>
                    <span className="font-semibold text-soc-text">{investigation.priority}</span>
                  </div>
                  <div>
                    <span className="text-soc-muted block">Evidence Items</span>
                    <span className="font-semibold text-soc-text">{evidenceList.length}</span>
                  </div>
                  <div>
                    <span className="text-soc-muted block">Log Sources</span>
                    <span className="font-semibold text-soc-text">{logs.length}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  Investigator Notes ({investigation.notes?.length || 0})
                </CardTitle>
                <CardDescription>
                  Document analytical observations, handoff notes, and verification findings.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {canAnalyze && (
                  <form onSubmit={handleAddNote} className="space-y-2.5">
                    <Textarea
                      rows={3}
                      placeholder="Add an analytical note or verification finding..."
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                    />
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" disabled={!noteContent.trim()}>
                        <MessageSquarePlus className="h-3.5 w-3.5" />
                        Add Note
                      </Button>
                    </div>
                  </form>
                )}

                <div className="space-y-2.5">
                  {(investigation.notes || []).length === 0 ? (
                    <p className="text-xs text-soc-muted">No investigator notes recorded yet.</p>
                  ) : (
                    [...investigation.notes].reverse().map((note) => (
                      <div
                        key={note._id}
                        className="rounded-lg border border-soc-border bg-soc-elevated p-3.5 space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-soc-text">
                            {note.author?.name || 'Analyst'}
                          </span>
                          <span className="text-soc-muted">{formatDateTime(note.createdAt)}</span>
                        </div>
                        <p className="text-xs text-soc-text/90 whitespace-pre-wrap">
                          {note.content}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-5">
            {canMutate && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Workflow Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleStatusUpdate} className="space-y-3">
                    <Select
                      label="Case Status"
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Under Review">Under Review</option>
                      <option value="Resolved">Resolved</option>
                      <option value="Closed">Closed</option>
                    </Select>
                    <Input
                      label="Transition Reason"
                      placeholder="e.g. Verified root cause in auth logs"
                      value={statusReason}
                      onChange={(e) => setStatusReason(e.target.value)}
                    />
                    <Button type="submit" className="w-full" size="sm">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Update Status
                    </Button>
                  </form>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Assigned Team</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {(investigation.assignedUsers || []).map((member) => (
                  <div
                    key={member._id}
                    className="flex items-center justify-between rounded-lg border border-soc-border bg-soc-elevated px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-medium text-soc-text">{member.name}</div>
                      <div className="text-[11px] text-soc-muted">{member.email}</div>
                    </div>
                    <Badge variant="violet">{member.role}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'evidence' && (
        <EvidenceViewer
          investigationId={id}
          evidenceList={evidenceList}
          onRefresh={loadAll}
        />
      )}

      {activeTab === 'logs' && (
        <LogAnalyzer investigationId={id} logs={logs} onRefresh={loadAll} />
      )}

      {activeTab === 'ai' && (
        <div className="space-y-5">
          {canAnalyze && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <BrainCircuit className="h-4 w-4 text-violet-400" />
                  Run AI-Assisted Investigation Engine
                </CardTitle>
                <CardDescription>
                  Correlates investigation metadata, evidence integrity, and uploaded logs via backend LLM API (with deterministic local fallback).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Input
                  label="Optional Analyst Focus Question"
                  placeholder="e.g. Did failed auth attempts precede the database timeout?"
                  value={focusQuestion}
                  onChange={(e) => setFocusQuestion(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="violet"
                    onClick={() => handleRunAI('root-cause')}
                    disabled={runningAI}
                  >
                    <BrainCircuit className="h-4 w-4" />
                    {runningAI ? 'Analyzing...' : 'Run Root Cause Analysis'}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleRunAI('summarize')}
                    disabled={runningAI}
                  >
                    Summarize Incident
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleRunAI('recommendations')}
                    disabled={runningAI}
                  >
                    Generate Remediation Plan
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          <RootCauseGraph analysis={analyses[0] || null} />
        </div>
      )}

      {activeTab === 'timeline' && <Timeline events={timeline} />}

      {activeTab === 'report' && (
        <ReportViewer
          report={report}
          onDownloadPdf={handleDownloadPdf}
          downloadingPdf={downloadingPdf}
        />
      )}
    </div>
  );
}
