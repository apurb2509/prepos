import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { useThemeStore } from './store/themeStore';
import { useOfflineStore } from './store/offlineStore';
import { useToastStore } from './store/toastStore';
import { AppShell } from './components/layout/AppShell';
import { Preloader } from './components/common/Preloader';
import { ToastContainer } from './components/common/ToastContainer';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { SettingsPage } from './pages/Settings/SettingsPage';
import { ModulePlaceholderPage } from './pages/ModulePlaceholderPage';

export function App() {
  const fetchMe = useAuthStore((s) => s.fetchMe);
  const applyTheme = useThemeStore((s) => s.applyTheme);
  const { setOnline, flushQueue } = useOfflineStore();
  const pushToast = useToastStore((s) => s.push);

  useEffect(() => {
    applyTheme();
    void fetchMe();
  }, [applyTheme, fetchMe]);

  useEffect(() => {
    const handleOnline = async () => {
      setOnline(true);
      const count = await flushQueue();
      if (count > 0) {
        pushToast({
          variant: 'success',
          title: 'Back online',
          description: `Synced ${count} offline action(s).`,
        });
      }
    };
    const handleOffline = () => {
      setOnline(false);
      pushToast({
        variant: 'warning',
        title: 'You are offline',
        description: 'Task updates will queue locally until you reconnect.',
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushQueue, pushToast, setOnline]);

  return (
    <BrowserRouter>
      <Preloader />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route
              path="/dsa"
              element={
                <ModulePlaceholderPage
                  title="DSA Question Library"
                  phase="Phase 2 — DSA"
                  description="Server-side paginated question bank, multi-filter search, attempt history, and daily 3-question engine."
                />
              }
            />
            <Route
              path="/planner"
              element={
                <ModulePlaceholderPage
                  title="Question Planner"
                  phase="Phase 2 — DSA"
                  description="Upload personal questions (TXT, MD, PDF, CSV, JSON) and schedule future practice sessions."
                />
              }
            />
            <Route
              path="/exams"
              element={
                <ModulePlaceholderPage
                  title="Three-Day Examination Engine"
                  phase="Phase 3 — Exams & CP"
                  description="Timed 90-minute 3-question exams drawn from the preceding 9 daily questions with Java, Python, and C++."
                />
              }
            />
            <Route
              path="/contests"
              element={
                <ModulePlaceholderPage
                  title="Competitive Programming Contests"
                  phase="Phase 3 — Exams & CP"
                  description="Isolated Piston execution, custom contests, scoreboards, and privacy-aware opt-in integrity signals."
                />
              }
            />
            <Route
              path="/calendar"
              element={
                <ModulePlaceholderPage
                  title="Unified Calendar"
                  phase="Phase 4 — Planning"
                  description="Day, week, month, year, and agenda views synchronized with DSA, exams, contests, and revisions."
                />
              }
            />
            <Route
              path="/cs-fundamentals"
              element={
                <ModulePlaceholderPage
                  title="CS Fundamentals Tracker"
                  phase="Phase 4 — Planning"
                  description="OS, DBMS, CN, OOP, and Computer Architecture tracking with 1/3/7/15/30-day spaced repetition."
                />
              }
            />
            <Route
              path="/placement"
              element={
                <ModulePlaceholderPage
                  title="Placement Preparation"
                  phase="Phase 4 — Planning"
                  description="Companies, applications, projects, resume versions, aptitude, and mock interviews."
                />
              }
            />
            <Route
              path="/habits"
              element={
                <ModulePlaceholderPage
                  title="Habits & Focus Timer"
                  phase="Phase 5 — Productivity"
                  description="Daily habit streaks and Pomodoro 25/5 & 50/10 study session logger."
                />
              }
            />
            <Route
              path="/journal"
              element={
                <ModulePlaceholderPage
                  title="Daily Journal & Mistake Notebook"
                  phase="Phase 5 — Productivity"
                  description="Structured reflection logs and recurring mistake revision tracking."
                />
              }
            />
            <Route
              path="/knowledge-base"
              element={
                <ModulePlaceholderPage
                  title="Knowledge Base"
                  phase="Phase 5 — Productivity"
                  description="Searchable notes, code snippets, interview experiences, and resources."
                />
              }
            />
            <Route
              path="/analytics"
              element={
                <ModulePlaceholderPage
                  title="Analytics & Reports"
                  phase="Phase 6 — Analytics"
                  description="Daily, weekly, monthly, and yearly reports with contribution heatmaps."
                />
              }
            />
            <Route
              path="/notifications"
              element={
                <ModulePlaceholderPage
                  title="Notification Center"
                  phase="Phase 6 — Automation"
                  description="In-app alerts, email digests, and browser push preferences."
                />
              }
            />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      <ToastContainer />
    </BrowserRouter>
  );
}

export default App;

