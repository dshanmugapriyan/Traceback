import { Link } from 'react-router-dom';
import {
  Radar,
  ShieldCheck,
  Terminal,
  BrainCircuit,
  FileText,
  Lock,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/button';

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Cryptographic Evidence Vault',
    desc: 'Preserve digital artifacts with automatic SHA-256 hashing, non-destructive storage, integrity re-verification, and full custody logs.',
  },
  {
    icon: Terminal,
    title: 'Intelligent Log Telemetry',
    desc: 'Parse .txt, .log, .csv, and .json logs with timestamp extraction, deduplication, severity tagging, and grounded anomaly detection.',
  },
  {
    icon: BrainCircuit,
    title: 'AI Root Cause Engine',
    desc: 'Correlate symptoms, evidence, and log bursts into ranked root-cause hypotheses with confidence intervals and human-verified remediations.',
  },
  {
    icon: Clock,
    title: 'Chronological Case Timeline',
    desc: 'Reconstruct every action from initial alert and evidence ingestion to status transitions and analyst notes in one unified view.',
  },
  {
    icon: FileText,
    title: 'Executive PDF Dossiers',
    desc: 'Generate structured investigation reports combining evidence hashes, log summaries, AI findings, and investigator commentary.',
  },
  {
    icon: Lock,
    title: 'Role-Based Access & Audit Trail',
    desc: 'Enforce strict RBAC across Administrator, Investigator, Analyst, and Viewer roles with append-only audit records.',
  },
];

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-soc-bg text-soc-text soc-grid-bg flex flex-col">
      <header className="border-b border-soc-border bg-soc-surface/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-white">
              <Radar className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold tracking-wider text-sm">TRACEBACK</span>
              <span className="hidden sm:inline text-xs text-soc-muted ml-2">
                Digital Investigation & RCA
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link to="/dashboard">
                <Button size="sm">
                  Open Dashboard <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-14 text-center space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/30 bg-blue-500/10 px-3.5 py-1 text-xs font-medium text-blue-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            Authorized Incident Forensics & Root Cause Analysis
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight max-w-3xl mx-auto leading-tight">
            Trace Incidents to Their{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-violet-400">
              Verified Root Cause
            </span>
          </h1>

          <p className="text-sm sm:text-base text-soc-muted max-w-2xl mx-auto leading-relaxed">
            TRACEBACK unifies digital evidence preservation, multi-format log analysis, AI-assisted
            causal correlation, and immutable audit trails inside a single SOC investigation workspace.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link to={user ? '/dashboard' : '/register'}>
              <Button size="lg">
                {user ? 'Go to Operations Dashboard' : 'Launch Investigation Workspace'}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary" size="lg">
                Authorized Analyst Sign In
              </Button>
            </Link>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-soc-border bg-soc-surface p-5 space-y-3 hover:border-blue-500/40 transition-colors"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-semibold text-soc-text">{feat.title}</h3>
                  <p className="text-xs leading-relaxed text-soc-muted">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-soc-border bg-soc-surface/60 py-5 text-center text-xs text-soc-muted">
        TRACEBACK Platform — Built for Authorized Digital Investigation, Security Operations & Root Cause Analysis
      </footer>
    </div>
  );
}
