import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderSearch,
  Activity,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  Plus,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { analyticsAPI, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { DashboardCard } from '../components/DashboardCard';
import { InvestigationCard } from '../components/InvestigationCard';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/alert';
import { Skeleton } from '../components/ui/skeleton';
import { Badge } from '../components/ui/badge';
import { formatDateTime } from '../utils/formatters';

const SEVERITY_COLORS = {
  Critical: '#ef4444',
  High: '#f97316',
  Medium: '#f59e0b',
  Low: '#38bdf8',
};

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const res = await analyticsAPI.dashboard();
        if (active) setData(res.data);
      } catch (err) {
        if (active) setError(extractErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  if (error) {
    return <Alert variant="error" title="Failed to load dashboard">{error}</Alert>;
  }

  const metrics = data?.metrics || {};
  const statusData = data?.charts?.statusDistribution || [];
  const severityData = (data?.charts?.severityDistribution || []).filter((d) => d.value > 0);
  const recentInvestigations = data?.recentInvestigations || [];
  const recentAudit = data?.recentAuditActivity || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-soc-text">Operations Overview</h2>
          <p className="text-xs text-soc-muted">
            Real-time telemetry across investigations, preserved evidence, and security audit trails.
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

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <DashboardCard
          title="Total Investigations"
          value={metrics.totalInvestigations ?? 0}
          subtitle="All accessible cases"
          icon={FolderSearch}
          accent="blue"
        />
        <DashboardCard
          title="Active Cases"
          value={metrics.activeInvestigations ?? 0}
          subtitle="Open, In Progress, Review"
          icon={Activity}
          accent="violet"
        />
        <DashboardCard
          title="Completed"
          value={metrics.completedInvestigations ?? 0}
          subtitle="Resolved or Closed"
          icon={CheckCircle2}
          accent="emerald"
        />
        <DashboardCard
          title="Evidence Collected"
          value={metrics.evidenceFilesCollected ?? 0}
          subtitle="SHA-256 preserved items"
          icon={ShieldCheck}
          accent="blue"
        />
        <DashboardCard
          title="Attention Required"
          value={metrics.incidentsRequiringAttention ?? 0}
          subtitle="Active High/Critical cases"
          icon={AlertTriangle}
          accent="red"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Investigation Status Distribution</CardTitle>
            <CardDescription>Breakdown across workflow stages</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0b1120',
                    borderColor: '#1e293b',
                    borderRadius: '8px',
                    color: '#f1f5f9',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Incident Severity Distribution</CardTitle>
            <CardDescription>Proportion of Critical, High, Medium, and Low cases</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {severityData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-soc-muted">
                No investigations recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={severityData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={3}
                  >
                    {severityData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={SEVERITY_COLORS[entry.name] || '#64748b'}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b1120',
                      borderColor: '#1e293b',
                      borderRadius: '8px',
                      color: '#f1f5f9',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-sm">Recent Investigations</CardTitle>
              <CardDescription>Latest updated incident workspaces</CardDescription>
            </div>
            <Link to="/investigations" className="text-xs text-blue-400 hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {recentInvestigations.length === 0 ? (
              <div className="py-10 text-center text-xs text-soc-muted">
                No investigations yet. Create your first case to begin analyzing evidence and logs.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {recentInvestigations.map((inv) => (
                  <InvestigationCard key={inv._id} investigation={inv} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4 text-violet-400" />
              Recent Audit Activity
            </CardTitle>
            <CardDescription>Append-only operational event log</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 max-h-[380px] overflow-y-auto">
            {recentAudit.length === 0 ? (
              <div className="py-8 text-center text-xs text-soc-muted">No recent audit events.</div>
            ) : (
              recentAudit.map((item) => (
                <div
                  key={item._id}
                  className="rounded-lg border border-soc-border bg-soc-elevated p-3 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="info">{item.action}</Badge>
                    <span className="font-mono text-[10px] text-soc-muted">
                      {formatDateTime(item.timestamp)}
                    </span>
                  </div>
                  <div className="text-soc-muted">
                    {item.resourceType} • {item.userId?.name || 'System'}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
