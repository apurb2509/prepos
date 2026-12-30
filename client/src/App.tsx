import { useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { usePreloaderStore, isKnownAppRoute, isSiteReload } from './store/preloaderStore';
import { useThemeStore } from './store/themeStore';
import { useOfflineStore } from './store/offlineStore';
import { useToastStore } from './store/toastStore';
import { AppShell } from './components/layout/AppShell';
import { Preloader } from './components/common/Preloader';
import { Cursor } from './components/common/Cursor';
import { ToastContainer } from './components/common/ToastContainer';
import { CoinRewardBurst } from './components/common/CoinRewardBurst';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { LoginPage } from './pages/auth/LoginPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { DashboardPage } from './pages/Dashboard/DashboardPage';
import { DsaPage } from './pages/DSA/DsaPage';
import { DsaBootcampRulesPage } from './pages/DSA/DsaBootcampRulesPage';
import { QuestionPlannerPage } from './pages/DSA/QuestionPlannerPage';
import { SolveQuestionPage } from './pages/DSA/SolveQuestionPage';
import { TermsAndConditionsPage } from './pages/Legal/TermsAndConditionsPage';
import { SettingsPage } from './pages/Settings/SettingsPage';
import { ContestsPage } from './pages/Contests/ContestsPage';
import { NotificationsPage } from './pages/Notifications/NotificationsPage';
import { CoinsPage } from './pages/Coins/CoinsPage';
import { ProfilePage } from './pages/Profile/ProfilePage';
import { ModulePlaceholderPage } from './pages/ModulePlaceholderPage';
import { NotFoundPage } from './pages/NotFoundPage';

export function App() {
  const fetchMe = useAuthStore((s) => s.fetchMe);
  const authUser = useAuthStore((s) => s.user);
  const authInitialized = useAuthStore((s) => s.initialized);
  const preloaderPhase = usePreloaderStore((s) => s.phase);
  const applyTheme = useThemeStore((s) => s.applyTheme);
  const { setOnline, flushQueue } = useOfflineStore();
  const pushToast = useToastStore((s) => s.push);
  const welcomeShownRef = useRef(false);
  const reloadWelcomeEligibleRef = useRef(
    typeof window !== 'undefined' &&
      isSiteReload() &&
      isKnownAppRoute(window.location.pathname)
  );

  useEffect(() => {
    applyTheme();
    void fetchMe();
  }, [applyTheme, fetchMe]);

  useEffect(() => {
    if (
      !reloadWelcomeEligibleRef.current ||
      preloaderPhase !== 'done' ||
      !authInitialized ||
      !authUser ||
      welcomeShownRef.current ||
      (typeof window !== 'undefined' && !isKnownAppRoute(window.location.pathname))
    ) {
      return;
    }
    welcomeShownRef.current = true;
    const firstName =
      authUser.first_name?.trim() || authUser.full_name.trim().split(/\s+/)[0] || authUser.username;
    pushToast({
      variant: 'info',
      title: `Welcome back, ${firstName}!`,
      description: 'Good luck on your preparation!',
    });
  }, [preloaderPhase, authInitialized, authUser, pushToast]);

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
        <Route path="/register" element={<LoginPage initialMode="register" />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/profile/:username" element={<ProfilePage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/dsa/solve/:questionId" element={<SolveQuestionPage />} />
          <Route element={<AppShell />}>
            <Route path="/home" element={<DashboardPage />} />
            <Route path="/dashboard" element={<Navigate to="/home" replace />} />
            <Route path="/coins" element={<CoinsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/dsa" element={<DsaPage />} />
            <Route path="/dsabootcampcourse/rules" element={<DsaBootcampRulesPage />} />
            <Route path="/terms-and-conditions" element={<TermsAndConditionsPage />} />
            <Route path="/planner" element={<QuestionPlannerPage />} />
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
            <Route path="/contests" element={<ContestsPage />} />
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
            <Route path="/notifications" element={<NotificationsPage />} />
          </Route>
        </Route>

        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/404" element={<NotFoundPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <ToastContainer />
      <CoinRewardBurst />
      <Cursor />
    </BrowserRouter>
  );
}

export default App;

