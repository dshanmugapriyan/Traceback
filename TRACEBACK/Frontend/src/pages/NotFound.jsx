import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '../components/ui/button';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-soc-bg flex flex-col items-center justify-center p-6 text-center space-y-4">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-red-500/30 bg-red-500/10 text-red-400">
        <ShieldAlert className="h-7 w-7" />
      </div>
      <h1 className="text-2xl font-bold text-soc-text">404 — Route Not Found</h1>
      <p className="text-sm text-soc-muted max-w-md">
        The requested investigation resource or route does not exist in TRACEBACK.
      </p>
      <Link to="/dashboard">
        <Button>
          <ArrowLeft className="h-4 w-4" />
          Return to Dashboard
        </Button>
      </Link>
    </div>
  );
}
