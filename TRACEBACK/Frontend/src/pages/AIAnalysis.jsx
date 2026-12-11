import { useEffect, useState } from 'react';
import { BrainCircuit } from 'lucide-react';
import { investigationAPI, aiAPI, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { RootCauseGraph } from '../components/RootCauseGraph';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Select } from '../components/ui/select';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/alert';
import { Skeleton } from '../components/ui/skeleton';

export default function AIAnalysis() {
  const { user } = useAuth();
  const canAnalyze = user && user.role !== 'Viewer';

  const [investigations, setInvestigations] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [analyses, setAnalyses] = useState([]);
  const [selectedAnalysisId, setSelectedAnalysisId] = useState('');
  const [focusQuestion, setFocusQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function init() {
      try {
        const { data } = await investigationAPI.list();
        const list = data.investigations || [];
        setInvestigations(list);
        if (list.length > 0) setSelectedId(list[0]._id);
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  const loadAnalyses = async (invId) => {
    if (!invId) return;
    try {
      const { data } = await aiAPI.listByInvestigation(invId);
      const list = data.analyses || [];
      setAnalyses(list);
      setSelectedAnalysisId(list[0]?._id || '');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    if (selectedId) loadAnalyses(selectedId);
  }, [selectedId]);

  const handleRun = async (mode) => {
    if (!selectedId) return;
    setRunning(true);
    setError('');
    try {
      const payload = {
        investigationId: selectedId,
        focusQuestion: focusQuestion.trim() || undefined,
      };
      const res =
        mode === 'root-cause'
          ? await aiAPI.rootCauseAnalysis(payload)
          : mode === 'summarize'
            ? await aiAPI.summarize(payload)
            : await aiAPI.recommendations(payload);

      await loadAnalyses(selectedId);
      if (res.data?.analysis?._id) {
        setSelectedAnalysisId(res.data.analysis._id);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <Skeleton className="h-72" />;

  const activeAnalysis = analyses.find((a) => a._id === selectedAnalysisId) || analyses[0] || null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-soc-text">AI-Powered Root Cause Analysis</h2>
        <p className="text-xs text-soc-muted">
          Correlate investigation records, digital evidence, and log anomalies into structured root-cause hypotheses.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {investigations.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-soc-muted">
            Create an investigation first to run root cause analysis.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Analysis Controls</CardTitle>
              <CardDescription>
                All uploaded logs are treated as untrusted data. Results are suggestions requiring human review.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Select
                  label="Select Investigation"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                >
                  {investigations.map((inv) => (
                    <option key={inv._id} value={inv._id}>
                      {inv.caseNumber} — {inv.title}
                    </option>
                  ))}
                </Select>

                <Input
                  label="Analyst Focus Question (Optional)"
                  placeholder="e.g. Identify the initial trigger for service degradation"
                  value={focusQuestion}
                  onChange={(e) => setFocusQuestion(e.target.value)}
                />
              </div>

              {canAnalyze && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="violet" onClick={() => handleRun('root-cause')} disabled={running}>
                    <BrainCircuit className="h-4 w-4" />
                    {running ? 'Running Analysis...' : 'Run Root Cause Analysis'}
                  </Button>
                  <Button variant="secondary" onClick={() => handleRun('summarize')} disabled={running}>
                    Summarize Incident
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => handleRun('recommendations')}
                    disabled={running}
                  >
                    Remediation Recommendations
                  </Button>
                </div>
              )}

              {analyses.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-soc-border">
                  <span className="text-xs text-soc-muted">Saved Runs:</span>
                  {analyses.map((a, idx) => (
                    <button
                      key={a._id}
                      type="button"
                      onClick={() => setSelectedAnalysisId(a._id)}
                      className={`rounded-md border px-2.5 py-1 text-xs ${
                        activeAnalysis?._id === a._id
                          ? 'border-violet-500 bg-violet-500/15 text-violet-300'
                          : 'border-soc-border bg-soc-elevated text-soc-muted'
                      }`}
                    >
                      #{analyses.length - idx} {a.analysisType}
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <RootCauseGraph analysis={activeAnalysis} />
        </>
      )}
    </div>
  );
}
