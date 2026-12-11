import { useEffect, useState } from 'react';
import { Moon, Sun, Shield, Users, ScrollText } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { analyticsAPI, authAPI, extractErrorMessage } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';
import { Select } from '../components/ui/select';
import { Alert } from '../components/ui/alert';
import { formatDateTime } from '../utils/formatters';

export default function Settings() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [auditLogs, setAuditLogs] = useState([]);
  const [users, setUsers] = useState([]);
  const [feedback, setFeedback] = useState(null);

  const isAdmin = user?.role === 'Administrator';
  const canViewAudit = user && user.role !== 'Viewer';

  useEffect(() => {
    if (canViewAudit) {
      analyticsAPI
        .auditLogs({ limit: 50 })
        .then((res) => setAuditLogs(res.data.auditLogs || []))
        .catch(() => {});
    }
    if (isAdmin) {
      authAPI
        .listUsers()
        .then((res) => setUsers(res.data.users || []))
        .catch(() => {});
    }
  }, [canViewAudit, isAdmin]);

  const handleRoleChange = async (userId, newRole) => {
    setFeedback(null);
    try {
      await authAPI.updateUserRole(userId, { role: newRole });
      setUsers((prev) => prev.map((u) => (u._id === userId ? { ...u, role: newRole } : u)));
      setFeedback({ variant: 'success', text: 'User role updated and recorded in audit log.' });
    } catch (err) {
      setFeedback({ variant: 'error', text: extractErrorMessage(err) });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-soc-text">Settings & Audit Trail</h2>
        <p className="text-xs text-soc-muted">
          Manage interface preferences, inspect your security role, and review append-only audit logs.
        </p>
      </div>

      {feedback && <Alert variant={feedback.variant}>{feedback.text}</Alert>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Shield className="h-4 w-4 text-blue-400" />
              Account & Authorization
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-soc-border">
              <span className="text-soc-muted">Name</span>
              <span className="font-medium text-soc-text">{user?.name}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-soc-border">
              <span className="text-soc-muted">Email</span>
              <span className="font-medium text-soc-text">{user?.email}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-soc-muted">Assigned Role</span>
              <Badge variant="violet">{user?.role}</Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Workspace Appearance</CardTitle>
            <CardDescription>
              Switch between dark-first SOC mode and clean light theme.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between">
            <div className="text-xs text-soc-muted">
              Current theme: <span className="font-semibold text-soc-text capitalize">{theme}</span>
            </div>
            <Button variant="secondary" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              Switch to {theme === 'dark' ? 'Light' : 'Dark'} Mode
            </Button>
          </CardContent>
        </Card>
      </div>

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Users className="h-4 w-4 text-violet-400" />
              User Role Management (Administrator)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-soc-border text-soc-muted uppercase">
                  <tr>
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soc-border">
                  {users.map((u) => (
                    <tr key={u._id}>
                      <td className="py-2.5 pr-3 font-medium text-soc-text">{u.name}</td>
                      <td className="py-2.5 pr-3 text-soc-muted">{u.email}</td>
                      <td className="py-2.5 pr-3 w-44">
                        <Select
                          className="h-8 text-xs"
                          value={u.role}
                          disabled={u._id === user._id}
                          onChange={(e) => handleRoleChange(u._id, e.target.value)}
                        >
                          <option value="Administrator">Administrator</option>
                          <option value="Investigator">Investigator</option>
                          <option value="Analyst">Analyst</option>
                          <option value="Viewer">Viewer</option>
                        </Select>
                      </td>
                      <td className="py-2.5 text-soc-muted">{formatDateTime(u.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {canViewAudit && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <ScrollText className="h-4 w-4 text-emerald-400" />
              Immutable Audit Trail ({auditLogs.length})
            </CardTitle>
            <CardDescription>
              Append-only log of authentication, investigation, evidence, analysis, and reporting actions.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-lg border border-soc-border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-soc-elevated border-b border-soc-border text-soc-muted uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Timestamp</th>
                    <th className="px-3 py-2.5">Actor</th>
                    <th className="px-3 py-2.5">Action</th>
                    <th className="px-3 py-2.5">Resource</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-soc-border">
                  {auditLogs.map((log) => (
                    <tr key={log._id} className="hover:bg-slate-500/5">
                      <td className="px-3 py-2 font-mono text-soc-muted whitespace-nowrap">
                        {formatDateTime(log.timestamp)}
                      </td>
                      <td className="px-3 py-2 text-soc-text">
                        {log.userId?.name || 'System'} ({log.userId?.role || 'N/A'})
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="info">{log.action}</Badge>
                      </td>
                      <td className="px-3 py-2 text-soc-muted">
                        {log.resourceType} {log.resourceId ? `(${log.resourceId})` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
