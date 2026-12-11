import { useEffect, useState } from 'react';
import { investigationAPI, evidenceAPI, extractErrorMessage } from '../services/api';
import { EvidenceViewer } from '../components/EvidenceViewer';
import { Card, CardContent } from '../components/ui/card';
import { Select } from '../components/ui/select';
import { Alert } from '../components/ui/alert';
import { Skeleton } from '../components/ui/skeleton';

export default function Evidence() {
  const [investigations, setInvestigations] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [evidenceList, setEvidenceList] = useState([]);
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

  const loadEvidence = async (invId) => {
    if (!invId) return;
    try {
      const { data } = await evidenceAPI.listByInvestigation(invId);
      setEvidenceList(data.evidence || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  useEffect(() => {
    if (selectedId) loadEvidence(selectedId);
  }, [selectedId]);

  if (loading) return <Skeleton className="h-72" />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-soc-text">Digital Evidence Vault</h2>
        <p className="text-xs text-soc-muted">
          Upload, inspect, and cryptographically verify SHA-256 digests across investigations.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {investigations.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-soc-muted">
            Create an investigation first to attach digital evidence.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="max-w-md">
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
            </CardContent>
          </Card>

          <EvidenceViewer
            investigationId={selectedId}
            evidenceList={evidenceList}
            onRefresh={() => loadEvidence(selectedId)}
          />
        </>
      )}
    </div>
  );
}
