import { useEffect, useState } from 'react';
import { investigationAPI, logAPI, extractErrorMessage } from '../services/api';
import { LogAnalyzer } from '../components/LogAnalyzer';
import { Card, CardContent } from '../components/ui/card';
import { Select } from '../components/ui/select';
import { Alert } from '../components/ui/alert';
import { Skeleton } from '../components/ui/skeleton';

export default function LogAnalysis() {
  const [investigations, setInvestigations] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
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

  const loadLogs = async (invId) => {
    if (!invId) return;
    try {
      const { data } = await logAPI.listByInvestigation(invId);
      setLogs(data.logs || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    if (selectedId) loadLogs(selectedId);
  }, [selectedId]);

  if (loading) return <Skeleton className="h-72" />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-soc-text">Intelligent Log Analysis</h2>
        <p className="text-xs text-soc-muted">
          Parse structured and unstructured logs, deduplicate noisy events, and surface grounded anomalies.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {investigations.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-soc-muted">
            Create an investigation first to upload and analyze system logs.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="max-w-md">
              <Select
                label="Target Investigation"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {investigations.map((inv) => (
                  <option key={inv._id} value={inv._id}>
                    {inv.caseNumber} — {inv.title}
                  </option>
                ))}
              </Select>
            </CardContent>
          </Card>

          <LogAnalyzer
            investigationId={selectedId}
            logs={logs}
            onRefresh={() => loadLogs(selectedId)}
          />
        </>
      )}
    </div>
  );
}
