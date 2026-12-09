import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppLayout } from './components/AppLayout';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { ReportLostPage } from './pages/ReportLostPage';
import { ReportFoundPage } from './pages/ReportFoundPage';
import { MyReportsPage } from './pages/MyReportsPage';
import { MatchesPage } from './pages/MatchesPage';
import { MatchDetailsPage } from './pages/MatchDetailsPage';
import { VerificationPage } from './pages/VerificationPage';
import { RecoveryPage } from './pages/RecoveryPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { AgentActivityPage } from './pages/AgentActivityPage';
import { CampusMapPage } from './pages/CampusMapPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ProfilePage } from './pages/ProfilePage';

function WithLayout({ children, requireAdmin = false }: { children: React.ReactNode; requireAdmin?: boolean }) {
  return (
    <ProtectedRoute requireAdmin={requireAdmin}>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route path="/dashboard" element={<WithLayout><DashboardPage /></WithLayout>} />
            <Route path="/report-lost" element={<WithLayout><ReportLostPage /></WithLayout>} />
            <Route path="/report-found" element={<WithLayout><ReportFoundPage /></WithLayout>} />
            <Route path="/my-reports" element={<WithLayout><MyReportsPage /></WithLayout>} />
            <Route path="/matches" element={<WithLayout><MatchesPage /></WithLayout>} />
            <Route path="/matches/:id" element={<WithLayout><MatchDetailsPage /></WithLayout>} />
            <Route path="/matches/:id/verify" element={<WithLayout><VerificationPage /></WithLayout>} />
            <Route path="/recovery" element={<WithLayout><RecoveryPage /></WithLayout>} />
            <Route path="/notifications" element={<WithLayout><NotificationsPage /></WithLayout>} />
            <Route path="/agents" element={<WithLayout><AgentActivityPage /></WithLayout>} />
            <Route path="/map" element={<WithLayout><CampusMapPage /></WithLayout>} />
            <Route path="/profile" element={<WithLayout><ProfilePage /></WithLayout>} />
            <Route path="/admin" element={<WithLayout requireAdmin><AdminDashboardPage /></WithLayout>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
