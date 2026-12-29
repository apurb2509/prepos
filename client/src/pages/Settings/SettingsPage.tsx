import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  Lock,
  RefreshCw,
  Shield,
  Sliders,
  Trash2,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { api, ensureCsrfToken } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { useToastStore } from '../../store/toastStore';
import type { ThemePreference, User, UserProfile, UserSettings } from '../../types';
import { AvatarCropModal } from '../../components/auth/AvatarCropModal';
import { AvatarPreviewModal } from '../../components/auth/AvatarPreviewModal';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { Skeleton } from '../../components/common/Skeleton';
import { UserAvatarIcon } from '../../components/common/UserAvatarIcon';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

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
  const { setSessionData, fetchMe } = useAuthStore();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [originalUsername, setOriginalUsername] = useState('');
  const [profile, setProfile] = useState<Partial<UserProfile>>({});
  const [settings, setSettings] = useState<Partial<UserSettings>>({});
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  const [savingProfile, setSavingProfile] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<{
    state: 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'current';
    message: string;
  }>({ state: 'idle', message: '' });

  // Avatar editing state
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [rawAvatarSrc, setRawAvatarSrc] = useState<string | null>(null);
  const [previewAvatarOpen, setPreviewAvatarOpen] = useState(false);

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
      setOriginalUsername(d.user?.username || '');
      setProfile(d.profile || {});
      setSettings(d.settings || {});
      setSessions(d.sessions || []);
      setUsernameStatus({ state: 'idle', message: '' });
    } catch {
      pushToast({ variant: 'error', title: 'Failed to load settings' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSettings();
  }, []);

  const canChangeUsername =
    Boolean(user) &&
    Number(user?.username_change_count ?? 0) === 0 &&
    !user?.username_changed_at;

  // Live DB check when typing a modified username
  useEffect(() => {
    if (!user || !canChangeUsername) return;
    const candidate = user.username.trim();
    if (!candidate || candidate.toLowerCase() === originalUsername.toLowerCase()) {
      setUsernameStatus({ state: 'idle', message: '' });
      return;
    }

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(candidate)) {
      setUsernameStatus({
        state: 'invalid',
        message: '3-30 chars (letters, numbers, underscores)',
      });
      return;
    }

    setUsernameStatus({ state: 'checking', message: 'Checking database...' });
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.get(`/settings/check-username?username=${encodeURIComponent(candidate)}`);
        const d = res.data?.data;
        if (d?.is_current) {
          setUsernameStatus({ state: 'current', message: 'This is your current username.' });
        } else if (d?.available) {
          setUsernameStatus({ state: 'available', message: 'Username available' });
        } else {
          setUsernameStatus({ state: 'taken', message: d?.message || 'Username is already taken' });
        }
      } catch {
        setUsernameStatus({ state: 'idle', message: '' });
      }
    }, 260);

    return () => window.clearTimeout(timer);
  }, [user?.username, canChangeUsername, originalUsername]);

  const syncAuthStore = (nextUser: User, nextProfile: UserProfile | null) => {
    const curState = useAuthStore.getState();
    setSessionData({
      user: nextUser,
      profile: nextProfile ?? curState.profile,
      settings: curState.settings,
    });
  };

  const persistProfilePatch = async (overrideAvatar?: string | null, overrideUser?: User) => {
    const targetUser = overrideUser ?? user;
    if (!targetUser) return;

    setSavingProfile(true);
    try {
      await ensureCsrfToken();
      const payload: Record<string, unknown> = {
        full_name: targetUser.full_name,
        phone: targetUser.phone || '',
        bio: profile.bio || '',
        target_role: profile.target_role || '',
        target_companies: profile.target_companies || '',
        preferred_language: profile.preferred_language || 'cpp',
        daily_study_goal_minutes: profile.daily_study_goal_minutes || 180,
      };
      if (canChangeUsername && targetUser.username !== originalUsername) {
        payload.username = targetUser.username.trim();
      }
      if (overrideAvatar !== undefined) {
        payload.avatar_url = overrideAvatar;
      }

      const res = await api.put('/settings/profile', payload);
      const updatedUser = (res.data?.data?.user as User) || targetUser;
      const updatedProfile = (res.data?.data?.profile as UserProfile) || {
        ...(profile as UserProfile),
        ...(overrideAvatar !== undefined ? { avatar_url: overrideAvatar } : {}),
      };

      setUser(updatedUser);
      setOriginalUsername(updatedUser.username);
      setProfile(updatedProfile);
      setUsernameStatus({ state: 'idle', message: '' });
      syncAuthStore(updatedUser, updatedProfile);
      pushToast({ variant: 'success', title: 'Profile updated' });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not save profile';
      pushToast({ variant: 'error', title: 'Profile update failed', description: msg });
    } finally {
      setSavingProfile(false);
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (
      canChangeUsername &&
      user.username.trim().toLowerCase() !== originalUsername.toLowerCase() &&
      (usernameStatus.state === 'taken' || usernameStatus.state === 'invalid')
    ) {
      pushToast({ variant: 'error', title: usernameStatus.message || 'Choose a valid available username' });
      return;
    }
    await persistProfilePatch();
  };

  const handleAvatarSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      pushToast({ variant: 'error', title: 'Invalid file', description: 'Please choose an image file.' });
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      pushToast({
        variant: 'error',
        title: 'Image too large',
        description: 'Profile picture must be 5 MB or smaller.',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawAvatarSrc(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const savePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/settings/preferences', settings);
      if (settings.theme) {
        setTheme(settings.theme as ThemePreference);
      }
      await fetchMe();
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
            {/* Circular Profile Picture Control (Upload / Replace / Remove) */}
            <div className="p-3.5 rounded-2xl bg-app/70 border border-subtle flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (profile.avatar_url) {
                      setPreviewAvatarOpen(true);
                    } else {
                      avatarInputRef.current?.click();
                    }
                  }}
                  aria-label="Profile picture preview or upload"
                  className="rounded-full hover:scale-105 transition-transform focus:outline-none"
                >
                  <UserAvatarIcon
                    avatarUrl={profile.avatar_url}
                    gender={user.gender}
                    alt={user.full_name}
                    sizeClass="w-14 h-14"
                  />
                </button>
                <div>
                  <p className="text-xs font-semibold text-main">Profile Picture</p>
                  <p className="text-[11px] text-muted">
                    {profile.avatar_url
                      ? 'Tap photo to preview, or replace / remove below.'
                      : 'No photo set yet · max 5 MB circular crop'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarSelected}
                  className="hidden"
                  aria-label="Choose profile picture file"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => avatarInputRef.current?.click()}
                >
                  {profile.avatar_url ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 mr-1" />
                      Replace
                    </>
                  ) : (
                    <>
                      <Camera className="w-3.5 h-3.5 mr-1" />
                      Upload Photo
                    </>
                  )}
                </Button>
                {profile.avatar_url && (
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    onClick={() => void persistProfilePatch(null)}
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1" />
                    Remove
                  </Button>
                )}
              </div>
            </div>

            <Input
              label="Full Name"
              value={user.full_name}
              onChange={(e) => setUser({ ...user, full_name: e.target.value })}
            />

            {/* One-Time Username Field with Hover Caution & Live DB Availability */}
            <div className="relative group/ucaution space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="settings-username" className="block text-xs font-medium text-muted">
                  Username
                </label>
                {canChangeUsername ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-warning font-medium">
                    <AlertTriangle className="w-3 h-3" />
                    One-time change allowed
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted font-medium">
                    <Lock className="w-3 h-3" />
                    Locked (changed once)
                  </span>
                )}
              </div>

              <input
                id="settings-username"
                aria-label="Username"
                value={user.username}
                disabled={!canChangeUsername}
                title="Caution: Username can only be changed once and cannot be changed again until 7 days (permanent one-time lock)."
                onChange={(e) => setUser({ ...user, username: e.target.value })}
                className={`w-full px-3.5 py-2.5 text-sm rounded-xl bg-app border border-subtle text-main focus:outline-none focus:border-primary ${
                  !canChangeUsername ? 'opacity-65 cursor-not-allowed' : ''
                }`}
              />

              {/* Hover Caution Tooltip */}
              <div
                role="note"
                className="hidden group-hover/ucaution:block absolute right-0 -top-9 z-20 px-2.5 py-1 rounded-lg bg-warning/15 border border-warning/40 text-warning text-[11px] font-medium shadow-md whitespace-nowrap"
              >
                Caution: Username can only be changed once &amp; stays locked for 7+ days (permanent).
              </div>

              {!canChangeUsername && (
                <p className="text-[11px] text-muted">
                  You have already used your one-time username change. Username cannot be changed again.
                </p>
              )}

              {canChangeUsername && usernameStatus.state !== 'idle' && (
                <p
                  className={`text-xs font-medium flex items-center gap-1 ${
                    usernameStatus.state === 'available' || usernameStatus.state === 'current'
                      ? 'text-success'
                      : usernameStatus.state === 'checking'
                        ? 'text-muted'
                        : 'text-error'
                  }`}
                >
                  {usernameStatus.state === 'available' && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {(usernameStatus.state === 'taken' || usernameStatus.state === 'invalid') && (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  <span>{usernameStatus.message}</span>
                </p>
              )}
            </div>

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
            <Button type="submit" loading={savingProfile}>
              Save Profile
            </Button>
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
                  value={settings.theme === 'light' ? 'light' : 'dark'}
                  onChange={(e) => setSettings({ ...settings, theme: e.target.value as ThemePreference })}
                  className="w-full px-3 py-2.5 text-sm rounded-xl bg-app border border-subtle text-main"
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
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

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 text-xs text-main">
                <input
                  type="checkbox"
                  checked={Boolean(settings.notify_email)}
                  onChange={(e) => setSettings({ ...settings, notify_email: e.target.checked ? 1 : 0 })}
                />
                <span>Email notifications (daily DSA &amp; 3-day exams)</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-main">
                <input
                  type="checkbox"
                  checked={Boolean(settings.allow_webcam_monitoring)}
                  onChange={(e) =>
                    setSettings({ ...settings, allow_webcam_monitoring: e.target.checked ? 1 : 0 })
                  }
                />
                <span>Opt-in local webcam presence check during contests</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-main">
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

        {/* Security */}
        <Card>
          <div className="flex items-center gap-2 mb-4">
            <Shield className="w-4 h-4 text-primary" />
            <h2 className="text-base font-semibold text-main">Password & Active Sessions</h2>
          </div>

          <form onSubmit={changePassword} className="space-y-3 pb-4 border-b border-subtle">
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

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Active Sessions ({sessions.length})
              </p>
              <Button size="sm" variant="ghost" onClick={revokeOtherSessions}>
                Logout other devices
              </Button>
            </div>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="p-2.5 rounded-xl bg-app border border-subtle flex items-center justify-between text-xs"
                >
                  <div className="truncate pr-2">
                    <p className="text-main font-medium truncate">{s.user_agent || 'Browser'}</p>
                    <p className="text-muted">IP: {s.ip_address}</p>
                  </div>
                  {s.is_current && <Badge variant="primary">Current</Badge>}
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Export */}
        <Card>
          <div className="flex items-center gap-2 mb-3">
            <Download className="w-4 h-4 text-primary" />
            <h2 className="text-base font-semibold text-main">Data Export</h2>
          </div>
          <p className="text-xs text-muted mb-4">
            Download your PrepOS study sessions, question logs, exams, habits, and journal entries
            anytime.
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

      {/* Circle Cropper & Full Preview Modals */}
      {rawAvatarSrc && (
        <AvatarCropModal
          imageSrc={rawAvatarSrc}
          onCancel={() => setRawAvatarSrc(null)}
          onConfirm={(cropped: string) => {
            setRawAvatarSrc(null);
            setProfile((prev) => ({ ...prev, avatar_url: cropped }));
            void persistProfilePatch(cropped);
          }}
        />
      )}

      {previewAvatarOpen && profile.avatar_url && (
        <AvatarPreviewModal
          imageSrc={profile.avatar_url}
          onClose={() => setPreviewAvatarOpen(false)}
          onReplace={() => {
            setPreviewAvatarOpen(false);
            avatarInputRef.current?.click();
          }}
          onRemove={() => {
            setPreviewAvatarOpen(false);
            void persistProfilePatch(null);
          }}
        />
      )}
    </div>
  );
}
