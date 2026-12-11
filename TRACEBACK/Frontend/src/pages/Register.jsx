import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Radar, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Select } from '../components/ui/select';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/alert';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Investigator',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      setError(extractErrorMessage(err, 'Registration failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-soc-bg soc-grid-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        <Link to="/" className="flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white">
            <Radar className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-wider text-soc-text">TRACEBACK</span>
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>Create Investigator Account</CardTitle>
            <CardDescription>
              Register to open investigations, verify evidence, and analyze system logs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <Alert variant="error">{error}</Alert>}

              <Input
                id="reg-name"
                label="Full Name"
                placeholder="Jordan Vance"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />

              <Input
                id="reg-email"
                type="email"
                label="Email Address"
                placeholder="jordan@organization.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />

              <Input
                id="reg-password"
                type="password"
                label="Password (min 8 chars)"
                placeholder="••••••••"
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required
              />

              <Select
                id="reg-role"
                label="Operational Role"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="Investigator">Investigator (Create & Manage Cases)</option>
                <option value="Analyst">Analyst (Logs, AI Analysis & Reports)</option>
                <option value="Viewer">Viewer (Read-Only Access)</option>
              </Select>

              <Button type="submit" className="w-full" disabled={loading}>
                <UserPlus className="h-4 w-4" />
                {loading ? 'Creating Account...' : 'Create Account'}
              </Button>
            </form>

            <p className="mt-4 text-center text-xs text-soc-muted">
              Already have an account?{' '}
              <Link to="/login" className="text-blue-400 hover:underline font-medium">
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
