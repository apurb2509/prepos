import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Lock,
  MailCheck,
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
import { SmoothSelect } from '../../components/common/SmoothSelect';
import { UserAvatarIcon } from '../../components/common/UserAvatarIcon';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

interface SessionRow {
  id: number;
  ip_address: string;
  user_agent: string;
  last_active_at: string;
  is_current: boolean;
}

interface PasswordHistoryRow {
  id: number;
  method: string;
  ip_address: string | null;
  changed_at: string;
}

function formatDateTime24(raw: string): string {
  if (!raw) return '';
  const normalized = raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`;
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return raw;
  const datePart = dt.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
  const timePart = dt.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  return `${datePart} · ${timePart}`;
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
  const [passwordHistory, setPasswordHistory] = useState<PasswordHistoryRow[]>([]);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<{
    state: 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'current';
    message: string;
  }>({ state: 'idle', message: '' });

  // Avatar upload / confirm / loader state
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [rawAvatarSrc, setRawAvatarSrc] = useState<string | null>(null);
  const [previewAvatarOpen, setPreviewAvatarOpen] = useState(false);
  const [pendingAvatarAction, setPendingAvatarAction] = useState<{
    kind: 'set' | 'remove';
    dataUrl: string | null;
  } | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Password Change + 6-digit OTP Confirmation state
  const [passwords, setPasswords] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [pwOtpChallenge, setPwOtpChallenge] = useState<{
    challenge_token: string;
    masked_email: string;
    dev_otp_preview?: string;
  } | null>(null);
  const [pwOtpCode, setPwOtpCode] = useState('');
  const [submittingPassword, setSubmittingPassword] = useState(false);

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
      setPasswordHistory(d.password_history || []);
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

  const persistProfilePatch = async (
    overrideAvatar?: string | null,
    successTitle = 'Profile updated successfully'
  ) => {
    if (!user) return;

    const isAvatarOp = overrideAvatar !== undefined;
    if (isAvatarOp) {
      setUploadingAvatar(true);
    } else {
      setSavingProfile(true);
    }

    try {
      await ensureCsrfToken();
      const payload: Record<string, unknown> = {
        full_name: user.full_name,
        phone: user.phone || '',
        bio: profile.bio || '',
        target_role: profile.target_role || '',
        target_companies: profile.target_companies || '',
        preferred_language: profile.preferred_language || 'cpp',
        daily_study_goal_minutes: profile.daily_study_goal_minutes || 180,
      };
      if (canChangeUsername && user.username.trim() !== originalUsername) {
        payload.username = user.username.trim();
      }
      if (overrideAvatar !== undefined) {
        payload.avatar_url = overrideAvatar;
      }

      const res = await api.put('/settings/profile', payload);
      const updatedUser = (res.data?.data?.user as User) || user;
      const updatedProfile = (res.data?.data?.profile as UserProfile) || {
        ...(profile as UserProfile),
        ...(overrideAvatar !== undefined ? { avatar_url: overrideAvatar } : {}),
      };

      setUser(updatedUser);
      setOriginalUsername(updatedUser.username);
      setProfile(updatedProfile);
      setUsernameStatus({ state: 'idle', message: '' });
      syncAuthStore(updatedUser, updatedProfile);
      pushToast({ variant: 'success', title: successTitle });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not save profile';
      pushToast({ variant: 'error', title: 'Profile update failed', description: msg });
    } finally {
      setUploadingAvatar(false);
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
    const isUsernameUpdate =
      canChangeUsername && user.username.trim().toLowerCase() !== originalUsername.toLowerCase();
    await persistProfilePatch(
      undefined,
      isUsernameUpdate
        ? `Username updated to @${user.username.trim()} & confirmation sent`
        : 'Profile saved successfully'
    );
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

  const confirmAvatarChange = async () => {
    if (!pendingAvatarAction) return;
    const action = pendingAvatarAction;
    setPendingAvatarAction(null);
    await persistProfilePatch(
      action.dataUrl,
      action.kind === 'remove'
        ? 'Profile picture removed'
        : 'Profile picture uploaded successfully!'
    );
  };

  const savePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await ensureCsrfToken();
      await api.put('/settings/preferences', settings);
      if (settings.theme) {
        setTheme(settings.theme as ThemePreference);
      }
      await fetchMe();
      pushToast({ variant: 'success', title: 'Preferences saved successfully!' });
    } catch {
      pushToast({ variant: 'error', title: 'Could not save preferences' });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingPassword) return;
    setSubmittingPassword(true);
    try {
      await ensureCsrfToken();
      if (!pwOtpChallenge) {
        const res = await api.post('/settings/password/request-otp', passwords);
        const d = res.data?.data;
        setPwOtpChallenge({
          challenge_token: d.challenge_token,
          masked_email: d.masked_email,
          dev_otp_preview: d.dev_otp_preview,
        });
        setPwOtpCode('');
        pushToast({
          variant: 'info',
          title: `OTP sent to ${d.masked_email}`,
          description: 'Enter the 6-digit OTP below to confirm your password change.',
        });
      } else {
        const res = await api.post('/settings/password/confirm', {
          challenge_token: pwOtpChallenge.challenge_token,
          otp: pwOtpCode.trim(),
          new_password: passwords.new_password,
          confirm_password: passwords.confirm_password,
        });
        const history = (res.data?.data?.password_history as PasswordHistoryRow[]) || [];
        setPasswordHistory(history);
        setPasswords({ current_password: '', new_password: '', confirm_password: '' });
        setPwOtpChallenge(null);
        setPwOtpCode('');
        pushToast({
          variant: 'success',
          title: 'Password updated successfully!',
          description: 'A confirmation email has been sent to your registered address.',
        });
      }
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Error';
      pushToast({ variant: 'error', title: 'Password verification failed', description: msg });
    } finally {
      setSubmittingPassword(false);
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
      pushToast({ variant: 'success', title: `Exported account data (${format.toUpperCase()})` });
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
    <div data-cursor="no-invert" className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-main">Settings</h1>
        <p className="text-sm text-muted">
          Configure your profile, security, DSA/exam rules, theme, notifications, and data exports.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile */}
        <Card glass>
          <div className="flex items-center gap-2 mb-4">
            <UserIcon className="w-4 h-4 text-primary" />
            <h2 className="text-base font-semibold text-main">Profile</h2>
          </div>
          <form onSubmit={saveProfile} className="space-y-3.5">
            {/* Circular Profile Picture Control with Upload Loader */}
            <div
              data-cursor="no-invert"
              className="p-3.5 rounded-2xl bg-app/70 border border-subtle flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => {
                    if (profile.avatar_url) {
                      setPreviewAvatarOpen(true);
                    } else {
                      avatarInputRef.current?.click();
                    }
                  }}
                  aria-label="Profile picture preview or upload"
                  className="relative rounded-full hover:scale-105 transition-transform focus:outline-none disabled:opacity-75"
                >
                  <UserAvatarIcon
                    avatarUrl={profile.avatar_url}
                    gender={user.gender}
                    alt={user.full_name}
                    sizeClass="w-14 h-14"
                  />
                  {uploadingAvatar && (
                    <span
                      aria-label="Uploading profile picture"
                      className="absolute inset-0 rounded-full bg-black/55 flex items-center justify-center text-white"
                    >
                      <Loader2 className="w-5 h-5 animate-spin" />
                    </span>
                  )}
                </button>
                <div>
                  <p className="text-xs font-semibold text-main">Profile Picture</p>
                  <p className="text-[11px] text-muted">
                    {uploadingAvatar
                      ? 'Saving new profile picture...'
                      : profile.avatar_url
                        ? 'Tap photo to view, or replace / remove below.'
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
                  loading={uploadingAvatar}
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
                    disabled={uploadingAvatar}
                    onClick={() => setPendingAvatarAction({ kind: 'remove', dataUrl: null })}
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

            {/* One-Time Username Field (No hover caution here — only clean one-time indicator + live DB check) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="settings-username" className="block text-xs font-medium text-muted">
                  Username
                </label>
                {canChangeUsername ? (
                  <span className="text-[11px] text-warning font-medium">
                    One-time change allowed
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted font-medium">
                    <Lock className="w-3 h-3" />
                    Locked (changed once)
                  </span>
                )}
              </div>

              <div className="flex gap-2">
                <input
                  id="settings-username"
                  aria-label="Username"
                  value={user.username}
                  disabled={!canChangeUsername}
                  onChange={(e) => setUser({ ...user, username: e.target.value })}
                  className={`flex-1 px-3.5 py-2.5 text-sm rounded-xl bg-app border border-subtle text-main focus:outline-none focus:border-primary ${
                    !canChangeUsername ? 'opacity-65 cursor-not-allowed select-none' : ''
                  }`}
                />
                {canChangeUsername &&
                  user.username.trim().toLowerCase() !== originalUsername.toLowerCase() &&
                  usernameStatus.state === 'available' && (
                    <Button
                      type="button"
                      size="sm"
                      loading={savingProfile}
                      onClick={() =>
                        void persistProfilePatch(
                          undefined,
                          `Username updated to @${user.username.trim()} & confirmation sent`
                        )
                      }
                    >
                      Apply
                    </Button>
                  )}
              </div>

              {!canChangeUsername && (
                <p className="text-[11px] text-muted">
                  Username has already been changed once and cannot be changed again.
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

            {/* Email — Not Selectable & Not Editable */}
            <div className="space-y-1">
              <label htmlFor="settings-email" className="block text-xs font-medium text-muted">
                Email
              </label>
              <input
                id="settings-email"
                aria-label="Email"
                value={user.email}
                disabled
                readOnly
                tabIndex={-1}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-app border border-subtle text-muted opacity-70 cursor-not-allowed select-none pointer-events-none"
              />
            </div>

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

        {/* Preferences (with Navbar-style Vertical Tab-Pill SmoothSelect Dropdowns) */}
        <Card glass>
          <div className="flex items-center gap-2 mb-4">
            <Sliders className="w-4 h-4 text-primary" />
            <h2 className="text-base font-semibold text-main">Preferences &amp; Appearance</h2>
          </div>
          <form onSubmit={savePreferences} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <SmoothSelect
                label="Theme"
                ariaLabel="Theme preference"
                value={settings.theme === 'light' ? 'light' : 'dark'}
                onChange={(val) => setSettings({ ...settings, theme: val as ThemePreference })}
                options={[
                  { value: 'dark', label: 'Dark' },
                  { value: 'light', label: 'Light' },
                ]}
              />
              <SmoothSelect
                label="Default Exam Language"
                ariaLabel="Default Exam Language"
                value={settings.exam_default_language || 'cpp'}
                onChange={(val) =>
                  setSettings({
                    ...settings,
                    exam_default_language: val as 'java' | 'python' | 'cpp',
                  })
                }
                options={[
                  { value: 'cpp', label: 'C++' },
                  { value: 'java', label: 'Java' },
                  { value: 'python', label: 'Python' },
                ]}
              />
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

            <Button type="submit" loading={savingPrefs}>
              Save Preferences
            </Button>
          </form>
        </Card>

        {/* Security: Password Change with Email OTP + Password Change History (HH:MM:SS) */}
        <Card glass>
          <div className="flex items-center gap-2 mb-4">
            <Shield className="w-4 h-4 text-primary" />
            <h2 className="text-base font-semibold text-main">Password &amp; Active Sessions</h2>
          </div>

          <form onSubmit={handlePasswordSubmit} className="space-y-3 pb-4 border-b border-subtle">
            <Input
              label="Current Password"
              type="password"
              disabled={Boolean(pwOtpChallenge)}
              value={passwords.current_password}
              onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })}
            />
            <Input
              label="New Password"
              type="password"
              disabled={Boolean(pwOtpChallenge)}
              value={passwords.new_password}
              onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
            />
            <Input
              label="Confirm New Password"
              type="password"
              disabled={Boolean(pwOtpChallenge)}
              value={passwords.confirm_password}
              onChange={(e) => setPasswords({ ...passwords, confirm_password: e.target.value })}
            />

            {pwOtpChallenge && (
              <div className="p-3 rounded-xl bg-primary/10 border border-primary/25 space-y-2.5">
                <div className="flex items-center gap-2 text-xs text-primary font-semibold">
                  <MailCheck className="w-4 h-4 shrink-0" />
                  <span>Confirm OTP sent to {pwOtpChallenge.masked_email}</span>
                </div>
                {pwOtpChallenge.dev_otp_preview && (
                  <p className="text-[11px] font-mono text-muted">
                    Dev OTP preview (SMTP disabled): {pwOtpChallenge.dev_otp_preview}
                  </p>
                )}
                <Input
                  label="Confirm OTP"
                  placeholder="Enter 6-digit email OTP"
                  maxLength={6}
                  value={pwOtpCode}
                  onChange={(e) => setPwOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" variant="secondary" loading={submittingPassword}>
                {pwOtpChallenge ? 'Verify OTP & Change Password' : 'Update Password'}
              </Button>
              {pwOtpChallenge && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setPwOtpChallenge(null);
                    setPwOtpCode('');
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
          </form>

          {/* Password Change History (HH:MM:SS) */}
          <div className="mt-4 pb-4 border-b border-subtle space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Password Change History ({passwordHistory.length})
            </p>
            {passwordHistory.length === 0 ? (
              <p className="text-xs text-muted">No password changes recorded yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {passwordHistory.map((item) => (
                  <div
                    key={item.id}
                    className="px-3 py-2 rounded-xl bg-app border border-subtle flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-main">
                      {item.method === 'forgot_reset'
                        ? 'Forgot Password Recovery'
                        : 'Settings OTP Verification'}
                    </span>
                    <span className="font-mono text-muted">{formatDateTime24(item.changed_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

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
        <Card glass>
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

      {/* Circle Cropper Modal */}
      {rawAvatarSrc && (
        <AvatarCropModal
          imageSrc={rawAvatarSrc}
          onCancel={() => setRawAvatarSrc(null)}
          onConfirm={(cropped: string) => {
            setRawAvatarSrc(null);
            setPendingAvatarAction({ kind: 'set', dataUrl: cropped });
          }}
        />
      )}

      {/* Sleek Animated PFP Confirmation Card ("Are you sure? Yes / No" — NO tab pill) */}
      {pendingAvatarAction && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirm profile picture change"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
        >
          <div
            data-cursor="no-invert"
            className="w-full max-w-xs rounded-3xl bg-card border border-subtle shadow-2xl p-5 text-center space-y-4 animate-card-pop"
          >
            {pendingAvatarAction.dataUrl && (
              <div
                data-pfp-no-invert="true"
                className="mx-auto w-24 h-24 rounded-full overflow-hidden border-2 border-primary/40 shadow-md"
              >
                <img
                  src={pendingAvatarAction.dataUrl}
                  alt="New profile preview"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="space-y-1">
              <h3 className="text-base font-bold text-main">Are you sure?</h3>
              <p className="text-xs text-muted">
                {pendingAvatarAction.kind === 'remove'
                  ? 'Your uploaded profile picture will be removed.'
                  : 'This photo will become your PrepOS profile picture.'}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => setPendingAvatarAction(null)}
              >
                No
              </Button>
              <Button
                type="button"
                variant={pendingAvatarAction.kind === 'remove' ? 'danger' : 'primary'}
                className="flex-1"
                onClick={() => void confirmAvatarChange()}
              >
                Yes
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Full Preview Modal */}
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
            setPendingAvatarAction({ kind: 'remove', dataUrl: null });
          }}
        />
      )}
    </div>
  );
}
