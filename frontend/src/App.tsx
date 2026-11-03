import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Navbar } from "./components/layout/Navbar";
import { Sidebar } from "./components/layout/Sidebar";

import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { DashboardPage } from "./pages/DashboardPage";
import { RepoAssistantPage } from "./pages/RepoAssistantPage";
import { LogInvestigationPage } from "./pages/LogInvestigationPage";
import { ArchitecturePage } from "./pages/ArchitecturePage";
import { SecurityAuditPage } from "./pages/SecurityAuditPage";
import { ImpactAnalyzerPage } from "./pages/ImpactAnalyzerPage";
import { EvaluationPage } from "./pages/EvaluationPage";
import { HealthPage } from "./pages/HealthPage";
import { SettingsPage } from "./pages/SettingsPage";
import { ErrorBoundary } from "./components/ErrorBoundary";

const ProtectedLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-500 text-xs font-medium">
        <div className="flex items-center space-x-2">
          <div className="w-2.5 h-2.5 rounded-full bg-brand-500 animate-ping"></div>
          <span>Initializing RepoPilot AI session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      <Navbar />
      <div className="flex-1 flex overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto bg-slate-50/60">
          {children}
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Protected Routes */}
          <Route
            path="/"
            element={
              <ProtectedLayout>
                <DashboardPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/assistant"
            element={
              <ProtectedLayout>
                <RepoAssistantPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/assistant/:repoId"
            element={
              <ProtectedLayout>
                <RepoAssistantPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/investigations"
            element={
              <ProtectedLayout>
                <LogInvestigationPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/architecture"
            element={
              <ProtectedLayout>
                <ArchitecturePage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/security"
            element={
              <ProtectedLayout>
                <SecurityAuditPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/impact"
            element={
              <ProtectedLayout>
                <ImpactAnalyzerPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/evaluation"
            element={
              <ProtectedLayout>
                <EvaluationPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/health"
            element={
              <ProtectedLayout>
                <HealthPage />
              </ProtectedLayout>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedLayout>
                <SettingsPage />
              </ProtectedLayout>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ErrorBoundary>
  );
};
