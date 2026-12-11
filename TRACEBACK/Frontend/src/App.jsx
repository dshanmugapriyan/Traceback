import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Layout } from './components/Layout';

import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Investigations from './pages/Investigations';
import NewInvestigation from './pages/NewInvestigation';
import InvestigationDetails from './pages/InvestigationDetails';
import Evidence from './pages/Evidence';
import LogAnalysis from './pages/LogAnalysis';
import AIAnalysis from './pages/AIAnalysis';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-soc-bg flex items-center justify-center text-sm text-soc-muted">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/investigations" element={<Investigations />} />
              <Route
                path="/investigations/new"
                element={
                  <ProtectedRoute allowedRoles={['Administrator', 'Investigator']}>
                    <NewInvestigation />
                  </ProtectedRoute>
                }
              />
              <Route path="/investigations/:id" element={<InvestigationDetails />} />
              <Route path="/evidence" element={<Evidence />} />
              <Route path="/logs" element={<LogAnalysis />} />
              <Route path="/ai-analysis" element={<AIAnalysis />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/settings" element={<Settings />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
