import { useEffect, useState } from 'react';
import { Download, Shield, Sliders, User as UserIcon } from 'lucide-react';
import { api } from '../../services/api';
import { useThemeStore } from '../../store/themeStore';
import { useToastStore } from '../../store/toastStore';
import type { ThemePreference, User, UserProfile, UserSettings } from '../../types';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Skeleton } from '../../components/common/Skeleton';

interface SessionRow {
  id: number;
  ip_address: string;
  user_agent: string;
  last_active_at: string;
  is_current: boolean;
}

export function SettingsPage() {
  const pushToast = useToastStore((s) => s.push);
  const { setTheme } = useThemeStore();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Partial<UserProfile>>({});
  const [settings, setSettings] = useState<Partial<UserSettings>>({});
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  const [passwords, setPasswords] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });

  const loadSettings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/settings');
      const d = res.data?.data;
      setUser(d.user);
      setProfile(d.profile || {});
      setSettings(d.settings || {});
      setSessions(d.sessions || []);
    } catch {
      pushToast({ variant: 'error', title: 'Failed to load settings' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSettings();
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await api.put('/settings/profile', {
        full_name: user.full_name,
        phone: user.phone || '',
        bio: profile.bio || '',
        target_role: profile.target_role || '',
        target_companies: profile.target_companies || '',
        preferred_language: profile.preferred_language || 'cpp',
        daily_study_goal_minutes: profile.daily_study_goal_minutes || 180,
      });
      pushToast({ variant: 'success', title: 'Profile saved' });
    } catch {
      pushToast({ variant: 'error', title: 'Could not save profile' });
    }
  };

  const savePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/settings/preferences', settings);
      if (settings.theme) {
        setTheme(settings.theme as ThemePreference);
      }
      pushToast({ variant: 'success', title: 'Preferences updated' });
    } catch {
      pushToast({ variant: 'error', title: 'Could not save preferences' });
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/settings/password', passwords);
      setPasswords({ current_password: '', new_password: '', confirm_password: '' });
      pushToast({ variant: 'success', title: 'Password updated' });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error';
      pushToast({ variant: 'error', title: 'Password change failed', description: msg });
    }
  };

  const revokeOtherSessions = async () => {
    try {
      const res = await api.delete('/settings/sessions');
      pushToast({ variant: 'success', title: res.data?.message || 'Other sessions signed out' });
      void loadSettings();
    } catch {
      pushToast({ variant: 'error', title: 'Action failed' });
    }
  };

  const exportData = async (format: 'json' | 'csv') => {
    try {
      const res = await api.get(`/settings/export?format=${format}`, {
        responseType: format === 'csv' ? 'blob' : 'json',
      });
      const blob =
        format === 'csv'
          ? (res.data as Blob)
          : new Blob([JSON.stringify(res.data?.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `prepos-export.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      pushToast({ variant: 'error', title: 'Export failed' });
    }
  };

  if (loading || !user) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-44" />
        <Skeleton className="h-44" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-main">Settings</h1>
        <p className="text-sm text-muted">
          Configure your profile, security, DSA/exam rules, theme, notifications, and data exports.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile */}
        <Card>
          <div className="flex items-center gap-2 mb-4">
            <UserIcon className="w-4 h-4 text-primary" />
            <h2 className="text-base font-semibold text-main">Profile</h2>
          </div>
          <form onSubmit={saveProfile} className="space-y-3.5">
            <Input
              label="Full Name"
              value={user.full_name}
              onChange={(e) => setUser({ ...user, full_name: e.target.value })}
            />
            <Input label="Email" value={user.email} disabled />
            <Input
              label="Phone"
              value={user.phone || ''}
              onChange={(e) => setUser({ ...user, phone: e.target.value })}
            />
            <Input
              label="Target Role"
              value={profile.target_role || ''}
              onChange={(e) => setProfile({ ...profile, target_role: e.target.value })}
              placeholder="Software Development Engineer"
            />
            <Input
              label="Daily Study Goal (minutes)"
              type="number"
              value={profile.daily_study_goal_minutes || 180}
              onChange={(e) =>
                setProfile({ ...profile, daily_study_goal_minutes: Number(e.target.value) })
              }
            />
            <Button type="submit">Save Profile</Button>
          </form>
        </Card>

        {/* Preferences */}
        <Card>
          <div className="flex items-center gap-2 mb-4">
            <Sliders className="w-4 h-4 text-primary" />
            <h2 className="text-base font-semibold text-main">Preferences & Appearance</h2>
          </div>
          <form onSubmit={savePreferences} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Theme</label>
                <select
                  value={settings.theme || 'dark'}
                  onChange={(e) => setSettings({ ...settings, theme: e.target.value as ThemePreference })}
                  className="w-full px-3 py-2.5 text-sm rounded-xl bg-app border border-subtle text-main"
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                  <option value="system">System</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Default Exam Language</label>
                <select
                  value={settings.exam_default_language || 'cpp'}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      exam_default_language: e.target.value as 'java' | 'python' | 'cpp',
                    })
                  }
                  className="w-full px-3 py-2.5 text-sm rounded-xl bg-app border border-subtle text-main"
                >
                  <option value="cpp">C++</option>
                  <option value="java">Java</option>
                  <option value="python">Python</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Exam Duration (min)"
                type="number"
                value={settings.exam_duration_minutes || 90}
                onChange={(e) =>
                  setSettings({ ...settings, exam_duration_minutes: Number(e.target.value) })
                }
              />
              <Input
                label="Timezone"
                value={settings.timezone || 'Asia/Kolkata'}
                onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
              />
            </div>

            <div className="space-y-2 pt-1 text-xs text-muted">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings.notify_email)}
                  onChange={(e) => setSettings({ ...settings, notify_email: e.target.checked ? 1 : 0 })}
                />
                <span>Email notifications (daily DSA & 3-day exams)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings.allow_webcam_monitoring)}
                  onChange={(e) =>
                    setSettings({ ...settings, allow_webcam_monitoring: e.target.checked ? 1 : 0 })
                  }
                />
                <span>Opt-in local webcam presence check during contests</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings.allow_mic_monitoring)}
                  onChange={(e) =>
                    setSettings({ ...settings, allow_mic_monitoring: e.target.checked ? 1 : 0 })
                  }
                />
                <span>Opt-in local microphone spike logging during contests</span>
              </label>
            </div>

            <Button type="submit">Save Preferences</Button>
          </form>
        </Card>

        {/* Security & Sessions */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-primary" />
              <h2 className="text-base font-semibold text-main">Account Security</h2>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void revokeOtherSessions()}>
              Logout Other Devices
            </Button>
          </div>

          <form onSubmit={changePassword} className="space-y-3">
            <Input
              label="Current Password"
              type="password"
              value={passwords.current_password}
              onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })}
            />
            <Input
              label="New Password"
              type="password"
              value={passwords.new_password}
              onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
            />
            <Input
              label="Confirm New Password"
              type="password"
              value={passwords.confirm_password}
              onChange={(e) => setPasswords({ ...passwords, confirm_password: e.target.value })}
            />
            <Button type="submit" variant="secondary">
              Update Password
            </Button>
          </form>

          <div className="pt-3 border-t border-subtle space-y-2">
            <p className="text-xs font-medium text-muted">Active Sessions ({sessions.length})</p>
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-app border border-subtle"
              >
                <div className="truncate pr-3">
                  <p className="text-main font-medium truncate">{s.user_agent}</p>
                  <p className="text-muted">
                    {s.ip_address} · Last active {s.last_active_at}
                  </p>
                </div>
                {s.is_current && <Badge variant="success">Current</Badge>}
              </div>
            ))}
          </div>
        </Card>

        {/* Data Export */}
        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-primary" />
            <h2 className="text-base font-semibold text-main">Data Management</h2>
          </div>
          <p className="text-sm text-muted">
            Export your PrepOS questions, tasks, study sessions, exams, and notes at any time.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => void exportData('json')}>
              Export JSON
            </Button>
            <Button variant="secondary" onClick={() => void exportData('csv')}>
              Export CSV
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

