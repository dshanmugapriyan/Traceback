import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { investigationAPI, reportAPI, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ReportViewer } from '../components/ReportViewer';
import { Card, CardContent } from '../components/ui/card';
import { Select } from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/alert';
import { Skeleton } from '../components/ui/skeleton';

export default function Reports() {
  const { user } = useAuth();
  const canGenerate = user && user.role !== 'Viewer';

  const [investigations, setInvestigations] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [comments, setComments] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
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

  const handleGenerate = async () => {
    if (!selectedId) return;
    setGenerating(true);
    setError('');
    try {
      const res = canGenerate
        ? await reportAPI.generate({ investigationId: selectedId, investigatorComments: comments })
        : await reportAPI.getByInvestigation(selectedId);
      setReport(res.data.report);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!selectedId) return;
    setDownloadingPdf(true);
    setError('');
    try {
      const res = await reportAPI.downloadPdf(selectedId, comments);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      const caseNum = report?.investigation?.caseNumber || selectedId;
      a.setAttribute('download', `TRACEBACK-Report-${caseNum}.pdf`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading) return <Skeleton className="h-72" />;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-soc-text">Investigation Reports</h2>
        <p className="text-xs text-soc-muted">
          Compile evidence hashes, log analytics, timeline milestones, and AI findings into downloadable PDF reports.
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {investigations.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-soc-muted">
            Create an investigation first to generate a report.
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Select
                  label="Select Investigation"
                  value={selectedId}
                  onChange={(e) => {
                    setSelectedId(e.target.value);
                    setReport(null);
                  }}
                >
                  {investigations.map((inv) => (
                    <option key={inv._id} value={inv._id}>
                      {inv.caseNumber} — {inv.title}
                    </option>
                  ))}
                </Select>
              </div>

              <Textarea
                label="Investigator Summary Comments (Included in PDF)"
                rows={3}
                placeholder="Add final sign-off remarks, containment verification, or stakeholder notes..."
                value={comments}
                onChange={(e) => setComments(e.target.value)}
              />

              <Button onClick={handleGenerate} disabled={generating}>
                <FileText className="h-4 w-4" />
                {generating ? 'Compiling Dossier...' : 'Generate Report Preview'}
              </Button>
            </CardContent>
          </Card>

          <ReportViewer
            report={report}
            onDownloadPdf={handleDownloadPdf}
            downloadingPdf={downloadingPdf}
          />
        </>
      )}
    </div>
  );
}
