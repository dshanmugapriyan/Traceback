import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { investigationAPI, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { InvestigationCard } from '../components/InvestigationCard';
import { Card, CardContent } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Select } from '../components/ui/select';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/alert';
import { Skeleton } from '../components/ui/skeleton';

export default function Investigations() {
  const { user } = useAuth();
  const [investigations, setInvestigations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [severity, setSeverity] = useState('All');
  const [category, setCategory] = useState('All');

  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const { data } = await investigationAPI.list({
          search: debouncedSearch || undefined,
          status,
          severity,
          category,
        });
        if (active) setInvestigations(data.investigations || []);
      } catch (err) {
        if (active) setError(extractErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [debouncedSearch, status, severity, category]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-soc-text">Investigations</h2>
          <p className="text-xs text-soc-muted">
            Manage active incidents, review assignments, and track root cause progress.
          </p>
        </div>
        {user && ['Administrator', 'Investigator'].includes(user.role) && (
          <Link to="/investigations/new">
            <Button>
              <Plus className="h-4 w-4" />
              New Investigation
            </Button>
          </Link>
        )}
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-soc-muted absolute left-3 top-3" />
            <Input
              className="pl-9"
              placeholder="Search case #, title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="All">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Under Review">Under Review</option>
            <option value="Resolved">Resolved</option>
            <option value="Closed">Closed</option>
          </Select>

          <Select value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </Select>

          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="All">All Categories</option>
            <option value="System Failure">System Failure</option>
            <option value="Application Error">Application Error</option>
            <option value="Network Incident">Network Incident</option>
            <option value="Security Alert">Security Alert</option>
            <option value="Data Integrity Issue">Data Integrity Issue</option>
            <option value="Unknown Incident">Unknown Incident</option>
          </Select>
        </CardContent>
      </Card>

      {error && <Alert variant="error">{error}</Alert>}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : investigations.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-soc-muted">
            No matching investigations found.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {investigations.map((inv) => (
            <InvestigationCard key={inv._id} investigation={inv} />
          ))}
        </div>
      )}
    </div>
  );
}
