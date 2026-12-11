import { useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Upload,
  Download,
  Copy,
  Check,
  History,
  FileCheck2,
} from 'lucide-react';
import { evidenceAPI, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Input } from './ui/input';
import { Alert } from './ui/alert';
import { Modal } from './ui/modal';
import { formatBytes, formatDateTime, getStatusVariant } from '../utils/formatters';

export function EvidenceViewer({ investigationId, evidenceList = [], onRefresh }) {
  const { user } = useAuth();
  const canUpload = user && user.role !== 'Viewer';

  const [file, setFile] = useState(null);
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [verifyingId, setVerifyingId] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [historyItem, setHistoryItem] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file || !investigationId) return;

    setUploading(true);
    setFeedback(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('investigationId', investigationId);
      formData.append('description', description);

      await evidenceAPI.upload(formData);
      setFile(null);
      setDescription('');
      const fileInput = document.getElementById('evidence-file-input');
      if (fileInput) fileInput.value = '';
      setFeedback({ variant: 'success', text: 'Evidence uploaded and SHA-256 digest sealed.' });
      if (onRefresh) await onRefresh();
    } catch (err) {
      setFeedback({ variant: 'error', text: extractErrorMessage(err) });
    } finally {
      setUploading(false);
    }
  };

  const handleVerify = async (id) => {
    setVerifyingId(id);
    setFeedback(null);
    try {
      const { data } = await evidenceAPI.verify(id);
      setFeedback({
        variant: data.verification.verified ? 'success' : 'error',
        text: data.verification.message,
      });
      if (onRefresh) await onRefresh();
    } catch (err) {
      setFeedback({ variant: 'error', text: extractErrorMessage(err) });
    } finally {
      setVerifyingId('');
    }
  };

  const handleDownload = async (item) => {
    try {
      const response = await evidenceAPI.download(item._id);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', item.originalFilename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setFeedback({ variant: 'error', text: extractErrorMessage(err) });
    }
  };

  const handleCopyHash = async (id, hash) => {
    await navigator.clipboard.writeText(hash);
    setCopiedId(id);
    setTimeout(() => setCopiedId(''), 1800);
  };

  return (
    <div className="space-y-5">
      {feedback && <Alert variant={feedback.variant}>{feedback.text}</Alert>}

      {canUpload && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Upload className="h-4 w-4 text-blue-400" />
              Preserve Digital Evidence
            </CardTitle>
            <CardDescription>
              Files are assigned unique storage identifiers, hashed with SHA-256, and never silently overwritten.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div className="space-y-1.5">
                <label
                  htmlFor="evidence-file-input"
                  className="block text-xs font-medium text-soc-muted uppercase tracking-wider"
                >
                  Evidence File
                </label>
                <input
                  id="evidence-file-input"
                  type="file"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-soc-muted file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600/20 file:px-3 file:py-2 file:text-xs file:font-medium file:text-blue-400 hover:file:bg-blue-600/30"
                  required
                />
              </div>

              <Input
                id="evidence-desc"
                label="Evidence Note (Optional)"
                placeholder="e.g. Firewall export from edge node"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />

              <Button type="submit" disabled={!file || uploading}>
                <FileCheck2 className="h-4 w-4" />
                {uploading ? 'Hashing & Preserving...' : 'Upload Evidence'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Preserved Evidence Vault ({evidenceList.length})</CardTitle>
          <CardDescription>
            Cryptographic integrity status and chain-of-custody access log.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {evidenceList.length === 0 ? (
            <div className="py-10 text-center text-sm text-soc-muted">
              No digital evidence has been preserved for this investigation yet.
            </div>
          ) : (
            <div className="space-y-3">
              {evidenceList.map((item) => (
                <div
                  key={item._id}
                  className="rounded-lg border border-soc-border bg-soc-elevated p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-soc-text">
                          {item.originalFilename}
                        </span>
                        <Badge variant={getStatusVariant(item.verificationStatus)}>
                          {item.verificationStatus === 'Verified' ? (
                            <ShieldCheck className="h-3 w-3" />
                          ) : (
                            <ShieldAlert className="h-3 w-3" />
                          )}
                          {item.verificationStatus}
                        </Badge>
                      </div>
                      <p className="text-xs text-soc-muted">
                        {formatBytes(item.fileSize)} • {item.mimeType} • Uploaded{' '}
                        {formatDateTime(item.uploadedAt)} by {item.uploadedBy?.name || 'Investigator'}
                      </p>
                      {item.description && (
                        <p className="text-xs text-soc-text/80 pt-1">{item.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleVerify(item._id)}
                        disabled={verifyingId === item._id}
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                        {verifyingId === item._id ? 'Verifying...' : 'Verify SHA-256'}
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => setHistoryItem(item)}>
                        <History className="h-3.5 w-3.5" />
                        Custody ({item.accessHistory?.length || 0})
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDownload(item)}>
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-md border border-soc-border bg-soc-surface px-3 py-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-soc-muted mr-2">
                        SHA-256
                      </span>
                      <code className="font-mono text-xs text-blue-400 break-all">
                        {item.sha256Hash}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyHash(item._id, item.sha256Hash)}
                      className="shrink-0 rounded p-1 text-soc-muted hover:text-soc-text"
                      title="Copy SHA-256 hash"
                    >
                      {copiedId === item._id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        open={Boolean(historyItem)}
        onClose={() => setHistoryItem(null)}
        title={`Chain of Custody — ${historyItem?.originalFilename || ''}`}
      >
        <div className="space-y-2.5 max-h-80 overflow-y-auto">
          {(historyItem?.accessHistory || []).map((entry, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between rounded-lg border border-soc-border bg-soc-elevated px-3 py-2 text-xs"
            >
              <div>
                <span className="font-semibold text-soc-text">{entry.action}</span>
                <span className="text-soc-muted">
                  {' '}
                  by {entry.userId?.name || entry.userId || 'Authorized User'}
                </span>
              </div>
              <span className="text-soc-muted">{formatDateTime(entry.timestamp)}</span>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
