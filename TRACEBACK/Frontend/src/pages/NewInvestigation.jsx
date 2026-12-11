import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FilePlus2, ArrowLeft } from 'lucide-react';
import { authAPI, investigationAPI, extractErrorMessage } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Select } from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/alert';

export default function NewInvestigation() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Security Alert',
    severity: 'High',
    priority: 'High',
    tagsText: '',
  });
  const [users, setUsers] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    authAPI
      .listUsers()
      .then((res) => setUsers(res.data.users || []))
      .catch(() => {});
  }, []);

  const toggleAssignee = (userId) => {
    setSelectedUsers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const tags = form.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const { data } = await investigationAPI.create({
        title: form.title,
        description: form.description,
        category: form.category,
        severity: form.severity,
        priority: form.priority,
        assignedUsers: selectedUsers,
        tags,
      });
      navigate(`/investigations/${data.investigation._id}`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <Button variant="ghost" size="sm" onClick={() => navigate('/investigations')}>
        <ArrowLeft className="h-4 w-4" />
        Back to Investigations
      </Button>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FilePlus2 className="h-5 w-5 text-blue-400" />
            Create Digital Investigation
          </CardTitle>
          <CardDescription>
            Document the initial incident parameters and assign authorized team members.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <Alert variant="error">{error}</Alert>}

            <Input
              id="inv-title"
              label="Investigation Title"
              placeholder="e.g. Production Auth Service 502 Spike & Brute Force Alert"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />

            <Textarea
              id="inv-desc"
              label="Incident Description"
              rows={4}
              placeholder="Describe observed symptoms, affected services, initial detection time, and blast radius..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                id="inv-category"
                label="Incident Category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="System Failure">System Failure</option>
                <option value="Application Error">Application Error</option>
                <option value="Network Incident">Network Incident</option>
                <option value="Security Alert">Security Alert</option>
                <option value="Data Integrity Issue">Data Integrity Issue</option>
                <option value="Unknown Incident">Unknown Incident</option>
              </Select>

              <Select
                id="inv-severity"
                label="Severity"
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </Select>

              <Select
                id="inv-priority"
                label="Priority"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                <option value="Urgent">Urgent</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </Select>
            </div>

            <Input
              id="inv-tags"
              label="Tags (comma-separated)"
              placeholder="auth, production, gateway"
              value={form.tagsText}
              onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
            />

            {users.length > 0 && (
              <div className="space-y-2">
                <span className="block text-xs font-medium text-soc-muted uppercase tracking-wider">
                  Assign Team Members
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto rounded-lg border border-soc-border bg-soc-elevated p-3">
                  {users.map((u) => (
                    <label
                      key={u._id}
                      className="flex items-center gap-2.5 text-xs text-soc-text cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedUsers.includes(u._id)}
                        onChange={() => toggleAssignee(u._id)}
                        className="rounded border-soc-border"
                      />
                      <span className="truncate">
                        {u.name} <span className="text-soc-muted">({u.role})</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => navigate('/investigations')}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? 'Opening Case...' : 'Create Investigation'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
